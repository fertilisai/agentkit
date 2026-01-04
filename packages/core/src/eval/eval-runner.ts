import type { Agent } from '../agent/types.js'
import type {
  EvalDefinition,
  EvalResult,
  EvalCaseResult,
  RunEvalOptions,
  RecordedToolCall,
} from './types.js'
import { loadEval, validateEvalDefinition } from './eval-parser.js'
import { runAssertions } from './assertions.js'
import { collectMetrics, createSummary } from './metrics.js'

/**
 * Run an evaluation from a YAML file
 *
 * @example
 * ```typescript
 * const result = await runEval('.project/evals/code-agent.yaml', {
 *   runs: 3,
 *   parallel: 2,
 *   verbose: true
 * })
 *
 * console.log(`Accuracy: ${result.summary.accuracy * 100}%`)
 * ```
 */
export async function runEval(
  evalPath: string,
  options: RunEvalOptions = {}
): Promise<EvalResult> {
  const evalDef = await loadEval(evalPath)
  return runEvalDefinition(evalDef, options)
}

/**
 * Run an evaluation from a definition object
 *
 * @example
 * ```typescript
 * const evalDef = parseEvalYaml(yamlContent)
 * const result = await runEvalDefinition(evalDef, {
 *   agent: myAgent,
 *   runs: 2
 * })
 * ```
 */
export async function runEvalDefinition(
  evalDef: EvalDefinition,
  options: RunEvalOptions = {}
): Promise<EvalResult> {
  const startTime = Date.now()

  // Validate definition
  const validation = validateEvalDefinition(evalDef)
  if (!validation.valid) {
    throw new Error(
      `Invalid evaluation definition: ${validation.errors.map((e) => e.message).join(', ')}`
    )
  }

  // Get agent
  const agent = options.agent
  if (!agent) {
    throw new Error(
      `No agent provided. Either pass an agent in options or load one from the eval definition.`
    )
  }

  // Filter cases if needed
  let cases = evalDef.cases
  if (options.filter && options.filter.length > 0) {
    cases = cases.filter((c) => options.filter!.includes(c.id))
  }
  if (options.tags && options.tags.length > 0) {
    cases = cases.filter((c) =>
      c.tags?.some((t) => options.tags!.includes(t))
    )
  }

  // Calculate total runs
  const runs = options.runs ?? 1
  const parallel = options.parallel ?? 1

  // Create run tasks
  const tasks: Array<{ caseId: string; runIndex: number }> = []
  for (const testCase of cases) {
    for (let run = 0; run < runs; run++) {
      tasks.push({ caseId: testCase.id, runIndex: run })
    }
  }

  // Execute runs
  const results: EvalCaseResult[] = []

  // Process in batches
  for (let i = 0; i < tasks.length; i += parallel) {
    // Check abort signal
    if (options.abortSignal?.aborted) {
      break
    }

    const batch = tasks.slice(i, i + parallel)

    const batchResults = await Promise.all(
      batch.map(async ({ caseId, runIndex }) => {
        const testCase = cases.find((c) => c.id === caseId)!
        return executeCase(testCase, runIndex, agent, options)
      })
    )

    results.push(...batchResults)

    // Call onCaseComplete for each result
    if (options.onCaseComplete) {
      for (const result of batchResults) {
        options.onCaseComplete(result)
      }
    }
  }

  // Calculate metrics
  const metrics = collectMetrics(results, evalDef.metrics)

  // Create summary
  const summary = createSummary(results)

  return {
    evalName: evalDef.name,
    agentName: agent.name,
    timestamp: new Date(),
    cases: results,
    summary,
    metrics,
    duration: Date.now() - startTime,
  }
}

/**
 * Execute a single test case
 */
async function executeCase(
  testCase: { id: string; input: string; assertions: any[]; timeout?: number },
  runIndex: number,
  agent: Agent,
  options: RunEvalOptions
): Promise<EvalCaseResult> {
  const startTime = Date.now()
  const toolCalls: RecordedToolCall[] = []

  try {
    // Create timeout promise if needed
    const timeout = testCase.timeout ?? 120000 // Default 2 minutes

    // Execute agent
    const result = await Promise.race([
      agent.run({
        task: testCase.input,
        onToolCall: (name, input) => {
          // Record start time
          const callStart = Date.now()
          toolCalls.push({
            name,
            input,
            output: undefined as unknown,
            duration: 0,
          })
        },
        onToolResult: (name, output) => {
          // Find and update the last matching tool call
          const lastCall = [...toolCalls]
            .reverse()
            .find((tc) => tc.name === name && tc.output === undefined)
          if (lastCall) {
            lastCall.output = output
            lastCall.duration = Date.now() - startTime
          }
        },
      }),
      createTimeoutPromise(timeout),
    ])

    // Run assertions
    const caseResult: EvalCaseResult = {
      caseId: testCase.id,
      runIndex,
      passed: false,
      assertions: [],
      output: result.content,
      toolCalls,
      tokens: result.tokens,
      duration: Date.now() - startTime,
    }

    // Evaluate assertions
    const assertionResults = runAssertions(testCase.assertions, caseResult)
    caseResult.assertions = assertionResults
    caseResult.passed = assertionResults.every((a) => a.passed)

    return caseResult
  } catch (error) {
    return {
      caseId: testCase.id,
      runIndex,
      passed: false,
      assertions: [],
      output: '',
      toolCalls,
      tokens: { input: 0, output: 0, total: 0 },
      duration: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

/**
 * Create a timeout promise
 */
function createTimeoutPromise(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Evaluation timed out after ${ms}ms`))
    }, ms)
  })
}

/**
 * Save evaluation results to a file
 */
export async function saveEvalResults(
  result: EvalResult,
  directory: string
): Promise<string> {
  const { promises: fs } = await import('fs')
  const path = await import('path')

  // Create directory if needed
  await fs.mkdir(directory, { recursive: true })

  // Generate filename
  const timestamp = result.timestamp.toISOString().replace(/[:.]/g, '-')
  const filename = `${result.evalName}-${timestamp}.json`
  const filepath = path.join(directory, filename)

  // Write results
  await fs.writeFile(filepath, JSON.stringify(result, null, 2))

  return filepath
}

/**
 * Load evaluation results from a file
 */
export async function loadEvalResults(filepath: string): Promise<EvalResult> {
  const { promises: fs } = await import('fs')
  const content = await fs.readFile(filepath, 'utf-8')
  const parsed = JSON.parse(content)

  // Convert timestamp string to Date
  parsed.timestamp = new Date(parsed.timestamp)

  return parsed as EvalResult
}

/**
 * Compare two evaluation results
 */
export function compareEvalResults(
  baseline: EvalResult,
  current: EvalResult
): {
  accuracyDelta: number
  latencyDelta: number
  tokensDelta: number
  improved: boolean
} {
  const accuracyDelta = current.metrics.accuracy - baseline.metrics.accuracy
  const latencyDelta = current.metrics.avgLatency - baseline.metrics.avgLatency
  const tokensDelta = current.metrics.avgTokens - baseline.metrics.avgTokens

  // Improved if accuracy is higher or same with lower latency
  const improved =
    accuracyDelta > 0 ||
    (accuracyDelta === 0 && latencyDelta < 0)

  return {
    accuracyDelta,
    latencyDelta,
    tokensDelta,
    improved,
  }
}

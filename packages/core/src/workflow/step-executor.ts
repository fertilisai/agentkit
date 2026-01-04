import type {
  WorkflowStep,
  WorkflowContext,
  StepResult,
  ExecuteWorkflowOptions,
  StepStatus,
  ParallelAggregate,
} from './types.js'
import {
  evaluateTemplate,
  evaluateCondition,
  hasTemplateExpressions,
} from './condition-evaluator.js'
import { addStepResult, isAborted, cloneContext } from './workflow-context.js'

/**
 * Execute a single workflow step
 */
export async function executeStep(
  step: WorkflowStep,
  context: WorkflowContext,
  options: ExecuteWorkflowOptions
): Promise<StepResult> {
  const startTime = Date.now()
  let retryCount = 0
  const maxRetries = step.retries ?? 0

  // Check abort signal
  if (isAborted(context)) {
    return createStepResult(step.id, 'skipped', null, startTime, 0, 'Aborted')
  }

  // Check condition
  if (step.condition) {
    const shouldRun = evaluateCondition(step.condition, context)
    if (!shouldRun) {
      return createStepResult(
        step.id,
        'skipped',
        null,
        startTime,
        0,
        'Condition not met'
      )
    }
  }

  // Check gate
  if (step.gate) {
    const gateResult = await evaluateGate(step, context, options)
    if (gateResult) {
      return gateResult
    }
  }

  // Execute with retries
  while (retryCount <= maxRetries) {
    try {
      const output = await executeStepCore(step, context, options)
      const result = createStepResult(
        step.id,
        'success',
        output,
        startTime,
        retryCount
      )
      addStepResult(context, step.id, result)
      return result
    } catch (error) {
      retryCount++

      if (retryCount > maxRetries) {
        const errorMessage =
          error instanceof Error ? error.message : String(error)
        const result = createStepResult(
          step.id,
          'failed',
          null,
          startTime,
          retryCount - 1,
          errorMessage
        )
        addStepResult(context, step.id, result)
        return result
      }

      // Wait before retry (exponential backoff)
      await delay(Math.pow(2, retryCount - 1) * 1000)
    }
  }

  // Should never reach here
  return createStepResult(step.id, 'failed', null, startTime, retryCount)
}

/**
 * Core step execution logic
 */
async function executeStepCore(
  step: WorkflowStep,
  context: WorkflowContext,
  options: ExecuteWorkflowOptions
): Promise<unknown> {
  // Check for timeout
  const timeoutMs = step.timeout
  if (timeoutMs) {
    return Promise.race([
      executeStepInternal(step, context, options),
      createTimeoutPromise(timeoutMs),
    ])
  }

  return executeStepInternal(step, context, options)
}

/**
 * Internal step execution
 */
async function executeStepInternal(
  step: WorkflowStep,
  context: WorkflowContext,
  options: ExecuteWorkflowOptions
): Promise<unknown> {
  // Handle parallel steps
  if (step.parallel && step.parallel.length > 0) {
    return executeParallelSteps(step, context, options)
  }

  // Handle tool execution
  if (step.tool) {
    return executeToolStep(step, context, options)
  }

  // Handle agent-based execution
  if (step.agent || step.prompt) {
    return executeAgentStep(step, context, options)
  }

  throw new Error(`Step ${step.id} has no executable action`)
}

/**
 * Execute a tool-based step
 */
async function executeToolStep(
  step: WorkflowStep,
  context: WorkflowContext,
  options: ExecuteWorkflowOptions
): Promise<unknown> {
  const toolName = step.tool!

  // Find the tool
  const tool = options.tools?.[toolName] ?? options.toolkit?.tools[toolName]
  if (!tool) {
    throw new Error(`Tool not found: ${toolName}`)
  }

  // Resolve arguments
  const args = resolveStepArgs(step, context)

  // Execute the tool
  const result = await tool.execute(args)
  return result
}

/**
 * Execute an agent-based step
 */
async function executeAgentStep(
  step: WorkflowStep,
  context: WorkflowContext,
  options: ExecuteWorkflowOptions
): Promise<unknown> {
  // Get the agent
  const agent = step.agent
    ? options.agents?.[step.agent]
    : undefined

  // Resolve the prompt
  const prompt = step.prompt
    ? (evaluateTemplate(step.prompt, context) as string)
    : ''

  if (!prompt) {
    throw new Error(`Step ${step.id} has no prompt`)
  }

  // If we have a specific agent, use it
  if (agent) {
    const result = await agent.run({ task: prompt })
    return result.content
  }

  // Otherwise, use the adapter directly
  if (!options.adapter) {
    throw new Error('No adapter available for agent step')
  }

  const response = await options.adapter.complete({
    messages: [{ role: 'user', content: prompt }],
  })

  return response.content
}

/**
 * Execute parallel steps
 */
async function executeParallelSteps(
  step: WorkflowStep,
  context: WorkflowContext,
  options: ExecuteWorkflowOptions
): Promise<unknown> {
  const subSteps = step.parallel!
  const aggregate = step.aggregate ?? 'all'
  const maxConcurrency = step.maxConcurrency ?? subSteps.length

  const results: StepResult[] = []
  const pending = [...subSteps]

  // Process in batches based on maxConcurrency
  while (pending.length > 0) {
    const batch = pending.splice(0, maxConcurrency)

    const batchResults = await Promise.all(
      batch.map(async (subStep) => {
        // Clone context for isolation
        const subContext = cloneContext(context)
        return executeStep(subStep, subContext, options)
      })
    )

    results.push(...batchResults)

    // Check early exit conditions
    if (aggregate === 'first') {
      const firstSuccess = results.find((r) => r.status === 'success')
      if (firstSuccess) {
        return firstSuccess.output
      }
    }

    if (aggregate === 'any') {
      const anySuccess = results.find((r) => r.status === 'success')
      if (anySuccess) {
        return anySuccess.output
      }
    }
  }

  // Aggregate results
  return aggregateResults(results, aggregate)
}

/**
 * Aggregate parallel results
 */
function aggregateResults(
  results: StepResult[],
  aggregate: ParallelAggregate
): unknown {
  switch (aggregate) {
    case 'all':
      return results.map((r) => r.output)

    case 'any':
      const anySuccess = results.find((r) => r.status === 'success')
      return anySuccess?.output ?? null

    case 'first':
      const firstSuccess = results.find((r) => r.status === 'success')
      return firstSuccess?.output ?? null

    case 'majority':
      // Group by output value and find the most common
      const counts = new Map<string, { count: number; output: unknown }>()
      for (const result of results) {
        if (result.status === 'success') {
          const key = JSON.stringify(result.output)
          const existing = counts.get(key)
          if (existing) {
            existing.count++
          } else {
            counts.set(key, { count: 1, output: result.output })
          }
        }
      }

      let maxCount = 0
      let majorityOutput: unknown = null
      for (const { count, output } of counts.values()) {
        if (count > maxCount) {
          maxCount = count
          majorityOutput = output
        }
      }
      return majorityOutput

    default:
      return results.map((r) => r.output)
  }
}

/**
 * Evaluate a gate condition and handle failure
 */
async function evaluateGate(
  step: WorkflowStep,
  context: WorkflowContext,
  options: ExecuteWorkflowOptions
): Promise<StepResult | null> {
  const gate = step.gate!
  const conditionMet = evaluateCondition(gate.condition, context)

  if (conditionMet) {
    return null // Gate passed, continue with step
  }

  const startTime = Date.now()

  switch (gate.onFail) {
    case 'skip':
      return createStepResult(
        step.id,
        'skipped',
        null,
        startTime,
        0,
        'Gate condition not met'
      )

    case 'abort':
      return createStepResult(
        step.id,
        'failed',
        null,
        startTime,
        0,
        'Gate condition not met - aborting'
      )

    case 'retry':
      // Gate retry is handled differently - we return null to proceed
      // The retry logic in executeStep will handle actual retries
      return null

    case 'fallback':
      if (gate.fallbackStep) {
        // Find and execute the fallback step
        // This would need access to the full workflow definition
        // For now, return skipped
        return createStepResult(
          step.id,
          'skipped',
          null,
          startTime,
          0,
          `Gate condition not met - fallback to ${gate.fallbackStep}`
        )
      }
      return createStepResult(
        step.id,
        'skipped',
        null,
        startTime,
        0,
        'Gate condition not met - no fallback defined'
      )

    default:
      return null
  }
}

/**
 * Resolve step arguments by evaluating templates
 */
function resolveStepArgs(
  step: WorkflowStep,
  context: WorkflowContext
): Record<string, unknown> {
  const args: Record<string, unknown> = {}

  // Start with static args
  if (step.args) {
    for (const [key, value] of Object.entries(step.args)) {
      if (typeof value === 'string' && hasTemplateExpressions(value)) {
        args[key] = evaluateTemplate(value, context)
      } else {
        args[key] = value
      }
    }
  }

  // Overlay inputs
  if (step.inputs) {
    for (const [key, template] of Object.entries(step.inputs)) {
      args[key] = evaluateTemplate(template, context)
    }
  }

  return args
}

/**
 * Create a step result
 */
function createStepResult(
  stepId: string,
  status: StepStatus,
  output: unknown,
  startTime: number,
  retryCount: number,
  error?: string
): StepResult {
  return {
    stepId,
    status,
    output,
    duration: Date.now() - startTime,
    retryCount,
    error,
  }
}

/**
 * Create a timeout promise
 */
function createTimeoutPromise(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Step timed out after ${ms}ms`))
    }, ms)
  })
}

/**
 * Delay utility
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

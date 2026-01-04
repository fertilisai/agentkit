import type {
  OrchestrateConfig,
  OrchestrateResult,
  Subtask,
  RouteHandler,
} from './types.js'
import type { ModelAdapter } from '../adapters/types.js'
import { createUserMessage } from '../adapters/adapter-wrapper.js'

/**
 * Orchestrator-workers pattern for dynamic task decomposition
 *
 * @example
 * ```typescript
 * const codeAgent = orchestrate({
 *   planner: 'Break down this coding task into subtasks',
 *   workers: {
 *     edit: fileEditWorker,
 *     test: testRunnerWorker,
 *     review: codeReviewWorker
 *   },
 *   synthesizer: 'Combine worker results into final output'
 * })
 *
 * const result = await codeAgent.run('Add a new feature', adapter)
 * ```
 */
export function orchestrate(config: OrchestrateConfig): {
  run: (task: string, adapter?: ModelAdapter) => Promise<OrchestrateResult>
  plan: (task: string, adapter: ModelAdapter) => Promise<Subtask[]>
} {
  const { planner, workers, synthesizer, maxDepth = 3 } = config

  /**
   * Plan task decomposition
   */
  async function plan(task: string, adapter: ModelAdapter): Promise<Subtask[]> {
    const workerNames = Object.keys(workers)

    const prompt = `${planner}

Available workers: ${workerNames.join(', ')}

Task: ${task}

Respond with a JSON array of subtasks. Each subtask should have:
- id: unique string identifier
- worker: one of the available workers
- task: description of what this worker should do
- dependencies: array of subtask IDs that must complete first (optional)

Example:
[
  {"id": "1", "worker": "edit", "task": "Create the new file", "dependencies": []},
  {"id": "2", "worker": "test", "task": "Run tests", "dependencies": ["1"]}
]

Output only the JSON array, nothing else.`

    const response = await adapter.complete({
      messages: [createUserMessage(prompt)],
    })

    try {
      const parsed = JSON.parse(response.content) as Subtask[]
      return parsed.filter(
        (st) => st.id && st.worker && st.task && workerNames.includes(st.worker)
      )
    } catch {
      // If JSON parsing fails, return a single task
      return [
        {
          id: '1',
          worker: workerNames[0]!,
          task,
          dependencies: [],
        },
      ]
    }
  }

  /**
   * Execute subtasks in dependency order
   */
  async function executeSubtasks(
    subtasks: Subtask[]
  ): Promise<Map<string, unknown>> {
    const results = new Map<string, unknown>()
    const completed = new Set<string>()
    const pending = [...subtasks]

    while (pending.length > 0) {
      // Find tasks whose dependencies are satisfied
      const ready = pending.filter((st) =>
        (st.dependencies ?? []).every((dep) => completed.has(dep))
      )

      if (ready.length === 0 && pending.length > 0) {
        throw new Error('Circular dependency detected in subtasks')
      }

      // Execute ready tasks in parallel
      await Promise.all(
        ready.map(async (subtask) => {
          const worker = workers[subtask.worker]
          if (!worker) {
            throw new Error(`Unknown worker: ${subtask.worker}`)
          }

          // Include dependency results in task context
          const dependencyResults: Record<string, unknown> = {}
          for (const dep of subtask.dependencies ?? []) {
            dependencyResults[dep] = results.get(dep)
          }

          const input = {
            task: subtask.task,
            context: dependencyResults,
          }

          const result = await executeHandler(worker, input)
          results.set(subtask.id, result)
          completed.add(subtask.id)
        })
      )

      // Remove completed from pending
      for (const st of ready) {
        const index = pending.indexOf(st)
        if (index > -1) {
          pending.splice(index, 1)
        }
      }
    }

    return results
  }

  /**
   * Synthesize results
   */
  async function synthesize(
    subtasks: Subtask[],
    results: Map<string, unknown>,
    adapter: ModelAdapter
  ): Promise<unknown> {
    const resultSummary = subtasks.map((st) => ({
      id: st.id,
      worker: st.worker,
      task: st.task,
      result: results.get(st.id),
    }))

    const prompt = `${synthesizer}

Subtask results:
${JSON.stringify(resultSummary, null, 2)}

Provide a synthesized final output.`

    const response = await adapter.complete({
      messages: [createUserMessage(prompt)],
    })

    return response.content
  }

  /**
   * Run the full orchestration
   */
  async function run(
    task: string,
    adapter?: ModelAdapter
  ): Promise<OrchestrateResult> {
    const resolvedAdapter = adapter ?? config.adapter
    if (!resolvedAdapter) {
      throw new Error('No adapter provided for orchestrator')
    }

    // Plan
    const subtasks = await plan(task, resolvedAdapter)

    // Execute
    const results = await executeSubtasks(subtasks)

    // Synthesize
    const output = await synthesize(subtasks, results, resolvedAdapter)

    return {
      output,
      subtasks: subtasks.map((st) => ({
        id: st.id,
        worker: st.worker,
        task: st.task,
        result: results.get(st.id),
      })),
      plan: subtasks,
    }
  }

  return { run, plan }
}

/**
 * Execute a route handler
 */
async function executeHandler(
  handler: RouteHandler,
  input: unknown
): Promise<unknown> {
  if (typeof handler === 'function') {
    return handler(input)
  }
  return handler.handle(input)
}

/**
 * Simple orchestrator with predefined workflow
 */
export function staticOrchestrate(config: {
  steps: Array<{
    worker: string
    task: string
  }>
  workers: Record<string, RouteHandler>
}): {
  run: (input?: unknown) => Promise<unknown[]>
} {
  return {
    async run(input?: unknown): Promise<unknown[]> {
      const results: unknown[] = []
      let currentInput = input

      for (const step of config.steps) {
        const worker = config.workers[step.worker]
        if (!worker) {
          throw new Error(`Unknown worker: ${step.worker}`)
        }

        const result = await executeHandler(worker, {
          task: step.task,
          input: currentInput,
          previousResults: results,
        })

        results.push(result)
        currentInput = result
      }

      return results
    },
  }
}

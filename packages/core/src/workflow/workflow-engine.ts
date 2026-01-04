import type {
  WorkflowDefinition,
  WorkflowResult,
  WorkflowContext,
  WorkflowStatus,
  ExecuteWorkflowOptions,
  WorkflowRunner,
  WorkflowCheckpoint,
  StepResult,
} from './types.js'
import {
  createWorkflowContext,
  createCheckpoint,
  restoreFromCheckpoint,
  validateInputs,
  applyInputDefaults,
  isAborted,
} from './workflow-context.js'
import { executeStep } from './step-executor.js'
import { evaluateTemplate } from './condition-evaluator.js'

/**
 * Execute a workflow with the given options
 *
 * @example
 * ```typescript
 * const workflow = await loadWorkflow('.project/workflows/pipeline.yaml')
 * const result = await executeWorkflow(workflow, {
 *   inputs: { topic: 'AI Agents', style: 'technical' },
 *   adapter: anthropicAdapter,
 *   onStep: (step) => console.log(`Completed: ${step.stepId}`)
 * })
 * ```
 */
export async function executeWorkflow(
  workflow: WorkflowDefinition,
  options: ExecuteWorkflowOptions = {}
): Promise<WorkflowResult> {
  const startTime = Date.now()
  const startedAt = new Date()

  // Apply defaults and validate inputs
  const inputs = applyInputDefaults(workflow, options.inputs ?? {})
  const validation = validateInputs(workflow, inputs)

  if (!validation.valid) {
    return {
      workflowName: workflow.name,
      status: 'failed',
      steps: [],
      outputs: {},
      duration: Date.now() - startTime,
      startedAt,
      completedAt: new Date(),
      error: `Input validation failed: ${validation.errors.join(', ')}`,
    }
  }

  // Create execution context
  const context = createWorkflowContext(inputs, options.abortSignal)

  // Execute steps
  const stepResults: StepResult[] = []
  let status: WorkflowStatus = 'running'
  let error: string | undefined

  try {
    for (let i = 0; i < workflow.steps.length; i++) {
      const step = workflow.steps[i]!

      // Check for abort
      if (isAborted(context)) {
        status = 'aborted'
        break
      }

      // Execute step
      const result = await executeStep(step, context, options)
      stepResults.push(result)

      // Notify callback
      options.onStep?.(result)

      // Create checkpoint
      if (options.onCheckpoint) {
        const checkpoint = createCheckpoint(workflow.name, i, context)
        options.onCheckpoint(checkpoint)
      }

      // Handle step failure
      if (result.status === 'failed') {
        // Check if step has gate with abort action
        if (step.gate?.onFail === 'abort') {
          status = 'failed'
          error = result.error
          break
        }
      }
    }

    // If we completed all steps successfully
    if (status === 'running') {
      status = 'completed'
    }
  } catch (err) {
    status = 'failed'
    error = err instanceof Error ? err.message : String(err)
  }

  // Evaluate outputs
  const outputs = evaluateOutputs(workflow, context)

  return {
    workflowName: workflow.name,
    status,
    steps: stepResults,
    outputs,
    duration: Date.now() - startTime,
    startedAt,
    completedAt: new Date(),
    error,
  }
}

/**
 * Create a workflow runner for more control over execution
 *
 * @example
 * ```typescript
 * const runner = createWorkflowRunner(workflow, { adapter })
 * const result = await runner.run({ topic: 'AI' })
 *
 * // Or with pause/resume
 * runner.pause()
 * // ... later
 * await runner.resume()
 * ```
 */
export function createWorkflowRunner(
  workflow: WorkflowDefinition,
  options: Partial<ExecuteWorkflowOptions> = {}
): WorkflowRunner {
  let status: WorkflowStatus = 'idle'
  let currentStepIndex = 0
  let currentStep: StepResult | null = null
  let context: WorkflowContext | null = null
  let abortController: AbortController | null = null
  let pauseResolver: (() => void) | null = null
  let isPaused = false

  const run = async (
    inputs?: Record<string, unknown>
  ): Promise<WorkflowResult> => {
    if (status === 'running') {
      throw new Error('Workflow is already running')
    }

    const startTime = Date.now()
    const startedAt = new Date()

    // Reset state
    currentStepIndex = 0
    currentStep = null
    isPaused = false
    abortController = new AbortController()

    // Apply defaults and validate inputs
    const resolvedInputs = applyInputDefaults(
      workflow,
      inputs ?? options.inputs ?? {}
    )
    const validation = validateInputs(workflow, resolvedInputs)

    if (!validation.valid) {
      status = 'failed'
      return {
        workflowName: workflow.name,
        status: 'failed',
        steps: [],
        outputs: {},
        duration: Date.now() - startTime,
        startedAt,
        completedAt: new Date(),
        error: `Input validation failed: ${validation.errors.join(', ')}`,
      }
    }

    // Create context
    context = createWorkflowContext(resolvedInputs, abortController.signal)
    status = 'running'

    const stepResults: StepResult[] = []
    let error: string | undefined

    const resolvedOptions: ExecuteWorkflowOptions = {
      ...options,
      inputs: resolvedInputs,
      abortSignal: abortController.signal,
    }

    try {
      for (let i = currentStepIndex; i < workflow.steps.length; i++) {
        currentStepIndex = i
        const step = workflow.steps[i]!

        // Check for abort
        if (abortController.signal.aborted) {
          status = 'aborted'
          break
        }

        // Check for pause
        if (isPaused) {
          status = 'paused'
          await new Promise<void>((resolve) => {
            pauseResolver = resolve
          })
          status = 'running'
        }

        // Execute step
        const result = await executeStep(step, context, resolvedOptions)
        stepResults.push(result)
        currentStep = result

        // Notify callback
        options.onStep?.(result)

        // Create checkpoint
        if (options.onCheckpoint) {
          const checkpoint = createCheckpoint(workflow.name, i, context)
          options.onCheckpoint(checkpoint)
        }

        // Handle step failure
        if (result.status === 'failed' && step.gate?.onFail === 'abort') {
          status = 'failed'
          error = result.error
          break
        }
      }

      if (status === 'running') {
        status = 'completed'
      }
    } catch (err) {
      status = 'failed'
      error = err instanceof Error ? err.message : String(err)
    }

    const outputs = context ? evaluateOutputs(workflow, context) : {}

    return {
      workflowName: workflow.name,
      status,
      steps: stepResults,
      outputs,
      duration: Date.now() - startTime,
      startedAt,
      completedAt: new Date(),
      error,
    }
  }

  const pause = (): void => {
    if (status === 'running') {
      isPaused = true
    }
  }

  const resume = async (
    checkpoint?: WorkflowCheckpoint
  ): Promise<WorkflowResult> => {
    if (checkpoint) {
      // Restore from checkpoint
      context = restoreFromCheckpoint(
        checkpoint,
        abortController?.signal
      )
      currentStepIndex = checkpoint.currentStepIndex + 1
    }

    if (pauseResolver) {
      pauseResolver()
      pauseResolver = null
    }

    isPaused = false

    // If we were paused, the run promise will continue
    // Otherwise, we need to start a new run from the checkpoint
    if (status !== 'paused' && checkpoint) {
      return run(context?.inputs)
    }

    // Return a promise that resolves when the workflow completes
    return new Promise((resolve) => {
      const checkComplete = setInterval(() => {
        if (status === 'completed' || status === 'failed' || status === 'aborted') {
          clearInterval(checkComplete)
          resolve({
            workflowName: workflow.name,
            status,
            steps: [],
            outputs: {},
            duration: 0,
            startedAt: new Date(),
            completedAt: new Date(),
          })
        }
      }, 100)
    })
  }

  const cancel = (): void => {
    if (abortController) {
      abortController.abort()
    }
    status = 'aborted'
    if (pauseResolver) {
      pauseResolver()
      pauseResolver = null
    }
  }

  const getStatus = (): WorkflowStatus => status

  const getCurrentStep = (): StepResult | null => currentStep

  return {
    run,
    pause,
    resume,
    cancel,
    getStatus,
    getCurrentStep,
  }
}

/**
 * Evaluate output templates
 */
function evaluateOutputs(
  workflow: WorkflowDefinition,
  context: WorkflowContext
): Record<string, unknown> {
  const outputs: Record<string, unknown> = {}

  if (!workflow.outputs) {
    return outputs
  }

  for (const [name, template] of Object.entries(workflow.outputs)) {
    try {
      outputs[name] = evaluateTemplate(template, context)
    } catch {
      outputs[name] = undefined
    }
  }

  return outputs
}

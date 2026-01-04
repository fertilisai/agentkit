import { useState, useCallback, useRef, useMemo } from 'react'
import type {
  WorkflowDefinition,
  WorkflowResult,
  StepResult,
  WorkflowStep,
  WorkflowExecutionOptions,
} from '@agentkit/core/workflow'
import {
  executeWorkflow,
  createWorkflowRunner,
} from '@agentkit/core/workflow'

/**
 * Workflow status
 */
export type WorkflowStatus =
  | 'idle'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled'

/**
 * Options for useWorkflow hook
 */
export interface UseWorkflowOptions {
  /**
   * The workflow definition to execute
   */
  workflow: WorkflowDefinition

  /**
   * Auto-start the workflow on mount
   * @default false
   */
  autoStart?: boolean

  /**
   * Default inputs for the workflow
   */
  defaultInputs?: Record<string, unknown>

  /**
   * Callback when a step starts
   */
  onStepStart?: (step: WorkflowStep) => void

  /**
   * Callback when a step completes
   */
  onStepComplete?: (step: WorkflowStep, result: StepResult) => void

  /**
   * Callback when workflow completes
   */
  onComplete?: (result: WorkflowResult) => void

  /**
   * Callback when an error occurs
   */
  onError?: (error: Error) => void
}

/**
 * Return type for useWorkflow hook
 */
export interface UseWorkflowReturn {
  /**
   * Current workflow status
   */
  status: WorkflowStatus

  /**
   * Current step being executed
   */
  currentStep: StepResult | null

  /**
   * All completed step results
   */
  steps: StepResult[]

  /**
   * Progress percentage (0-100)
   */
  progress: number

  /**
   * Workflow outputs (available after completion)
   */
  outputs: Record<string, unknown> | undefined

  /**
   * Error if workflow failed
   */
  error: Error | undefined

  /**
   * Total duration in milliseconds
   */
  duration: number

  /**
   * Start or restart the workflow
   */
  start: (inputs?: Record<string, unknown>) => Promise<void>

  /**
   * Pause the workflow (if supported)
   */
  pause: () => void

  /**
   * Resume a paused workflow
   */
  resume: () => void

  /**
   * Cancel the workflow
   */
  cancel: () => void

  /**
   * Reset to initial state
   */
  reset: () => void
}

/**
 * Hook for executing workflows
 *
 * @example
 * ```tsx
 * function WorkflowRunner() {
 *   const {
 *     status,
 *     progress,
 *     currentStep,
 *     start,
 *     cancel
 *   } = useWorkflow({
 *     workflow: myWorkflow,
 *     onComplete: (result) => console.log('Done!', result)
 *   })
 *
 *   return (
 *     <div>
 *       <ProgressBar value={progress} />
 *       {currentStep && <StepIndicator step={currentStep} />}
 *       <button onClick={() => start({ name: 'World' })}>
 *         Start Workflow
 *       </button>
 *       {status === 'running' && (
 *         <button onClick={cancel}>Cancel</button>
 *       )}
 *     </div>
 *   )
 * }
 * ```
 */
export function useWorkflow(options: UseWorkflowOptions): UseWorkflowReturn {
  const {
    workflow,
    autoStart = false,
    defaultInputs = {},
    onStepStart,
    onStepComplete,
    onComplete,
    onError,
  } = options

  // State
  const [status, setStatus] = useState<WorkflowStatus>('idle')
  const [currentStep, setCurrentStep] = useState<StepResult | null>(null)
  const [steps, setSteps] = useState<StepResult[]>([])
  const [outputs, setOutputs] = useState<Record<string, unknown> | undefined>()
  const [error, setError] = useState<Error | undefined>()
  const [duration, setDuration] = useState(0)

  // Refs for abort handling
  const abortRef = useRef<AbortController | null>(null)
  const pausedRef = useRef(false)
  const resumeResolveRef = useRef<(() => void) | null>(null)

  // Calculate progress
  const progress = useMemo(() => {
    if (workflow.steps.length === 0) return 0
    return Math.round((steps.length / workflow.steps.length) * 100)
  }, [steps.length, workflow.steps.length])

  /**
   * Start the workflow
   */
  const start = useCallback(
    async (inputs?: Record<string, unknown>): Promise<void> => {
      // Reset state
      setStatus('running')
      setCurrentStep(null)
      setSteps([])
      setOutputs(undefined)
      setError(undefined)
      setDuration(0)
      pausedRef.current = false

      // Create abort controller
      abortRef.current = new AbortController()

      const startTime = Date.now()

      try {
        const result = await executeWorkflow(workflow, {
          inputs: { ...defaultInputs, ...inputs },
          abortSignal: abortRef.current.signal,
          onStepStart: (step) => {
            setCurrentStep({
              stepId: step.id,
              status: 'running',
              startTime: Date.now(),
              duration: 0,
            })
            onStepStart?.(step)
          },
          onStepComplete: async (step, stepResult) => {
            setCurrentStep(stepResult)
            setSteps((prev) => [...prev, stepResult])
            onStepComplete?.(step, stepResult)

            // Handle pause
            if (pausedRef.current) {
              setStatus('paused')
              await new Promise<void>((resolve) => {
                resumeResolveRef.current = resolve
              })
              setStatus('running')
            }
          },
        })

        const totalDuration = Date.now() - startTime
        setDuration(totalDuration)

        if (result.status === 'completed') {
          setStatus('completed')
          setOutputs(result.outputs)
          onComplete?.(result)
        } else if (result.status === 'cancelled') {
          setStatus('cancelled')
        } else {
          setStatus('failed')
          if (result.error) {
            const err = new Error(result.error)
            setError(err)
            onError?.(err)
          }
        }
      } catch (err) {
        const totalDuration = Date.now() - startTime
        setDuration(totalDuration)

        if (err instanceof Error && err.name === 'AbortError') {
          setStatus('cancelled')
        } else {
          setStatus('failed')
          const error = err instanceof Error ? err : new Error(String(err))
          setError(error)
          onError?.(error)
        }
      } finally {
        abortRef.current = null
        setCurrentStep(null)
      }
    },
    [workflow, defaultInputs, onStepStart, onStepComplete, onComplete, onError]
  )

  /**
   * Pause the workflow
   */
  const pause = useCallback(() => {
    if (status === 'running') {
      pausedRef.current = true
    }
  }, [status])

  /**
   * Resume a paused workflow
   */
  const resume = useCallback(() => {
    if (status === 'paused' && resumeResolveRef.current) {
      pausedRef.current = false
      resumeResolveRef.current()
      resumeResolveRef.current = null
    }
  }, [status])

  /**
   * Cancel the workflow
   */
  const cancel = useCallback(() => {
    abortRef.current?.abort()
    resumeResolveRef.current?.()
    resumeResolveRef.current = null
    setStatus('cancelled')
  }, [])

  /**
   * Reset to initial state
   */
  const reset = useCallback(() => {
    cancel()
    setStatus('idle')
    setCurrentStep(null)
    setSteps([])
    setOutputs(undefined)
    setError(undefined)
    setDuration(0)
    pausedRef.current = false
  }, [cancel])

  // Auto-start if configured
  const autoStartRef = useRef(false)
  if (autoStart && !autoStartRef.current && status === 'idle') {
    autoStartRef.current = true
    // Schedule start for next tick to avoid issues with initial render
    setTimeout(() => start(defaultInputs), 0)
  }

  return {
    status,
    currentStep,
    steps,
    progress,
    outputs,
    error,
    duration,
    start,
    pause,
    resume,
    cancel,
    reset,
  }
}

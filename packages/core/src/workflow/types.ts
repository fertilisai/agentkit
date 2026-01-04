import type { ModelAdapter } from '../adapters/types.js'
import type { Agent } from '../agent/types.js'
import type { Tool, Toolkit } from '../tools/types.js'

/**
 * Workflow trigger configuration
 */
export interface WorkflowTrigger {
  /**
   * Command name to trigger this workflow
   */
  command?: string

  /**
   * Cron schedule expression
   */
  schedule?: string

  /**
   * Event name to trigger on
   */
  event?: string
}

/**
 * Workflow input schema definition
 */
export interface WorkflowInput {
  /**
   * Input type
   */
  type: 'string' | 'number' | 'boolean' | 'enum' | 'object' | 'array'

  /**
   * Whether this input is required
   */
  required?: boolean

  /**
   * Default value if not provided
   */
  default?: unknown

  /**
   * Valid values for enum type
   */
  values?: string[]

  /**
   * Description of this input
   */
  description?: string
}

/**
 * Gate condition for step execution
 */
export interface WorkflowGate {
  /**
   * Condition expression (template syntax: "{{notes.length > 100}}")
   */
  condition: string

  /**
   * Action when gate fails
   */
  onFail: 'skip' | 'retry' | 'abort' | 'fallback'

  /**
   * Maximum retries when onFail is 'retry'
   */
  maxRetries?: number

  /**
   * Step ID to jump to when onFail is 'fallback'
   */
  fallbackStep?: string
}

/**
 * Parallel step execution mode
 */
export type ParallelAggregate = 'all' | 'any' | 'first' | 'majority'

/**
 * A single workflow step
 */
export interface WorkflowStep {
  /**
   * Unique step identifier
   */
  id: string

  /**
   * Agent name to use for this step
   */
  agent?: string

  /**
   * Prompt to send to the agent
   */
  prompt?: string

  /**
   * Tool name to execute directly
   */
  tool?: string

  /**
   * Arguments for tool execution (template expressions supported)
   */
  args?: Record<string, unknown>

  /**
   * Input mappings from previous steps (template expressions)
   */
  inputs?: Record<string, string>

  /**
   * Output variable names to extract
   */
  outputs?: string[]

  /**
   * Gate condition for this step
   */
  gate?: WorkflowGate

  /**
   * Condition for conditional execution (template expression)
   */
  condition?: string

  /**
   * Parallel sub-steps to execute
   */
  parallel?: WorkflowStep[]

  /**
   * Aggregation mode for parallel steps
   */
  aggregate?: ParallelAggregate

  /**
   * Maximum concurrency for parallel steps
   */
  maxConcurrency?: number

  /**
   * Timeout in milliseconds
   */
  timeout?: number

  /**
   * Number of retries on failure
   */
  retries?: number
}

/**
 * Complete workflow definition
 */
export interface WorkflowDefinition {
  /**
   * Workflow name
   */
  name: string

  /**
   * Workflow description
   */
  description?: string

  /**
   * Version string
   */
  version?: string

  /**
   * Trigger configurations
   */
  triggers?: WorkflowTrigger[]

  /**
   * Input definitions
   */
  inputs?: Record<string, WorkflowInput>

  /**
   * Workflow steps
   */
  steps: WorkflowStep[]

  /**
   * Output mappings (template expressions)
   */
  outputs?: Record<string, string>
}

/**
 * Workflow execution status
 */
export type WorkflowStatus =
  | 'idle'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'aborted'

/**
 * Step execution status
 */
export type StepStatus =
  | 'pending'
  | 'running'
  | 'success'
  | 'skipped'
  | 'failed'
  | 'retried'

/**
 * Result of a single step execution
 */
export interface StepResult {
  /**
   * Step ID
   */
  stepId: string

  /**
   * Execution status
   */
  status: StepStatus

  /**
   * Step output
   */
  output: unknown

  /**
   * Execution duration in milliseconds
   */
  duration: number

  /**
   * Number of retries performed
   */
  retryCount: number

  /**
   * Error message if failed
   */
  error?: string

  /**
   * Parallel sub-results (if this was a parallel step)
   */
  parallelResults?: StepResult[]
}

/**
 * Workflow execution result
 */
export interface WorkflowResult {
  /**
   * Workflow name
   */
  workflowName: string

  /**
   * Final status
   */
  status: WorkflowStatus

  /**
   * Results for each step
   */
  steps: StepResult[]

  /**
   * Final outputs
   */
  outputs: Record<string, unknown>

  /**
   * Total duration in milliseconds
   */
  duration: number

  /**
   * Start timestamp
   */
  startedAt: Date

  /**
   * Completion timestamp
   */
  completedAt: Date

  /**
   * Error message if failed
   */
  error?: string
}

/**
 * Runtime context for workflow execution
 */
export interface WorkflowContext {
  /**
   * Input values
   */
  inputs: Record<string, unknown>

  /**
   * Results from completed steps (keyed by step ID)
   */
  stepResults: Map<string, StepResult>

  /**
   * Variables available for template evaluation
   */
  variables: Record<string, unknown>

  /**
   * Abort signal for cancellation
   */
  abortSignal?: AbortSignal
}

/**
 * Checkpoint for workflow resume capability
 */
export interface WorkflowCheckpoint {
  /**
   * Workflow name
   */
  workflowName: string

  /**
   * Current step index
   */
  currentStepIndex: number

  /**
   * Serialized context
   */
  context: {
    inputs: Record<string, unknown>
    stepResults: Array<[string, StepResult]>
    variables: Record<string, unknown>
  }

  /**
   * Checkpoint timestamp
   */
  timestamp: Date
}

/**
 * Options for workflow execution
 */
export interface ExecuteWorkflowOptions {
  /**
   * Input values for the workflow
   */
  inputs?: Record<string, unknown>

  /**
   * Model adapter for agent-based steps
   */
  adapter?: ModelAdapter

  /**
   * Named agents available for steps
   */
  agents?: Record<string, Agent>

  /**
   * Named tools available for steps
   */
  tools?: Record<string, Tool>

  /**
   * Toolkit containing tools
   */
  toolkit?: Toolkit

  /**
   * Callback for each step completion
   */
  onStep?: (step: StepResult) => void

  /**
   * Callback for checkpoints
   */
  onCheckpoint?: (checkpoint: WorkflowCheckpoint) => void

  /**
   * Abort signal for cancellation
   */
  abortSignal?: AbortSignal
}

/**
 * Workflow runner interface
 */
export interface WorkflowRunner {
  /**
   * Execute the workflow
   */
  run(inputs?: Record<string, unknown>): Promise<WorkflowResult>

  /**
   * Pause execution
   */
  pause(): void

  /**
   * Resume from pause or checkpoint
   */
  resume(checkpoint?: WorkflowCheckpoint): Promise<WorkflowResult>

  /**
   * Cancel execution
   */
  cancel(): void

  /**
   * Get current status
   */
  getStatus(): WorkflowStatus

  /**
   * Get current step
   */
  getCurrentStep(): StepResult | null
}

/**
 * Validation result for workflow definitions
 */
export interface WorkflowValidationResult {
  /**
   * Whether validation passed
   */
  valid: boolean

  /**
   * Validation errors
   */
  errors: WorkflowValidationError[]

  /**
   * Validation warnings
   */
  warnings: WorkflowValidationWarning[]
}

/**
 * Validation error
 */
export interface WorkflowValidationError {
  /**
   * Error code
   */
  code: string

  /**
   * Error message
   */
  message: string

  /**
   * Path to the problematic element
   */
  path?: string
}

/**
 * Validation warning
 */
export interface WorkflowValidationWarning {
  /**
   * Warning code
   */
  code: string

  /**
   * Warning message
   */
  message: string

  /**
   * Path to the element
   */
  path?: string
}

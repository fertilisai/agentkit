import type { Agent } from '../agent/types.js'

/**
 * Assertion types for evaluations
 */
export type AssertionType =
  | 'contains'
  | 'not-contains'
  | 'pattern'
  | 'no-pattern'
  | 'equals'
  | 'not-equals'
  | 'json-schema'
  | 'custom'

/**
 * Target for assertion checks
 */
export type AssertionTarget = 'output' | 'toolCalls' | 'tokens'

/**
 * Single assertion definition
 */
export interface Assertion {
  /**
   * Type of assertion
   */
  type: AssertionType

  /**
   * Target to check
   * @default 'output'
   */
  target?: AssertionTarget

  /**
   * Value to check for (for contains, equals, pattern assertions)
   */
  value?: string

  /**
   * JSON schema for json-schema assertion
   */
  schema?: object

  /**
   * Custom assertion function
   */
  fn?: (result: EvalCaseResult) => boolean

  /**
   * Description of what this assertion checks
   */
  description?: string
}

/**
 * Fixture file configuration for test setup
 */
export interface EvalFixture {
  /**
   * Source file path
   */
  source: string

  /**
   * Destination path for the fixture
   */
  dest: string
}

/**
 * Single evaluation case
 */
export interface EvalCase {
  /**
   * Unique case identifier
   */
  id: string

  /**
   * Input prompt/task for the agent
   */
  input: string

  /**
   * Description of the test case
   */
  description?: string

  /**
   * Fixtures to set up before running
   */
  fixtures?: EvalFixture[]

  /**
   * Assertions to check
   */
  assertions: Assertion[]

  /**
   * Timeout in milliseconds
   */
  timeout?: number

  /**
   * Expected output (for reference, not used for assertion)
   */
  expectedOutput?: string

  /**
   * Tags for filtering
   */
  tags?: string[]
}

/**
 * Metric types to collect
 */
export type MetricType =
  | 'accuracy'
  | 'latency'
  | 'tokenUsage'
  | 'toolCalls'
  | 'cost'

/**
 * Complete evaluation definition
 */
export interface EvalDefinition {
  /**
   * Evaluation name
   */
  name: string

  /**
   * Agent name or path to use
   */
  agent: string

  /**
   * Description of the evaluation
   */
  description?: string

  /**
   * Test cases
   */
  cases: EvalCase[]

  /**
   * Metrics to collect
   */
  metrics: MetricType[]

  /**
   * Commands to run before evaluation
   */
  setup?: string[]

  /**
   * Commands to run after evaluation
   */
  teardown?: string[]

  /**
   * Version of the eval definition
   */
  version?: string
}

/**
 * Result of a single assertion
 */
export interface AssertionResult {
  /**
   * The assertion that was checked
   */
  assertion: Assertion

  /**
   * Whether the assertion passed
   */
  passed: boolean

  /**
   * Description of the result
   */
  message?: string

  /**
   * Actual value found
   */
  actual?: unknown

  /**
   * Expected value
   */
  expected?: unknown
}

/**
 * Tool call recorded during evaluation
 */
export interface RecordedToolCall {
  /**
   * Tool name
   */
  name: string

  /**
   * Input arguments
   */
  input: unknown

  /**
   * Output result
   */
  output: unknown

  /**
   * Duration in milliseconds
   */
  duration: number
}

/**
 * Result of a single case execution
 */
export interface EvalCaseResult {
  /**
   * Case ID
   */
  caseId: string

  /**
   * Run index (for multiple runs)
   */
  runIndex: number

  /**
   * Whether all assertions passed
   */
  passed: boolean

  /**
   * Individual assertion results
   */
  assertions: AssertionResult[]

  /**
   * Agent output
   */
  output: string

  /**
   * Tool calls made during execution
   */
  toolCalls: RecordedToolCall[]

  /**
   * Token usage
   */
  tokens: {
    input: number
    output: number
    total: number
  }

  /**
   * Execution duration in milliseconds
   */
  duration: number

  /**
   * Error if execution failed
   */
  error?: string
}

/**
 * Aggregated metrics
 */
export interface EvalMetrics {
  /**
   * Accuracy (passed / total)
   */
  accuracy: number

  /**
   * Average latency in milliseconds
   */
  avgLatency: number

  /**
   * Total latency in milliseconds
   */
  totalLatency: number

  /**
   * Average tokens per case
   */
  avgTokens: number

  /**
   * Total tokens used
   */
  totalTokens: number

  /**
   * Average tool calls per case
   */
  avgToolCalls: number

  /**
   * Total tool calls
   */
  totalToolCalls: number

  /**
   * Estimated cost (if available)
   */
  estimatedCost?: number
}

/**
 * Complete evaluation result
 */
export interface EvalResult {
  /**
   * Evaluation name
   */
  evalName: string

  /**
   * Agent name
   */
  agentName: string

  /**
   * Timestamp of evaluation
   */
  timestamp: Date

  /**
   * All case results
   */
  cases: EvalCaseResult[]

  /**
   * Summary statistics
   */
  summary: {
    total: number
    passed: number
    failed: number
    accuracy: number
  }

  /**
   * Collected metrics
   */
  metrics: EvalMetrics

  /**
   * Total duration in milliseconds
   */
  duration: number
}

/**
 * Options for running evaluations
 */
export interface RunEvalOptions {
  /**
   * Number of times to run each case
   * @default 1
   */
  runs?: number

  /**
   * Number of concurrent evaluations
   * @default 1
   */
  parallel?: number

  /**
   * Save results to disk
   * @default false
   */
  saveResults?: boolean

  /**
   * Directory to save results
   */
  resultsDir?: string

  /**
   * Enable verbose logging
   * @default false
   */
  verbose?: boolean

  /**
   * Run only specific case IDs
   */
  filter?: string[]

  /**
   * Filter by tags
   */
  tags?: string[]

  /**
   * Agent instance to use (overrides agent from eval definition)
   */
  agent?: Agent

  /**
   * Callback for each case completion
   */
  onCaseComplete?: (result: EvalCaseResult) => void

  /**
   * Abort signal for cancellation
   */
  abortSignal?: AbortSignal
}

/**
 * Validation result for eval definitions
 */
export interface EvalValidationResult {
  /**
   * Whether validation passed
   */
  valid: boolean

  /**
   * Validation errors
   */
  errors: EvalValidationError[]

  /**
   * Validation warnings
   */
  warnings: string[]
}

/**
 * Validation error
 */
export interface EvalValidationError {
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

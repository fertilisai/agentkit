/**
 * Evaluation Framework Module
 *
 * End-to-end evaluation framework for testing agent performance
 * with assertions, metrics collection, and result comparison.
 *
 * @example
 * ```typescript
 * import { runEval, loadEval } from '@agentkit/core/eval'
 *
 * const result = await runEval('.project/evals/code-agent.yaml', {
 *   agent: myAgent,
 *   runs: 3,
 *   parallel: 2,
 *   onCaseComplete: (caseResult) => {
 *     console.log(`${caseResult.caseId}: ${caseResult.passed ? 'PASS' : 'FAIL'}`)
 *   }
 * })
 *
 * console.log(`Accuracy: ${result.summary.accuracy * 100}%`)
 * console.log(`Avg Latency: ${result.metrics.avgLatency}ms`)
 * ```
 *
 * @packageDocumentation
 */

// Types
export type {
  AssertionType,
  AssertionTarget,
  Assertion,
  EvalFixture,
  EvalCase,
  MetricType,
  EvalDefinition,
  AssertionResult,
  RecordedToolCall,
  EvalCaseResult,
  EvalMetrics,
  EvalResult,
  RunEvalOptions,
  EvalValidationResult,
  EvalValidationError,
} from './types.js'

// Parser
export {
  parseEvalYaml,
  loadEval,
  validateEvalDefinition,
} from './eval-parser.js'

// Runner
export {
  runEval,
  runEvalDefinition,
  saveEvalResults,
  loadEvalResults,
  compareEvalResults,
} from './eval-runner.js'

// Assertions
export {
  runAssertion,
  runAssertions,
  createAssertion,
  assertions,
} from './assertions.js'

// Metrics
export {
  collectMetrics,
  calculateAccuracy,
  calculateLatencyStats,
  calculateTokenStats,
  calculateToolCallStats,
  formatMetrics,
  createSummary,
} from './metrics.js'

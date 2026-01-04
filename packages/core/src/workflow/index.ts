/**
 * Workflow Engine Module
 *
 * YAML workflow definitions and execution engine for orchestrating
 * multi-step agent tasks with conditions, gates, and parallel execution.
 *
 * @example
 * ```typescript
 * import { loadWorkflow, executeWorkflow } from '@agentkit/core/workflow'
 *
 * const workflow = await loadWorkflow('.project/workflows/pipeline.yaml')
 * const result = await executeWorkflow(workflow, {
 *   inputs: { topic: 'AI Agents', style: 'technical' },
 *   adapter: anthropicAdapter,
 *   onStep: (step) => console.log(`Completed: ${step.stepId}`)
 * })
 * ```
 *
 * @packageDocumentation
 */

// Types
export type {
  WorkflowDefinition,
  WorkflowStep,
  WorkflowTrigger,
  WorkflowInput,
  WorkflowGate,
  WorkflowStatus,
  StepStatus,
  StepResult,
  WorkflowResult,
  WorkflowContext,
  WorkflowCheckpoint,
  ExecuteWorkflowOptions,
  WorkflowRunner,
  WorkflowValidationResult,
  WorkflowValidationError,
  WorkflowValidationWarning,
  ParallelAggregate,
} from './types.js'

// Parser
export {
  parseWorkflowYaml,
  loadWorkflow,
  validateWorkflowDefinition,
} from './workflow-parser.js'

// Engine
export { executeWorkflow, createWorkflowRunner } from './workflow-engine.js'

// Context
export {
  createWorkflowContext,
  addStepResult,
  getStepResult,
  setVariable,
  getVariable,
  isAborted,
  createCheckpoint,
  restoreFromCheckpoint,
  validateInputs,
  applyInputDefaults,
  getCompletedStepIds,
  isStepCompleted,
  cloneContext,
} from './workflow-context.js'

// Step Executor
export { executeStep } from './step-executor.js'

// Condition Evaluator
export {
  evaluateTemplate,
  evaluateCondition,
  hasTemplateExpressions,
  extractTemplateVariables,
} from './condition-evaluator.js'

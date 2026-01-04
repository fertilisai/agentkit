import type {
  WorkflowContext,
  WorkflowCheckpoint,
  StepResult,
  WorkflowDefinition,
} from './types.js'

/**
 * Create a new workflow context
 */
export function createWorkflowContext(
  inputs: Record<string, unknown> = {},
  abortSignal?: AbortSignal
): WorkflowContext {
  return {
    inputs,
    stepResults: new Map(),
    variables: {},
    abortSignal,
  }
}

/**
 * Add a step result to the context
 */
export function addStepResult(
  context: WorkflowContext,
  stepId: string,
  result: StepResult
): void {
  context.stepResults.set(stepId, result)

  // Also add output to variables for template access
  if (result.output !== undefined) {
    context.variables[stepId] = result.output
  }
}

/**
 * Get a step result from the context
 */
export function getStepResult(
  context: WorkflowContext,
  stepId: string
): StepResult | undefined {
  return context.stepResults.get(stepId)
}

/**
 * Set a variable in the context
 */
export function setVariable(
  context: WorkflowContext,
  name: string,
  value: unknown
): void {
  context.variables[name] = value
}

/**
 * Get a variable from the context
 */
export function getVariable(
  context: WorkflowContext,
  name: string
): unknown {
  return context.variables[name]
}

/**
 * Check if the workflow has been aborted
 */
export function isAborted(context: WorkflowContext): boolean {
  return context.abortSignal?.aborted ?? false
}

/**
 * Create a checkpoint from the current context
 */
export function createCheckpoint(
  workflowName: string,
  currentStepIndex: number,
  context: WorkflowContext
): WorkflowCheckpoint {
  // Serialize step results Map to array
  const stepResultsArray: Array<[string, StepResult]> = []
  for (const [key, value] of context.stepResults) {
    stepResultsArray.push([key, value])
  }

  return {
    workflowName,
    currentStepIndex,
    context: {
      inputs: { ...context.inputs },
      stepResults: stepResultsArray,
      variables: { ...context.variables },
    },
    timestamp: new Date(),
  }
}

/**
 * Restore context from a checkpoint
 */
export function restoreFromCheckpoint(
  checkpoint: WorkflowCheckpoint,
  abortSignal?: AbortSignal
): WorkflowContext {
  // Restore step results Map from array
  const stepResults = new Map<string, StepResult>()
  for (const [key, value] of checkpoint.context.stepResults) {
    stepResults.set(key, value)
  }

  return {
    inputs: { ...checkpoint.context.inputs },
    stepResults,
    variables: { ...checkpoint.context.variables },
    abortSignal,
  }
}

/**
 * Validate inputs against workflow input definitions
 */
export function validateInputs(
  workflow: WorkflowDefinition,
  inputs: Record<string, unknown>
): { valid: boolean; errors: string[] } {
  const errors: string[] = []

  if (!workflow.inputs) {
    return { valid: true, errors: [] }
  }

  for (const [name, def] of Object.entries(workflow.inputs)) {
    const value = inputs[name]

    // Check required
    if (def.required && (value === undefined || value === null)) {
      errors.push(`Missing required input: ${name}`)
      continue
    }

    // Skip validation if not provided and not required
    if (value === undefined || value === null) {
      continue
    }

    // Type validation
    const valueType = Array.isArray(value) ? 'array' : typeof value
    if (def.type === 'enum') {
      if (typeof value !== 'string' || !def.values?.includes(value)) {
        errors.push(
          `Input ${name} must be one of: ${def.values?.join(', ')}`
        )
      }
    } else if (valueType !== def.type) {
      errors.push(`Input ${name} must be of type ${def.type}, got ${valueType}`)
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

/**
 * Apply default values to inputs
 */
export function applyInputDefaults(
  workflow: WorkflowDefinition,
  inputs: Record<string, unknown>
): Record<string, unknown> {
  const result = { ...inputs }

  if (!workflow.inputs) {
    return result
  }

  for (const [name, def] of Object.entries(workflow.inputs)) {
    if (result[name] === undefined && def.default !== undefined) {
      result[name] = def.default
    }
  }

  return result
}

/**
 * Get all completed step IDs
 */
export function getCompletedStepIds(context: WorkflowContext): string[] {
  return Array.from(context.stepResults.keys())
}

/**
 * Check if a step has been completed
 */
export function isStepCompleted(
  context: WorkflowContext,
  stepId: string
): boolean {
  return context.stepResults.has(stepId)
}

/**
 * Clone context (for parallel execution isolation)
 */
export function cloneContext(context: WorkflowContext): WorkflowContext {
  const stepResults = new Map<string, StepResult>()
  for (const [key, value] of context.stepResults) {
    stepResults.set(key, { ...value })
  }

  return {
    inputs: { ...context.inputs },
    stepResults,
    variables: { ...context.variables },
    abortSignal: context.abortSignal,
  }
}

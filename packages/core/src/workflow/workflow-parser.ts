import { promises as fs } from 'fs'
import { parseYamlString } from '../utils/yaml-parser.js'
import type {
  WorkflowDefinition,
  WorkflowStep,
  WorkflowValidationResult,
  WorkflowValidationError,
  WorkflowValidationWarning,
} from './types.js'

/**
 * Parse a YAML workflow string into a WorkflowDefinition
 *
 * @example
 * ```typescript
 * const yaml = `
 * name: my-workflow
 * steps:
 *   - id: step1
 *     prompt: "Do something"
 * `
 * const workflow = parseWorkflowYaml(yaml)
 * ```
 */
export function parseWorkflowYaml(yamlContent: string): WorkflowDefinition {
  const parsed = parseYamlString<RawWorkflowDefinition>(yamlContent)
  return normalizeWorkflow(parsed)
}

/**
 * Load a workflow from a YAML file
 *
 * @example
 * ```typescript
 * const workflow = await loadWorkflow('.project/workflows/pipeline.yaml')
 * ```
 */
export async function loadWorkflow(filePath: string): Promise<WorkflowDefinition> {
  const content = await fs.readFile(filePath, 'utf-8')
  return parseWorkflowYaml(content)
}

/**
 * Validate a workflow definition
 *
 * @example
 * ```typescript
 * const result = validateWorkflowDefinition(workflow)
 * if (!result.valid) {
 *   console.error('Validation errors:', result.errors)
 * }
 * ```
 */
export function validateWorkflowDefinition(
  workflow: WorkflowDefinition
): WorkflowValidationResult {
  const errors: WorkflowValidationError[] = []
  const warnings: WorkflowValidationWarning[] = []

  // Validate name
  if (!workflow.name || workflow.name.trim() === '') {
    errors.push({
      code: 'MISSING_NAME',
      message: 'Workflow must have a name',
      path: 'name',
    })
  }

  // Validate steps
  if (!workflow.steps || workflow.steps.length === 0) {
    errors.push({
      code: 'NO_STEPS',
      message: 'Workflow must have at least one step',
      path: 'steps',
    })
  } else {
    // Validate each step
    const stepIds = new Set<string>()

    for (let i = 0; i < workflow.steps.length; i++) {
      const step = workflow.steps[i]!
      const stepPath = `steps[${i}]`

      // Validate step ID
      if (!step.id || step.id.trim() === '') {
        errors.push({
          code: 'MISSING_STEP_ID',
          message: `Step at index ${i} must have an id`,
          path: stepPath,
        })
      } else if (stepIds.has(step.id)) {
        errors.push({
          code: 'DUPLICATE_STEP_ID',
          message: `Duplicate step id: ${step.id}`,
          path: `${stepPath}.id`,
        })
      } else {
        stepIds.add(step.id)
      }

      // Validate that step has an action
      if (!step.prompt && !step.tool && !step.parallel) {
        errors.push({
          code: 'NO_ACTION',
          message: `Step ${step.id || i} must have a prompt, tool, or parallel steps`,
          path: stepPath,
        })
      }

      // Validate gate
      if (step.gate) {
        if (!step.gate.condition) {
          errors.push({
            code: 'GATE_NO_CONDITION',
            message: `Gate for step ${step.id || i} must have a condition`,
            path: `${stepPath}.gate.condition`,
          })
        }

        if (!step.gate.onFail) {
          errors.push({
            code: 'GATE_NO_ON_FAIL',
            message: `Gate for step ${step.id || i} must have an onFail action`,
            path: `${stepPath}.gate.onFail`,
          })
        } else if (
          !['skip', 'retry', 'abort', 'fallback'].includes(step.gate.onFail)
        ) {
          errors.push({
            code: 'GATE_INVALID_ON_FAIL',
            message: `Invalid onFail action: ${step.gate.onFail}`,
            path: `${stepPath}.gate.onFail`,
          })
        }

        if (step.gate.onFail === 'fallback' && !step.gate.fallbackStep) {
          warnings.push({
            code: 'GATE_NO_FALLBACK_STEP',
            message: `Gate for step ${step.id || i} uses fallback but no fallbackStep is defined`,
            path: `${stepPath}.gate.fallbackStep`,
          })
        }
      }

      // Validate parallel steps
      if (step.parallel) {
        validateParallelSteps(step.parallel, `${stepPath}.parallel`, errors, warnings)
      }

      // Validate timeout
      if (step.timeout !== undefined && step.timeout <= 0) {
        errors.push({
          code: 'INVALID_TIMEOUT',
          message: `Timeout for step ${step.id || i} must be a positive number`,
          path: `${stepPath}.timeout`,
        })
      }

      // Validate retries
      if (step.retries !== undefined && step.retries < 0) {
        errors.push({
          code: 'INVALID_RETRIES',
          message: `Retries for step ${step.id || i} must be a non-negative number`,
          path: `${stepPath}.retries`,
        })
      }
    }
  }

  // Validate inputs
  if (workflow.inputs) {
    for (const [name, def] of Object.entries(workflow.inputs)) {
      if (!def.type) {
        errors.push({
          code: 'INPUT_NO_TYPE',
          message: `Input ${name} must have a type`,
          path: `inputs.${name}.type`,
        })
      } else if (
        !['string', 'number', 'boolean', 'enum', 'object', 'array'].includes(def.type)
      ) {
        errors.push({
          code: 'INPUT_INVALID_TYPE',
          message: `Invalid input type: ${def.type}`,
          path: `inputs.${name}.type`,
        })
      }

      if (def.type === 'enum' && (!def.values || def.values.length === 0)) {
        errors.push({
          code: 'ENUM_NO_VALUES',
          message: `Enum input ${name} must have values`,
          path: `inputs.${name}.values`,
        })
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  }
}

/**
 * Validate parallel steps recursively
 */
function validateParallelSteps(
  steps: WorkflowStep[],
  path: string,
  errors: WorkflowValidationError[],
  warnings: WorkflowValidationWarning[]
): void {
  if (!Array.isArray(steps) || steps.length === 0) {
    errors.push({
      code: 'PARALLEL_EMPTY',
      message: 'Parallel steps array must not be empty',
      path,
    })
    return
  }

  const stepIds = new Set<string>()

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!
    const stepPath = `${path}[${i}]`

    if (!step.id) {
      errors.push({
        code: 'MISSING_STEP_ID',
        message: `Parallel step at index ${i} must have an id`,
        path: stepPath,
      })
    } else if (stepIds.has(step.id)) {
      errors.push({
        code: 'DUPLICATE_STEP_ID',
        message: `Duplicate parallel step id: ${step.id}`,
        path: `${stepPath}.id`,
      })
    } else {
      stepIds.add(step.id)
    }

    if (!step.prompt && !step.tool && !step.parallel) {
      errors.push({
        code: 'NO_ACTION',
        message: `Parallel step ${step.id || i} must have a prompt, tool, or parallel steps`,
        path: stepPath,
      })
    }

    // Recursively validate nested parallel steps
    if (step.parallel) {
      validateParallelSteps(step.parallel, `${stepPath}.parallel`, errors, warnings)
    }
  }
}

/**
 * Raw workflow definition from YAML (before normalization)
 */
interface RawWorkflowDefinition {
  name?: string
  description?: string
  version?: string
  triggers?: Array<{
    command?: string
    schedule?: string
    event?: string
  }>
  inputs?: Record<
    string,
    {
      type?: string
      required?: boolean
      default?: unknown
      values?: string[]
      description?: string
    }
  >
  steps?: Array<RawWorkflowStep>
  outputs?: Record<string, string>
}

interface RawWorkflowStep {
  id?: string
  agent?: string
  prompt?: string
  tool?: string
  args?: Record<string, unknown>
  inputs?: Record<string, string>
  outputs?: string[]
  gate?: {
    condition?: string
    onFail?: string
    maxRetries?: number
    fallbackStep?: string
  }
  condition?: string
  parallel?: Array<RawWorkflowStep>
  aggregate?: string
  maxConcurrency?: number
  timeout?: number
  retries?: number
}

/**
 * Normalize a raw workflow definition
 */
function normalizeWorkflow(raw: RawWorkflowDefinition): WorkflowDefinition {
  return {
    name: raw.name ?? 'unnamed-workflow',
    description: raw.description,
    version: raw.version,
    triggers: raw.triggers?.map((t) => ({
      command: t.command,
      schedule: t.schedule,
      event: t.event,
    })),
    inputs: raw.inputs
      ? Object.fromEntries(
          Object.entries(raw.inputs).map(([name, def]) => [
            name,
            {
              type: normalizeInputType(def.type),
              required: def.required ?? false,
              default: def.default,
              values: def.values,
              description: def.description,
            },
          ])
        )
      : undefined,
    steps: (raw.steps ?? []).map((step, index) =>
      normalizeStep(step, index)
    ),
    outputs: raw.outputs,
  }
}

/**
 * Normalize a step
 */
function normalizeStep(raw: RawWorkflowStep, index: number): WorkflowStep {
  return {
    id: raw.id ?? `step-${index}`,
    agent: raw.agent,
    prompt: raw.prompt,
    tool: raw.tool,
    args: raw.args,
    inputs: raw.inputs,
    outputs: raw.outputs,
    gate: raw.gate
      ? {
          condition: raw.gate.condition ?? '',
          onFail: normalizeGateAction(raw.gate.onFail),
          maxRetries: raw.gate.maxRetries,
          fallbackStep: raw.gate.fallbackStep,
        }
      : undefined,
    condition: raw.condition,
    parallel: raw.parallel?.map((p, i) => normalizeStep(p, i)),
    aggregate: normalizeAggregate(raw.aggregate),
    maxConcurrency: raw.maxConcurrency,
    timeout: raw.timeout,
    retries: raw.retries,
  }
}

/**
 * Normalize input type
 */
function normalizeInputType(
  type?: string
): 'string' | 'number' | 'boolean' | 'enum' | 'object' | 'array' {
  switch (type?.toLowerCase()) {
    case 'number':
      return 'number'
    case 'boolean':
    case 'bool':
      return 'boolean'
    case 'enum':
      return 'enum'
    case 'object':
      return 'object'
    case 'array':
    case 'list':
      return 'array'
    default:
      return 'string'
  }
}

/**
 * Normalize gate action
 */
function normalizeGateAction(
  action?: string
): 'skip' | 'retry' | 'abort' | 'fallback' {
  switch (action?.toLowerCase()) {
    case 'skip':
      return 'skip'
    case 'retry':
      return 'retry'
    case 'abort':
      return 'abort'
    case 'fallback':
      return 'fallback'
    default:
      return 'skip'
  }
}

/**
 * Normalize aggregate mode
 */
function normalizeAggregate(
  aggregate?: string
): 'all' | 'any' | 'first' | 'majority' | undefined {
  switch (aggregate?.toLowerCase()) {
    case 'all':
      return 'all'
    case 'any':
      return 'any'
    case 'first':
      return 'first'
    case 'majority':
      return 'majority'
    default:
      return undefined
  }
}

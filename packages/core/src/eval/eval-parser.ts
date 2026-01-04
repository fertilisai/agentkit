import { promises as fs } from 'fs'
import { parseYamlString } from '../utils/yaml-parser.js'
import type {
  EvalDefinition,
  EvalCase,
  Assertion,
  MetricType,
  EvalValidationResult,
  EvalValidationError,
} from './types.js'

/**
 * Parse a YAML evaluation string into an EvalDefinition
 *
 * @example
 * ```typescript
 * const yaml = `
 * name: my-eval
 * agent: code-assistant
 * cases:
 *   - id: test1
 *     input: "Write a hello world"
 *     assertions:
 *       - type: contains
 *         value: "hello"
 * metrics:
 *   - accuracy
 *   - latency
 * `
 * const evalDef = parseEvalYaml(yaml)
 * ```
 */
export function parseEvalYaml(yamlContent: string): EvalDefinition {
  const parsed = parseYamlString<RawEvalDefinition>(yamlContent)
  return normalizeEvalDefinition(parsed)
}

/**
 * Load an evaluation from a YAML file
 *
 * @example
 * ```typescript
 * const evalDef = await loadEval('.project/evals/code-agent.yaml')
 * ```
 */
export async function loadEval(filePath: string): Promise<EvalDefinition> {
  const content = await fs.readFile(filePath, 'utf-8')
  return parseEvalYaml(content)
}

/**
 * Validate an evaluation definition
 *
 * @example
 * ```typescript
 * const result = validateEvalDefinition(evalDef)
 * if (!result.valid) {
 *   console.error('Validation errors:', result.errors)
 * }
 * ```
 */
export function validateEvalDefinition(
  evalDef: EvalDefinition
): EvalValidationResult {
  const errors: EvalValidationError[] = []
  const warnings: string[] = []

  // Validate name
  if (!evalDef.name || evalDef.name.trim() === '') {
    errors.push({
      code: 'MISSING_NAME',
      message: 'Evaluation must have a name',
      path: 'name',
    })
  }

  // Validate agent
  if (!evalDef.agent || evalDef.agent.trim() === '') {
    errors.push({
      code: 'MISSING_AGENT',
      message: 'Evaluation must specify an agent',
      path: 'agent',
    })
  }

  // Validate cases
  if (!evalDef.cases || evalDef.cases.length === 0) {
    errors.push({
      code: 'NO_CASES',
      message: 'Evaluation must have at least one case',
      path: 'cases',
    })
  } else {
    const caseIds = new Set<string>()

    for (let i = 0; i < evalDef.cases.length; i++) {
      const testCase = evalDef.cases[i]!
      const casePath = `cases[${i}]`

      // Validate case ID
      if (!testCase.id || testCase.id.trim() === '') {
        errors.push({
          code: 'MISSING_CASE_ID',
          message: `Case at index ${i} must have an id`,
          path: casePath,
        })
      } else if (caseIds.has(testCase.id)) {
        errors.push({
          code: 'DUPLICATE_CASE_ID',
          message: `Duplicate case id: ${testCase.id}`,
          path: `${casePath}.id`,
        })
      } else {
        caseIds.add(testCase.id)
      }

      // Validate input
      if (!testCase.input || testCase.input.trim() === '') {
        errors.push({
          code: 'MISSING_INPUT',
          message: `Case ${testCase.id || i} must have an input`,
          path: `${casePath}.input`,
        })
      }

      // Validate assertions
      if (!testCase.assertions || testCase.assertions.length === 0) {
        errors.push({
          code: 'NO_ASSERTIONS',
          message: `Case ${testCase.id || i} must have at least one assertion`,
          path: `${casePath}.assertions`,
        })
      } else {
        for (let j = 0; j < testCase.assertions.length; j++) {
          const assertion = testCase.assertions[j]!
          const assertionPath = `${casePath}.assertions[${j}]`

          if (!assertion.type) {
            errors.push({
              code: 'MISSING_ASSERTION_TYPE',
              message: `Assertion at ${assertionPath} must have a type`,
              path: assertionPath,
            })
          } else if (!isValidAssertionType(assertion.type)) {
            errors.push({
              code: 'INVALID_ASSERTION_TYPE',
              message: `Invalid assertion type: ${assertion.type}`,
              path: `${assertionPath}.type`,
            })
          }

          // Value required for certain types
          if (
            ['contains', 'not-contains', 'pattern', 'no-pattern', 'equals', 'not-equals'].includes(
              assertion.type
            ) &&
            !assertion.value
          ) {
            errors.push({
              code: 'MISSING_ASSERTION_VALUE',
              message: `Assertion type ${assertion.type} requires a value`,
              path: `${assertionPath}.value`,
            })
          }

          // Schema required for json-schema
          if (assertion.type === 'json-schema' && !assertion.schema) {
            errors.push({
              code: 'MISSING_SCHEMA',
              message: 'json-schema assertion requires a schema',
              path: `${assertionPath}.schema`,
            })
          }
        }
      }

      // Validate timeout
      if (testCase.timeout !== undefined && testCase.timeout <= 0) {
        errors.push({
          code: 'INVALID_TIMEOUT',
          message: `Timeout for case ${testCase.id || i} must be positive`,
          path: `${casePath}.timeout`,
        })
      }
    }
  }

  // Validate metrics
  if (!evalDef.metrics || evalDef.metrics.length === 0) {
    warnings.push('No metrics specified, using defaults')
  } else {
    for (const metric of evalDef.metrics) {
      if (!isValidMetricType(metric)) {
        errors.push({
          code: 'INVALID_METRIC',
          message: `Invalid metric type: ${metric}`,
          path: 'metrics',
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
 * Check if assertion type is valid
 */
function isValidAssertionType(type: string): boolean {
  return [
    'contains',
    'not-contains',
    'pattern',
    'no-pattern',
    'equals',
    'not-equals',
    'json-schema',
    'custom',
  ].includes(type)
}

/**
 * Check if metric type is valid
 */
function isValidMetricType(type: string): boolean {
  return ['accuracy', 'latency', 'tokenUsage', 'toolCalls', 'cost'].includes(type)
}

/**
 * Raw evaluation definition from YAML
 */
interface RawEvalDefinition {
  name?: string
  agent?: string
  description?: string
  cases?: Array<{
    id?: string
    input?: string
    description?: string
    fixtures?: Array<{
      source?: string
      dest?: string
    }>
    assertions?: Array<{
      type?: string
      target?: string
      value?: string
      schema?: object
      description?: string
    }>
    timeout?: number
    expectedOutput?: string
    tags?: string[]
  }>
  metrics?: string[]
  setup?: string[]
  teardown?: string[]
  version?: string
}

/**
 * Normalize raw evaluation definition
 */
function normalizeEvalDefinition(raw: RawEvalDefinition): EvalDefinition {
  return {
    name: raw.name ?? 'unnamed-eval',
    agent: raw.agent ?? '',
    description: raw.description,
    cases: (raw.cases ?? []).map((c, i) => normalizeCase(c, i)),
    metrics: normalizeMetrics(raw.metrics),
    setup: raw.setup,
    teardown: raw.teardown,
    version: raw.version,
  }
}

/**
 * Normalize a single case
 */
function normalizeCase(
  raw: RawEvalDefinition['cases'][0],
  index: number
): EvalCase {
  return {
    id: raw?.id ?? `case-${index}`,
    input: raw?.input ?? '',
    description: raw?.description,
    fixtures: raw?.fixtures?.map((f) => ({
      source: f.source ?? '',
      dest: f.dest ?? '',
    })),
    assertions: (raw?.assertions ?? []).map(normalizeAssertion),
    timeout: raw?.timeout,
    expectedOutput: raw?.expectedOutput,
    tags: raw?.tags,
  }
}

/**
 * Normalize a single assertion
 */
function normalizeAssertion(
  raw: RawEvalDefinition['cases'][0]['assertions'][0]
): Assertion {
  return {
    type: normalizeAssertionType(raw?.type),
    target: normalizeAssertionTarget(raw?.target),
    value: raw?.value,
    schema: raw?.schema,
    description: raw?.description,
  }
}

/**
 * Normalize assertion type
 */
function normalizeAssertionType(
  type?: string
): Assertion['type'] {
  switch (type?.toLowerCase()) {
    case 'contains':
      return 'contains'
    case 'not-contains':
    case 'notcontains':
      return 'not-contains'
    case 'pattern':
    case 'regex':
    case 'matches':
      return 'pattern'
    case 'no-pattern':
    case 'nopattern':
    case 'not-matches':
      return 'no-pattern'
    case 'equals':
    case 'equal':
      return 'equals'
    case 'not-equals':
    case 'notequals':
      return 'not-equals'
    case 'json-schema':
    case 'jsonschema':
    case 'schema':
      return 'json-schema'
    case 'custom':
      return 'custom'
    default:
      return 'contains' // Default to contains
  }
}

/**
 * Normalize assertion target
 */
function normalizeAssertionTarget(
  target?: string
): Assertion['target'] {
  switch (target?.toLowerCase()) {
    case 'output':
      return 'output'
    case 'toolcalls':
    case 'tool-calls':
    case 'tools':
      return 'toolCalls'
    case 'tokens':
      return 'tokens'
    default:
      return 'output'
  }
}

/**
 * Normalize metrics array
 */
function normalizeMetrics(metrics?: string[]): MetricType[] {
  if (!metrics || metrics.length === 0) {
    return ['accuracy', 'latency', 'tokenUsage']
  }

  return metrics.map(normalizeMetricType).filter(Boolean) as MetricType[]
}

/**
 * Normalize metric type
 */
function normalizeMetricType(metric: string): MetricType | null {
  switch (metric.toLowerCase()) {
    case 'accuracy':
      return 'accuracy'
    case 'latency':
      return 'latency'
    case 'tokenusage':
    case 'tokens':
      return 'tokenUsage'
    case 'toolcalls':
    case 'tools':
      return 'toolCalls'
    case 'cost':
      return 'cost'
    default:
      return null
  }
}

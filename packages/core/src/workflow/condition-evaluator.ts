import type { WorkflowContext } from './types.js'

/**
 * Regular expression to match template expressions: {{expression}}
 */
const TEMPLATE_REGEX = /\{\{([^}]+)\}\}/g

/**
 * Evaluate a template string with context variables
 *
 * Template syntax:
 * - {{variable}} - simple variable access
 * - {{step.output}} - nested property access
 * - {{input | filter}} - pipe filters (slugify, wordCount, etc.)
 *
 * @example
 * ```typescript
 * const result = evaluateTemplate('Hello {{name}}', context)
 * const nested = evaluateTemplate('{{research.notes}}', context)
 * ```
 */
export function evaluateTemplate(
  template: string,
  context: WorkflowContext
): unknown {
  // If template is just a single expression, return the raw value (not stringified)
  const singleMatch = template.match(/^\{\{([^}]+)\}\}$/)
  if (singleMatch) {
    return evaluateExpression(singleMatch[1]!.trim(), context)
  }

  // Otherwise, replace all expressions with their string values
  return template.replace(TEMPLATE_REGEX, (_, expression: string) => {
    const value = evaluateExpression(expression.trim(), context)
    return String(value ?? '')
  })
}

/**
 * Evaluate a single expression
 */
function evaluateExpression(
  expression: string,
  context: WorkflowContext
): unknown {
  // Check for pipe filters
  const pipeIndex = expression.indexOf('|')
  if (pipeIndex !== -1) {
    const valuePart = expression.slice(0, pipeIndex).trim()
    const filterPart = expression.slice(pipeIndex + 1).trim()
    const value = evaluateExpression(valuePart, context)
    return applyFilter(value, filterPart)
  }

  // Build the evaluation context
  const evalContext = buildEvalContext(context)

  // Try to evaluate as property access
  return getNestedValue(evalContext, expression)
}

/**
 * Build evaluation context from workflow context
 */
function buildEvalContext(context: WorkflowContext): Record<string, unknown> {
  const evalContext: Record<string, unknown> = {
    ...context.variables,
    ...context.inputs,
  }

  // Add step results by step ID
  for (const [stepId, result] of context.stepResults) {
    evalContext[stepId] = result.output
  }

  return evalContext
}

/**
 * Get a nested value from an object using dot notation
 *
 * @example
 * getNestedValue({ a: { b: { c: 1 } } }, 'a.b.c') // returns 1
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.')
  let current: unknown = obj

  for (const part of parts) {
    if (current === null || current === undefined) {
      return undefined
    }

    if (typeof current === 'object') {
      current = (current as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }

  return current
}

/**
 * Apply a filter to a value
 */
function applyFilter(value: unknown, filter: string): unknown {
  switch (filter.toLowerCase()) {
    case 'slugify':
      return slugify(String(value ?? ''))

    case 'wordcount':
      return wordCount(String(value ?? ''))

    case 'uppercase':
      return String(value ?? '').toUpperCase()

    case 'lowercase':
      return String(value ?? '').toLowerCase()

    case 'trim':
      return String(value ?? '').trim()

    case 'json':
      return JSON.stringify(value)

    case 'length':
      if (Array.isArray(value)) {
        return value.length
      }
      if (typeof value === 'string') {
        return value.length
      }
      return 0

    case 'first':
      if (Array.isArray(value)) {
        return value[0]
      }
      return value

    case 'last':
      if (Array.isArray(value)) {
        return value[value.length - 1]
      }
      return value

    case 'keys':
      if (typeof value === 'object' && value !== null) {
        return Object.keys(value)
      }
      return []

    case 'values':
      if (typeof value === 'object' && value !== null) {
        return Object.values(value)
      }
      return []

    default:
      // Unknown filter, return value as-is
      return value
  }
}

/**
 * Convert string to URL-friendly slug
 */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Count words in a string
 */
function wordCount(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length
}

/**
 * Evaluate a condition expression and return a boolean
 *
 * Supports:
 * - Simple truthiness: {{hasData}}
 * - Comparisons: {{count > 0}}, {{status == "ready"}}
 * - Property access: {{result.success}}
 *
 * @example
 * ```typescript
 * const shouldRun = evaluateCondition('{{notes.length > 100}}', context)
 * const isReady = evaluateCondition('{{status == "complete"}}', context)
 * ```
 */
export function evaluateCondition(
  condition: string,
  context: WorkflowContext
): boolean {
  // Strip {{ }} if present
  let expr = condition.trim()
  if (expr.startsWith('{{') && expr.endsWith('}}')) {
    expr = expr.slice(2, -2).trim()
  }

  // Build evaluation context
  const evalContext = buildEvalContext(context)

  // Try to evaluate as a comparison expression
  const comparisonResult = evaluateComparison(expr, evalContext)
  if (comparisonResult !== null) {
    return comparisonResult
  }

  // Fall back to truthiness check
  const value = getNestedValue(evalContext, expr)
  return isTruthy(value)
}

/**
 * Evaluate a comparison expression
 * Returns null if not a comparison expression
 */
function evaluateComparison(
  expr: string,
  context: Record<string, unknown>
): boolean | null {
  // Match comparison operators
  const operators = ['===', '!==', '==', '!=', '>=', '<=', '>', '<']

  for (const op of operators) {
    const index = expr.indexOf(op)
    if (index !== -1) {
      const left = expr.slice(0, index).trim()
      const right = expr.slice(index + op.length).trim()

      const leftValue = resolveValue(left, context)
      const rightValue = resolveValue(right, context)

      return compare(leftValue, rightValue, op)
    }
  }

  // Check for logical operators
  if (expr.includes(' && ')) {
    const parts = expr.split(' && ')
    return parts.every((part) => {
      const result = evaluateComparison(part.trim(), context)
      if (result !== null) return result
      return isTruthy(getNestedValue(context, part.trim()))
    })
  }

  if (expr.includes(' || ')) {
    const parts = expr.split(' || ')
    return parts.some((part) => {
      const result = evaluateComparison(part.trim(), context)
      if (result !== null) return result
      return isTruthy(getNestedValue(context, part.trim()))
    })
  }

  // Check for negation
  if (expr.startsWith('!')) {
    const innerExpr = expr.slice(1).trim()
    const innerResult = evaluateComparison(innerExpr, context)
    if (innerResult !== null) return !innerResult
    return !isTruthy(getNestedValue(context, innerExpr))
  }

  return null
}

/**
 * Resolve a value from context or parse as literal
 */
function resolveValue(
  value: string,
  context: Record<string, unknown>
): unknown {
  // Check for string literal
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1)
  }

  // Check for number
  const num = Number(value)
  if (!isNaN(num)) {
    return num
  }

  // Check for boolean
  if (value === 'true') return true
  if (value === 'false') return false

  // Check for null/undefined
  if (value === 'null') return null
  if (value === 'undefined') return undefined

  // Try to resolve from context
  return getNestedValue(context, value)
}

/**
 * Compare two values with an operator
 */
function compare(left: unknown, right: unknown, op: string): boolean {
  switch (op) {
    case '===':
      return left === right
    case '!==':
      return left !== right
    case '==':
      // eslint-disable-next-line eqeqeq
      return left == right
    case '!=':
      // eslint-disable-next-line eqeqeq
      return left != right
    case '>':
      return Number(left) > Number(right)
    case '<':
      return Number(left) < Number(right)
    case '>=':
      return Number(left) >= Number(right)
    case '<=':
      return Number(left) <= Number(right)
    default:
      return false
  }
}

/**
 * Check if a value is truthy
 */
function isTruthy(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value === 'string') return value.length > 0
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.keys(value).length > 0
  return Boolean(value)
}

/**
 * Check if a string contains template expressions
 */
export function hasTemplateExpressions(text: string): boolean {
  return TEMPLATE_REGEX.test(text)
}

/**
 * Extract all variable names from a template
 */
export function extractTemplateVariables(template: string): string[] {
  const variables: string[] = []
  let match

  // Reset regex state
  TEMPLATE_REGEX.lastIndex = 0

  while ((match = TEMPLATE_REGEX.exec(template)) !== null) {
    const expr = match[1]!.trim()

    // Strip pipe filters
    const pipeIndex = expr.indexOf('|')
    const varPart = pipeIndex !== -1 ? expr.slice(0, pipeIndex).trim() : expr

    // Get the root variable (before any dots)
    const dotIndex = varPart.indexOf('.')
    const rootVar = dotIndex !== -1 ? varPart.slice(0, dotIndex) : varPart

    if (rootVar && !variables.includes(rootVar)) {
      variables.push(rootVar)
    }
  }

  return variables
}

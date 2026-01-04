import type {
  Assertion,
  AssertionResult,
  AssertionType,
  EvalCaseResult,
} from './types.js'

/**
 * Run an assertion against a case result
 */
export function runAssertion(
  assertion: Assertion,
  result: EvalCaseResult
): AssertionResult {
  const target = assertion.target ?? 'output'

  try {
    switch (assertion.type) {
      case 'contains':
        return assertContains(assertion, result, target)

      case 'not-contains':
        return assertNotContains(assertion, result, target)

      case 'pattern':
        return assertPattern(assertion, result, target)

      case 'no-pattern':
        return assertNoPattern(assertion, result, target)

      case 'equals':
        return assertEquals(assertion, result, target)

      case 'not-equals':
        return assertNotEquals(assertion, result, target)

      case 'json-schema':
        return assertJsonSchema(assertion, result)

      case 'custom':
        return assertCustom(assertion, result)

      default:
        return {
          assertion,
          passed: false,
          message: `Unknown assertion type: ${assertion.type}`,
        }
    }
  } catch (error) {
    return {
      assertion,
      passed: false,
      message: error instanceof Error ? error.message : String(error),
    }
  }
}

/**
 * Run all assertions for a case result
 */
export function runAssertions(
  assertions: Assertion[],
  result: EvalCaseResult
): AssertionResult[] {
  return assertions.map((assertion) => runAssertion(assertion, result))
}

/**
 * Get target value from result
 */
function getTargetValue(
  result: EvalCaseResult,
  target: string
): string {
  switch (target) {
    case 'output':
      return result.output

    case 'toolCalls':
      return JSON.stringify(result.toolCalls)

    case 'tokens':
      return JSON.stringify(result.tokens)

    default:
      return result.output
  }
}

/**
 * Contains assertion
 */
function assertContains(
  assertion: Assertion,
  result: EvalCaseResult,
  target: string
): AssertionResult {
  const value = getTargetValue(result, target)
  const searchValue = assertion.value ?? ''
  const passed = value.includes(searchValue)

  return {
    assertion,
    passed,
    message: passed
      ? `Output contains "${searchValue}"`
      : `Output does not contain "${searchValue}"`,
    actual: value.length > 200 ? value.slice(0, 200) + '...' : value,
    expected: searchValue,
  }
}

/**
 * Not-contains assertion
 */
function assertNotContains(
  assertion: Assertion,
  result: EvalCaseResult,
  target: string
): AssertionResult {
  const value = getTargetValue(result, target)
  const searchValue = assertion.value ?? ''
  const passed = !value.includes(searchValue)

  return {
    assertion,
    passed,
    message: passed
      ? `Output does not contain "${searchValue}"`
      : `Output contains "${searchValue}" but should not`,
    actual: value.length > 200 ? value.slice(0, 200) + '...' : value,
    expected: `Not: ${searchValue}`,
  }
}

/**
 * Pattern assertion (regex match)
 */
function assertPattern(
  assertion: Assertion,
  result: EvalCaseResult,
  target: string
): AssertionResult {
  const value = getTargetValue(result, target)
  const pattern = assertion.value ?? ''

  let regex: RegExp
  try {
    regex = new RegExp(pattern)
  } catch {
    return {
      assertion,
      passed: false,
      message: `Invalid regex pattern: ${pattern}`,
    }
  }

  const passed = regex.test(value)

  return {
    assertion,
    passed,
    message: passed
      ? `Output matches pattern /${pattern}/`
      : `Output does not match pattern /${pattern}/`,
    actual: value.length > 200 ? value.slice(0, 200) + '...' : value,
    expected: pattern,
  }
}

/**
 * No-pattern assertion (regex must not match)
 */
function assertNoPattern(
  assertion: Assertion,
  result: EvalCaseResult,
  target: string
): AssertionResult {
  const value = getTargetValue(result, target)
  const pattern = assertion.value ?? ''

  let regex: RegExp
  try {
    regex = new RegExp(pattern)
  } catch {
    return {
      assertion,
      passed: false,
      message: `Invalid regex pattern: ${pattern}`,
    }
  }

  const passed = !regex.test(value)

  return {
    assertion,
    passed,
    message: passed
      ? `Output does not match pattern /${pattern}/`
      : `Output matches pattern /${pattern}/ but should not`,
    actual: value.length > 200 ? value.slice(0, 200) + '...' : value,
    expected: `Not: ${pattern}`,
  }
}

/**
 * Equals assertion
 */
function assertEquals(
  assertion: Assertion,
  result: EvalCaseResult,
  target: string
): AssertionResult {
  const value = getTargetValue(result, target)
  const expected = assertion.value ?? ''
  const passed = value === expected

  return {
    assertion,
    passed,
    message: passed
      ? 'Output equals expected value'
      : 'Output does not equal expected value',
    actual: value.length > 200 ? value.slice(0, 200) + '...' : value,
    expected,
  }
}

/**
 * Not-equals assertion
 */
function assertNotEquals(
  assertion: Assertion,
  result: EvalCaseResult,
  target: string
): AssertionResult {
  const value = getTargetValue(result, target)
  const expected = assertion.value ?? ''
  const passed = value !== expected

  return {
    assertion,
    passed,
    message: passed
      ? 'Output does not equal value'
      : 'Output equals value but should not',
    actual: value.length > 200 ? value.slice(0, 200) + '...' : value,
    expected: `Not: ${expected}`,
  }
}

/**
 * JSON schema assertion
 */
function assertJsonSchema(
  assertion: Assertion,
  result: EvalCaseResult
): AssertionResult {
  const schema = assertion.schema

  if (!schema) {
    return {
      assertion,
      passed: false,
      message: 'No schema provided for json-schema assertion',
    }
  }

  // Parse output as JSON
  let parsed: unknown
  try {
    parsed = JSON.parse(result.output)
  } catch {
    return {
      assertion,
      passed: false,
      message: 'Output is not valid JSON',
      actual: result.output.slice(0, 100),
    }
  }

  // Simple JSON schema validation (basic type checking)
  const errors = validateJsonSchema(parsed, schema)
  const passed = errors.length === 0

  return {
    assertion,
    passed,
    message: passed
      ? 'Output matches JSON schema'
      : `Schema validation failed: ${errors.join(', ')}`,
    actual: parsed,
    expected: schema,
  }
}

/**
 * Simple JSON schema validation
 */
function validateJsonSchema(value: unknown, schema: object): string[] {
  const errors: string[] = []
  const s = schema as Record<string, unknown>

  // Type check
  if (s.type) {
    const actualType = Array.isArray(value) ? 'array' : typeof value
    if (actualType !== s.type) {
      errors.push(`Expected type ${s.type}, got ${actualType}`)
    }
  }

  // Required properties check
  if (s.required && Array.isArray(s.required) && typeof value === 'object' && value !== null) {
    for (const prop of s.required) {
      if (!(prop in (value as Record<string, unknown>))) {
        errors.push(`Missing required property: ${prop}`)
      }
    }
  }

  // Properties check
  if (s.properties && typeof value === 'object' && value !== null) {
    const props = s.properties as Record<string, object>
    const obj = value as Record<string, unknown>

    for (const [propName, propSchema] of Object.entries(props)) {
      if (propName in obj) {
        const propErrors = validateJsonSchema(obj[propName], propSchema)
        errors.push(...propErrors.map((e) => `${propName}: ${e}`))
      }
    }
  }

  // Minimum/maximum for numbers
  if (typeof value === 'number') {
    if (typeof s.minimum === 'number' && value < s.minimum) {
      errors.push(`Value ${value} is less than minimum ${s.minimum}`)
    }
    if (typeof s.maximum === 'number' && value > s.maximum) {
      errors.push(`Value ${value} is greater than maximum ${s.maximum}`)
    }
  }

  // MinLength/maxLength for strings
  if (typeof value === 'string') {
    if (typeof s.minLength === 'number' && value.length < s.minLength) {
      errors.push(`String length ${value.length} is less than minLength ${s.minLength}`)
    }
    if (typeof s.maxLength === 'number' && value.length > s.maxLength) {
      errors.push(`String length ${value.length} is greater than maxLength ${s.maxLength}`)
    }
  }

  return errors
}

/**
 * Custom assertion
 */
function assertCustom(
  assertion: Assertion,
  result: EvalCaseResult
): AssertionResult {
  if (!assertion.fn) {
    return {
      assertion,
      passed: false,
      message: 'No function provided for custom assertion',
    }
  }

  try {
    const passed = assertion.fn(result)
    return {
      assertion,
      passed,
      message: passed ? 'Custom assertion passed' : 'Custom assertion failed',
    }
  } catch (error) {
    return {
      assertion,
      passed: false,
      message: `Custom assertion threw: ${error instanceof Error ? error.message : String(error)}`,
    }
  }
}

/**
 * Create an assertion of a specific type
 */
export function createAssertion(
  type: AssertionType,
  value?: string,
  options?: Partial<Assertion>
): Assertion {
  return {
    type,
    value,
    ...options,
  }
}

/**
 * Helper to create common assertions
 */
export const assertions = {
  contains: (value: string, target?: 'output' | 'toolCalls') =>
    createAssertion('contains', value, { target }),

  notContains: (value: string, target?: 'output' | 'toolCalls') =>
    createAssertion('not-contains', value, { target }),

  matches: (pattern: string, target?: 'output' | 'toolCalls') =>
    createAssertion('pattern', pattern, { target }),

  notMatches: (pattern: string, target?: 'output' | 'toolCalls') =>
    createAssertion('no-pattern', pattern, { target }),

  equals: (value: string) =>
    createAssertion('equals', value),

  notEquals: (value: string) =>
    createAssertion('not-equals', value),

  jsonSchema: (schema: object) =>
    createAssertion('json-schema', undefined, { schema }),

  custom: (fn: (result: EvalCaseResult) => boolean, description?: string) =>
    createAssertion('custom', undefined, { fn, description }),
}

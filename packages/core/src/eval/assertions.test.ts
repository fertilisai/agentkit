import { describe, it, expect } from 'vitest'
import { runAssertion, runAssertions, assertions, createAssertion } from './assertions.js'
import type { EvalCaseResult, Assertion } from './types.js'

function createMockResult(overrides: Partial<EvalCaseResult> = {}): EvalCaseResult {
  return {
    caseId: 'test',
    runIndex: 0,
    passed: false,
    assertions: [],
    output: 'Hello, World!',
    toolCalls: [],
    tokens: { input: 10, output: 20, total: 30 },
    duration: 100,
    ...overrides,
  }
}

describe('runAssertion', () => {
  describe('contains', () => {
    it('should pass when output contains value', () => {
      const assertion: Assertion = { type: 'contains', value: 'Hello' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })

    it('should fail when output does not contain value', () => {
      const assertion: Assertion = { type: 'contains', value: 'Goodbye' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
    })
  })

  describe('not-contains', () => {
    it('should pass when output does not contain value', () => {
      const assertion: Assertion = { type: 'not-contains', value: 'Goodbye' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })

    it('should fail when output contains value', () => {
      const assertion: Assertion = { type: 'not-contains', value: 'Hello' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
    })
  })

  describe('pattern', () => {
    it('should pass when output matches regex', () => {
      const assertion: Assertion = { type: 'pattern', value: 'Hello.*World' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })

    it('should fail when output does not match regex', () => {
      const assertion: Assertion = { type: 'pattern', value: '^Goodbye' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
    })

    it('should handle invalid regex gracefully', () => {
      const assertion: Assertion = { type: 'pattern', value: '[invalid' }
      const result = createMockResult()

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
      expect(assertionResult.message).toContain('Invalid regex')
    })
  })

  describe('no-pattern', () => {
    it('should pass when output does not match regex', () => {
      const assertion: Assertion = { type: 'no-pattern', value: '^Goodbye' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })

    it('should fail when output matches regex', () => {
      const assertion: Assertion = { type: 'no-pattern', value: 'Hello' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
    })
  })

  describe('equals', () => {
    it('should pass when output equals value exactly', () => {
      const assertion: Assertion = { type: 'equals', value: 'Hello, World!' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })

    it('should fail when output does not equal value', () => {
      const assertion: Assertion = { type: 'equals', value: 'Hello' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
    })
  })

  describe('not-equals', () => {
    it('should pass when output does not equal value', () => {
      const assertion: Assertion = { type: 'not-equals', value: 'Goodbye' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })

    it('should fail when output equals value', () => {
      const assertion: Assertion = { type: 'not-equals', value: 'Hello, World!' }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
    })
  })

  describe('json-schema', () => {
    it('should pass when output matches schema', () => {
      const assertion: Assertion = {
        type: 'json-schema',
        schema: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string' },
          },
        },
      }
      const result = createMockResult({ output: '{"name": "Alice"}' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })

    it('should fail when output does not match schema', () => {
      const assertion: Assertion = {
        type: 'json-schema',
        schema: {
          type: 'object',
          required: ['name'],
        },
      }
      const result = createMockResult({ output: '{"age": 25}' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
    })

    it('should fail when output is not valid JSON', () => {
      const assertion: Assertion = {
        type: 'json-schema',
        schema: { type: 'object' },
      }
      const result = createMockResult({ output: 'not json' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
      expect(assertionResult.message).toContain('not valid JSON')
    })

    it('should fail when no schema is provided', () => {
      const assertion: Assertion = { type: 'json-schema' }
      const result = createMockResult()

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
      expect(assertionResult.message).toContain('No schema')
    })
  })

  describe('custom', () => {
    it('should pass when custom function returns true', () => {
      const assertion: Assertion = {
        type: 'custom',
        fn: (r) => r.output.includes('Hello'),
      }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })

    it('should fail when custom function returns false', () => {
      const assertion: Assertion = {
        type: 'custom',
        fn: (r) => r.output.includes('Goodbye'),
      }
      const result = createMockResult({ output: 'Hello, World!' })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
    })

    it('should fail when custom function throws', () => {
      const assertion: Assertion = {
        type: 'custom',
        fn: () => {
          throw new Error('Test error')
        },
      }
      const result = createMockResult()

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
      expect(assertionResult.message).toContain('Test error')
    })

    it('should fail when no function is provided', () => {
      const assertion: Assertion = { type: 'custom' }
      const result = createMockResult()

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(false)
      expect(assertionResult.message).toContain('No function')
    })
  })

  describe('toolCalls target', () => {
    it('should check toolCalls when target is toolCalls', () => {
      const assertion: Assertion = {
        type: 'contains',
        value: 'read',
        target: 'toolCalls',
      }
      const result = createMockResult({
        toolCalls: [{ name: 'read', input: {}, output: 'content', duration: 50 }],
      })

      const assertionResult = runAssertion(assertion, result)

      expect(assertionResult.passed).toBe(true)
    })
  })
})

describe('runAssertions', () => {
  it('should run all assertions and return results', () => {
    const assertionsList: Assertion[] = [
      { type: 'contains', value: 'Hello' },
      { type: 'not-contains', value: 'Goodbye' },
      { type: 'pattern', value: 'World' },
    ]
    const result = createMockResult({ output: 'Hello, World!' })

    const results = runAssertions(assertionsList, result)

    expect(results).toHaveLength(3)
    expect(results.every((r) => r.passed)).toBe(true)
  })
})

describe('assertion helpers', () => {
  it('should create contains assertion', () => {
    const assertion = assertions.contains('test')
    expect(assertion.type).toBe('contains')
    expect(assertion.value).toBe('test')
  })

  it('should create notContains assertion', () => {
    const assertion = assertions.notContains('test')
    expect(assertion.type).toBe('not-contains')
    expect(assertion.value).toBe('test')
  })

  it('should create matches assertion', () => {
    const assertion = assertions.matches('\\d+')
    expect(assertion.type).toBe('pattern')
    expect(assertion.value).toBe('\\d+')
  })

  it('should create jsonSchema assertion', () => {
    const schema = { type: 'object' }
    const assertion = assertions.jsonSchema(schema)
    expect(assertion.type).toBe('json-schema')
    expect(assertion.schema).toBe(schema)
  })

  it('should create custom assertion', () => {
    const fn = () => true
    const assertion = assertions.custom(fn, 'Test assertion')
    expect(assertion.type).toBe('custom')
    expect(assertion.fn).toBe(fn)
    expect(assertion.description).toBe('Test assertion')
  })
})

describe('createAssertion', () => {
  it('should create assertion with type and value', () => {
    const assertion = createAssertion('contains', 'test')
    expect(assertion.type).toBe('contains')
    expect(assertion.value).toBe('test')
  })

  it('should create assertion with options', () => {
    const assertion = createAssertion('contains', 'test', {
      target: 'toolCalls',
      description: 'Test',
    })
    expect(assertion.target).toBe('toolCalls')
    expect(assertion.description).toBe('Test')
  })
})

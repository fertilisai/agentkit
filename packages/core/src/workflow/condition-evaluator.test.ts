import { describe, it, expect } from 'vitest'
import {
  evaluateTemplate,
  evaluateCondition,
  hasTemplateExpressions,
  extractTemplateVariables,
} from './condition-evaluator.js'
import type { WorkflowContext } from './types.js'

function createContext(
  overrides: Partial<WorkflowContext> = {}
): WorkflowContext {
  return {
    inputs: {},
    stepResults: new Map(),
    variables: {},
    ...overrides,
  }
}

describe('evaluateTemplate', () => {
  it('should return raw value for single expression', () => {
    const context = createContext({
      variables: { count: 42 },
    })

    const result = evaluateTemplate('{{count}}', context)
    expect(result).toBe(42)
  })

  it('should interpolate multiple expressions into string', () => {
    const context = createContext({
      inputs: { name: 'Alice' },
      variables: { greeting: 'Hello' },
    })

    const result = evaluateTemplate('{{greeting}}, {{name}}!', context)
    expect(result).toBe('Hello, Alice!')
  })

  it('should handle nested property access', () => {
    const context = createContext({
      variables: {
        user: {
          profile: {
            name: 'Bob',
          },
        },
      },
    })

    const result = evaluateTemplate('{{user.profile.name}}', context)
    expect(result).toBe('Bob')
  })

  it('should access step results by step ID', () => {
    const context = createContext()
    context.stepResults.set('research', {
      stepId: 'research',
      status: 'success',
      output: { notes: 'Some research notes' },
      duration: 100,
      retryCount: 0,
    })

    const result = evaluateTemplate('{{research.notes}}', context)
    expect(result).toBe('Some research notes')
  })

  it('should apply slugify filter', () => {
    const context = createContext({
      variables: { title: 'Hello World Example' },
    })

    const result = evaluateTemplate('{{title | slugify}}', context)
    expect(result).toBe('hello-world-example')
  })

  it('should apply wordCount filter', () => {
    const context = createContext({
      variables: { text: 'The quick brown fox jumps over the lazy dog' },
    })

    const result = evaluateTemplate('{{text | wordCount}}', context)
    expect(result).toBe(9)
  })

  it('should apply uppercase filter', () => {
    const context = createContext({
      variables: { name: 'alice' },
    })

    const result = evaluateTemplate('{{name | uppercase}}', context)
    expect(result).toBe('ALICE')
  })

  it('should apply lowercase filter', () => {
    const context = createContext({
      variables: { name: 'ALICE' },
    })

    const result = evaluateTemplate('{{name | lowercase}}', context)
    expect(result).toBe('alice')
  })

  it('should apply length filter to array', () => {
    const context = createContext({
      variables: { items: [1, 2, 3, 4, 5] },
    })

    const result = evaluateTemplate('{{items | length}}', context)
    expect(result).toBe(5)
  })

  it('should apply length filter to string', () => {
    const context = createContext({
      variables: { name: 'hello' },
    })

    const result = evaluateTemplate('{{name | length}}', context)
    expect(result).toBe(5)
  })

  it('should apply first filter', () => {
    const context = createContext({
      variables: { items: ['a', 'b', 'c'] },
    })

    const result = evaluateTemplate('{{items | first}}', context)
    expect(result).toBe('a')
  })

  it('should apply last filter', () => {
    const context = createContext({
      variables: { items: ['a', 'b', 'c'] },
    })

    const result = evaluateTemplate('{{items | last}}', context)
    expect(result).toBe('c')
  })

  it('should apply json filter', () => {
    const context = createContext({
      variables: { data: { a: 1, b: 2 } },
    })

    const result = evaluateTemplate('{{data | json}}', context)
    expect(result).toBe('{"a":1,"b":2}')
  })

  it('should return undefined for missing variables', () => {
    const context = createContext()

    const result = evaluateTemplate('{{missing}}', context)
    expect(result).toBeUndefined()
  })

  it('should handle text without templates', () => {
    const context = createContext()

    const result = evaluateTemplate('No templates here', context)
    expect(result).toBe('No templates here')
  })
})

describe('evaluateCondition', () => {
  it('should return true for truthy values', () => {
    const context = createContext({
      variables: { hasData: true },
    })

    expect(evaluateCondition('{{hasData}}', context)).toBe(true)
  })

  it('should return false for falsy values', () => {
    const context = createContext({
      variables: { hasData: false },
    })

    expect(evaluateCondition('{{hasData}}', context)).toBe(false)
  })

  it('should evaluate greater than comparison', () => {
    const context = createContext({
      variables: { count: 10 },
    })

    expect(evaluateCondition('{{count > 5}}', context)).toBe(true)
    expect(evaluateCondition('{{count > 15}}', context)).toBe(false)
  })

  it('should evaluate less than comparison', () => {
    const context = createContext({
      variables: { count: 10 },
    })

    expect(evaluateCondition('{{count < 15}}', context)).toBe(true)
    expect(evaluateCondition('{{count < 5}}', context)).toBe(false)
  })

  it('should evaluate equality comparison', () => {
    const context = createContext({
      variables: { status: 'ready' },
    })

    expect(evaluateCondition('{{status == "ready"}}', context)).toBe(true)
    expect(evaluateCondition('{{status == "pending"}}', context)).toBe(false)
  })

  it('should evaluate strict equality', () => {
    const context = createContext({
      variables: { value: 1 },
    })

    expect(evaluateCondition('{{value === 1}}', context)).toBe(true)
    expect(evaluateCondition('{{value === "1"}}', context)).toBe(false)
  })

  it('should evaluate inequality', () => {
    const context = createContext({
      variables: { status: 'ready' },
    })

    expect(evaluateCondition('{{status != "pending"}}', context)).toBe(true)
    expect(evaluateCondition('{{status != "ready"}}', context)).toBe(false)
  })

  it('should evaluate logical AND', () => {
    const context = createContext({
      variables: { a: true, b: true },
    })

    expect(evaluateCondition('{{a && b}}', context)).toBe(true)

    context.variables.b = false
    expect(evaluateCondition('{{a && b}}', context)).toBe(false)
  })

  it('should evaluate logical OR', () => {
    const context = createContext({
      variables: { a: false, b: true },
    })

    expect(evaluateCondition('{{a || b}}', context)).toBe(true)

    context.variables.b = false
    expect(evaluateCondition('{{a || b}}', context)).toBe(false)
  })

  it('should evaluate negation', () => {
    const context = createContext({
      variables: { isEmpty: false },
    })

    expect(evaluateCondition('{{!isEmpty}}', context)).toBe(true)

    context.variables.isEmpty = true
    expect(evaluateCondition('{{!isEmpty}}', context)).toBe(false)
  })

  it('should evaluate nested property comparisons', () => {
    const context = createContext({
      variables: {
        result: {
          data: {
            count: 100,
          },
        },
      },
    })

    expect(evaluateCondition('{{result.data.count > 50}}', context)).toBe(true)
  })

  it('should work without braces', () => {
    const context = createContext({
      variables: { count: 10 },
    })

    expect(evaluateCondition('count > 5', context)).toBe(true)
  })

  it('should return false for missing variables', () => {
    const context = createContext()

    expect(evaluateCondition('{{missing}}', context)).toBe(false)
  })

  it('should handle array length comparison', () => {
    const context = createContext({
      variables: { items: [1, 2, 3] },
    })

    expect(evaluateCondition('{{items.length > 0}}', context)).toBe(true)
    expect(evaluateCondition('{{items.length > 5}}', context)).toBe(false)
  })
})

describe('hasTemplateExpressions', () => {
  it('should return true for text with templates', () => {
    expect(hasTemplateExpressions('Hello {{name}}')).toBe(true)
  })

  it('should return false for text without templates', () => {
    expect(hasTemplateExpressions('Hello world')).toBe(false)
  })

  it('should detect multiple templates', () => {
    expect(hasTemplateExpressions('{{a}} and {{b}}')).toBe(true)
  })
})

describe('extractTemplateVariables', () => {
  it('should extract single variable', () => {
    const vars = extractTemplateVariables('{{name}}')
    expect(vars).toEqual(['name'])
  })

  it('should extract multiple variables', () => {
    const vars = extractTemplateVariables('{{greeting}}, {{name}}!')
    expect(vars).toEqual(['greeting', 'name'])
  })

  it('should extract root variable from nested path', () => {
    const vars = extractTemplateVariables('{{user.profile.name}}')
    expect(vars).toEqual(['user'])
  })

  it('should extract variable before pipe filter', () => {
    const vars = extractTemplateVariables('{{title | slugify}}')
    expect(vars).toEqual(['title'])
  })

  it('should deduplicate variables', () => {
    const vars = extractTemplateVariables('{{name}} and {{name}}')
    expect(vars).toEqual(['name'])
  })

  it('should return empty array for no templates', () => {
    const vars = extractTemplateVariables('No templates')
    expect(vars).toEqual([])
  })
})

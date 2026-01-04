import { describe, it, expect } from 'vitest'
import { parseEvalYaml, validateEvalDefinition } from './eval-parser.js'

describe('parseEvalYaml', () => {
  it('should parse a simple evaluation', () => {
    const yaml = `
name: simple-eval
agent: code-assistant
cases:
  - id: test1
    input: "Write hello world"
    assertions:
      - type: contains
        value: "hello"
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.name).toBe('simple-eval')
    expect(evalDef.agent).toBe('code-assistant')
    expect(evalDef.cases).toHaveLength(1)
    expect(evalDef.cases[0]!.id).toBe('test1')
    expect(evalDef.cases[0]!.assertions).toHaveLength(1)
    expect(evalDef.metrics).toContain('accuracy')
  })

  it('should parse evaluation with multiple cases', () => {
    const yaml = `
name: multi-case-eval
agent: code-assistant
cases:
  - id: test1
    input: "First test"
    assertions:
      - type: contains
        value: "test"
  - id: test2
    input: "Second test"
    description: "Testing second case"
    assertions:
      - type: pattern
        value: '\\w+'
metrics:
  - accuracy
  - latency
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.cases).toHaveLength(2)
    expect(evalDef.cases[1]!.description).toBe('Testing second case')
    expect(evalDef.metrics).toEqual(['accuracy', 'latency'])
  })

  it('should parse case with multiple assertions', () => {
    const yaml = `
name: multi-assertion-eval
agent: code-assistant
cases:
  - id: test1
    input: "Generate code"
    assertions:
      - type: contains
        value: "function"
      - type: not-contains
        value: "error"
      - type: pattern
        value: '^\\s*function'
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.cases[0]!.assertions).toHaveLength(3)
    expect(evalDef.cases[0]!.assertions[0]!.type).toBe('contains')
    expect(evalDef.cases[0]!.assertions[1]!.type).toBe('not-contains')
    expect(evalDef.cases[0]!.assertions[2]!.type).toBe('pattern')
  })

  it('should parse case with target specification', () => {
    const yaml = `
name: target-eval
agent: code-assistant
cases:
  - id: test1
    input: "Use a tool"
    assertions:
      - type: contains
        value: "read"
        target: toolCalls
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.cases[0]!.assertions[0]!.target).toBe('toolCalls')
  })

  it('should parse case with fixtures', () => {
    const yaml = `
name: fixture-eval
agent: code-assistant
cases:
  - id: test1
    input: "Refactor this code"
    fixtures:
      - source: fixtures/input.ts
        dest: src/index.ts
    assertions:
      - type: contains
        value: "refactored"
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.cases[0]!.fixtures).toHaveLength(1)
    expect(evalDef.cases[0]!.fixtures![0]!.source).toBe('fixtures/input.ts')
    expect(evalDef.cases[0]!.fixtures![0]!.dest).toBe('src/index.ts')
  })

  it('should parse case with timeout and tags', () => {
    const yaml = `
name: tagged-eval
agent: code-assistant
cases:
  - id: test1
    input: "Long running task"
    timeout: 60000
    tags:
      - slow
      - integration
    assertions:
      - type: contains
        value: "done"
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.cases[0]!.timeout).toBe(60000)
    expect(evalDef.cases[0]!.tags).toEqual(['slow', 'integration'])
  })

  it('should parse json-schema assertion', () => {
    const yaml = `
name: schema-eval
agent: code-assistant
cases:
  - id: test1
    input: "Generate JSON"
    assertions:
      - type: json-schema
        schema:
          type: object
          required:
            - name
          properties:
            name:
              type: string
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    const assertion = evalDef.cases[0]!.assertions[0]!
    expect(assertion.type).toBe('json-schema')
    expect(assertion.schema).toEqual({
      type: 'object',
      required: ['name'],
      properties: { name: { type: 'string' } },
    })
  })

  it('should parse setup and teardown commands', () => {
    const yaml = `
name: setup-eval
agent: code-assistant
setup:
  - npm install
  - npm run build
teardown:
  - npm run clean
cases:
  - id: test1
    input: "Run tests"
    assertions:
      - type: contains
        value: "pass"
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.setup).toEqual(['npm install', 'npm run build'])
    expect(evalDef.teardown).toEqual(['npm run clean'])
  })

  it('should normalize assertion types', () => {
    const yaml = `
name: normalize-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: notContains
        value: "error"
      - type: regex
        value: '\\d+'
      - type: schema
        schema:
          type: string
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.cases[0]!.assertions[0]!.type).toBe('not-contains')
    expect(evalDef.cases[0]!.assertions[1]!.type).toBe('pattern')
    expect(evalDef.cases[0]!.assertions[2]!.type).toBe('json-schema')
  })

  it('should normalize metric types', () => {
    const yaml = `
name: metric-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: contains
        value: "test"
metrics:
  - tokens
  - toolCalls
  - cost
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.metrics).toEqual(['tokenUsage', 'toolCalls', 'cost'])
  })

  it('should use default metrics when none specified', () => {
    const yaml = `
name: default-metrics-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: contains
        value: "test"
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.metrics).toEqual(['accuracy', 'latency', 'tokenUsage'])
  })

  it('should auto-generate case IDs', () => {
    const yaml = `
name: auto-id-eval
agent: code-assistant
cases:
  - input: "First"
    assertions:
      - type: contains
        value: "test"
  - input: "Second"
    assertions:
      - type: contains
        value: "test"
metrics:
  - accuracy
`
    const evalDef = parseEvalYaml(yaml)

    expect(evalDef.cases[0]!.id).toBe('case-0')
    expect(evalDef.cases[1]!.id).toBe('case-1')
  })
})

describe('validateEvalDefinition', () => {
  it('should validate a correct evaluation', () => {
    const evalDef = parseEvalYaml(`
name: valid-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: contains
        value: "test"
metrics:
  - accuracy
`)
    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should fail on missing name', () => {
    const evalDef = parseEvalYaml(`
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: contains
        value: "test"
`)
    evalDef.name = ''

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_NAME')).toBe(true)
  })

  it('should fail on missing agent', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: contains
        value: "test"
`)

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_AGENT')).toBe(true)
  })

  it('should fail on no cases', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
agent: code-assistant
`)

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'NO_CASES')).toBe(true)
  })

  it('should fail on duplicate case IDs', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
agent: code-assistant
cases:
  - id: test1
    input: "First"
    assertions:
      - type: contains
        value: "test"
  - id: test1
    input: "Second"
    assertions:
      - type: contains
        value: "test"
`)

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'DUPLICATE_CASE_ID')).toBe(true)
  })

  it('should fail on missing input', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
agent: code-assistant
cases:
  - id: test1
    assertions:
      - type: contains
        value: "test"
`)

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_INPUT')).toBe(true)
  })

  it('should fail on no assertions', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
`)

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'NO_ASSERTIONS')).toBe(true)
  })

  it('should fail on missing assertion value for contains type', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: contains
`)

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_ASSERTION_VALUE')).toBe(true)
  })

  it('should fail on missing schema for json-schema type', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: json-schema
`)

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_SCHEMA')).toBe(true)
  })

  it('should fail on invalid timeout', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    timeout: -100
    assertions:
      - type: contains
        value: "test"
`)

    const result = validateEvalDefinition(evalDef)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'INVALID_TIMEOUT')).toBe(true)
  })

  it('should warn on no metrics', () => {
    const evalDef = parseEvalYaml(`
name: test-eval
agent: code-assistant
cases:
  - id: test1
    input: "Test"
    assertions:
      - type: contains
        value: "test"
`)
    evalDef.metrics = []

    const result = validateEvalDefinition(evalDef)

    expect(result.warnings.some((w) => w.includes('No metrics'))).toBe(true)
  })
})

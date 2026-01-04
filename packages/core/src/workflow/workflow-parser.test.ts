import { describe, it, expect } from 'vitest'
import {
  parseWorkflowYaml,
  validateWorkflowDefinition,
} from './workflow-parser.js'

describe('parseWorkflowYaml', () => {
  it('should parse a simple workflow', () => {
    const yaml = `
name: simple-workflow
description: A simple workflow
steps:
  - id: step1
    prompt: "Do something"
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.name).toBe('simple-workflow')
    expect(workflow.description).toBe('A simple workflow')
    expect(workflow.steps).toHaveLength(1)
    expect(workflow.steps[0]!.id).toBe('step1')
    expect(workflow.steps[0]!.prompt).toBe('Do something')
  })

  it('should parse workflow with inputs', () => {
    const yaml = `
name: input-workflow
inputs:
  topic:
    type: string
    required: true
  style:
    type: enum
    values:
      - blog
      - technical
      - casual
    default: blog
steps:
  - id: write
    prompt: "Write about {{topic}} in {{style}} style"
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.inputs?.topic?.type).toBe('string')
    expect(workflow.inputs?.topic?.required).toBe(true)
    expect(workflow.inputs?.style?.type).toBe('enum')
    expect(workflow.inputs?.style?.values).toEqual(['blog', 'technical', 'casual'])
    expect(workflow.inputs?.style?.default).toBe('blog')
  })

  it('should parse workflow with triggers', () => {
    const yaml = `
name: triggered-workflow
triggers:
  - command: run-pipeline
  - schedule: "0 9 * * MON"
steps:
  - id: step1
    prompt: "Do work"
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.triggers).toHaveLength(2)
    expect(workflow.triggers?.[0]?.command).toBe('run-pipeline')
    expect(workflow.triggers?.[1]?.schedule).toBe('0 9 * * MON')
  })

  it('should parse workflow with gates', () => {
    const yaml = `
name: gated-workflow
steps:
  - id: step1
    prompt: "Generate data"
  - id: step2
    prompt: "Process data"
    gate:
      condition: "{{step1.output.length > 100}}"
      onFail: skip
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.steps[1]!.gate?.condition).toBe('{{step1.output.length > 100}}')
    expect(workflow.steps[1]!.gate?.onFail).toBe('skip')
  })

  it('should parse workflow with parallel steps', () => {
    const yaml = `
name: parallel-workflow
steps:
  - id: reviews
    parallel:
      - id: security
        prompt: "Review for security"
      - id: performance
        prompt: "Review for performance"
      - id: style
        prompt: "Review for style"
    aggregate: all
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.steps[0]!.parallel).toHaveLength(3)
    expect(workflow.steps[0]!.parallel?.[0]?.id).toBe('security')
    expect(workflow.steps[0]!.aggregate).toBe('all')
  })

  it('should parse workflow with tool step', () => {
    const yaml = `
name: tool-workflow
steps:
  - id: write-file
    tool: write
    args:
      path: "{{topic | slugify}}.md"
      content: "{{writeContent}}"
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.steps[0]!.tool).toBe('write')
    expect(workflow.steps[0]!.args?.path).toBe('{{topic | slugify}}.md')
  })

  it('should parse workflow with outputs', () => {
    const yaml = `
name: output-workflow
steps:
  - id: generate
    prompt: "Generate content"
outputs:
  content: "{{generate}}"
  wordCount: "{{generate | wordCount}}"
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.outputs?.content).toBe('{{generate}}')
    expect(workflow.outputs?.wordCount).toBe('{{generate | wordCount}}')
  })

  it('should normalize input types', () => {
    const yaml = `
name: type-workflow
inputs:
  count:
    type: number
  enabled:
    type: boolean
  items:
    type: array
steps:
  - id: step1
    prompt: "Process"
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.inputs?.count?.type).toBe('number')
    expect(workflow.inputs?.enabled?.type).toBe('boolean')
    expect(workflow.inputs?.items?.type).toBe('array')
  })

  it('should auto-generate step IDs if missing', () => {
    const yaml = `
name: auto-id-workflow
steps:
  - prompt: "First step"
  - prompt: "Second step"
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.steps[0]!.id).toBe('step-0')
    expect(workflow.steps[1]!.id).toBe('step-1')
  })

  it('should parse step with agent reference', () => {
    const yaml = `
name: agent-workflow
steps:
  - id: research
    agent: researcher
    prompt: "Research {{topic}}"
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.steps[0]!.agent).toBe('researcher')
    expect(workflow.steps[0]!.prompt).toBe('Research {{topic}}')
  })

  it('should parse step with timeout and retries', () => {
    const yaml = `
name: retry-workflow
steps:
  - id: step1
    prompt: "Do something"
    timeout: 30000
    retries: 3
`
    const workflow = parseWorkflowYaml(yaml)

    expect(workflow.steps[0]!.timeout).toBe(30000)
    expect(workflow.steps[0]!.retries).toBe(3)
  })
})

describe('validateWorkflowDefinition', () => {
  it('should validate a correct workflow', () => {
    const workflow = parseWorkflowYaml(`
name: valid-workflow
steps:
  - id: step1
    prompt: "Do something"
`)
    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should fail on missing name', () => {
    const workflow = parseWorkflowYaml(`
steps:
  - id: step1
    prompt: "Do something"
`)
    workflow.name = ''

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_NAME')).toBe(true)
  })

  it('should fail on no steps', () => {
    const workflow = parseWorkflowYaml(`
name: empty-workflow
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'NO_STEPS')).toBe(true)
  })

  it('should fail on missing step ID', () => {
    const workflow = parseWorkflowYaml(`
name: bad-workflow
steps:
  - prompt: "Do something"
`)
    workflow.steps[0]!.id = ''

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_STEP_ID')).toBe(true)
  })

  it('should fail on duplicate step IDs', () => {
    const workflow = parseWorkflowYaml(`
name: dup-workflow
steps:
  - id: step1
    prompt: "First"
  - id: step1
    prompt: "Duplicate"
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'DUPLICATE_STEP_ID')).toBe(true)
  })

  it('should fail on step without action', () => {
    const workflow = parseWorkflowYaml(`
name: no-action-workflow
steps:
  - id: step1
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'NO_ACTION')).toBe(true)
  })

  it('should fail on gate without condition', () => {
    const workflow = parseWorkflowYaml(`
name: bad-gate-workflow
steps:
  - id: step1
    prompt: "Do something"
    gate:
      onFail: skip
`)
    workflow.steps[0]!.gate!.condition = ''

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'GATE_NO_CONDITION')).toBe(true)
  })

  it('should fail on invalid gate onFail action', () => {
    const workflow = parseWorkflowYaml(`
name: bad-gate-workflow
steps:
  - id: step1
    prompt: "Do something"
    gate:
      condition: "{{hasData}}"
      onFail: invalid
`)
    // Force invalid action
    workflow.steps[0]!.gate!.onFail = 'invalid' as 'skip'

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'GATE_INVALID_ON_FAIL')).toBe(true)
  })

  it('should warn on fallback gate without fallbackStep', () => {
    const workflow = parseWorkflowYaml(`
name: fallback-workflow
steps:
  - id: step1
    prompt: "Do something"
    gate:
      condition: "{{hasData}}"
      onFail: fallback
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.warnings.some((w) => w.code === 'GATE_NO_FALLBACK_STEP')).toBe(true)
  })

  it('should fail on input without type', () => {
    const workflow = parseWorkflowYaml(`
name: bad-input-workflow
inputs:
  topic:
    required: true
steps:
  - id: step1
    prompt: "Process {{topic}}"
`)
    workflow.inputs!.topic!.type = undefined as unknown as 'string'

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'INPUT_NO_TYPE')).toBe(true)
  })

  it('should fail on enum input without values', () => {
    const workflow = parseWorkflowYaml(`
name: bad-enum-workflow
inputs:
  style:
    type: enum
steps:
  - id: step1
    prompt: "Write in {{style}}"
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'ENUM_NO_VALUES')).toBe(true)
  })

  it('should fail on invalid timeout', () => {
    const workflow = parseWorkflowYaml(`
name: bad-timeout-workflow
steps:
  - id: step1
    prompt: "Do something"
    timeout: -100
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'INVALID_TIMEOUT')).toBe(true)
  })

  it('should fail on invalid retries', () => {
    const workflow = parseWorkflowYaml(`
name: bad-retries-workflow
steps:
  - id: step1
    prompt: "Do something"
    retries: -1
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'INVALID_RETRIES')).toBe(true)
  })

  it('should validate parallel steps', () => {
    const workflow = parseWorkflowYaml(`
name: parallel-workflow
steps:
  - id: reviews
    parallel:
      - id: security
        prompt: "Security review"
      - id: performance
        prompt: "Performance review"
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(true)
  })

  it('should fail on empty parallel steps', () => {
    const workflow = parseWorkflowYaml(`
name: empty-parallel-workflow
steps:
  - id: reviews
    parallel: []
`)

    const result = validateWorkflowDefinition(workflow)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'PARALLEL_EMPTY')).toBe(true)
  })
})

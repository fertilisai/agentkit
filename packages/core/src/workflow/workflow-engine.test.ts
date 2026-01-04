import { describe, it, expect, vi } from 'vitest'
import { executeWorkflow, createWorkflowRunner } from './workflow-engine.js'
import { parseWorkflowYaml } from './workflow-parser.js'
import type { ModelAdapter } from '../adapters/types.js'
import type { Tool } from '../tools/types.js'

function createMockAdapter(): ModelAdapter {
  return {
    complete: vi.fn().mockResolvedValue({
      content: 'Mock response',
      finishReason: 'stop',
      tokens: { input: 10, output: 20 },
    }),
    stream: vi.fn(),
  }
}

function createMockTool(returnValue: unknown = 'Tool result'): Tool {
  return {
    name: 'mock-tool',
    description: 'A mock tool',
    inputSchema: {},
    execute: vi.fn().mockResolvedValue(returnValue),
  }
}

describe('executeWorkflow', () => {
  it('should execute a simple workflow', async () => {
    const workflow = parseWorkflowYaml(`
name: simple-workflow
steps:
  - id: step1
    prompt: "Do something"
`)
    const adapter = createMockAdapter()

    const result = await executeWorkflow(workflow, { adapter })

    expect(result.status).toBe('completed')
    expect(result.steps).toHaveLength(1)
    expect(result.steps[0]!.status).toBe('success')
    expect(adapter.complete).toHaveBeenCalled()
  })

  it('should pass inputs to context', async () => {
    const workflow = parseWorkflowYaml(`
name: input-workflow
inputs:
  topic:
    type: string
steps:
  - id: step1
    prompt: "Write about {{topic}}"
`)
    const adapter = createMockAdapter()

    await executeWorkflow(workflow, {
      adapter,
      inputs: { topic: 'AI Agents' },
    })

    expect(adapter.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            content: 'Write about AI Agents',
          }),
        ]),
      })
    )
  })

  it('should fail on missing required input', async () => {
    const workflow = parseWorkflowYaml(`
name: required-input-workflow
inputs:
  topic:
    type: string
    required: true
steps:
  - id: step1
    prompt: "Write about {{topic}}"
`)

    const result = await executeWorkflow(workflow, {})

    expect(result.status).toBe('failed')
    expect(result.error).toContain('Input validation failed')
  })

  it('should apply default input values', async () => {
    const workflow = parseWorkflowYaml(`
name: default-input-workflow
inputs:
  style:
    type: string
    default: casual
steps:
  - id: step1
    prompt: "Write in {{style}} style"
`)
    const adapter = createMockAdapter()

    await executeWorkflow(workflow, { adapter })

    expect(adapter.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            content: 'Write in casual style',
          }),
        ]),
      })
    )
  })

  it('should execute tool-based steps', async () => {
    const workflow = parseWorkflowYaml(`
name: tool-workflow
steps:
  - id: step1
    tool: write
    args:
      path: output.txt
      content: Hello
`)
    const writeTool = createMockTool()

    const result = await executeWorkflow(workflow, {
      tools: { write: writeTool },
    })

    expect(result.status).toBe('completed')
    expect(writeTool.execute).toHaveBeenCalledWith({
      path: 'output.txt',
      content: 'Hello',
    })
  })

  it('should skip steps when condition is false', async () => {
    const workflow = parseWorkflowYaml(`
name: conditional-workflow
steps:
  - id: step1
    prompt: "First step"
  - id: step2
    prompt: "Conditional step"
    condition: "{{step1 == 'skip-me'}}"
`)
    const adapter = createMockAdapter()

    const result = await executeWorkflow(workflow, { adapter })

    expect(result.steps[1]!.status).toBe('skipped')
    expect(adapter.complete).toHaveBeenCalledTimes(1) // Only step1
  })

  it('should call onStep callback for each step', async () => {
    const workflow = parseWorkflowYaml(`
name: callback-workflow
steps:
  - id: step1
    prompt: "First"
  - id: step2
    prompt: "Second"
`)
    const adapter = createMockAdapter()
    const onStep = vi.fn()

    await executeWorkflow(workflow, { adapter, onStep })

    expect(onStep).toHaveBeenCalledTimes(2)
    expect(onStep).toHaveBeenCalledWith(expect.objectContaining({ stepId: 'step1' }))
    expect(onStep).toHaveBeenCalledWith(expect.objectContaining({ stepId: 'step2' }))
  })

  it('should call onCheckpoint callback for each step', async () => {
    const workflow = parseWorkflowYaml(`
name: checkpoint-workflow
steps:
  - id: step1
    prompt: "First"
  - id: step2
    prompt: "Second"
`)
    const adapter = createMockAdapter()
    const onCheckpoint = vi.fn()

    await executeWorkflow(workflow, { adapter, onCheckpoint })

    expect(onCheckpoint).toHaveBeenCalledTimes(2)
    expect(onCheckpoint).toHaveBeenCalledWith(
      expect.objectContaining({
        workflowName: 'checkpoint-workflow',
        currentStepIndex: 0,
      })
    )
  })

  it('should handle step failure', async () => {
    const workflow = parseWorkflowYaml(`
name: failing-workflow
steps:
  - id: step1
    tool: failing-tool
`)
    const failingTool: Tool = {
      name: 'failing-tool',
      description: 'A tool that fails',
      inputSchema: {},
      execute: vi.fn().mockRejectedValue(new Error('Tool failed')),
    }

    const result = await executeWorkflow(workflow, {
      tools: { 'failing-tool': failingTool },
    })

    expect(result.steps[0]!.status).toBe('failed')
    expect(result.steps[0]!.error).toBe('Tool failed')
  })

  it('should respect abort signal', async () => {
    const workflow = parseWorkflowYaml(`
name: abortable-workflow
steps:
  - id: step1
    prompt: "First"
  - id: step2
    prompt: "Second"
`)
    const abortController = new AbortController()
    abortController.abort()

    const result = await executeWorkflow(workflow, {
      abortSignal: abortController.signal,
    })

    expect(result.status).toBe('aborted')
    // When aborted before starting, no steps are executed
    expect(result.steps.length).toBe(0)
  })

  it('should evaluate output templates', async () => {
    const workflow = parseWorkflowYaml(`
name: output-workflow
steps:
  - id: generate
    prompt: "Generate content"
outputs:
  content: "{{generate}}"
`)
    const adapter = createMockAdapter()

    const result = await executeWorkflow(workflow, { adapter })

    expect(result.outputs.content).toBe('Mock response')
  })
})

describe('createWorkflowRunner', () => {
  it('should create a runner that can execute workflow', async () => {
    const workflow = parseWorkflowYaml(`
name: runner-workflow
steps:
  - id: step1
    prompt: "Do something"
`)
    const adapter = createMockAdapter()

    const runner = createWorkflowRunner(workflow, { adapter })
    const result = await runner.run()

    expect(result.status).toBe('completed')
    expect(runner.getStatus()).toBe('completed')
  })

  it('should support input passing to run', async () => {
    const workflow = parseWorkflowYaml(`
name: runner-input-workflow
inputs:
  topic:
    type: string
steps:
  - id: step1
    prompt: "Write about {{topic}}"
`)
    const adapter = createMockAdapter()

    const runner = createWorkflowRunner(workflow, { adapter })
    await runner.run({ topic: 'Testing' })

    expect(adapter.complete).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            content: 'Write about Testing',
          }),
        ]),
      })
    )
  })

  it('should track current step', async () => {
    const workflow = parseWorkflowYaml(`
name: tracking-workflow
steps:
  - id: step1
    prompt: "First"
  - id: step2
    prompt: "Second"
`)
    const adapter = createMockAdapter()
    const runner = createWorkflowRunner(workflow, { adapter })

    await runner.run()

    const currentStep = runner.getCurrentStep()
    expect(currentStep?.stepId).toBe('step2')
  })

  it('should throw if run called while running', async () => {
    const workflow = parseWorkflowYaml(`
name: concurrent-workflow
steps:
  - id: step1
    prompt: "Slow step"
`)
    const adapter: ModelAdapter = {
      complete: vi.fn().mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100))
      ),
      stream: vi.fn(),
    }

    const runner = createWorkflowRunner(workflow, { adapter })
    const runPromise = runner.run()

    await expect(runner.run()).rejects.toThrow('already running')

    await runPromise
  })

  it('should support cancel', async () => {
    const workflow = parseWorkflowYaml(`
name: cancellable-workflow
steps:
  - id: step1
    prompt: "First"
`)
    const adapter = createMockAdapter()

    const runner = createWorkflowRunner(workflow, { adapter })
    runner.cancel()

    expect(runner.getStatus()).toBe('aborted')
  })
})

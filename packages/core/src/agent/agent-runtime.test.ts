import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AgentRuntime, createAgentRuntime } from './agent-runtime.js'
import type { LLMAdapter, AdapterCompleteResult } from '../adapters/types.js'
import type { StreamChunk } from '../streaming/types.js'
import type { Tool } from '../tools/types.js'
import { z } from 'zod'

// Create a mock adapter
function createMockAdapter(responses: AdapterCompleteResult[] = []): LLMAdapter {
  let callIndex = 0
  return {
    modelId: 'test-model',
    async complete() {
      const response = responses[callIndex] ?? {
        content: 'Default response',
        usage: { input: 10, output: 5, total: 15 },
      }
      callIndex++
      return response
    },
    async *stream() {
      yield { type: 'content' as const, delta: 'Hello', content: 'Hello' }
      yield { type: 'done' as const, usage: { input: 10, output: 5, total: 15 }, stopReason: 'end_turn' as const }
    },
  }
}

// Create mock adapter with tool calls
function createToolCallingAdapter(
  toolCalls: Array<{ name: string; arguments: string }>,
  finalResponse: string = 'Final response'
): LLMAdapter {
  let iteration = 0
  return {
    modelId: 'tool-model',
    async complete() {
      iteration++
      if (iteration === 1) {
        return {
          content: '',
          toolCalls: toolCalls.map((tc, i) => ({
            id: `tc-${i}`,
            ...tc,
          })),
          usage: { input: 10, output: 5, total: 15 },
        }
      }
      return {
        content: finalResponse,
        usage: { input: 5, output: 3, total: 8 },
      }
    },
    async *stream() {
      yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
    },
  }
}

describe('AgentRuntime', () => {
  describe('constructor', () => {
    it('should create agent with default name', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({ adapter })

      expect(agent.name).toBe('agent')
    })

    it('should use provided name', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({
        adapter,
        name: 'my-agent',
      })

      expect(agent.name).toBe('my-agent')
    })

    it('should store config', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({
        adapter,
        name: 'test',
        maxIterations: 50,
      })

      expect(agent.config.name).toBe('test')
      expect(agent.config.maxIterations).toBe(50)
    })

    it('should initialize system prompts', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({
        adapter,
        systemPrompts: ['Prompt 1', 'Prompt 2'],
      })

      expect(agent.config.systemPrompts).toEqual(['Prompt 1', 'Prompt 2'])
    })

    it('should prepend agentMd to system prompts', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({
        adapter,
        agentMd: 'AGENT.md content',
        systemPrompts: ['Other prompt'],
      })

      // The agentMd should be first
      expect(agent.config.agentMd).toBe('AGENT.md content')
    })
  })

  describe('run', () => {
    it('should run with string task', async () => {
      const adapter = createMockAdapter([
        { content: 'Hello!', usage: { input: 10, output: 5, total: 15 } },
      ])
      const agent = new AgentRuntime({ adapter })

      const result = await agent.run('Say hello')

      expect(result.content).toBe('Hello!')
      expect(result.iterations).toBe(1)
    })

    it('should run with options object', async () => {
      const adapter = createMockAdapter([
        { content: 'Response', usage: { input: 10, output: 5, total: 15 } },
      ])
      const agent = new AgentRuntime({ adapter })

      const result = await agent.run({
        task: 'Do something',
        maxIterations: 5,
      })

      expect(result.content).toBe('Response')
    })

    it('should track token usage', async () => {
      const adapter = createMockAdapter([
        { content: 'Response', usage: { input: 100, output: 50, total: 150 } },
      ])
      const agent = new AgentRuntime({ adapter })

      const result = await agent.run('Test')

      expect(result.tokens.input).toBe(100)
      expect(result.tokens.output).toBe(50)
      expect(result.tokens.total).toBe(150)
    })

    it('should return messages', async () => {
      const adapter = createMockAdapter([
        { content: 'Response', usage: { input: 10, output: 5, total: 15 } },
      ])
      const agent = new AgentRuntime({ adapter })

      const result = await agent.run('Test task')

      expect(result.messages.length).toBeGreaterThan(0)
      expect(result.messages.some((m) => m.role === 'user')).toBe(true)
      expect(result.messages.some((m) => m.role === 'assistant')).toBe(true)
    })

    it('should include initial messages', async () => {
      const adapter = createMockAdapter([
        { content: 'Response', usage: { input: 10, output: 5, total: 15 } },
      ])
      const agent = new AgentRuntime({ adapter })

      const result = await agent.run({
        task: 'Continue',
        messages: [
          { id: 'm1', role: 'user', content: 'Previous message', timestamp: new Date() },
        ],
      })

      expect(result.messages.length).toBeGreaterThan(2)
    })

    it('should respect maxIterations', async () => {
      // Adapter that always returns tool calls
      let calls = 0
      const adapter: LLMAdapter = {
        modelId: 'loop-model',
        async complete() {
          calls++
          return {
            content: '',
            toolCalls: [{ id: `tc-${calls}`, name: 'read', arguments: '{"path":"test"}' }],
            usage: { input: 10, output: 5, total: 15 },
          }
        },
        async *stream() {
          yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
        },
      }

      const agent = new AgentRuntime({
        adapter,
        tools: ['read'],
        maxIterations: 3,
      })

      const result = await agent.run('Test')

      expect(result.iterations).toBe(3)
      expect(result.maxIterationsReached).toBe(true)
    })

    it('should handle abort signal', async () => {
      const controller = new AbortController()
      controller.abort()

      const adapter = createMockAdapter([
        { content: 'Response', usage: { input: 10, output: 5, total: 15 } },
      ])
      const agent = new AgentRuntime({ adapter })

      const result = await agent.run({
        task: 'Test',
        abortSignal: controller.signal,
      })

      expect(result.iterations).toBe(0)
    })

    it('should call onToolCall callback', async () => {
      const onToolCall = vi.fn()
      const adapter = createToolCallingAdapter([
        { name: 'read', arguments: '{"path":"/test.txt"}' },
      ])

      const agent = new AgentRuntime({
        adapter,
        tools: ['read'],
      })

      await agent.run({
        task: 'Read file',
        onToolCall,
      })

      expect(onToolCall).toHaveBeenCalledWith('read', '{"path":"/test.txt"}')
    })

    it('should call onToolResult callback', async () => {
      const onToolResult = vi.fn()
      const adapter = createToolCallingAdapter([
        { name: 'glob', arguments: '{"pattern":"*.ts"}' },
      ])

      const agent = new AgentRuntime({
        adapter,
        tools: ['glob'],
      })

      await agent.run({
        task: 'Find files',
        onToolResult,
      })

      expect(onToolResult).toHaveBeenCalled()
    })

    it('should handle tool execution errors', async () => {
      // Create adapter that calls a non-existent tool
      const adapter = createToolCallingAdapter([
        { name: 'nonexistent', arguments: '{}' },
      ])

      const agent = new AgentRuntime({ adapter })

      const result = await agent.run('Test')

      // Should complete without throwing
      expect(result.toolCalls.some((tc) => tc.output && (tc.output as any).error)).toBe(true)
    })

    it('should track tool calls', async () => {
      const adapter = createToolCallingAdapter([
        { name: 'glob', arguments: '{"pattern":"*.ts"}' },
      ])

      const agent = new AgentRuntime({
        adapter,
        tools: ['glob'],
      })

      const result = await agent.run('Find TypeScript files')

      expect(result.toolCalls.length).toBe(1)
      expect(result.toolCalls[0]?.name).toBe('glob')
      expect(result.toolCalls[0]?.duration).toBeGreaterThanOrEqual(0)
    })
  })

  describe('stream', () => {
    it('should yield stream chunks', async () => {
      const adapter: LLMAdapter = {
        modelId: 'stream-model',
        async complete() {
          return { content: '', usage: { input: 0, output: 0, total: 0 } }
        },
        async *stream() {
          yield { type: 'content' as const, delta: 'H', content: 'H' }
          yield { type: 'content' as const, delta: 'i', content: 'Hi' }
          yield { type: 'done' as const, usage: { input: 10, output: 5, total: 15 }, stopReason: 'end_turn' as const }
        },
      }

      const agent = new AgentRuntime({ adapter })
      const chunks: StreamChunk[] = []

      for await (const chunk of agent.stream('Test')) {
        chunks.push(chunk)
      }

      expect(chunks.some((c) => c.type === 'content')).toBe(true)
      expect(chunks.some((c) => c.type === 'done')).toBe(true)
    })

    it('should yield tool results', async () => {
      let iteration = 0
      const adapter: LLMAdapter = {
        modelId: 'tool-stream-model',
        async complete() {
          return { content: '', usage: { input: 0, output: 0, total: 0 } }
        },
        async *stream() {
          iteration++
          if (iteration === 1) {
            yield { type: 'tool_call' as const, toolCall: { id: 'tc1', name: 'glob', arguments: '{"pattern":"*.ts"}' } }
            yield { type: 'done' as const, usage: { input: 10, output: 5, total: 15 }, stopReason: 'tool_use' as const }
          } else {
            yield { type: 'content' as const, delta: 'Done', content: 'Done' }
            yield { type: 'done' as const, usage: { input: 5, output: 3, total: 8 }, stopReason: 'end_turn' as const }
          }
        },
      }

      const agent = new AgentRuntime({
        adapter,
        tools: ['glob'],
      })

      const chunks: StreamChunk[] = []
      for await (const chunk of agent.stream('Find files')) {
        chunks.push(chunk)
      }

      expect(chunks.some((c) => c.type === 'tool_result')).toBe(true)
    })

    it('should accept string task', async () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({ adapter })

      const chunks: StreamChunk[] = []
      for await (const chunk of agent.stream('Test task')) {
        chunks.push(chunk)
      }

      expect(chunks.length).toBeGreaterThan(0)
    })

    it('should accept options object', async () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({ adapter })

      const chunks: StreamChunk[] = []
      for await (const chunk of agent.stream({ task: 'Test', maxIterations: 5 })) {
        chunks.push(chunk)
      }

      expect(chunks.length).toBeGreaterThan(0)
    })

    it('should respect abort signal', async () => {
      const controller = new AbortController()
      controller.abort()

      const adapter = createMockAdapter()
      const agent = new AgentRuntime({ adapter })

      const chunks: StreamChunk[] = []
      for await (const chunk of agent.stream({ task: 'Test', abortSignal: controller.signal })) {
        chunks.push(chunk)
      }

      // Should get done chunk but minimal iterations
      expect(chunks.some((c) => c.type === 'done')).toBe(true)
    })
  })

  describe('getToolkit', () => {
    it('should return toolkit', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({
        adapter,
        tools: ['read', 'write'],
      })

      const toolkit = agent.getToolkit()

      expect(toolkit).toBeDefined()
      expect(toolkit.tools.length).toBeGreaterThan(0)
    })
  })

  describe('getSkills', () => {
    it('should return empty array initially', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({ adapter })

      expect(agent.getSkills()).toEqual([])
    })
  })

  describe('addSkill', () => {
    it('should add skill to agent', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({ adapter })

      agent.addSkill({
        metadata: { name: 'test-skill', description: 'Test' },
        loadLevel: 'metadata',
        path: '/skills/test',
      })

      expect(agent.getSkills()).toHaveLength(1)
      expect(agent.getSkills()[0]?.metadata.name).toBe('test-skill')
    })

    it('should add skill instructions to system prompts', () => {
      const adapter = createMockAdapter()
      const agent = new AgentRuntime({ adapter })

      agent.addSkill({
        metadata: { name: 'test-skill', description: 'Test' },
        loadLevel: 'instructions',
        path: '/skills/test',
        instructions: 'Use this skill to do things.',
      })

      const skills = agent.getSkills()
      expect(skills[0]?.instructions).toBe('Use this skill to do things.')
    })
  })
})

describe('createAgentRuntime', () => {
  it('should create AgentRuntime instance', () => {
    const adapter = createMockAdapter()
    const agent = createAgentRuntime({ adapter })

    expect(agent).toBeInstanceOf(AgentRuntime)
  })

  it('should pass config to runtime', () => {
    const adapter = createMockAdapter()
    const agent = createAgentRuntime({
      adapter,
      name: 'custom-agent',
      maxIterations: 100,
    })

    expect(agent.name).toBe('custom-agent')
    expect(agent.config.maxIterations).toBe(100)
  })
})

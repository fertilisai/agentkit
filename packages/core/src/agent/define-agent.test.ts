import { describe, it, expect, vi } from 'vitest'
import {
  defineAgent,
  defineSubAgent,
  simpleAgent,
  codeAssistant,
  researchAgent,
} from './define-agent.js'
import { AgentRuntime } from './agent-runtime.js'
import type { LLMAdapter } from '../adapters/types.js'

// Create a mock adapter
function createMockAdapter(): LLMAdapter {
  return {
    modelId: 'test-model',
    async complete({ messages }) {
      return {
        content: 'Test response',
        usage: { input: 10, output: 5, total: 15 },
      }
    },
    async *stream({ messages }) {
      yield { type: 'content', delta: 'Test', content: 'Test' }
      yield { type: 'done', usage: { input: 10, output: 5, total: 15 }, stopReason: 'end_turn' }
    },
  }
}

describe('define-agent', () => {
  describe('defineAgent', () => {
    it('should create an Agent instance', () => {
      const adapter = createMockAdapter()
      const agent = defineAgent({
        adapter,
        name: 'test-agent',
      })

      expect(agent).toBeInstanceOf(AgentRuntime)
      expect(agent.name).toBe('test-agent')
    })

    it('should pass config to agent runtime', () => {
      const adapter = createMockAdapter()
      const agent = defineAgent({
        adapter,
        name: 'my-agent',
        tools: ['read', 'write'],
        maxIterations: 50,
      })

      expect(agent.config.name).toBe('my-agent')
      expect(agent.config.tools).toEqual(['read', 'write'])
      expect(agent.config.maxIterations).toBe(50)
    })

    it('should create agent with system prompts', () => {
      const adapter = createMockAdapter()
      const agent = defineAgent({
        adapter,
        systemPrompts: ['Be helpful', 'Be concise'],
      })

      expect(agent.config.systemPrompts).toEqual(['Be helpful', 'Be concise'])
    })

    it('should create agent with AGENT.md content', () => {
      const adapter = createMockAdapter()
      const agent = defineAgent({
        adapter,
        agentMd: 'You are a helpful assistant.',
      })

      expect(agent.config.agentMd).toBe('You are a helpful assistant.')
    })
  })

  describe('defineSubAgent', () => {
    it('should create SubAgent with name and description', () => {
      const subAgent = defineSubAgent({
        name: 'researcher',
        description: 'Searches the web',
        capabilities: ['webSearch'],
      })

      expect(subAgent.name).toBe('researcher')
      expect(subAgent.description).toBe('Searches the web')
    })

    it('should have run method', () => {
      const subAgent = defineSubAgent({
        name: 'helper',
        description: 'Helps with tasks',
        capabilities: ['read'],
      })

      expect(typeof subAgent.run).toBe('function')
    })

    it('should run with parent agent', async () => {
      const adapter = createMockAdapter()
      const parentAgent = defineAgent({
        adapter,
        name: 'parent',
      })

      const subAgent = defineSubAgent({
        name: 'child',
        description: 'Child agent',
        capabilities: ['read'],
        maxIterations: 5,
      })

      const result = await subAgent.run('Do something', parentAgent)

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should use parent adapter', async () => {
      const completeSpy = vi.fn().mockResolvedValue({
        content: 'Sub response',
        usage: { input: 5, output: 3, total: 8 },
      })

      const adapter: LLMAdapter = {
        modelId: 'parent-model',
        complete: completeSpy,
        async *stream() {
          yield { type: 'done', usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' }
        },
      }

      const parentAgent = defineAgent({
        adapter,
        name: 'parent',
      })

      const subAgent = defineSubAgent({
        name: 'child',
        description: 'Child',
        capabilities: [],
      })

      await subAgent.run('Test task', parentAgent)

      expect(completeSpy).toHaveBeenCalled()
    })
  })

  describe('simpleAgent', () => {
    it('should create agent with default name', () => {
      const adapter = createMockAdapter()
      const agent = simpleAgent({ adapter })

      expect(agent.name).toBe('simple-agent')
    })

    it('should include default tools', () => {
      const adapter = createMockAdapter()
      const agent = simpleAgent({ adapter })

      const tools = agent.config.tools
      expect(tools).toContain('read')
      expect(tools).toContain('write')
      expect(tools).toContain('edit')
      expect(tools).toContain('glob')
      expect(tools).toContain('grep')
    })

    it('should have default maxIterations', () => {
      const adapter = createMockAdapter()
      const agent = simpleAgent({ adapter })

      expect(agent.config.maxIterations).toBe(20)
    })

    it('should allow overriding defaults', () => {
      const adapter = createMockAdapter()
      const agent = simpleAgent({
        adapter,
        name: 'custom-simple',
        maxIterations: 10,
      })

      expect(agent.name).toBe('custom-simple')
      expect(agent.config.maxIterations).toBe(10)
    })
  })

  describe('codeAssistant', () => {
    it('should create agent with code-assistant name', () => {
      const adapter = createMockAdapter()
      const agent = codeAssistant({ adapter })

      expect(agent.name).toBe('code-assistant')
    })

    it('should include bash tool', () => {
      const adapter = createMockAdapter()
      const agent = codeAssistant({ adapter })

      expect(agent.config.tools).toContain('bash')
    })

    it('should have higher maxIterations', () => {
      const adapter = createMockAdapter()
      const agent = codeAssistant({ adapter })

      expect(agent.config.maxIterations).toBe(30)
    })

    it('should include system prompts for coding', () => {
      const adapter = createMockAdapter()
      const agent = codeAssistant({ adapter })

      expect(agent.config.systemPrompts).toBeDefined()
      expect(agent.config.systemPrompts!.length).toBeGreaterThan(0)
    })
  })

  describe('researchAgent', () => {
    it('should create agent with research-agent name', () => {
      const adapter = createMockAdapter()
      const agent = researchAgent({ adapter })

      expect(agent.name).toBe('research-agent')
    })

    it('should include web tools', () => {
      const adapter = createMockAdapter()
      const agent = researchAgent({ adapter })

      expect(agent.config.tools).toContain('webSearch')
      expect(agent.config.tools).toContain('webFetch')
    })

    it('should include system prompts for research', () => {
      const adapter = createMockAdapter()
      const agent = researchAgent({ adapter })

      expect(agent.config.systemPrompts).toBeDefined()
      expect(agent.config.systemPrompts!.some((p) => p.includes('research'))).toBe(true)
    })
  })
})

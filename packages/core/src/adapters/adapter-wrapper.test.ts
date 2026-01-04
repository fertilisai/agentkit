import { describe, it, expect } from 'vitest'
import {
  generateMessageId,
  createUserMessage,
  createAssistantMessage,
  createToolMessage,
  createSystemMessage,
  formatToolsForApi,
  approximateTokens,
  calculateMessageTokens,
  BaseAdapter,
  createMockAdapter,
} from './adapter-wrapper.js'
import type { ChatMessage, ChatOptions } from './types.js'
import { z } from 'zod'

describe('adapter-wrapper', () => {
  describe('generateMessageId', () => {
    it('should generate unique IDs', () => {
      const id1 = generateMessageId()
      const id2 = generateMessageId()

      expect(id1).not.toBe(id2)
    })

    it('should start with msg_ prefix', () => {
      const id = generateMessageId()
      expect(id.startsWith('msg_')).toBe(true)
    })
  })

  describe('createUserMessage', () => {
    it('should create user message', () => {
      const message = createUserMessage('Hello')

      expect(message.role).toBe('user')
      expect(message.content).toBe('Hello')
      expect(message.id).toBeDefined()
      expect(message.timestamp).toBeInstanceOf(Date)
    })
  })

  describe('createAssistantMessage', () => {
    it('should create assistant message', () => {
      const message = createAssistantMessage('Hello back')

      expect(message.role).toBe('assistant')
      expect(message.content).toBe('Hello back')
    })

    it('should include tool calls', () => {
      const toolCalls = [
        { id: 'tc1', name: 'read', arguments: '{"path":"file.txt"}' }
      ]
      const message = createAssistantMessage('Reading file', toolCalls)

      expect(message.toolCalls).toEqual(toolCalls)
    })
  })

  describe('createToolMessage', () => {
    it('should create tool message', () => {
      const message = createToolMessage('tc1', 'File content')

      expect(message.role).toBe('tool')
      expect(message.content).toBe('File content')
      expect(message.toolCallId).toBe('tc1')
    })
  })

  describe('createSystemMessage', () => {
    it('should create system message', () => {
      const message = createSystemMessage('You are helpful')

      expect(message.role).toBe('system')
      expect(message.content).toBe('You are helpful')
    })
  })

  describe('formatToolsForApi', () => {
    it('should format tools with Zod schema', () => {
      const tools = [
        {
          name: 'read',
          description: 'Read a file',
          inputSchema: z.object({
            path: z.string(),
          }),
          execute: async () => ({ content: '' }),
        }
      ]

      const formatted = formatToolsForApi(tools)

      expect(formatted).toHaveLength(1)
      expect(formatted[0]?.type).toBe('function')
      expect(formatted[0]?.function.name).toBe('read')
      expect(formatted[0]?.function.description).toBe('Read a file')
      expect(formatted[0]?.function.parameters).toHaveProperty('type', 'object')
    })

    it('should handle multiple tools', () => {
      const tools = [
        {
          name: 'tool1',
          description: 'Tool 1',
          inputSchema: z.object({}),
          execute: async () => ({}),
        },
        {
          name: 'tool2',
          description: 'Tool 2',
          inputSchema: z.object({}),
          execute: async () => ({}),
        }
      ]

      const formatted = formatToolsForApi(tools)
      expect(formatted).toHaveLength(2)
    })
  })

  describe('approximateTokens', () => {
    it('should estimate tokens based on character count', () => {
      // ~4 chars per token
      expect(approximateTokens('hello')).toBe(2) // 5 / 4 = 1.25 -> 2
      expect(approximateTokens('hello world')).toBe(3) // 11 / 4 = 2.75 -> 3
    })

    it('should handle empty string', () => {
      expect(approximateTokens('')).toBe(0)
    })
  })

  describe('calculateMessageTokens', () => {
    it('should calculate tokens for message content', () => {
      const messages: ChatMessage[] = [
        createUserMessage('Hello'),
        createAssistantMessage('Hi there!'),
      ]

      const tokens = calculateMessageTokens(messages)
      expect(tokens).toBeGreaterThan(0)
    })

    it('should include tool call tokens', () => {
      const messages: ChatMessage[] = [
        createAssistantMessage('', [
          { id: 'tc1', name: 'read', arguments: '{"path":"file.txt"}' }
        ])
      ]

      const tokens = calculateMessageTokens(messages)
      expect(tokens).toBeGreaterThan(0)
    })
  })

  describe('BaseAdapter', () => {
    class TestAdapter extends BaseAdapter {
      name = 'test'
      model = 'test-model'

      async *stream(options: ChatOptions) {
        yield { type: 'content' as const, delta: 'test', content: 'test' }
        yield { type: 'done' as const, usage: { input: 1, output: 1, total: 2 }, stopReason: 'end_turn' as const }
      }

      async complete(options: ChatOptions) {
        return {
          content: 'test response',
          stopReason: 'end_turn' as const,
          usage: { input: 1, output: 1, total: 2 }
        }
      }
    }

    it('should apply default config', () => {
      const adapter = new TestAdapter()
      expect(adapter).toBeDefined()
    })

    it('should count tokens', () => {
      const adapter = new TestAdapter()
      const count = adapter.countTokens('hello world')
      expect(count).toBeGreaterThan(0)
    })

    it('should stream responses', async () => {
      const adapter = new TestAdapter()
      const chunks = []
      for await (const chunk of adapter.stream({ messages: [] })) {
        chunks.push(chunk)
      }
      expect(chunks.length).toBeGreaterThan(0)
    })

    it('should complete responses', async () => {
      const adapter = new TestAdapter()
      const result = await adapter.complete({ messages: [] })
      expect(result.content).toBe('test response')
    })
  })

  describe('createMockAdapter', () => {
    it('should create adapter with mock responses', async () => {
      const adapter = createMockAdapter(['Response 1', 'Response 2'])

      const result1 = await adapter.complete({ messages: [] })
      expect(result1.content).toBe('Response 1')

      const result2 = await adapter.complete({ messages: [] })
      expect(result2.content).toBe('Response 2')
    })

    it('should cycle through responses', async () => {
      const adapter = createMockAdapter(['Only response'])

      await adapter.complete({ messages: [] })
      const result = await adapter.complete({ messages: [] })
      expect(result.content).toBe('Only response')
    })

    it('should stream responses character by character', async () => {
      const adapter = createMockAdapter(['Hi'])
      const chunks = []

      for await (const chunk of adapter.stream({ messages: [] })) {
        chunks.push(chunk)
      }

      const contentChunks = chunks.filter(c => c.type === 'content')
      expect(contentChunks.length).toBe(2) // 'H' and 'i'
    })

    it('should include done chunk with usage', async () => {
      const adapter = createMockAdapter(['Test'])
      const chunks = []

      for await (const chunk of adapter.stream({ messages: [] })) {
        chunks.push(chunk)
      }

      const doneChunk = chunks.find(c => c.type === 'done')
      expect(doneChunk).toBeDefined()
      expect(doneChunk?.type).toBe('done')
    })

    it('should count tokens', () => {
      const adapter = createMockAdapter([])
      expect(adapter.countTokens?.('hello')).toBeGreaterThan(0)
    })
  })
})

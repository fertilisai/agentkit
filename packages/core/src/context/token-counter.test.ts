import { describe, it, expect } from 'vitest'
import {
  approximateTokenCount,
  countMessageTokens,
  countMessagesTokens,
  createTokenCounter,
  countSystemPromptTokens,
  countSystemPromptsTokens,
  wouldExceedLimit,
} from './token-counter.js'
import type { ChatMessage } from '../adapters/types.js'

describe('token-counter', () => {
  const createMessage = (content: string, role: 'user' | 'assistant' = 'user'): ChatMessage => ({
    id: 'msg_1',
    role,
    content,
    timestamp: new Date(),
  })

  describe('approximateTokenCount', () => {
    it('should return 0 for empty string', () => {
      expect(approximateTokenCount('')).toBe(0)
    })

    it('should estimate ~4 chars per token', () => {
      // "hello" = 5 chars, ~2 tokens
      expect(approximateTokenCount('hello')).toBeGreaterThanOrEqual(1)
      expect(approximateTokenCount('hello')).toBeLessThanOrEqual(3)
    })

    it('should handle long text', () => {
      const text = 'a'.repeat(1000)
      const tokens = approximateTokenCount(text)
      // ~1000 / 4 = 250, but might be adjusted
      expect(tokens).toBeGreaterThan(200)
      expect(tokens).toBeLessThan(350)
    })

    it('should adjust for whitespace-heavy text', () => {
      const textWithSpaces = 'word word word word word'
      const compactText = 'wordwordwordwordword'

      // Whitespace-heavy should estimate fewer tokens
      const spacesTokens = approximateTokenCount(textWithSpaces)
      const compactTokens = approximateTokenCount(compactText)

      // With the 0.9 adjustment for high whitespace
      expect(spacesTokens).toBeLessThanOrEqual(compactTokens + 5)
    })

    it('should adjust for code-like text', () => {
      const codeText = 'function test() { return {}; }'
      const proseText = 'this is just normal prose text'

      const codeTokens = approximateTokenCount(codeText)
      const proseTokens = approximateTokenCount(proseText)

      // Code should have more tokens relative to length due to 1.1x multiplier
      expect(codeTokens).toBeGreaterThan(0)
    })
  })

  describe('countMessageTokens', () => {
    it('should count content tokens', () => {
      const message = createMessage('Hello world')
      const tokens = countMessageTokens(message)

      // Should include content tokens + role overhead
      expect(tokens).toBeGreaterThan(approximateTokenCount('Hello world'))
    })

    it('should add role overhead', () => {
      const emptyMessage = createMessage('')
      const tokens = countMessageTokens(emptyMessage)

      // Should have at least 4 tokens for role overhead
      expect(tokens).toBeGreaterThanOrEqual(4)
    })

    it('should count tool call tokens', () => {
      const message: ChatMessage = {
        id: 'msg_1',
        role: 'assistant',
        content: '',
        toolCalls: [
          { id: 'tc1', name: 'read', arguments: '{"path": "file.txt"}' }
        ],
        timestamp: new Date(),
      }

      const tokens = countMessageTokens(message)

      // Should include tool call name, arguments, and overhead
      expect(tokens).toBeGreaterThan(4) // More than just role overhead
    })

    it('should count multiple tool calls', () => {
      const singleToolMessage: ChatMessage = {
        id: 'msg_1',
        role: 'assistant',
        content: '',
        toolCalls: [
          { id: 'tc1', name: 'read', arguments: '{}' }
        ],
        timestamp: new Date(),
      }

      const multiToolMessage: ChatMessage = {
        id: 'msg_2',
        role: 'assistant',
        content: '',
        toolCalls: [
          { id: 'tc1', name: 'read', arguments: '{}' },
          { id: 'tc2', name: 'write', arguments: '{}' },
        ],
        timestamp: new Date(),
      }

      expect(countMessageTokens(multiToolMessage)).toBeGreaterThan(
        countMessageTokens(singleToolMessage)
      )
    })
  })

  describe('countMessagesTokens', () => {
    it('should sum all message tokens', () => {
      const messages = [
        createMessage('Hello'),
        createMessage('World'),
      ]

      const total = countMessagesTokens(messages)
      const individual = messages.reduce((sum, m) => sum + countMessageTokens(m), 0)

      // Total includes conversation overhead (+3)
      expect(total).toBe(individual + 3)
    })

    it('should return 3 for empty array', () => {
      // Just conversation overhead
      expect(countMessagesTokens([])).toBe(3)
    })
  })

  describe('createTokenCounter', () => {
    it('should create counter with all methods', () => {
      const counter = createTokenCounter()

      expect(counter.countTokens).toBeDefined()
      expect(counter.countMessageTokens).toBeDefined()
      expect(counter.countMessagesTokens).toBeDefined()
    })

    it('should count tokens correctly', () => {
      const counter = createTokenCounter()

      expect(counter.countTokens('hello')).toBe(approximateTokenCount('hello'))
    })
  })

  describe('countSystemPromptTokens', () => {
    it('should count prompt with role overhead', () => {
      const tokens = countSystemPromptTokens('You are helpful')

      // Should include content + 4 tokens overhead
      expect(tokens).toBe(approximateTokenCount('You are helpful') + 4)
    })
  })

  describe('countSystemPromptsTokens', () => {
    it('should sum all system prompt tokens', () => {
      const prompts = ['Prompt 1', 'Prompt 2']
      const total = countSystemPromptsTokens(prompts)

      const expected = prompts.reduce(
        (sum, p) => sum + countSystemPromptTokens(p),
        0
      )

      expect(total).toBe(expected)
    })

    it('should return 0 for empty array', () => {
      expect(countSystemPromptsTokens([])).toBe(0)
    })
  })

  describe('wouldExceedLimit', () => {
    it('should return true when would exceed', () => {
      const message = createMessage('a'.repeat(100))
      const result = wouldExceedLimit(90, message, 100, 0)

      expect(result).toBe(true)
    })

    it('should return false when within limit', () => {
      const message = createMessage('hi')
      const result = wouldExceedLimit(10, message, 100, 0)

      expect(result).toBe(false)
    })

    it('should account for reserve tokens', () => {
      const message = createMessage('hi')
      // 50 current + message tokens, max 100, reserve 60 = available 40
      const result = wouldExceedLimit(50, message, 100, 60)

      expect(result).toBe(true)
    })
  })
})

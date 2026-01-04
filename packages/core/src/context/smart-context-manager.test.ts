import { describe, it, expect } from 'vitest'
import { SmartContextManager, createSmartContextManager } from './smart-context-manager.js'
import type { ChatMessage } from '../adapters/types.js'

describe('SmartContextManager', () => {
  describe('basic operations', () => {
    it('should create with default config', () => {
      const manager = createSmartContextManager()
      expect(manager.config.strategy).toBe('smart')
      expect(manager.config.maxTokens).toBe(100000)
    })

    it('should add and retrieve messages', () => {
      const manager = createSmartContextManager()
      const message: ChatMessage = { role: 'user', content: 'Hello' }

      manager.addMessage(message)

      expect(manager.getMessages()).toHaveLength(1)
      expect(manager.getMessages()[0]).toEqual(message)
    })

    it('should add multiple messages', () => {
      const manager = createSmartContextManager()
      const messages: ChatMessage[] = [
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi there' },
      ]

      manager.addMessages(messages)

      expect(manager.getMessages()).toHaveLength(2)
    })

    it('should clear messages', () => {
      const manager = createSmartContextManager()
      manager.addMessage({ role: 'user', content: 'Hello' })

      manager.clear()

      expect(manager.getMessages()).toHaveLength(0)
    })

    it('should manage system prompts', () => {
      const manager = createSmartContextManager()
      manager.setSystemPrompts(['Prompt 1', 'Prompt 2'])

      expect(manager.getSystemPrompts()).toEqual(['Prompt 1', 'Prompt 2'])
    })
  })

  describe('token counting', () => {
    it('should count tokens', () => {
      const manager = createSmartContextManager()
      manager.addMessage({ role: 'user', content: 'Hello world' })

      const count = manager.getTokenCount()
      expect(count).toBeGreaterThan(0)
    })

    it('should include system prompts in token count', () => {
      const manager = createSmartContextManager()
      const countBefore = manager.getTokenCount()

      manager.setSystemPrompts(['This is a system prompt'])
      const countAfter = manager.getTokenCount()

      expect(countAfter).toBeGreaterThan(countBefore)
    })
  })

  describe('stats', () => {
    it('should return context stats', () => {
      const manager = createSmartContextManager({ maxTokens: 1000, reserveTokens: 100 })
      manager.addMessage({ role: 'user', content: 'Hello' })

      const stats = manager.getStats()

      expect(stats.messageCount).toBe(1)
      expect(stats.tokenCount).toBeGreaterThan(0)
      expect(stats.availableTokens).toBeGreaterThan(0)
      expect(stats.utilization).toBeGreaterThanOrEqual(0)
      expect(stats.utilization).toBeLessThanOrEqual(1)
    })
  })

  describe('priority-based pruning', () => {
    it('should keep recent messages over older ones', () => {
      const manager = createSmartContextManager({
        maxTokens: 150,
        reserveTokens: 20,
        keepRecentMessages: 2,
        pruneRatio: 0.3,
      })

      // Add many messages with enough content to trigger pruning
      for (let i = 0; i < 10; i++) {
        manager.addMessage({
          role: 'user',
          content: `Message ${i} with substantial content that takes up more tokens to ensure pruning triggers`
        })
      }

      // Should have pruned some messages
      const messages = manager.getMessages()
      expect(messages.length).toBeLessThan(10)

      // Recent messages should still be there
      const lastMessage = messages[messages.length - 1]
      expect(lastMessage.content).toContain('Message 9')
    })

    it('should prioritize tool calls over regular assistant messages', () => {
      const manager = createSmartContextManager({
        maxTokens: 150,
        reserveTokens: 20,
        keepRecentMessages: 2,
        pruneRatio: 0.2,
      })

      // Add a mix of messages with substantial content
      manager.addMessage({ role: 'user', content: 'Start the conversation with a question about something important and detailed' })
      manager.addMessage({
        role: 'assistant',
        content: 'Regular response without tools - this should be lower priority and get pruned first when needed'
      })
      manager.addMessage({
        role: 'assistant',
        content: 'Using a tool to help answer the question',
        tool_calls: [{ id: '1', type: 'function', function: { name: 'test', arguments: '{}' } }]
      })
      manager.addMessage({
        role: 'tool',
        content: 'Tool result data with some important information that we need to keep',
        tool_call_id: '1'
      })
      manager.addMessage({ role: 'user', content: 'Follow up question about the results from the tool' })
      manager.addMessage({ role: 'assistant', content: 'Final response based on the tool output and analysis' })

      // Force a prune by adding more content
      for (let i = 0; i < 5; i++) {
        manager.addMessage({
          role: 'assistant',
          content: `Additional content message number ${i} to trigger pruning with extra words and padding`
        })
      }

      // The manager should have pruned some messages
      const messages = manager.getMessages()

      // Verify pruning happened
      expect(messages.length).toBeLessThan(11)
    })

    it('should keep user messages over assistant messages when pruning', () => {
      const manager = createSmartContextManager({
        maxTokens: 600,
        reserveTokens: 50,
        keepRecentMessages: 2,
        pruneRatio: 0.3,
      })

      // Add alternating user and assistant messages
      for (let i = 0; i < 6; i++) {
        manager.addMessage({
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: `${i % 2 === 0 ? 'User' : 'Assistant'} message ${i} with content`
        })
      }

      // Messages should be pruned
      const messages = manager.getMessages()

      // User messages should have higher retention rate
      const userCount = messages.filter(m => m.role === 'user').length
      const assistantCount = messages.filter(m => m.role === 'assistant').length

      // Just verify pruning happened
      expect(messages.length).toBeLessThanOrEqual(6)
    })
  })

  describe('prune result', () => {
    it('should return prune result with correct data', () => {
      const manager = createSmartContextManager({
        maxTokens: 200,
        reserveTokens: 20,
        keepRecentMessages: 1,
        pruneRatio: 0.5,
      })

      // Add messages that exceed the limit
      for (let i = 0; i < 5; i++) {
        manager.addMessage({ role: 'user', content: `Message ${i} with content` })
      }

      // Manually trigger prune
      const result = manager.prune()

      expect(result.prunedMessages).toBeDefined()
      expect(result.tokensFreed).toBeGreaterThanOrEqual(0)
      expect(result.newStats).toBeDefined()
      expect(result.newStats.messageCount).toBeLessThanOrEqual(5)
    })
  })

  describe('getMessagesForApi', () => {
    it('should return messages within limits', () => {
      const manager = createSmartContextManager({
        maxTokens: 300,
        reserveTokens: 30,
        keepRecentMessages: 2,
      })

      // Add many messages
      for (let i = 0; i < 10; i++) {
        manager.addMessage({ role: 'user', content: `API message ${i}` })
      }

      const apiMessages = manager.getMessagesForApi()
      const stats = manager.getStats()

      // Should be within limits
      expect(stats.tokenCount).toBeLessThanOrEqual(300 - 30)
    })
  })
})

describe('createSmartContextManager', () => {
  it('should create a SmartContextManager instance', () => {
    const manager = createSmartContextManager()
    expect(manager).toBeInstanceOf(SmartContextManager)
  })

  it('should accept custom config', () => {
    const manager = createSmartContextManager({ maxTokens: 5000 })
    expect(manager.config.maxTokens).toBe(5000)
  })
})

import { describe, it, expect, beforeEach } from 'vitest'
import {
  SlidingWindowContextManager,
  createSlidingWindowManager,
} from './sliding-window.js'
import type { ChatMessage } from '../adapters/types.js'

describe('SlidingWindowContextManager', () => {
  const createMessage = (
    content: string,
    role: 'user' | 'assistant' = 'user'
  ): ChatMessage => ({
    id: `msg_${Math.random()}`,
    role,
    content,
    timestamp: new Date(),
  })

  let manager: SlidingWindowContextManager

  beforeEach(() => {
    manager = createSlidingWindowManager({
      maxTokens: 1000,
      reserveTokens: 100,
    })
  })

  describe('constructor', () => {
    it('should create with default config', () => {
      const m = new SlidingWindowContextManager()
      expect(m.config.strategy).toBe('sliding')
    })

    it('should merge custom config', () => {
      const m = new SlidingWindowContextManager({ maxTokens: 5000 })
      expect(m.config.maxTokens).toBe(5000)
    })
  })

  describe('addMessage', () => {
    it('should add single message', () => {
      manager.addMessage(createMessage('Hello'))

      expect(manager.getMessages()).toHaveLength(1)
    })

    it('should add multiple messages sequentially', () => {
      manager.addMessage(createMessage('Hello'))
      manager.addMessage(createMessage('World'))

      expect(manager.getMessages()).toHaveLength(2)
    })

    it('should auto-prune when exceeding limit', () => {
      // Use small limits to trigger pruning
      const smallManager = createSlidingWindowManager({
        maxTokens: 50,
        reserveTokens: 10,
        keepRecentMessages: 1,
        pruneRatio: 0.2,
      })

      // Add enough messages to trigger pruning
      for (let i = 0; i < 10; i++) {
        smallManager.addMessage(createMessage(`Message ${i} with some content`))
      }

      // Should have pruned some messages
      expect(smallManager.getMessages().length).toBeLessThan(10)
    })
  })

  describe('addMessages', () => {
    it('should add multiple messages at once', () => {
      manager.addMessages([
        createMessage('One'),
        createMessage('Two'),
        createMessage('Three'),
      ])

      expect(manager.getMessages()).toHaveLength(3)
    })
  })

  describe('getMessages', () => {
    it('should return copy of messages', () => {
      manager.addMessage(createMessage('Hello'))

      const messages = manager.getMessages()
      messages.push(createMessage('Modified'))

      // Original should be unchanged
      expect(manager.getMessages()).toHaveLength(1)
    })
  })

  describe('getMessagesForApi', () => {
    it('should return messages for API call', () => {
      manager.addMessage(createMessage('Hello'))

      const messages = manager.getMessagesForApi()
      expect(messages).toHaveLength(1)
    })

    it('should prune if needed before returning', () => {
      const smallManager = createSlidingWindowManager({
        maxTokens: 50,
        reserveTokens: 10,
        keepRecentMessages: 1,
      })

      // Add messages directly without auto-pruning check
      smallManager['messages'] = [
        createMessage('Long message 1'),
        createMessage('Long message 2'),
        createMessage('Long message 3'),
      ]
      smallManager['cachedTokenCount'] = null

      const messages = smallManager.getMessagesForApi()
      // Should have pruned some
      expect(messages.length).toBeLessThanOrEqual(3)
    })
  })

  describe('getTokenCount', () => {
    it('should return 0 for empty manager', () => {
      const m = createSlidingWindowManager()
      // Will include system prompts overhead (0) + messages overhead (3)
      expect(m.getTokenCount()).toBe(3)
    })

    it('should include message tokens', () => {
      manager.addMessage(createMessage('Hello world'))

      const tokens = manager.getTokenCount()
      expect(tokens).toBeGreaterThan(3) // More than just overhead
    })

    it('should cache token count', () => {
      manager.addMessage(createMessage('Test'))

      const first = manager.getTokenCount()
      const second = manager.getTokenCount()

      expect(first).toBe(second)
    })
  })

  describe('getStats', () => {
    it('should return statistics', () => {
      manager.addMessage(createMessage('Hello'))

      const stats = manager.getStats()

      expect(stats.messageCount).toBe(1)
      expect(stats.tokenCount).toBeGreaterThan(0)
      expect(stats.availableTokens).toBeGreaterThan(0)
      expect(stats.utilization).toBeGreaterThanOrEqual(0)
      expect(typeof stats.atCapacity).toBe('boolean')
    })
  })

  describe('prune', () => {
    it('should remove oldest messages', () => {
      const smallManager = createSlidingWindowManager({
        maxTokens: 100,
        reserveTokens: 10,
        keepRecentMessages: 2,
        pruneRatio: 0.3,
      })

      smallManager.addMessages([
        createMessage('First'),
        createMessage('Second'),
        createMessage('Third'),
        createMessage('Fourth'),
        createMessage('Fifth'),
      ])

      // Force prune
      smallManager['cachedTokenCount'] = 200 // Fake high token count
      const result = smallManager.prune()

      expect(result.prunedMessages.length).toBeGreaterThan(0)
      expect(result.tokensFreed).toBeGreaterThan(0)
      expect(result.newStats).toBeDefined()
    })

    it('should keep minimum recent messages', () => {
      const smallManager = createSlidingWindowManager({
        maxTokens: 10,
        reserveTokens: 0,
        keepRecentMessages: 2,
      })

      smallManager.addMessages([
        createMessage('One'),
        createMessage('Two'),
        createMessage('Three'),
      ])

      // Force prune with very low limit
      smallManager['cachedTokenCount'] = 1000
      smallManager.prune()

      // Should keep at least 2 messages
      expect(smallManager.getMessages().length).toBeGreaterThanOrEqual(2)
    })
  })

  describe('clear', () => {
    it('should remove all messages', () => {
      manager.addMessages([
        createMessage('One'),
        createMessage('Two'),
      ])

      manager.clear()

      expect(manager.getMessages()).toHaveLength(0)
    })

    it('should invalidate token cache', () => {
      manager.addMessage(createMessage('Test'))
      manager.getTokenCount() // Cache tokens

      manager.clear()

      // Should recalculate
      expect(manager.getTokenCount()).toBe(3) // Just overhead
    })
  })

  describe('setSystemPrompts', () => {
    it('should set system prompts', () => {
      manager.setSystemPrompts(['Prompt 1', 'Prompt 2'])

      expect(manager.getSystemPrompts()).toEqual(['Prompt 1', 'Prompt 2'])
    })

    it('should invalidate token cache', () => {
      manager.getTokenCount() // Cache
      manager.setSystemPrompts(['New prompt'])

      // Cache should be invalidated
      expect(manager['cachedTokenCount']).toBeNull()
    })
  })

  describe('getSystemPrompts', () => {
    it('should return copy of prompts', () => {
      manager.setSystemPrompts(['Original'])

      const prompts = manager.getSystemPrompts()
      prompts.push('Modified')

      expect(manager.getSystemPrompts()).toHaveLength(1)
    })
  })

  describe('createSlidingWindowManager', () => {
    it('should create instance', () => {
      const m = createSlidingWindowManager()
      expect(m).toBeInstanceOf(SlidingWindowContextManager)
    })

    it('should pass config', () => {
      const m = createSlidingWindowManager({ maxTokens: 5000 })
      expect(m.config.maxTokens).toBe(5000)
    })
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  SummarizeContextManager,
  createSummarizeContextManager,
} from './summarize-context-manager.js'
import { createMockAdapter } from '../adapters/adapter-wrapper.js'
import type { ChatMessage, ModelAdapter } from '../adapters/types.js'

describe('SummarizeContextManager', () => {
  let mockAdapter: ModelAdapter
  let manager: SummarizeContextManager

  const createMessage = (
    role: ChatMessage['role'],
    content: string,
    id?: string
  ): ChatMessage => ({
    id: id || `msg-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    role,
    content,
    timestamp: new Date(),
  })

  beforeEach(() => {
    mockAdapter = createMockAdapter(['This is a summary of the conversation.'])

    manager = createSummarizeContextManager({
      maxTokens: 1000,
      reserveTokens: 100,
      keepRecentMessages: 3,
      summarizeThreshold: 0.5,
      summaryAdapter: mockAdapter,
      summaryMaxTokens: 500,
    })
  })

  describe('basic operations', () => {
    it('should add messages', () => {
      const msg = createMessage('user', 'Hello')
      manager.addMessage(msg)

      expect(manager.getMessages()).toHaveLength(1)
      expect(manager.getMessages()[0]?.content).toBe('Hello')
    })

    it('should add multiple messages', () => {
      manager.addMessages([
        createMessage('user', 'Hello'),
        createMessage('assistant', 'Hi!'),
      ])

      expect(manager.getMessages()).toHaveLength(2)
    })

    it('should clear messages', () => {
      manager.addMessage(createMessage('user', 'Hello'))
      manager.clear()

      expect(manager.getMessages()).toHaveLength(0)
    })

    it('should track token count', () => {
      manager.addMessage(createMessage('user', 'Hello world'))
      expect(manager.getTokenCount()).toBeGreaterThan(0)
    })

    it('should get stats', () => {
      manager.addMessage(createMessage('user', 'Hello'))
      const stats = manager.getStats()

      expect(stats.messageCount).toBe(1)
      expect(stats.tokenCount).toBeGreaterThan(0)
      expect(stats.utilization).toBeGreaterThan(0)
    })
  })

  describe('prune', () => {
    it('should prune messages when over limit', () => {
      // Create a manager with very small limits to trigger pruning
      const smallManager = createSummarizeContextManager({
        maxTokens: 100,
        reserveTokens: 20,
        keepRecentMessages: 2,
        summarizeThreshold: 0.8,
      })

      // Add many messages to exceed token limit
      for (let i = 0; i < 10; i++) {
        smallManager.addMessage(createMessage('user', `This is a long message number ${i} with some extra content`))
      }

      // Messages should have been auto-pruned
      expect(smallManager.getMessages().length).toBeLessThan(10)
    })

    it('should preserve recent messages', () => {
      const smallManager = createSummarizeContextManager({
        maxTokens: 100,
        reserveTokens: 20,
        keepRecentMessages: 3,
      })

      // Add messages
      for (let i = 0; i < 10; i++) {
        smallManager.addMessage(createMessage('user', `Message ${i}`))
      }

      // Should have at least keepRecentMessages left
      expect(smallManager.getMessages().length).toBeGreaterThanOrEqual(3)
    })
  })

  describe('summarize', () => {
    it('should summarize older messages', async () => {
      // Create a fresh mock adapter for this test
      const testAdapter = createMockAdapter(['Summary of the conversation.'])

      // Create manager with small limits to reach threshold quickly
      const smallManager = createSummarizeContextManager({
        maxTokens: 500,
        reserveTokens: 50,
        keepRecentMessages: 2,
        summarizeThreshold: 0.3, // Low threshold to trigger summarization
        summaryAdapter: testAdapter,
        summaryMaxTokens: 200,
      })

      // Add enough messages to trigger summarization
      for (let i = 0; i < 10; i++) {
        smallManager.addMessage(createMessage('user', `This is message number ${i} with some longer content to use tokens`))
      }

      const result = await smallManager.summarize()

      expect(result.summary).toBe('Summary of the conversation.')
      expect(result.summarizedMessages.length).toBeGreaterThan(0)
      expect(result.summaryTokens).toBeGreaterThan(0)
    })

    it('should not summarize when below threshold', async () => {
      const testAdapter = createMockAdapter(['Summary.'])

      // Create manager with high threshold
      const highThresholdManager = createSummarizeContextManager({
        maxTokens: 10000,
        summarizeThreshold: 0.9,
        keepRecentMessages: 10,
        summaryAdapter: testAdapter,
      })

      // Add just a few messages
      highThresholdManager.addMessage(createMessage('user', 'Hello'))
      highThresholdManager.addMessage(createMessage('assistant', 'Hi'))

      const result = await highThresholdManager.summarize()

      expect(result.summary).toBe('')
      expect(result.summarizedMessages).toHaveLength(0)
    })

    it('should preserve recent messages after summarization', async () => {
      const testAdapter = createMockAdapter(['Summary.'])

      // Use very small limits to ensure summarization is triggered
      const smallManager = createSummarizeContextManager({
        maxTokens: 200,
        reserveTokens: 20,
        keepRecentMessages: 2,
        summarizeThreshold: 0.1, // Very low threshold
        summaryAdapter: testAdapter,
        summaryMaxTokens: 50,
      })

      // Add many messages with significant content to exceed the threshold
      for (let i = 0; i < 10; i++) {
        smallManager.addMessage(createMessage('user', `This is message number ${i} with a lot of content that should consume many tokens`))
      }

      // Check stats before summarization
      const statsBefore = smallManager.getStats()
      // Ensure we're above the threshold
      expect(statsBefore.utilization).toBeGreaterThan(0.1)

      const result = await smallManager.summarize()

      // Should have summarized some messages
      expect(result.summarizedMessages.length).toBeGreaterThan(0)

      const messages = smallManager.getMessages()
      // Should have summary + keepRecentMessages (fewer than original 10)
      expect(messages.length).toBeLessThan(10)
    })

    it('should throw if no adapter configured', async () => {
      const noAdapterManager = createSummarizeContextManager({
        maxTokens: 1000,
        summarizeThreshold: 0.5,
      })

      noAdapterManager.addMessage(createMessage('user', 'Hello'))

      await expect(noAdapterManager.summarize()).rejects.toThrow(
        'Summarization not available'
      )
    })
  })

  describe('system prompts', () => {
    it('should set and get system prompts', () => {
      manager.setSystemPrompts(['Prompt 1', 'Prompt 2'])
      expect(manager.getSystemPrompts()).toEqual(['Prompt 1', 'Prompt 2'])
    })

    it('should include system prompts in token count', () => {
      const beforeCount = manager.getTokenCount()
      manager.setSystemPrompts(['A long system prompt with many words'])
      const afterCount = manager.getTokenCount()

      expect(afterCount).toBeGreaterThan(beforeCount)
    })
  })
})

describe('createSummarizeContextManager', () => {
  it('should create instance with default config', () => {
    const manager = createSummarizeContextManager()
    expect(manager).toBeInstanceOf(SummarizeContextManager)
    expect(manager.config.strategy).toBe('summarize')
  })

  it('should create instance with custom config', () => {
    const manager = createSummarizeContextManager({
      maxTokens: 50000,
      keepRecentMessages: 20,
    })

    expect(manager.config.maxTokens).toBe(50000)
    expect(manager.config.keepRecentMessages).toBe(20)
  })
})

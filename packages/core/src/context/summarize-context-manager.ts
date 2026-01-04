/**
 * Summarize context manager
 *
 * Extends sliding window behavior with the ability to summarize older messages
 * when the context approaches capacity.
 */

import type { ChatMessage } from '../adapters/types.js'
import type {
  ContextManager,
  ContextManagerConfig,
  ResolvedContextManagerConfig,
  ContextStats,
  PruneResult,
  SummarizeResult,
} from './types.js'
import { DEFAULT_CONTEXT_CONFIG, DEFAULT_SUMMARY_PROMPT } from './types.js'
import {
  countMessageTokens,
  countMessagesTokens,
  countSystemPromptsTokens,
  approximateTokenCount,
} from './token-counter.js'
import { createSummarizer, Summarizer } from './summarizer.js'
import { generateMessageId } from '../adapters/adapter-wrapper.js'

/**
 * Summarize context manager
 * Summarizes older messages when context limit is reached
 */
export class SummarizeContextManager implements ContextManager {
  readonly config: ResolvedContextManagerConfig

  private messages: ChatMessage[] = []
  private systemPrompts: string[] = []
  private cachedTokenCount: number | null = null
  private summarizer: Summarizer | null = null
  private summaryMessages: Set<string> = new Set() // Track IDs of summary messages

  constructor(config: Partial<ContextManagerConfig> = {}) {
    this.config = {
      ...DEFAULT_CONTEXT_CONFIG,
      ...config,
      strategy: 'summarize',
    }

    // Initialize summarizer if adapter is provided
    if (this.config.summaryAdapter) {
      const summarizerOpts: { prompt?: string; maxTokens?: number } = {
        maxTokens: this.config.summaryMaxTokens,
      }
      if (this.config.summaryPrompt) {
        summarizerOpts.prompt = this.config.summaryPrompt
      }
      this.summarizer = createSummarizer(this.config.summaryAdapter, summarizerOpts)
    }
  }

  /**
   * Add a message to the context
   */
  addMessage(message: ChatMessage): void {
    this.messages.push(message)
    this.invalidateCache()

    // Auto-prune if needed
    if (this.shouldPrune()) {
      this.prune()
    }
  }

  /**
   * Add multiple messages
   */
  addMessages(messages: ChatMessage[]): void {
    this.messages.push(...messages)
    this.invalidateCache()

    // Auto-prune if needed
    if (this.shouldPrune()) {
      this.prune()
    }
  }

  /**
   * Get all messages
   */
  getMessages(): ChatMessage[] {
    return [...this.messages]
  }

  /**
   * Get messages formatted for API call
   */
  getMessagesForApi(): ChatMessage[] {
    // Ensure we're within limits
    if (this.shouldPrune()) {
      this.prune()
    }
    return [...this.messages]
  }

  /**
   * Get current token count
   */
  getTokenCount(): number {
    if (this.cachedTokenCount === null) {
      this.cachedTokenCount =
        countSystemPromptsTokens(this.systemPrompts) +
        countMessagesTokens(this.messages)
    }
    return this.cachedTokenCount
  }

  /**
   * Get context statistics
   */
  getStats(): ContextStats {
    const tokenCount = this.getTokenCount()
    const available = this.config.maxTokens - this.config.reserveTokens
    const availableTokens = Math.max(0, available - tokenCount)
    const utilization = tokenCount / available

    return {
      messageCount: this.messages.length,
      tokenCount,
      availableTokens,
      utilization,
      atCapacity: utilization >= this.config.summarizeThreshold,
    }
  }

  /**
   * Check if pruning is needed
   */
  private shouldPrune(): boolean {
    const tokenCount = this.getTokenCount()
    const available = this.config.maxTokens - this.config.reserveTokens
    return tokenCount > available
  }

  /**
   * Prune messages to fit within limits
   * Falls back to sliding window behavior if summarization isn't available
   */
  prune(): PruneResult {
    const beforeStats = this.getStats()
    const prunedMessages: ChatMessage[] = []

    // Calculate how many tokens to free
    const tokensToFree = Math.ceil(
      (beforeStats.tokenCount - (this.config.maxTokens - this.config.reserveTokens)) +
        (this.config.maxTokens * this.config.pruneRatio)
    )

    let freedTokens = 0

    // Keep removing oldest messages until we've freed enough tokens
    // But preserve summary messages and recent messages
    while (
      freedTokens < tokensToFree &&
      this.messages.length > this.config.keepRecentMessages
    ) {
      const firstMessage = this.messages[0]
      if (!firstMessage) break

      // Don't remove summary messages during pruning - they represent compressed history
      if (this.summaryMessages.has(firstMessage.id)) {
        // Move to next message
        const removed = this.messages.shift()
        if (removed) {
          // Temporarily remove, will re-add at front
          this.messages.unshift(removed)
        }
        break // Stop pruning if we hit a summary
      }

      const removed = this.messages.shift()
      if (removed) {
        const messageTokens = countMessageTokens(removed)
        freedTokens += messageTokens
        prunedMessages.push(removed)
      }
    }

    this.invalidateCache()

    return {
      prunedMessages,
      tokensFreed: freedTokens,
      newStats: this.getStats(),
    }
  }

  /**
   * Summarize older messages to reduce token usage
   */
  async summarize(): Promise<SummarizeResult> {
    if (!this.summarizer) {
      throw new Error(
        'Summarization not available: no summaryAdapter configured'
      )
    }

    const stats = this.getStats()

    // Only summarize if we're approaching capacity
    if (stats.utilization < this.config.summarizeThreshold) {
      return {
        summary: '',
        summarizedMessages: [],
        originalTokens: 0,
        summaryTokens: 0,
        tokensSaved: 0,
        newStats: stats,
      }
    }

    // Determine which messages to summarize
    // Keep recent messages, summarize older ones
    const keepCount = this.config.keepRecentMessages
    if (this.messages.length <= keepCount) {
      return {
        summary: '',
        summarizedMessages: [],
        originalTokens: 0,
        summaryTokens: 0,
        tokensSaved: 0,
        newStats: stats,
      }
    }

    // Find messages to summarize (all except the recent ones)
    // Also skip any existing summary messages at the start
    let startIndex = 0
    while (
      startIndex < this.messages.length &&
      this.summaryMessages.has(this.messages[startIndex]!.id)
    ) {
      startIndex++
    }

    const endIndex = this.messages.length - keepCount
    if (endIndex <= startIndex) {
      return {
        summary: '',
        summarizedMessages: [],
        originalTokens: 0,
        summaryTokens: 0,
        tokensSaved: 0,
        newStats: stats,
      }
    }

    const messagesToSummarize = this.messages.slice(startIndex, endIndex)

    // Generate summary
    const result = await this.summarizer.summarize(messagesToSummarize)

    // Create a summary message
    const summaryMessage: ChatMessage = {
      id: generateMessageId(),
      role: 'assistant',
      content: `[Summary of previous conversation]\n\n${result.summary}`,
      timestamp: new Date(),
    }

    // Track this as a summary message
    this.summaryMessages.add(summaryMessage.id)

    // Replace summarized messages with the summary
    const recentMessages = this.messages.slice(endIndex)
    const existingSummaries = this.messages.slice(0, startIndex)

    this.messages = [...existingSummaries, summaryMessage, ...recentMessages]
    this.invalidateCache()

    const newStats = this.getStats()
    const tokensSaved = result.originalTokens - result.summaryTokens

    return {
      summary: result.summary,
      summarizedMessages: messagesToSummarize,
      originalTokens: result.originalTokens,
      summaryTokens: result.summaryTokens,
      tokensSaved,
      newStats,
    }
  }

  /**
   * Clear all messages
   */
  clear(): void {
    this.messages = []
    this.summaryMessages.clear()
    this.invalidateCache()
  }

  /**
   * Set system prompts
   */
  setSystemPrompts(prompts: string[]): void {
    this.systemPrompts = prompts
    this.invalidateCache()
  }

  /**
   * Get system prompts
   */
  getSystemPrompts(): string[] {
    return [...this.systemPrompts]
  }

  /**
   * Invalidate the cached token count
   */
  private invalidateCache(): void {
    this.cachedTokenCount = null
  }
}

/**
 * Create a summarize context manager
 */
export function createSummarizeContextManager(
  config: Partial<ContextManagerConfig> = {}
): SummarizeContextManager {
  return new SummarizeContextManager(config)
}

import type { ChatMessage } from '../adapters/types.js'
import type {
  ContextManager,
  ContextManagerConfig,
  ResolvedContextManagerConfig,
  ContextStats,
  PruneResult,
} from './types.js'
import { DEFAULT_CONTEXT_CONFIG } from './types.js'
import {
  countMessageTokens,
  countMessagesTokens,
  countSystemPromptsTokens,
} from './token-counter.js'

/**
 * Sliding window context manager
 * Removes oldest messages when context limit is reached
 */
export class SlidingWindowContextManager implements ContextManager {
  readonly config: ResolvedContextManagerConfig

  private messages: ChatMessage[] = []
  private systemPrompts: string[] = []
  private cachedTokenCount: number | null = null

  constructor(config: Partial<ContextManagerConfig> = {}) {
    this.config = {
      ...DEFAULT_CONTEXT_CONFIG,
      ...config,
      strategy: 'sliding',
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
    while (
      freedTokens < tokensToFree &&
      this.messages.length > this.config.keepRecentMessages
    ) {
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
   * Clear all messages
   */
  clear(): void {
    this.messages = []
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
 * Create a sliding window context manager
 */
export function createSlidingWindowManager(
  config: Partial<ContextManagerConfig> = {}
): SlidingWindowContextManager {
  return new SlidingWindowContextManager(config)
}

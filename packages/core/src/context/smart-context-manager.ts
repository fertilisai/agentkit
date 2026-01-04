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
 * Message with priority score for smart context management
 */
interface ScoredMessage {
  message: ChatMessage
  index: number
  tokens: number
  priority: number
}

/**
 * Smart context manager with priority-based retention
 *
 * When pruning is needed, removes lowest-priority messages first instead of
 * just the oldest messages. Priority is calculated based on:
 * - Recency (more recent = higher priority)
 * - Message type (tool calls and results = higher priority)
 * - User messages (higher priority than assistant messages)
 */
export class SmartContextManager implements ContextManager {
  readonly config: ResolvedContextManagerConfig

  private messages: ChatMessage[] = []
  private systemPrompts: string[] = []
  private cachedTokenCount: number | null = null

  constructor(config: Partial<ContextManagerConfig> = {}) {
    this.config = {
      ...DEFAULT_CONTEXT_CONFIG,
      ...config,
      strategy: 'smart',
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
   * Calculate priority score for a message
   * Higher score = higher priority = kept longer
   */
  private calculatePriority(message: ChatMessage, index: number, total: number): number {
    let priority = 0

    // Recency factor: 0-50 points (more recent = higher)
    const recencyScore = (index / total) * 50
    priority += recencyScore

    // Message type factor: 0-30 points
    switch (message.role) {
      case 'user':
        // User messages are important - they contain intent
        priority += 25
        break
      case 'assistant':
        // Check if assistant message has tool calls
        if (message.tool_calls && message.tool_calls.length > 0) {
          priority += 30 // Tool calls are important context
        } else {
          priority += 10 // Regular assistant messages
        }
        break
      case 'tool':
        // Tool results are important
        priority += 28
        break
      case 'system':
        // System messages should never be pruned (handled separately)
        priority += 100
        break
    }

    // Recent messages are always kept
    const isRecentMessage = index >= total - this.config.keepRecentMessages
    if (isRecentMessage) {
      priority += 100 // Ensure recent messages are never pruned
    }

    return priority
  }

  /**
   * Prune messages to fit within limits using priority-based selection
   */
  prune(): PruneResult {
    const beforeStats = this.getStats()
    const prunedMessages: ChatMessage[] = []

    // Calculate how many tokens to free
    const tokensToFree = Math.ceil(
      (beforeStats.tokenCount - (this.config.maxTokens - this.config.reserveTokens)) +
        (this.config.maxTokens * this.config.pruneRatio)
    )

    // Score all messages
    const total = this.messages.length
    const scoredMessages: ScoredMessage[] = this.messages.map((message, index) => ({
      message,
      index,
      tokens: countMessageTokens(message),
      priority: this.calculatePriority(message, index, total),
    }))

    // Sort by priority (lowest first - these get removed)
    const sortedByPriority = [...scoredMessages].sort((a, b) => a.priority - b.priority)

    // Determine which messages to remove
    let freedTokens = 0
    const indicesToRemove = new Set<number>()

    for (const scored of sortedByPriority) {
      if (freedTokens >= tokensToFree) break

      // Don't remove messages in the "keep recent" range
      if (scored.index >= total - this.config.keepRecentMessages) {
        continue
      }

      indicesToRemove.add(scored.index)
      freedTokens += scored.tokens
      prunedMessages.push(scored.message)
    }

    // Remove messages (in reverse order to maintain indices)
    this.messages = this.messages.filter((_, index) => !indicesToRemove.has(index))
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
 * Create a smart context manager
 */
export function createSmartContextManager(
  config: Partial<ContextManagerConfig> = {}
): SmartContextManager {
  return new SmartContextManager(config)
}

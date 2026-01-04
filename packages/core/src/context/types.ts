import type { ChatMessage, ModelAdapter } from '../adapters/types.js'

/**
 * Context management strategy
 */
export type ContextStrategy = 'sliding' | 'summarize' | 'smart'

/**
 * Configuration for context management
 */
export interface ContextManagerConfig {
  /**
   * Strategy for managing context
   * - sliding: Remove oldest messages when limit reached
   * - summarize: Summarize older messages (Phase 2)
   * - smart: Priority-based retention (Phase 3)
   * @default 'sliding'
   */
  strategy: ContextStrategy

  /**
   * Maximum tokens allowed in context
   * @default 100000
   */
  maxTokens: number

  /**
   * Tokens to reserve for the response
   * @default 4096
   */
  reserveTokens?: number

  /**
   * Ratio of messages to prune when limit reached (for sliding)
   * @default 0.3
   */
  pruneRatio?: number

  /**
   * Threshold ratio at which to trigger summarization
   * @default 0.8
   */
  summarizeThreshold?: number

  /**
   * Number of recent messages to always keep
   * @default 10
   */
  keepRecentMessages?: number

  /**
   * Model adapter to use for summarization (required for 'summarize' strategy)
   */
  summaryAdapter?: ModelAdapter

  /**
   * Custom prompt for summarization
   */
  summaryPrompt?: string

  /**
   * Maximum tokens to use in the summary
   * @default 2000
   */
  summaryMaxTokens?: number
}

/**
 * Default summarization prompt
 */
export const DEFAULT_SUMMARY_PROMPT = `Summarize the following conversation history concisely, preserving:
1. Key decisions and conclusions reached
2. Important context and facts mentioned
3. Current task status and progress
4. Any pending questions or action items

Keep the summary focused and factual. Do not add interpretations beyond what was discussed.`

/**
 * Default context manager configuration
 * Note: summaryAdapter and summaryPrompt are optional and not included in defaults
 */
export const DEFAULT_CONTEXT_CONFIG = {
  strategy: 'sliding' as const,
  maxTokens: 100000,
  reserveTokens: 4096,
  pruneRatio: 0.3,
  summarizeThreshold: 0.8,
  keepRecentMessages: 10,
  summaryMaxTokens: 2000,
}

/**
 * Statistics about the context window
 */
export interface ContextStats {
  /**
   * Total number of messages
   */
  messageCount: number

  /**
   * Estimated token count
   */
  tokenCount: number

  /**
   * Available tokens (maxTokens - tokenCount - reserveTokens)
   */
  availableTokens: number

  /**
   * Percentage of context used (0-1)
   */
  utilization: number

  /**
   * Whether context is at or near capacity
   */
  atCapacity: boolean
}

/**
 * Result of a prune operation
 */
export interface PruneResult {
  /**
   * Messages that were removed
   */
  prunedMessages: ChatMessage[]

  /**
   * Number of tokens freed
   */
  tokensFreed: number

  /**
   * New stats after pruning
   */
  newStats: ContextStats
}

/**
 * Result of a summarization operation
 */
export interface SummarizeResult {
  /**
   * The generated summary
   */
  summary: string

  /**
   * Messages that were summarized
   */
  summarizedMessages: ChatMessage[]

  /**
   * Tokens used by the original messages
   */
  originalTokens: number

  /**
   * Tokens used by the summary
   */
  summaryTokens: number

  /**
   * Tokens saved by summarization
   */
  tokensSaved: number

  /**
   * New stats after summarization
   */
  newStats: ContextStats
}

/**
 * Resolved context manager configuration (with all required fields filled in)
 */
export interface ResolvedContextManagerConfig {
  strategy: ContextStrategy
  maxTokens: number
  reserveTokens: number
  pruneRatio: number
  summarizeThreshold: number
  keepRecentMessages: number
  summaryMaxTokens: number
  summaryAdapter?: ModelAdapter
  summaryPrompt?: string
}

/**
 * Context manager interface
 */
export interface ContextManager {
  /**
   * Configuration
   */
  readonly config: ResolvedContextManagerConfig

  /**
   * Add a message to the context
   */
  addMessage(message: ChatMessage): void

  /**
   * Add multiple messages
   */
  addMessages(messages: ChatMessage[]): void

  /**
   * Get all messages in context
   */
  getMessages(): ChatMessage[]

  /**
   * Get messages for API call (may exclude some for context limits)
   */
  getMessagesForApi(): ChatMessage[]

  /**
   * Get current token count
   */
  getTokenCount(): number

  /**
   * Get context statistics
   */
  getStats(): ContextStats

  /**
   * Prune messages to fit within limits
   */
  prune(): PruneResult

  /**
   * Clear all messages
   */
  clear(): void

  /**
   * Set system prompts (always kept)
   */
  setSystemPrompts(prompts: string[]): void

  /**
   * Get system prompts
   */
  getSystemPrompts(): string[]

  /**
   * Summarize older messages to reduce token usage
   * Only available when using 'summarize' strategy
   */
  summarize?(): Promise<SummarizeResult>
}

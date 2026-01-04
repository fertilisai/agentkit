/**
 * Summarizer for context management
 *
 * Summarizes conversation history using a model adapter to reduce token usage
 * while preserving key information.
 */

import type { ChatMessage, ModelAdapter } from '../adapters/types.js'
import { createUserMessage } from '../adapters/adapter-wrapper.js'
import { DEFAULT_SUMMARY_PROMPT } from './types.js'
import { countMessagesTokens, approximateTokenCount } from './token-counter.js'

/**
 * Options for summarization
 */
export interface SummarizeOptions {
  /**
   * Custom prompt for summarization
   */
  prompt?: string

  /**
   * Maximum tokens for the summary
   */
  maxTokens?: number
}

/**
 * Result of a summarization operation
 */
export interface SummarizerResult {
  /**
   * The generated summary
   */
  summary: string

  /**
   * Tokens used by the original messages
   */
  originalTokens: number

  /**
   * Tokens used by the summary
   */
  summaryTokens: number
}

/**
 * Summarizer class for creating conversation summaries
 */
export class Summarizer {
  private readonly adapter: ModelAdapter
  private readonly defaultPrompt: string
  private readonly defaultMaxTokens: number

  constructor(
    adapter: ModelAdapter,
    options: { prompt?: string; maxTokens?: number } = {}
  ) {
    this.adapter = adapter
    this.defaultPrompt = options.prompt ?? DEFAULT_SUMMARY_PROMPT
    this.defaultMaxTokens = options.maxTokens ?? 2000
  }

  /**
   * Summarize a list of messages
   */
  async summarize(
    messages: ChatMessage[],
    options: SummarizeOptions = {}
  ): Promise<SummarizerResult> {
    const prompt = options.prompt ?? this.defaultPrompt
    const maxTokens = options.maxTokens ?? this.defaultMaxTokens

    // Calculate original token count
    const originalTokens = countMessagesTokens(messages)

    // Format messages for summarization
    const conversationText = this.formatMessagesForSummary(messages)

    // Create the summarization request
    const summarizeRequest = `${prompt}\n\n---\n\nConversation:\n${conversationText}`

    // Call the model to generate summary
    const result = await this.adapter.complete({
      messages: [createUserMessage(summarizeRequest)],
      maxTokens,
    })

    const summary = result.content

    // Calculate summary token count
    const summaryTokens = approximateTokenCount(summary)

    return {
      summary,
      originalTokens,
      summaryTokens,
    }
  }

  /**
   * Format messages into a readable text format for summarization
   */
  private formatMessagesForSummary(messages: ChatMessage[]): string {
    return messages
      .map((msg) => {
        const role = msg.role.charAt(0).toUpperCase() + msg.role.slice(1)
        let content = msg.content

        // Include tool calls if present
        if (msg.toolCalls && msg.toolCalls.length > 0) {
          const toolInfo = msg.toolCalls
            .map((tc) => `[Called tool: ${tc.name}]`)
            .join('\n')
          content = content ? `${content}\n${toolInfo}` : toolInfo
        }

        return `${role}: ${content}`
      })
      .join('\n\n')
  }
}

/**
 * Create a summarizer instance
 */
export function createSummarizer(
  adapter: ModelAdapter,
  options?: { prompt?: string; maxTokens?: number }
): Summarizer {
  return new Summarizer(adapter, options)
}

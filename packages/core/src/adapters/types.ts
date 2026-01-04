import type { StreamChunk, TokenUsage } from '../streaming/types.js'
import type { Tool } from '../tools/types.js'

/**
 * A message in the chat history
 */
export interface ChatMessage {
  /**
   * Unique ID for this message
   */
  id: string

  /**
   * Role of the message sender
   */
  role: 'system' | 'user' | 'assistant' | 'tool'

  /**
   * Text content of the message
   */
  content: string

  /**
   * Tool calls made by the assistant (for assistant messages)
   */
  toolCalls?: Array<{
    id: string
    name: string
    arguments: string
  }>

  /**
   * Tool call ID this message is responding to (for tool messages)
   */
  toolCallId?: string

  /**
   * Timestamp when message was created
   */
  timestamp?: Date

  /**
   * Token counts for this message
   */
  tokens?: {
    input?: number
    output?: number
  }
}

/**
 * Options for chat completion
 */
export interface ChatOptions {
  /**
   * System prompts to include
   */
  systemPrompts?: string[]

  /**
   * Chat message history
   */
  messages: ChatMessage[]

  /**
   * Tools available to the model
   */
  tools?: Tool[]

  /**
   * Maximum tokens to generate
   */
  maxTokens?: number

  /**
   * Temperature for generation (0-1)
   */
  temperature?: number

  /**
   * Stop sequences
   */
  stopSequences?: string[]

  /**
   * Abort signal for cancellation
   */
  abortSignal?: AbortSignal
}

/**
 * Non-streaming chat result
 */
export interface ChatResult {
  /**
   * Generated content
   */
  content: string

  /**
   * Tool calls made (if any)
   */
  toolCalls?: Array<{
    id: string
    name: string
    arguments: string
  }>

  /**
   * Stop reason
   */
  stopReason: 'end_turn' | 'tool_use' | 'max_tokens' | 'stop_sequence'

  /**
   * Token usage
   */
  usage: TokenUsage
}

/**
 * Model adapter interface
 * Adapters normalize different LLM APIs into a common interface
 */
export interface ModelAdapter {
  /**
   * Name of the adapter
   */
  name: string

  /**
   * Model identifier being used
   */
  model: string

  /**
   * Generate a streaming response
   */
  stream(options: ChatOptions): AsyncIterable<StreamChunk>

  /**
   * Generate a non-streaming response
   */
  complete(options: ChatOptions): Promise<ChatResult>

  /**
   * Count tokens for a string (approximate)
   */
  countTokens?(text: string): number
}

/**
 * Adapter configuration
 */
export interface AdapterConfig {
  /**
   * API key for the service
   */
  apiKey?: string

  /**
   * Base URL for API calls
   */
  baseUrl?: string

  /**
   * Default max tokens
   */
  maxTokens?: number

  /**
   * Default temperature
   */
  temperature?: number

  /**
   * Additional headers to include
   */
  headers?: Record<string, string>

  /**
   * Request timeout in milliseconds
   */
  timeout?: number
}

/**
 * Function to create an adapter
 */
export type AdapterFactory = (
  model: string,
  config?: AdapterConfig
) => ModelAdapter

import type {
  Agent,
  ChatMessage,
  ToolCallResult,
  StreamChunk,
  Skill,
  TokenUsage,
} from '@agentkit/core'

/**
 * Options for useAgent hook
 */
export interface UseAgentOptions {
  /**
   * Agent instance or name of registered agent
   */
  agent?: string | Agent

  /**
   * Initial messages
   */
  initialMessages?: ChatMessage[]

  /**
   * Callback when a message is received
   */
  onMessage?: (message: ChatMessage) => void

  /**
   * Callback when a tool is called
   */
  onToolCall?: (toolCall: ToolCallResult) => void

  /**
   * Callback on error
   */
  onError?: (error: Error) => void

  /**
   * Callback when streaming completes
   */
  onFinish?: (result: { content: string; tokens: TokenUsage }) => void
}

/**
 * Return type for useAgent hook
 */
export interface UseAgentReturn {
  /**
   * Current messages
   */
  messages: ChatMessage[]

  /**
   * Whether agent is currently streaming
   */
  isStreaming: boolean

  /**
   * Whether agent is processing (streaming or thinking)
   */
  isLoading: boolean

  /**
   * Current error if any
   */
  error: Error | undefined

  /**
   * Send a message to the agent
   */
  send: (content: string) => Promise<void>

  /**
   * Stop current streaming
   */
  stop: () => void

  /**
   * Reset messages
   */
  reset: () => void

  /**
   * Set messages directly
   */
  setMessages: (messages: ChatMessage[]) => void

  /**
   * Tool calls made in this session
   */
  toolCalls: ToolCallResult[]

  /**
   * Token usage
   */
  tokens: TokenUsage

  /**
   * Current streaming content (partial)
   */
  streamingContent: string
}

/**
 * Options for useSkill hook
 */
export interface UseSkillOptions {
  /**
   * Auto-load skill on mount
   * @default false
   */
  autoLoad?: boolean
}

/**
 * Return type for useSkill hook
 */
export interface UseSkillReturn {
  /**
   * The loaded skill
   */
  skill: Skill | undefined

  /**
   * Whether skill is loaded
   */
  isLoaded: boolean

  /**
   * Whether skill is loading
   */
  isLoading: boolean

  /**
   * Loading error
   */
  error: Error | undefined

  /**
   * Load the skill
   */
  load: () => Promise<void>

  /**
   * Get skill instructions
   */
  getInstructions: () => string | undefined
}

/**
 * Options for useStreaming hook
 */
export interface UseStreamingOptions {
  /**
   * Callback for each chunk
   */
  onChunk?: (chunk: StreamChunk) => void

  /**
   * Callback when streaming completes
   */
  onComplete?: () => void

  /**
   * Callback on error
   */
  onError?: (error: Error) => void
}

/**
 * Return type for useStreaming hook
 */
export interface UseStreamingReturn {
  /**
   * Whether currently streaming
   */
  isStreaming: boolean

  /**
   * Accumulated content
   */
  content: string

  /**
   * Accumulated thinking
   */
  thinking: string

  /**
   * Tool calls received
   */
  toolCalls: Array<{
    id: string
    name: string
    arguments: string
    result?: unknown
  }>

  /**
   * Start streaming from an async iterable
   */
  startStream: (stream: AsyncIterable<StreamChunk>) => Promise<void>

  /**
   * Stop streaming
   */
  stop: () => void

  /**
   * Reset state
   */
  reset: () => void

  /**
   * Current error
   */
  error: Error | undefined
}

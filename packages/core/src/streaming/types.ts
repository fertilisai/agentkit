/**
 * Token usage information
 */
export interface TokenUsage {
  /**
   * Number of input tokens (prompt)
   */
  input: number

  /**
   * Number of output tokens (response)
   */
  output: number

  /**
   * Total tokens used
   */
  total: number
}

/**
 * Content chunk - partial text response
 */
export interface ContentChunk {
  type: 'content'
  /**
   * New text content delta
   */
  delta: string
  /**
   * Accumulated content so far
   */
  content: string
}

/**
 * Tool call chunk - agent wants to call a tool
 */
export interface ToolCallChunk {
  type: 'tool_call'
  toolCall: {
    /**
     * Unique ID for this tool call
     */
    id: string
    /**
     * Name of the tool to call
     */
    name: string
    /**
     * JSON string of arguments
     */
    arguments: string
  }
}

/**
 * Tool result chunk - result from a tool execution
 */
export interface ToolResultChunk {
  type: 'tool_result'
  /**
   * ID of the tool call this result is for
   */
  toolCallId: string
  /**
   * Result from the tool
   */
  result: unknown
  /**
   * Error if tool failed
   */
  error?: {
    message: string
    code?: string | undefined
  } | undefined
}

/**
 * Thinking chunk - extended thinking/reasoning from the model
 */
export interface ThinkingChunk {
  type: 'thinking'
  /**
   * Thinking content
   */
  content: string
}

/**
 * Error chunk - an error occurred during streaming
 */
export interface ErrorChunk {
  type: 'error'
  /**
   * The error that occurred
   */
  error: {
    message: string
    code?: string
    details?: Record<string, unknown>
  }
}

/**
 * Done chunk - stream is complete
 */
export interface DoneChunk {
  type: 'done'
  /**
   * Token usage for the complete response
   */
  usage: TokenUsage
  /**
   * Stop reason
   */
  stopReason?: 'end_turn' | 'tool_use' | 'max_tokens' | 'stop_sequence'
}

/**
 * All possible stream chunk types
 */
export type StreamChunk =
  | ContentChunk
  | ToolCallChunk
  | ToolResultChunk
  | ThinkingChunk
  | ErrorChunk
  | DoneChunk

/**
 * Stream processor callback types
 */
export interface StreamCallbacks {
  onContent?: (chunk: ContentChunk) => void
  onToolCall?: (chunk: ToolCallChunk) => void
  onToolResult?: (chunk: ToolResultChunk) => void
  onThinking?: (chunk: ThinkingChunk) => void
  onError?: (chunk: ErrorChunk) => void
  onDone?: (chunk: DoneChunk) => void
}

/**
 * Accumulated stream state
 */
export interface StreamState {
  /**
   * Full accumulated content
   */
  content: string

  /**
   * Accumulated thinking content
   */
  thinking: string

  /**
   * Tool calls received
   */
  toolCalls: Array<{
    id: string
    name: string
    arguments: string
    result?: unknown | undefined
    error?: { message: string; code?: string | undefined } | undefined
  }>

  /**
   * Whether stream is complete
   */
  done: boolean

  /**
   * Token usage (set when done)
   */
  usage?: TokenUsage | undefined

  /**
   * Error if one occurred
   */
  error?: { message: string; code?: string | undefined; details?: Record<string, unknown> | undefined } | undefined
}

import type { LogLevel, LogOutput } from '../config/types.js'

/**
 * Re-export config types
 */
export type { LogLevel, LogOutput }

/**
 * Session metadata
 */
export interface SessionLog {
  /**
   * Unique session ID
   */
  id: string

  /**
   * When the session started
   */
  startedAt: Date

  /**
   * When the session ended
   */
  endedAt?: Date

  /**
   * Agent name
   */
  agent: string

  /**
   * Model/adapter used
   */
  adapter: string

  /**
   * Configuration used
   */
  config: Record<string, unknown>
}

/**
 * Message log entry
 */
export interface MessageLog {
  /**
   * Message ID
   */
  id: string

  /**
   * Role (user, assistant, system, tool)
   */
  role: string

  /**
   * Message content
   */
  content: string

  /**
   * Timestamp
   */
  timestamp: Date

  /**
   * Token counts (if available)
   */
  tokens?: {
    input?: number
    output?: number
  }

  /**
   * Tool calls (for assistant messages)
   */
  toolCalls?: Array<{
    id: string
    name: string
    arguments: string
  }>
}

/**
 * Tool call log entry
 */
export interface ToolLog {
  /**
   * Tool call ID
   */
  id: string

  /**
   * Tool name
   */
  name: string

  /**
   * Input provided
   */
  input: unknown

  /**
   * Output received
   */
  output: unknown

  /**
   * Duration in milliseconds
   */
  duration: number

  /**
   * Timestamp
   */
  timestamp: Date

  /**
   * Error if failed
   */
  error?: string
}

/**
 * Edit log entry (for file modifications)
 */
export interface EditLog {
  /**
   * Edit ID
   */
  id: string

  /**
   * File path
   */
  path: string

  /**
   * Type of edit
   */
  type: 'create' | 'modify' | 'delete'

  /**
   * Size of content
   */
  size: number

  /**
   * Timestamp
   */
  timestamp: Date
}

/**
 * Token usage summary
 */
export interface TokenSummary {
  /**
   * Total input tokens
   */
  totalInput: number

  /**
   * Total output tokens
   */
  totalOutput: number

  /**
   * Total tokens
   */
  total: number

  /**
   * By message role
   */
  byRole: Record<string, number>
}

/**
 * Logger interface
 */
export interface Logger {
  /**
   * Log level
   */
  level: LogLevel

  /**
   * Log an error
   */
  error(message: string, data?: Record<string, unknown>): void

  /**
   * Log a warning
   */
  warn(message: string, data?: Record<string, unknown>): void

  /**
   * Log info
   */
  info(message: string, data?: Record<string, unknown>): void

  /**
   * Log debug info
   */
  debug(message: string, data?: Record<string, unknown>): void

  /**
   * Log trace info
   */
  trace(message: string, data?: Record<string, unknown>): void
}

/**
 * Session logger interface
 */
export interface SessionLogger extends Logger {
  /**
   * Session ID
   */
  sessionId: string

  /**
   * Log a message
   */
  logMessage(message: MessageLog): void

  /**
   * Log a tool call
   */
  logToolCall(tool: ToolLog): void

  /**
   * Log an edit
   */
  logEdit(edit: EditLog): void

  /**
   * Log session metadata
   */
  logSession(session: SessionLog): void

  /**
   * Flush logs to disk
   */
  flush(): Promise<void>

  /**
   * Close the logger
   */
  close(): Promise<void>
}

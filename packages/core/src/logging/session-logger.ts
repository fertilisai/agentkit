import type {
  LogLevel,
  SessionLogger,
  SessionLog,
  MessageLog,
  ToolLog,
  EditLog,
  TokenSummary,
} from './types.js'
import { FileLogger, createFileLogger, shouldLog, formatLogEntry } from './file-logger.js'

/**
 * Generate a unique session ID
 */
function generateSessionId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `${timestamp}-${random}`
}

/**
 * Session logger implementation
 */
export class SessionLoggerImpl implements SessionLogger {
  readonly sessionId: string
  readonly level: LogLevel

  private fileLogger: FileLogger | null = null
  private consoleEnabled: boolean
  private directory: string
  private initialized = false

  private tokenSummary: TokenSummary = {
    totalInput: 0,
    totalOutput: 0,
    total: 0,
    byRole: {},
  }

  constructor(options: {
    directory: string
    level: LogLevel
    outputs: Array<'file' | 'console'>
    sessionId?: string
  }) {
    this.sessionId = options.sessionId ?? generateSessionId()
    this.level = options.level
    this.directory = options.directory
    this.consoleEnabled = options.outputs.includes('console')

    if (options.outputs.includes('file')) {
      this.fileLogger = createFileLogger(options.directory, options.level)
    }
  }

  /**
   * Initialize the session (call before using)
   */
  async init(): Promise<void> {
    if (this.initialized) {
      return
    }

    if (this.fileLogger) {
      await this.fileLogger.initSession(this.sessionId)
    }

    this.initialized = true
  }

  /**
   * Log an error
   */
  error(message: string, data?: Record<string, unknown>): void {
    this.log('error', message, data)
  }

  /**
   * Log a warning
   */
  warn(message: string, data?: Record<string, unknown>): void {
    this.log('warn', message, data)
  }

  /**
   * Log info
   */
  info(message: string, data?: Record<string, unknown>): void {
    this.log('info', message, data)
  }

  /**
   * Log debug
   */
  debug(message: string, data?: Record<string, unknown>): void {
    this.log('debug', message, data)
  }

  /**
   * Log trace
   */
  trace(message: string, data?: Record<string, unknown>): void {
    this.log('trace', message, data)
  }

  /**
   * Internal log method
   */
  private log(
    level: LogLevel,
    message: string,
    data?: Record<string, unknown>
  ): void {
    if (!shouldLog(level, this.level)) {
      return
    }

    // Console output
    if (this.consoleEnabled) {
      const prefix = `[${level.toUpperCase()}]`
      if (data) {
        console.log(prefix, message, data)
      } else {
        console.log(prefix, message)
      }
    }

    // File output
    if (this.fileLogger) {
      this.fileLogger.log(level, message, data)
    }
  }

  /**
   * Log a chat message
   */
  logMessage(message: MessageLog): void {
    this.fileLogger?.bufferLog('messages.jsonl', JSON.stringify(message))

    // Update token summary
    if (message.tokens) {
      if (message.tokens.input) {
        this.tokenSummary.totalInput += message.tokens.input
        this.tokenSummary.total += message.tokens.input
      }
      if (message.tokens.output) {
        this.tokenSummary.totalOutput += message.tokens.output
        this.tokenSummary.total += message.tokens.output
      }

      const role = message.role
      this.tokenSummary.byRole[role] =
        (this.tokenSummary.byRole[role] ?? 0) +
        (message.tokens.input ?? 0) +
        (message.tokens.output ?? 0)
    }
  }

  /**
   * Log a tool call
   */
  logToolCall(tool: ToolLog): void {
    this.fileLogger?.bufferLog('tools.jsonl', JSON.stringify(tool))
  }

  /**
   * Log a file edit
   */
  logEdit(edit: EditLog): void {
    this.fileLogger?.bufferLog('edits.jsonl', JSON.stringify(edit))
  }

  /**
   * Log session metadata
   */
  logSession(session: SessionLog): void {
    if (this.fileLogger) {
      void this.fileLogger.writeSessionMeta({
        ...session,
        startedAt: session.startedAt.toISOString(),
        endedAt: session.endedAt?.toISOString(),
      })
    }
  }

  /**
   * Flush logs to disk
   */
  async flush(): Promise<void> {
    if (this.fileLogger) {
      await this.fileLogger.flush()
      await this.fileLogger.writeTokenSummary({ ...this.tokenSummary } as Record<string, unknown>)
    }
  }

  /**
   * Close the logger
   */
  async close(): Promise<void> {
    if (this.fileLogger) {
      await this.fileLogger.close()
    }
  }

  /**
   * Get token summary
   */
  getTokenSummary(): TokenSummary {
    return { ...this.tokenSummary }
  }

  /**
   * Get session directory
   */
  getSessionDir(): string | null {
    return this.fileLogger?.getSessionDir() ?? null
  }
}

/**
 * Create a session logger
 */
export function createSessionLogger(options: {
  directory: string
  level?: LogLevel
  outputs?: Array<'file' | 'console'>
  sessionId?: string
}): SessionLoggerImpl {
  const config: {
    directory: string
    level: LogLevel
    outputs: Array<'file' | 'console'>
    sessionId?: string
  } = {
    directory: options.directory,
    level: options.level ?? 'info',
    outputs: options.outputs ?? ['file'],
  }

  if (options.sessionId !== undefined) {
    config.sessionId = options.sessionId
  }

  return new SessionLoggerImpl(config)
}

/**
 * Create and initialize a session logger
 */
export async function initSessionLogger(options: {
  directory: string
  level?: LogLevel
  outputs?: Array<'file' | 'console'>
}): Promise<SessionLoggerImpl> {
  const logger = createSessionLogger(options)
  await logger.init()
  return logger
}

/**
 * Structured logging utility for AgentKit
 *
 * Provides a centralized logging mechanism with consistent formatting
 * and the ability to override the default console-based logger.
 */

/**
 * Log levels supported by the logger
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

/**
 * Log handler function type
 */
export type LogHandler = (level: LogLevel, category: string, message: string, context?: Record<string, unknown>) => void

/**
 * Logger configuration
 */
export interface LoggerConfig {
  /**
   * Custom log handler. If not provided, uses console methods.
   */
  handler?: LogHandler

  /**
   * Minimum log level to output
   * @default 'warn'
   */
  minLevel?: LogLevel

  /**
   * Prefix for all log messages
   * @default '[AgentKit]'
   */
  prefix?: string

  /**
   * Whether logging is enabled
   * @default true
   */
  enabled?: boolean
}

/**
 * Logger interface
 */
export interface Logger {
  debug(category: string, message: string, context?: Record<string, unknown>): void
  info(category: string, message: string, context?: Record<string, unknown>): void
  warn(category: string, message: string, context?: Record<string, unknown>): void
  error(category: string, message: string, context?: Record<string, unknown>): void
}

const LOG_LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
}

/**
 * Default console-based log handler
 */
const defaultHandler: LogHandler = (level, category, message, context) => {
  const formattedMessage = context
    ? `${message} ${JSON.stringify(context)}`
    : message

  switch (level) {
    case 'debug':
      console.debug(`[${category}]`, formattedMessage)
      break
    case 'info':
      console.info(`[${category}]`, formattedMessage)
      break
    case 'warn':
      console.warn(`[${category}]`, formattedMessage)
      break
    case 'error':
      console.error(`[${category}]`, formattedMessage)
      break
  }
}

/**
 * Global logger configuration
 */
let globalConfig: Required<LoggerConfig> = {
  handler: defaultHandler,
  minLevel: 'warn',
  prefix: '[AgentKit]',
  enabled: true,
}

/**
 * Configure the global logger
 */
export function configureLogger(config: Partial<LoggerConfig>): void {
  globalConfig = {
    ...globalConfig,
    ...config,
  }
}

/**
 * Get the current logger configuration
 */
export function getLoggerConfig(): Readonly<Required<LoggerConfig>> {
  return globalConfig
}

/**
 * Reset logger to default configuration
 */
export function resetLogger(): void {
  globalConfig = {
    handler: defaultHandler,
    minLevel: 'warn',
    prefix: '[AgentKit]',
    enabled: true,
  }
}

/**
 * Check if a log level should be output
 */
function shouldLog(level: LogLevel): boolean {
  if (!globalConfig.enabled) return false
  return LOG_LEVEL_ORDER[level] >= LOG_LEVEL_ORDER[globalConfig.minLevel]
}

/**
 * Log a message at the specified level
 */
function log(level: LogLevel, category: string, message: string, context?: Record<string, unknown>): void {
  if (!shouldLog(level)) return
  globalConfig.handler(level, category, message, context)
}

/**
 * Log categories used in AgentKit
 */
export const LogCategory = {
  /** Context management operations */
  Context: 'AgentKit:Context',
  /** Configuration loading and parsing */
  Config: 'AgentKit:Config',
  /** Skill loading and discovery */
  Skills: 'AgentKit:Skills',
  /** Tool execution and registration */
  Tools: 'AgentKit:Tools',
  /** Agent runtime operations */
  Runtime: 'AgentKit:Runtime',
  /** Memory operations */
  Memory: 'AgentKit:Memory',
} as const

export type LogCategoryType = typeof LogCategory[keyof typeof LogCategory]

/**
 * Global logger instance
 */
export const logger: Logger = {
  debug: (category, message, context) => log('debug', category, message, context),
  info: (category, message, context) => log('info', category, message, context),
  warn: (category, message, context) => log('warn', category, message, context),
  error: (category, message, context) => log('error', category, message, context),
}

/**
 * Create a scoped logger for a specific category
 */
export function createScopedLogger(category: string): Omit<Logger, 'debug' | 'info' | 'warn' | 'error'> & {
  debug(message: string, context?: Record<string, unknown>): void
  info(message: string, context?: Record<string, unknown>): void
  warn(message: string, context?: Record<string, unknown>): void
  error(message: string, context?: Record<string, unknown>): void
} {
  return {
    debug: (message, context) => log('debug', category, message, context),
    info: (message, context) => log('info', category, message, context),
    warn: (message, context) => log('warn', category, message, context),
    error: (message, context) => log('error', category, message, context),
  }
}

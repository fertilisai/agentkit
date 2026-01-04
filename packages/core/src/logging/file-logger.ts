import * as path from 'node:path'
import { mkdir, appendFile, writeFile, createSymlink } from '../utils/fs-utils.js'
import type { LogLevel } from './types.js'

/**
 * Log levels in order of severity
 */
const LOG_LEVELS: LogLevel[] = ['error', 'warn', 'info', 'debug', 'trace']

/**
 * Check if a log level should be logged
 */
export function shouldLog(level: LogLevel, minLevel: LogLevel): boolean {
  return LOG_LEVELS.indexOf(level) <= LOG_LEVELS.indexOf(minLevel)
}

/**
 * Format a log entry for JSONL output
 */
export function formatLogEntry(
  level: LogLevel,
  message: string,
  data?: Record<string, unknown>
): string {
  const entry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...data,
  }
  return JSON.stringify(entry)
}

/**
 * File-based logger that writes JSONL
 */
export class FileLogger {
  private level: LogLevel
  private directory: string
  private buffer: string[] = []
  private flushInterval: ReturnType<typeof setInterval> | null = null
  private sessionDir: string | null = null

  constructor(directory: string, level: LogLevel = 'info') {
    this.directory = directory
    this.level = level
  }

  /**
   * Initialize session directory
   */
  async initSession(sessionId: string): Promise<string> {
    const timestamp = new Date().toISOString().split('T')[0]
    this.sessionDir = path.join(this.directory, 'sessions', `${timestamp}-${sessionId}`)

    await mkdir(this.sessionDir)

    // Update latest symlink
    const latestLink = path.join(this.directory, 'latest')
    await createSymlink(this.sessionDir, latestLink)

    // Start periodic flush
    this.flushInterval = setInterval(() => {
      void this.flush()
    }, 5000)

    return this.sessionDir
  }

  /**
   * Write to a specific log file
   */
  async writeLog(filename: string, content: string): Promise<void> {
    if (!this.sessionDir) {
      throw new Error('Session not initialized')
    }

    const filePath = path.join(this.sessionDir, filename)
    await appendFile(filePath, content + '\n')
  }

  /**
   * Write JSON to a log file
   */
  async writeJsonLog(filename: string, data: unknown): Promise<void> {
    await this.writeLog(filename, JSON.stringify(data))
  }

  /**
   * Buffer a log entry for batch writing
   */
  bufferLog(filename: string, content: string): void {
    this.buffer.push(`${filename}:${content}`)
  }

  /**
   * Flush buffered logs to disk
   */
  async flush(): Promise<void> {
    if (this.buffer.length === 0 || !this.sessionDir) {
      return
    }

    // Group by filename
    const byFile = new Map<string, string[]>()
    for (const entry of this.buffer) {
      const [filename, ...rest] = entry.split(':')
      const content = rest.join(':')
      if (!byFile.has(filename!)) {
        byFile.set(filename!, [])
      }
      byFile.get(filename!)!.push(content)
    }

    // Write each file
    for (const [filename, contents] of byFile) {
      const filePath = path.join(this.sessionDir, filename)
      await appendFile(filePath, contents.join('\n') + '\n')
    }

    this.buffer = []
  }

  /**
   * Write session metadata
   */
  async writeSessionMeta(data: Record<string, unknown>): Promise<void> {
    if (!this.sessionDir) {
      throw new Error('Session not initialized')
    }

    const filePath = path.join(this.sessionDir, 'session.json')
    await writeFile(filePath, JSON.stringify(data, null, 2))
  }

  /**
   * Write token summary
   */
  async writeTokenSummary(data: Record<string, unknown>): Promise<void> {
    if (!this.sessionDir) {
      throw new Error('Session not initialized')
    }

    const filePath = path.join(this.sessionDir, 'tokens.json')
    await writeFile(filePath, JSON.stringify(data, null, 2))
  }

  /**
   * Log with level check
   */
  log(level: LogLevel, message: string, data?: Record<string, unknown>): void {
    if (!shouldLog(level, this.level)) {
      return
    }

    const entry = formatLogEntry(level, message, data)
    this.bufferLog('agent.jsonl', entry)
  }

  /**
   * Close the logger
   */
  async close(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval)
      this.flushInterval = null
    }
    await this.flush()
  }

  /**
   * Get the session directory
   */
  getSessionDir(): string | null {
    return this.sessionDir
  }
}

/**
 * Create a file logger
 */
export function createFileLogger(
  directory: string,
  level: LogLevel = 'info'
): FileLogger {
  return new FileLogger(directory, level)
}

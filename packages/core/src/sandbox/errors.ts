/**
 * Error thrown when a sandbox violation is detected
 */
export class SandboxViolationError extends Error {
  /**
   * The type of violation
   */
  readonly type: 'path' | 'command' | 'size' | 'pattern'

  /**
   * The path that caused the violation (if applicable)
   */
  readonly path?: string

  /**
   * The command that caused the violation (if applicable)
   */
  readonly command?: string

  /**
   * The pattern that was matched (if applicable)
   */
  readonly pattern?: string

  /**
   * Additional details about the violation
   */
  readonly details?: Record<string, unknown>

  constructor(
    message: string,
    options: {
      type: 'path' | 'command' | 'size' | 'pattern'
      path?: string
      command?: string
      pattern?: string
      details?: Record<string, unknown>
    }
  ) {
    super(message)
    this.name = 'SandboxViolationError'
    this.type = options.type

    if (options.path !== undefined) {
      this.path = options.path
    }
    if (options.command !== undefined) {
      this.command = options.command
    }
    if (options.pattern !== undefined) {
      this.pattern = options.pattern
    }
    if (options.details !== undefined) {
      this.details = options.details
    }

    // Maintains proper stack trace for where error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, SandboxViolationError)
    }
  }

  /**
   * Create a path escape violation error
   */
  static pathEscape(path: string, root: string): SandboxViolationError {
    return new SandboxViolationError(
      `Path "${path}" escapes sandbox root`,
      {
        type: 'path',
        path,
        details: { root },
      }
    )
  }

  /**
   * Create a denied path violation error
   */
  static deniedPath(path: string, pattern: string): SandboxViolationError {
    return new SandboxViolationError(
      `Path "${path}" matches denied pattern "${pattern}"`,
      {
        type: 'path',
        path,
        pattern,
      }
    )
  }

  /**
   * Create a not allowed path violation error
   */
  static notAllowed(path: string): SandboxViolationError {
    return new SandboxViolationError(
      `Path "${path}" is not in the allowed paths list`,
      {
        type: 'path',
        path,
      }
    )
  }

  /**
   * Create a denied pattern violation error
   */
  static deniedPattern(path: string, pattern: string): SandboxViolationError {
    return new SandboxViolationError(
      `Path "${path}" contains denied pattern "${pattern}"`,
      {
        type: 'pattern',
        path,
        pattern,
      }
    )
  }

  /**
   * Create a denied command violation error
   */
  static deniedCommand(command: string): SandboxViolationError {
    return new SandboxViolationError(
      `Command "${command}" is not allowed`,
      {
        type: 'command',
        command,
      }
    )
  }

  /**
   * Create a command not in allowlist error
   */
  static commandNotAllowed(command: string): SandboxViolationError {
    return new SandboxViolationError(
      `Command "${command}" is not in the allowlist`,
      {
        type: 'command',
        command,
      }
    )
  }

  /**
   * Create a file size exceeded error
   */
  static fileSizeExceeded(
    size: number,
    maxSize: number,
    path?: string
  ): SandboxViolationError {
    const options: {
      type: 'path' | 'command' | 'size' | 'pattern'
      path?: string
      details?: Record<string, unknown>
    } = {
      type: 'size',
      details: { size, maxSize },
    }
    if (path !== undefined) {
      options.path = path
    }
    return new SandboxViolationError(
      `File size ${size} bytes exceeds maximum allowed ${maxSize} bytes`,
      options
    )
  }

  /**
   * Create a total size exceeded error
   */
  static totalSizeExceeded(
    totalSize: number,
    maxTotalSize: number
  ): SandboxViolationError {
    return new SandboxViolationError(
      `Total written size ${totalSize} bytes exceeds maximum allowed ${maxTotalSize} bytes`,
      {
        type: 'size',
        details: { totalSize, maxTotalSize },
      }
    )
  }

  /**
   * Convert to a plain object for logging
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      type: this.type,
      path: this.path,
      command: this.command,
      pattern: this.pattern,
      details: this.details,
    }
  }
}

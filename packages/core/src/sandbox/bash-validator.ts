import { SandboxViolationError } from './errors.js'
import type {
  BashValidationResult,
  ResolvedSandboxConfig,
} from './types.js'

/**
 * Parses and validates bash commands against the sandbox configuration
 */
export class BashValidator {
  private readonly config: ResolvedSandboxConfig

  constructor(config: ResolvedSandboxConfig) {
    this.config = config
  }

  /**
   * Parse a command string into command and arguments
   */
  parseCommand(commandString: string): { command: string; args: string[] } {
    const trimmed = commandString.trim()

    // Handle empty command
    if (!trimmed) {
      return { command: '', args: [] }
    }

    // Simple parsing - split on whitespace, handling quoted strings
    const parts: string[] = []
    let current = ''
    let inQuote: string | null = null

    for (let i = 0; i < trimmed.length; i++) {
      const char = trimmed[i]!

      if (inQuote) {
        if (char === inQuote) {
          inQuote = null
        } else {
          current += char
        }
      } else if (char === '"' || char === "'") {
        inQuote = char
      } else if (char === ' ' || char === '\t') {
        if (current) {
          parts.push(current)
          current = ''
        }
      } else {
        current += char
      }
    }

    if (current) {
      parts.push(current)
    }

    const command = parts[0] ?? ''
    const args = parts.slice(1)

    return { command, args }
  }

  /**
   * Extract the base command from a path or command string
   * e.g., "/usr/bin/ls" -> "ls", "./script.sh" -> "script.sh"
   */
  extractBaseCommand(command: string): string {
    // Handle absolute or relative paths
    const lastSlash = command.lastIndexOf('/')
    if (lastSlash !== -1) {
      return command.slice(lastSlash + 1)
    }
    return command
  }

  /**
   * Check if a command uses any shell operators
   */
  hasShellOperators(commandString: string): boolean {
    // Shell operators that could be dangerous
    const operators = ['|', '&&', '||', ';', '`', '$', '>', '<', '&']
    return operators.some((op) => commandString.includes(op))
  }

  /**
   * Validate a bash command
   */
  validate(commandString: string): BashValidationResult {
    const { command, args } = this.parseCommand(commandString)

    // Empty command
    if (!command) {
      return {
        valid: false,
        command: '',
        args: [],
        error: 'Empty command',
      }
    }

    // Check for shell operators
    if (this.hasShellOperators(commandString)) {
      return {
        valid: false,
        command,
        args,
        error: 'Shell operators are not allowed',
      }
    }

    // Get the base command name
    const baseCommand = this.extractBaseCommand(command)

    // Check denylist first (takes precedence)
    if (this.config.bashDenylist.includes(baseCommand)) {
      return {
        valid: false,
        command,
        args,
        error: `Command "${baseCommand}" is denied`,
      }
    }

    // Check allowlist
    if (!this.config.bashAllowlist.includes(baseCommand)) {
      return {
        valid: false,
        command,
        args,
        error: `Command "${baseCommand}" is not in allowlist`,
      }
    }

    return {
      valid: true,
      command,
      args,
    }
  }

  /**
   * Validate a bash command and throw if invalid
   */
  validateOrThrow(commandString: string): { command: string; args: string[] } {
    const result = this.validate(commandString)

    if (!result.valid) {
      if (result.error?.includes('denied')) {
        throw SandboxViolationError.deniedCommand(result.command || commandString)
      }
      if (result.error?.includes('not in allowlist')) {
        throw SandboxViolationError.commandNotAllowed(result.command || commandString)
      }
      throw new SandboxViolationError(result.error ?? 'Invalid command', {
        type: 'command',
        command: result.command || commandString,
      })
    }

    return { command: result.command, args: result.args }
  }

  /**
   * Check if a command is allowed
   */
  isAllowed(commandString: string): boolean {
    return this.validate(commandString).valid
  }
}

/**
 * Create a bash validator with the given configuration
 */
export function createBashValidator(
  config: ResolvedSandboxConfig
): BashValidator {
  return new BashValidator(config)
}

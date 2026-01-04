import type {
  SandboxConfig,
  ResolvedSandboxConfig,
} from './types.js'
import { DEFAULT_SANDBOX_CONFIG } from './types.js'
import { PathValidator, createPathValidator } from './path-validator.js'
import { BashValidator, createBashValidator } from './bash-validator.js'
import { SandboxViolationError } from './errors.js'

/**
 * Sandbox execution context that enforces security constraints
 * on all file and command operations
 */
export class SandboxContext {
  readonly config: ResolvedSandboxConfig
  private readonly pathValidator: PathValidator
  private readonly bashValidator: BashValidator

  /**
   * Track total bytes written in this session
   */
  private totalBytesWritten = 0

  constructor(config: SandboxConfig) {
    this.config = this.resolveConfig(config)
    this.pathValidator = createPathValidator(this.config)
    this.bashValidator = createBashValidator(this.config)
  }

  /**
   * Resolve partial config with defaults
   */
  private resolveConfig(config: SandboxConfig): ResolvedSandboxConfig {
    return {
      root: config.root,
      allowedPaths: config.allowedPaths ?? DEFAULT_SANDBOX_CONFIG.allowedPaths,
      deniedPaths: config.deniedPaths ?? DEFAULT_SANDBOX_CONFIG.deniedPaths,
      deniedPatterns:
        config.deniedPatterns ?? DEFAULT_SANDBOX_CONFIG.deniedPatterns,
      bashAllowlist:
        config.bashAllowlist ?? DEFAULT_SANDBOX_CONFIG.bashAllowlist,
      bashDenylist: config.bashDenylist ?? DEFAULT_SANDBOX_CONFIG.bashDenylist,
      maxFileSize: config.maxFileSize ?? DEFAULT_SANDBOX_CONFIG.maxFileSize,
      maxTotalSize: config.maxTotalSize ?? DEFAULT_SANDBOX_CONFIG.maxTotalSize,
    }
  }

  /**
   * Validate a path and return the resolved absolute path
   * Throws SandboxViolationError if validation fails
   */
  validatePath(inputPath: string): string {
    return this.pathValidator.validateOrThrow(inputPath)
  }

  /**
   * Check if a path is valid without throwing
   */
  isPathValid(inputPath: string): boolean {
    return this.pathValidator.validate(inputPath).valid
  }

  /**
   * Validate a bash command
   * Throws SandboxViolationError if validation fails
   */
  validateBashCommand(commandString: string): {
    command: string
    args: string[]
  } {
    return this.bashValidator.validateOrThrow(commandString)
  }

  /**
   * Check if a bash command is valid without throwing
   */
  isBashCommandValid(commandString: string): boolean {
    return this.bashValidator.isAllowed(commandString)
  }

  /**
   * Resolve a relative path to an absolute path within the sandbox
   */
  resolvePath(relativePath: string): string {
    return this.pathValidator.resolve(relativePath)
  }

  /**
   * Get the relative path from the sandbox root
   */
  relativePath(absolutePath: string): string {
    return this.pathValidator.relative(absolutePath)
  }

  /**
   * Validate file size before writing
   * Throws SandboxViolationError if size exceeds limits
   */
  validateWriteSize(size: number, path?: string): void {
    // Check individual file size
    if (size > this.config.maxFileSize) {
      throw SandboxViolationError.fileSizeExceeded(
        size,
        this.config.maxFileSize,
        path
      )
    }

    // Check total session size
    const newTotal = this.totalBytesWritten + size
    if (newTotal > this.config.maxTotalSize) {
      throw SandboxViolationError.totalSizeExceeded(
        newTotal,
        this.config.maxTotalSize
      )
    }
  }

  /**
   * Track bytes written (call after successful write)
   */
  trackBytesWritten(size: number): void {
    this.totalBytesWritten += size
  }

  /**
   * Get total bytes written in this session
   */
  getTotalBytesWritten(): number {
    return this.totalBytesWritten
  }

  /**
   * Reset the bytes written counter
   */
  resetBytesWritten(): void {
    this.totalBytesWritten = 0
  }

  /**
   * Get the sandbox root directory
   */
  get root(): string {
    return this.config.root
  }

  /**
   * Execute a function with path validation
   */
  async withValidatedPath<T>(
    inputPath: string,
    fn: (resolvedPath: string, relativePath: string) => Promise<T>
  ): Promise<T> {
    const resolvedPath = this.validatePath(inputPath)
    const relativePath = this.relativePath(resolvedPath)
    return fn(resolvedPath, relativePath)
  }

  /**
   * Execute a function with bash command validation
   */
  async withValidatedCommand<T>(
    commandString: string,
    fn: (command: string, args: string[]) => Promise<T>
  ): Promise<T> {
    const { command, args } = this.validateBashCommand(commandString)
    return fn(command, args)
  }
}

/**
 * Create a sandbox context with the given configuration
 */
export function createSandboxContext(config: SandboxConfig): SandboxContext {
  return new SandboxContext(config)
}

/**
 * Create a sandbox context for the current working directory
 */
export function createDefaultSandboxContext(): SandboxContext {
  return new SandboxContext({ root: process.cwd() })
}

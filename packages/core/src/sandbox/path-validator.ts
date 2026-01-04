import { minimatch } from 'minimatch'
import * as path from 'node:path'
import { SandboxViolationError } from './errors.js'
import type {
  PathValidationResult,
  ResolvedSandboxConfig,
} from './types.js'

/**
 * Validates that a path is within the sandbox and matches allowed patterns
 */
export class PathValidator {
  private readonly config: ResolvedSandboxConfig

  constructor(config: ResolvedSandboxConfig) {
    this.config = config
  }

  /**
   * Validate a path and return the result
   */
  validate(inputPath: string): PathValidationResult {
    // Resolve the path relative to sandbox root
    const resolvedPath = path.resolve(this.config.root, inputPath)
    const relativePath = path.relative(this.config.root, resolvedPath)

    // Check for denied patterns in the input path
    for (const pattern of this.config.deniedPatterns) {
      if (inputPath.includes(pattern)) {
        return {
          valid: false,
          resolvedPath,
          relativePath,
          error: `Path contains denied pattern: ${pattern}`,
        }
      }
    }

    // Check if path escapes sandbox root
    if (!this.isWithinRoot(resolvedPath)) {
      return {
        valid: false,
        resolvedPath,
        relativePath,
        error: 'Path escapes sandbox root',
      }
    }

    // Check against denied paths
    for (const pattern of this.config.deniedPaths) {
      if (this.matchesPattern(relativePath, pattern)) {
        return {
          valid: false,
          resolvedPath,
          relativePath,
          error: `Path matches denied pattern: ${pattern}`,
        }
      }
    }

    // Check against allowed paths
    const isAllowed = this.config.allowedPaths.some((pattern) =>
      this.matchesPattern(relativePath, pattern)
    )

    if (!isAllowed) {
      return {
        valid: false,
        resolvedPath,
        relativePath,
        error: 'Path is not in allowed paths list',
      }
    }

    return {
      valid: true,
      resolvedPath,
      relativePath,
    }
  }

  /**
   * Validate a path and throw if invalid
   */
  validateOrThrow(inputPath: string): string {
    const result = this.validate(inputPath)

    if (!result.valid) {
      // Determine the specific error type
      if (result.error?.includes('escapes sandbox root')) {
        throw SandboxViolationError.pathEscape(inputPath, this.config.root)
      }
      if (result.error?.includes('denied pattern')) {
        const pattern = result.error.split(': ')[1] ?? 'unknown'
        if (result.error.includes('contains')) {
          throw SandboxViolationError.deniedPattern(inputPath, pattern)
        }
        throw SandboxViolationError.deniedPath(inputPath, pattern)
      }
      throw SandboxViolationError.notAllowed(inputPath)
    }

    return result.resolvedPath
  }

  /**
   * Check if a resolved path is within the sandbox root
   */
  private isWithinRoot(resolvedPath: string): boolean {
    const normalizedRoot = path.normalize(this.config.root)
    const normalizedPath = path.normalize(resolvedPath)

    return (
      normalizedPath === normalizedRoot ||
      normalizedPath.startsWith(normalizedRoot + path.sep)
    )
  }

  /**
   * Check if a path matches a glob pattern
   */
  private matchesPattern(relativePath: string, pattern: string): boolean {
    // Normalize the paths for comparison
    const normalizedPath = relativePath.replace(/\\/g, '/')
    const normalizedPattern = pattern.replace(/\\/g, '/')

    // Exact match
    if (normalizedPath === normalizedPattern) {
      return true
    }

    // Glob match
    return minimatch(normalizedPath, normalizedPattern, {
      dot: true,
      matchBase: false,
    })
  }

  /**
   * Get the sandbox root directory
   */
  get root(): string {
    return this.config.root
  }

  /**
   * Resolve a relative path to an absolute path within the sandbox
   */
  resolve(inputPath: string): string {
    return path.resolve(this.config.root, inputPath)
  }

  /**
   * Get the relative path from the sandbox root
   */
  relative(absolutePath: string): string {
    return path.relative(this.config.root, absolutePath)
  }
}

/**
 * Create a path validator with the given configuration
 */
export function createPathValidator(
  config: ResolvedSandboxConfig
): PathValidator {
  return new PathValidator(config)
}

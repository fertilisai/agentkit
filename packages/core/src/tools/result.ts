/**
 * Tool execution result types using discriminated unions
 * for type-safe success/error handling
 */

/**
 * Successful tool execution result
 */
export interface ToolResultSuccess<T = unknown> {
  success: true
  output: T
  duration: number
}

/**
 * Failed tool execution result
 */
export interface ToolResultError {
  success: false
  error: string
  stack?: string
  duration: number
}

/**
 * Discriminated union for tool execution results.
 * When success is true, output is available.
 * When success is false, error is available.
 */
export type ToolResult<T = unknown> = ToolResultSuccess<T> | ToolResultError

/**
 * Type guard for successful result.
 *
 * @example
 * ```typescript
 * const result = await executeTool()
 * if (isSuccessResult(result)) {
 *   console.log(result.output) // TypeScript knows output exists
 * }
 * ```
 */
export function isSuccessResult<T>(
  result: ToolResult<T>
): result is ToolResultSuccess<T> {
  return result.success === true
}

/**
 * Type guard for error result.
 *
 * @example
 * ```typescript
 * const result = await executeTool()
 * if (isErrorResult(result)) {
 *   console.error(result.error) // TypeScript knows error exists
 * }
 * ```
 */
export function isErrorResult<T>(
  result: ToolResult<T>
): result is ToolResultError {
  return result.success === false
}

/**
 * Create a success result.
 *
 * @param output - The tool's output value
 * @param duration - Execution time in milliseconds
 */
export function createSuccessResult<T>(
  output: T,
  duration: number
): ToolResultSuccess<T> {
  return { success: true, output, duration }
}

/**
 * Create an error result from an Error instance or string.
 *
 * @param error - The error (Error instance or string message)
 * @param duration - Execution time in milliseconds
 */
export function createErrorResult(
  error: Error | string,
  duration: number
): ToolResultError {
  if (error instanceof Error) {
    return {
      success: false,
      error: error.message,
      stack: error.stack,
      duration,
    }
  }
  return { success: false, error, duration }
}

/**
 * Map a successful result to a new type.
 * Error results pass through unchanged.
 *
 * @param result - The result to map
 * @param fn - Transform function for the output
 */
export function mapResult<T, U>(
  result: ToolResult<T>,
  fn: (output: T) => U
): ToolResult<U> {
  if (isSuccessResult(result)) {
    return createSuccessResult(fn(result.output), result.duration)
  }
  return result
}

/**
 * Unwrap a result, throwing if it's an error.
 *
 * @param result - The result to unwrap
 * @returns The output if successful
 * @throws Error if result is an error
 */
export function unwrapResult<T>(result: ToolResult<T>): T {
  if (isSuccessResult(result)) {
    return result.output
  }
  throw new Error(result.error)
}

/**
 * Get the output or a default value.
 *
 * @param result - The result to check
 * @param defaultValue - Value to return if result is an error
 */
export function unwrapResultOr<T>(result: ToolResult<T>, defaultValue: T): T {
  if (isSuccessResult(result)) {
    return result.output
  }
  return defaultValue
}

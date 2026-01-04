/**
 * Safe execution utilities for handling async operations with proper error handling
 */

import type { ToolResult } from '../tools/result.js'
import { createSuccessResult, createErrorResult } from '../tools/result.js'

/**
 * Result type for safe execution (without duration tracking)
 */
export type SafeExecuteResult<T> =
  | { result: T; error?: never }
  | { result?: never; error: Error }

/**
 * Execute an async function safely, catching any errors.
 * Does not track execution time.
 *
 * @param fn - The async function to execute
 * @returns Object with either result or error
 *
 * @example
 * ```typescript
 * const { result, error } = await safeExecute(() => fetchData())
 * if (error) {
 *   console.error('Failed:', error.message)
 * } else {
 *   console.log('Got:', result)
 * }
 * ```
 */
export async function safeExecute<T>(
  fn: () => Promise<T>
): Promise<SafeExecuteResult<T>> {
  try {
    const result = await fn()
    return { result }
  } catch (e) {
    return { error: e instanceof Error ? e : new Error(String(e)) }
  }
}

/**
 * Execute a tool safely with timing.
 * Returns a ToolResult with duration tracking.
 *
 * @param fn - The async function to execute
 * @returns ToolResult with success/error and duration
 *
 * @example
 * ```typescript
 * const result = await safeExecuteTool(() => tool.execute(input))
 * if (result.success) {
 *   console.log('Output:', result.output, 'Duration:', result.duration)
 * } else {
 *   console.error('Error:', result.error, 'Duration:', result.duration)
 * }
 * ```
 */
export async function safeExecuteTool<T>(
  fn: () => Promise<T>
): Promise<ToolResult<T>> {
  const startTime = Date.now()
  try {
    const output = await fn()
    return createSuccessResult(output, Date.now() - startTime)
  } catch (e) {
    return createErrorResult(
      e instanceof Error ? e : new Error(String(e)),
      Date.now() - startTime
    )
  }
}

/**
 * Execute with retry logic.
 * Retries on failure with optional delay between attempts.
 *
 * @param fn - The async function to execute
 * @param retries - Number of attempts (default: 3)
 * @param delay - Delay between retries in milliseconds (default: 100)
 * @returns SafeExecuteResult with final result or last error
 *
 * @example
 * ```typescript
 * const { result, error } = await safeExecuteWithRetry(
 *   () => unstableApi.call(),
 *   3,
 *   1000
 * )
 * ```
 */
export async function safeExecuteWithRetry<T>(
  fn: () => Promise<T>,
  retries: number = 3,
  delay: number = 100
): Promise<SafeExecuteResult<T>> {
  let lastError: Error | undefined

  for (let attempt = 0; attempt < retries; attempt++) {
    const { result, error } = await safeExecute(fn)
    if (!error) {
      return { result: result as T }
    }
    lastError = error

    // Wait before next attempt (except on last attempt)
    if (attempt < retries - 1 && delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }

  return { error: lastError ?? new Error('Unknown error after retries') }
}

/**
 * Execute with timeout.
 * Rejects if the function doesn't complete within the specified time.
 *
 * @param fn - The async function to execute
 * @param timeoutMs - Timeout in milliseconds
 * @returns SafeExecuteResult with result or timeout error
 *
 * @example
 * ```typescript
 * const { result, error } = await safeExecuteWithTimeout(
 *   () => slowOperation(),
 *   5000
 * )
 * if (error?.message.includes('timed out')) {
 *   console.log('Operation took too long')
 * }
 * ```
 */
export async function safeExecuteWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number
): Promise<SafeExecuteResult<T>> {
  return safeExecute(() =>
    Promise.race([
      fn(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Operation timed out after ${timeoutMs}ms`)), timeoutMs)
      ),
    ])
  )
}

/**
 * Normalize any thrown value to an Error instance.
 *
 * @param e - The thrown value
 * @returns Error instance
 */
export function toError(e: unknown): Error {
  if (e instanceof Error) return e
  if (typeof e === 'string') return new Error(e)
  if (typeof e === 'object' && e !== null && 'message' in e) {
    return new Error(String((e as { message: unknown }).message))
  }
  return new Error(String(e))
}

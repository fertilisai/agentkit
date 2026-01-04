/**
 * Generic Result type for representing success/failure outcomes.
 *
 * Unlike ToolResult which is specific to tool execution,
 * this Result type is for general-purpose validation and operations.
 */

/**
 * Successful result
 */
export interface Ok<T> {
  ok: true
  value: T
}

/**
 * Failed result
 */
export interface Err<E> {
  ok: false
  error: E
}

/**
 * Result type - either Ok with a value or Err with an error.
 *
 * @example
 * ```typescript
 * function divide(a: number, b: number): Result<number, string> {
 *   if (b === 0) {
 *     return err('Division by zero')
 *   }
 *   return ok(a / b)
 * }
 *
 * const result = divide(10, 2)
 * if (isOk(result)) {
 *   console.log(result.value) // 5
 * }
 * ```
 */
export type Result<T, E = string> = Ok<T> | Err<E>

/**
 * Create a success result
 */
export function ok<T>(value: T): Ok<T> {
  return { ok: true, value }
}

/**
 * Create an error result
 */
export function err<E>(error: E): Err<E> {
  return { ok: false, error }
}

/**
 * Type guard for successful result
 */
export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result.ok === true
}

/**
 * Type guard for error result
 */
export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return result.ok === false
}

/**
 * Unwrap a result, throwing if it's an error.
 *
 * @throws The error value if result is Err
 */
export function unwrap<T, E>(result: Result<T, E>): T {
  if (isOk(result)) {
    return result.value
  }
  throw result.error
}

/**
 * Unwrap a result or return a default value
 */
export function unwrapOr<T, E>(result: Result<T, E>, defaultValue: T): T {
  if (isOk(result)) {
    return result.value
  }
  return defaultValue
}

/**
 * Map a successful result to a new value
 */
export function mapOk<T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => U
): Result<U, E> {
  if (isOk(result)) {
    return ok(fn(result.value))
  }
  return result
}

/**
 * Map an error result to a new error
 */
export function mapErr<T, E, F>(
  result: Result<T, E>,
  fn: (error: E) => F
): Result<T, F> {
  if (isErr(result)) {
    return err(fn(result.error))
  }
  return result
}

/**
 * Chain results together (flatMap)
 */
export function andThen<T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => Result<U, E>
): Result<U, E> {
  if (isOk(result)) {
    return fn(result.value)
  }
  return result
}

/**
 * Convert a potentially throwing function to a Result
 *
 * @example
 * ```typescript
 * const result = tryCatch(() => JSON.parse(jsonString))
 * if (isOk(result)) {
 *   console.log(result.value)
 * } else {
 *   console.error('Parse failed:', result.error.message)
 * }
 * ```
 */
export function tryCatch<T>(fn: () => T): Result<T, Error> {
  try {
    return ok(fn())
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)))
  }
}

/**
 * Convert an async potentially throwing function to a Result
 */
export async function tryCatchAsync<T>(
  fn: () => Promise<T>
): Promise<Result<T, Error>> {
  try {
    return ok(await fn())
  } catch (e) {
    return err(e instanceof Error ? e : new Error(String(e)))
  }
}

/**
 * Combine multiple results - returns first error or all values
 */
export function all<T, E>(results: Result<T, E>[]): Result<T[], E> {
  const values: T[] = []
  for (const result of results) {
    if (isErr(result)) {
      return result
    }
    values.push(result.value)
  }
  return ok(values)
}

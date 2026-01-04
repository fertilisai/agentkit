/**
 * JSON parsing utilities for tool arguments
 */

/**
 * Error thrown when tool argument parsing fails
 */
export class ToolArgumentParseError extends Error {
  readonly rawInput: string
  readonly cause?: Error

  constructor(message: string, rawInput: string, cause?: Error) {
    super(message)
    this.name = 'ToolArgumentParseError'
    this.rawInput = rawInput
    this.cause = cause
  }
}

/**
 * Parse tool arguments from JSON string.
 * Ensures the result is a valid object (not array, null, or primitive).
 *
 * @param json - The JSON string to parse
 * @returns A record of parsed arguments
 * @throws ToolArgumentParseError if parsing fails or result is not an object
 */
export function parseToolArguments(json: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(json)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new ToolArgumentParseError(
        'Tool arguments must be a JSON object',
        json
      )
    }
    return parsed as Record<string, unknown>
  } catch (e) {
    if (e instanceof ToolArgumentParseError) throw e
    throw new ToolArgumentParseError(
      `Failed to parse tool arguments: ${e instanceof Error ? e.message : String(e)}`,
      json,
      e instanceof Error ? e : undefined
    )
  }
}

/**
 * Safely parse JSON with a default value.
 * Returns the default value on any parse error.
 *
 * @param json - The JSON string to parse
 * @param defaultValue - Value to return if parsing fails
 * @returns Parsed value or default
 */
export function safeJsonParse<T>(json: string, defaultValue: T): T {
  try {
    return JSON.parse(json) as T
  } catch {
    return defaultValue
  }
}

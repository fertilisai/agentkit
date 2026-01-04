/**
 * Configuration resolver utilities
 *
 * Provides type-safe helpers for merging partial configurations with defaults.
 */

/**
 * Resolve a partial configuration by merging with defaults.
 * User-provided values override defaults.
 *
 * @example
 * ```typescript
 * interface MyConfig {
 *   timeout: number
 *   retries: number
 *   debug: boolean
 * }
 *
 * const defaults: MyConfig = { timeout: 5000, retries: 3, debug: false }
 * const config = resolveConfig({ timeout: 10000 }, defaults)
 * // { timeout: 10000, retries: 3, debug: false }
 * ```
 */
export function resolveConfig<T extends object>(
  partial: Partial<T>,
  defaults: T
): T {
  return { ...defaults, ...partial }
}

/**
 * Resolve configuration with deep merging for nested objects.
 * Only merges plain objects, not arrays or class instances.
 *
 * @example
 * ```typescript
 * const defaults = { server: { host: 'localhost', port: 3000 }, debug: false }
 * const config = resolveConfigDeep({ server: { port: 8080 } }, defaults)
 * // { server: { host: 'localhost', port: 8080 }, debug: false }
 * ```
 */
export function resolveConfigDeep<T extends object>(
  partial: DeepPartial<T>,
  defaults: T
): T {
  const result = { ...defaults } as T

  for (const key in partial) {
    if (Object.prototype.hasOwnProperty.call(partial, key)) {
      const partialValue = partial[key as keyof typeof partial]
      const defaultValue = defaults[key as keyof T]

      if (
        isPlainObject(partialValue) &&
        isPlainObject(defaultValue)
      ) {
        // Deep merge nested objects
        ;(result as Record<string, unknown>)[key] = resolveConfigDeep(
          partialValue as DeepPartial<object>,
          defaultValue as object
        )
      } else if (partialValue !== undefined) {
        // Override with partial value
        ;(result as Record<string, unknown>)[key] = partialValue
      }
    }
  }

  return result
}

/**
 * Deep partial type that makes all properties and nested properties optional
 */
export type DeepPartial<T> = T extends object
  ? { [P in keyof T]?: DeepPartial<T[P]> }
  : T

/**
 * Check if a value is a plain object (not null, array, or class instance)
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false
  }
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Create a required configuration type from a partial config and defaults.
 * Useful for type inference when building configs incrementally.
 *
 * @example
 * ```typescript
 * const builder = createConfigBuilder<MyConfig>({
 *   timeout: 5000,
 *   retries: 3,
 *   debug: false,
 * })
 *
 * const config = builder({ timeout: 10000 })
 * // Fully typed with all required fields
 * ```
 */
export function createConfigBuilder<T extends object>(defaults: T) {
  return (partial: Partial<T> = {}): T => resolveConfig(partial, defaults)
}

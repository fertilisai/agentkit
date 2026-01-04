/**
 * Disposable interface for resources that need cleanup.
 *
 * Provides a consistent lifecycle pattern across all managers and resources.
 */

/**
 * Interface for synchronous resource disposal
 */
export interface Disposable {
  /**
   * Dispose of resources. Should be safe to call multiple times.
   */
  dispose(): void
}

/**
 * Interface for asynchronous resource disposal
 */
export interface AsyncDisposable {
  /**
   * Dispose of resources asynchronously. Should be safe to call multiple times.
   */
  dispose(): Promise<void>
}

/**
 * Interface for resources with close() method (backwards compatible)
 *
 * Many existing resources use close() instead of dispose().
 * This interface allows gradual migration while maintaining compatibility.
 */
export interface Closeable {
  /**
   * Close the resource and cleanup. Should be safe to call multiple times.
   */
  close(): void | Promise<void>
}

/**
 * Combined interface for resources that support both patterns
 */
export interface DisposableResource extends Disposable, Closeable {}

/**
 * Combined interface for async resources that support both patterns
 */
export interface AsyncDisposableResource extends AsyncDisposable, Closeable {}

/**
 * Type guard to check if a value is Disposable
 */
export function isDisposable(value: unknown): value is Disposable {
  return (
    value !== null &&
    typeof value === 'object' &&
    'dispose' in value &&
    typeof (value as { dispose: unknown }).dispose === 'function'
  )
}

/**
 * Type guard to check if a value is Closeable
 */
export function isCloseable(value: unknown): value is Closeable {
  return (
    value !== null &&
    typeof value === 'object' &&
    'close' in value &&
    typeof (value as { close: unknown }).close === 'function'
  )
}

/**
 * Dispose of a resource, supporting both dispose() and close() patterns
 */
export async function disposeResource(resource: unknown): Promise<void> {
  if (isDisposable(resource)) {
    const result = resource.dispose()
    if (result instanceof Promise) {
      await result
    }
  } else if (isCloseable(resource)) {
    const result = resource.close()
    if (result instanceof Promise) {
      await result
    }
  }
}

/**
 * Dispose of multiple resources, ignoring errors
 */
export async function disposeAll(resources: unknown[]): Promise<void> {
  await Promise.allSettled(resources.map(disposeResource))
}

/**
 * Use a disposable resource within a scope, ensuring cleanup
 *
 * @example
 * ```typescript
 * const result = await using(createFileHandle(), async (handle) => {
 *   return await handle.read()
 * })
 * // handle is automatically disposed
 * ```
 */
export async function using<T extends Closeable, R>(
  resource: T,
  fn: (resource: T) => Promise<R>
): Promise<R> {
  try {
    return await fn(resource)
  } finally {
    const result = resource.close()
    if (result instanceof Promise) {
      await result
    }
  }
}

/**
 * Create a disposable wrapper around cleanup functions
 *
 * @example
 * ```typescript
 * const timer = setInterval(() => {}, 1000)
 * const disposable = createDisposable(() => clearInterval(timer))
 *
 * // Later...
 * disposable.dispose()
 * ```
 */
export function createDisposable(cleanup: () => void | Promise<void>): Disposable {
  let disposed = false
  return {
    dispose() {
      if (!disposed) {
        disposed = true
        cleanup()
      }
    },
  }
}

/**
 * Combine multiple disposables into one
 */
export function combineDisposables(...disposables: Disposable[]): Disposable {
  return createDisposable(() => {
    for (const d of disposables) {
      d.dispose()
    }
  })
}

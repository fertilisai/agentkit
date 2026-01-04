import { describe, it, expect, vi } from 'vitest'
import {
  isDisposable,
  isCloseable,
  disposeResource,
  disposeAll,
  using,
  createDisposable,
  combineDisposables,
  type Disposable,
  type Closeable,
} from './disposable.js'

describe('isDisposable', () => {
  it('should return true for objects with dispose method', () => {
    const disposable = { dispose: () => {} }
    expect(isDisposable(disposable)).toBe(true)
  })

  it('should return false for objects without dispose', () => {
    expect(isDisposable({})).toBe(false)
    expect(isDisposable({ close: () => {} })).toBe(false)
    expect(isDisposable(null)).toBe(false)
    expect(isDisposable(undefined)).toBe(false)
    expect(isDisposable('string')).toBe(false)
  })
})

describe('isCloseable', () => {
  it('should return true for objects with close method', () => {
    const closeable = { close: () => {} }
    expect(isCloseable(closeable)).toBe(true)
  })

  it('should return false for objects without close', () => {
    expect(isCloseable({})).toBe(false)
    expect(isCloseable({ dispose: () => {} })).toBe(false)
    expect(isCloseable(null)).toBe(false)
  })
})

describe('disposeResource', () => {
  it('should call dispose() on Disposable', async () => {
    const dispose = vi.fn()
    const resource: Disposable = { dispose }

    await disposeResource(resource)

    expect(dispose).toHaveBeenCalled()
  })

  it('should call close() on Closeable', async () => {
    const close = vi.fn()
    const resource: Closeable = { close }

    await disposeResource(resource)

    expect(close).toHaveBeenCalled()
  })

  it('should prefer dispose() over close()', async () => {
    const dispose = vi.fn()
    const close = vi.fn()
    const resource = { dispose, close }

    await disposeResource(resource)

    expect(dispose).toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })

  it('should handle async dispose', async () => {
    const dispose = vi.fn().mockResolvedValue(undefined)
    const resource: Disposable = { dispose }

    await disposeResource(resource)

    expect(dispose).toHaveBeenCalled()
  })

  it('should do nothing for non-disposable values', async () => {
    await expect(disposeResource(null)).resolves.not.toThrow()
    await expect(disposeResource({})).resolves.not.toThrow()
    await expect(disposeResource('string')).resolves.not.toThrow()
  })
})

describe('disposeAll', () => {
  it('should dispose all resources', async () => {
    const d1 = { dispose: vi.fn() }
    const d2 = { dispose: vi.fn() }
    const d3 = { close: vi.fn() }

    await disposeAll([d1, d2, d3])

    expect(d1.dispose).toHaveBeenCalled()
    expect(d2.dispose).toHaveBeenCalled()
    expect(d3.close).toHaveBeenCalled()
  })

  it('should ignore errors and continue', async () => {
    const d1 = {
      dispose: vi.fn().mockRejectedValue(new Error('error1')),
    }
    const d2 = { dispose: vi.fn() }

    await expect(disposeAll([d1, d2])).resolves.not.toThrow()
    expect(d1.dispose).toHaveBeenCalled()
    expect(d2.dispose).toHaveBeenCalled()
  })
})

describe('using', () => {
  it('should execute function and cleanup', async () => {
    const close = vi.fn()
    const resource: Closeable = { close }

    const result = await using(resource, async () => 'result')

    expect(result).toBe('result')
    expect(close).toHaveBeenCalled()
  })

  it('should cleanup even on error', async () => {
    const close = vi.fn()
    const resource: Closeable = { close }

    await expect(
      using(resource, async () => {
        throw new Error('test error')
      })
    ).rejects.toThrow('test error')

    expect(close).toHaveBeenCalled()
  })

  it('should wait for async close', async () => {
    const events: string[] = []
    const resource: Closeable = {
      close: async () => {
        events.push('close-start')
        await new Promise((r) => setTimeout(r, 10))
        events.push('close-end')
      },
    }

    await using(resource, async () => {
      events.push('fn')
    })

    expect(events).toEqual(['fn', 'close-start', 'close-end'])
  })
})

describe('createDisposable', () => {
  it('should create disposable from cleanup function', () => {
    const cleanup = vi.fn()
    const disposable = createDisposable(cleanup)

    disposable.dispose()

    expect(cleanup).toHaveBeenCalled()
  })

  it('should only call cleanup once', () => {
    const cleanup = vi.fn()
    const disposable = createDisposable(cleanup)

    disposable.dispose()
    disposable.dispose()
    disposable.dispose()

    expect(cleanup).toHaveBeenCalledTimes(1)
  })
})

describe('combineDisposables', () => {
  it('should combine multiple disposables', () => {
    const d1 = { dispose: vi.fn() }
    const d2 = { dispose: vi.fn() }
    const d3 = { dispose: vi.fn() }

    const combined = combineDisposables(d1, d2, d3)
    combined.dispose()

    expect(d1.dispose).toHaveBeenCalled()
    expect(d2.dispose).toHaveBeenCalled()
    expect(d3.dispose).toHaveBeenCalled()
  })

  it('should only dispose once', () => {
    const d1 = { dispose: vi.fn() }
    const d2 = { dispose: vi.fn() }

    const combined = combineDisposables(d1, d2)
    combined.dispose()
    combined.dispose()

    expect(d1.dispose).toHaveBeenCalledTimes(1)
    expect(d2.dispose).toHaveBeenCalledTimes(1)
  })
})

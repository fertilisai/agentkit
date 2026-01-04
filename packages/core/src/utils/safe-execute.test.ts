import { describe, it, expect, vi } from 'vitest'
import {
  safeExecute,
  safeExecuteTool,
  safeExecuteWithRetry,
  safeExecuteWithTimeout,
  toError,
} from './safe-execute.js'

describe('safeExecute', () => {
  it('returns result on success', async () => {
    const { result, error } = await safeExecute(async () => 'success')
    expect(result).toBe('success')
    expect(error).toBeUndefined()
  })

  it('returns error on failure', async () => {
    const { result, error } = await safeExecute(async () => {
      throw new Error('oops')
    })
    expect(result).toBeUndefined()
    expect(error).toBeInstanceOf(Error)
    expect(error?.message).toBe('oops')
  })

  it('converts string throws to Error', async () => {
    const { error } = await safeExecute(async () => {
      throw 'string error'
    })
    expect(error).toBeInstanceOf(Error)
    expect(error?.message).toBe('string error')
  })

  it('converts other throws to Error', async () => {
    const { error } = await safeExecute(async () => {
      throw { code: 123 }
    })
    expect(error).toBeInstanceOf(Error)
    expect(error?.message).toBe('[object Object]')
  })

  it('works with async operations', async () => {
    const { result } = await safeExecute(async () => {
      await new Promise((r) => setTimeout(r, 10))
      return 42
    })
    expect(result).toBe(42)
  })
})

describe('safeExecuteTool', () => {
  it('returns success result with duration', async () => {
    const result = await safeExecuteTool(async () => 'output')
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.output).toBe('output')
      expect(result.duration).toBeGreaterThanOrEqual(0)
    }
  })

  it('returns error result with duration', async () => {
    const result = await safeExecuteTool(async () => {
      throw new Error('failed')
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error).toBe('failed')
      expect(result.duration).toBeGreaterThanOrEqual(0)
    }
  })

  it('tracks duration accurately', async () => {
    const result = await safeExecuteTool(async () => {
      await new Promise((r) => setTimeout(r, 50))
      return 'done'
    })
    expect(result.duration).toBeGreaterThanOrEqual(40)
    expect(result.duration).toBeLessThan(200)
  })

  it('preserves stack trace from Error', async () => {
    const result = await safeExecuteTool(async () => {
      throw new Error('with stack')
    })
    if (!result.success) {
      expect(result.stack).toContain('Error: with stack')
    }
  })

  it('handles non-Error throws', async () => {
    const result = await safeExecuteTool(async () => {
      throw 'string error'
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error).toBe('string error')
    }
  })
})

describe('safeExecuteWithRetry', () => {
  it('returns result on first success', async () => {
    const fn = vi.fn().mockResolvedValue('success')
    const { result } = await safeExecuteWithRetry(fn, 3, 0)
    expect(result).toBe('success')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on failure and succeeds', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('fail 1'))
      .mockRejectedValueOnce(new Error('fail 2'))
      .mockResolvedValue('success')

    const { result, error } = await safeExecuteWithRetry(fn, 3, 0)
    expect(result).toBe('success')
    expect(error).toBeUndefined()
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('returns last error after all retries fail', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('always fails'))
    const { result, error } = await safeExecuteWithRetry(fn, 3, 0)
    expect(result).toBeUndefined()
    expect(error?.message).toBe('always fails')
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('waits between retries', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('success')

    const start = Date.now()
    await safeExecuteWithRetry(fn, 2, 50)
    const elapsed = Date.now() - start

    expect(elapsed).toBeGreaterThanOrEqual(40)
  })

  it('handles single retry', async () => {
    const fn = vi.fn().mockResolvedValue('ok')
    const { result } = await safeExecuteWithRetry(fn, 1, 0)
    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('uses default values', async () => {
    const fn = vi.fn().mockResolvedValue('ok')
    await safeExecuteWithRetry(fn)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

describe('safeExecuteWithTimeout', () => {
  it('returns result when operation completes in time', async () => {
    const { result, error } = await safeExecuteWithTimeout(
      async () => 'fast',
      1000
    )
    expect(result).toBe('fast')
    expect(error).toBeUndefined()
  })

  it('returns timeout error when operation is too slow', async () => {
    const { result, error } = await safeExecuteWithTimeout(
      async () => {
        await new Promise((r) => setTimeout(r, 200))
        return 'slow'
      },
      50
    )
    expect(result).toBeUndefined()
    expect(error?.message).toContain('timed out')
    expect(error?.message).toContain('50ms')
  })

  it('returns operation error if it fails before timeout', async () => {
    const { error } = await safeExecuteWithTimeout(
      async () => {
        throw new Error('operation failed')
      },
      1000
    )
    expect(error?.message).toBe('operation failed')
  })
})

describe('toError', () => {
  it('returns Error instance as-is', () => {
    const err = new Error('test')
    expect(toError(err)).toBe(err)
  })

  it('converts string to Error', () => {
    const err = toError('string message')
    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('string message')
  })

  it('converts object with message to Error', () => {
    const err = toError({ message: 'from object' })
    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('from object')
  })

  it('converts number to Error', () => {
    const err = toError(404)
    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('404')
  })

  it('converts null to Error', () => {
    const err = toError(null)
    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('null')
  })

  it('converts undefined to Error', () => {
    const err = toError(undefined)
    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('undefined')
  })

  it('converts object without message to Error', () => {
    const err = toError({ code: 500 })
    expect(err).toBeInstanceOf(Error)
    expect(err.message).toBe('[object Object]')
  })
})

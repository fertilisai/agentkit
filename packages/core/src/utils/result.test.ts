import { describe, it, expect } from 'vitest'
import {
  ok,
  err,
  isOk,
  isErr,
  unwrap,
  unwrapOr,
  mapOk,
  mapErr,
  andThen,
  tryCatch,
  tryCatchAsync,
  all,
  type Result,
} from './result.js'

describe('ok/err constructors', () => {
  it('should create Ok result', () => {
    const result = ok(42)
    expect(result.ok).toBe(true)
    expect(result).toEqual({ ok: true, value: 42 })
  })

  it('should create Err result', () => {
    const result = err('error message')
    expect(result.ok).toBe(false)
    expect(result).toEqual({ ok: false, error: 'error message' })
  })
})

describe('isOk/isErr type guards', () => {
  it('isOk should return true for Ok', () => {
    const result = ok(42)
    expect(isOk(result)).toBe(true)
    expect(isErr(result)).toBe(false)
  })

  it('isErr should return true for Err', () => {
    const result = err('error')
    expect(isOk(result)).toBe(false)
    expect(isErr(result)).toBe(true)
  })

  it('should narrow types correctly', () => {
    const result: Result<number, string> = ok(42)
    if (isOk(result)) {
      // TypeScript knows result.value exists
      const value: number = result.value
      expect(value).toBe(42)
    }
  })
})

describe('unwrap', () => {
  it('should return value for Ok', () => {
    expect(unwrap(ok(42))).toBe(42)
  })

  it('should throw error for Err', () => {
    expect(() => unwrap(err('error message'))).toThrow('error message')
  })

  it('should throw Error instance for Err with Error', () => {
    const error = new Error('test error')
    expect(() => unwrap(err(error))).toThrow(error)
  })
})

describe('unwrapOr', () => {
  it('should return value for Ok', () => {
    expect(unwrapOr(ok(42), 0)).toBe(42)
  })

  it('should return default for Err', () => {
    expect(unwrapOr(err('error'), 0)).toBe(0)
  })
})

describe('mapOk', () => {
  it('should map Ok value', () => {
    const result = mapOk(ok(2), (x) => x * 2)
    expect(result).toEqual(ok(4))
  })

  it('should pass through Err unchanged', () => {
    const result = mapOk(err('error'), (x: number) => x * 2)
    expect(result).toEqual(err('error'))
  })
})

describe('mapErr', () => {
  it('should map Err error', () => {
    const result = mapErr(err('error'), (e) => `wrapped: ${e}`)
    expect(result).toEqual(err('wrapped: error'))
  })

  it('should pass through Ok unchanged', () => {
    const result = mapErr(ok(42), (e: string) => `wrapped: ${e}`)
    expect(result).toEqual(ok(42))
  })
})

describe('andThen', () => {
  it('should chain Ok results', () => {
    const divide = (a: number, b: number): Result<number, string> => {
      if (b === 0) return err('division by zero')
      return ok(a / b)
    }

    const result = andThen(ok(10), (x) => divide(x, 2))
    expect(result).toEqual(ok(5))
  })

  it('should short-circuit on Err', () => {
    const divide = (a: number, b: number): Result<number, string> => {
      if (b === 0) return err('division by zero')
      return ok(a / b)
    }

    const result = andThen(err('initial error'), (x: number) => divide(x, 2))
    expect(result).toEqual(err('initial error'))
  })

  it('should propagate errors from inner function', () => {
    const divide = (a: number, b: number): Result<number, string> => {
      if (b === 0) return err('division by zero')
      return ok(a / b)
    }

    const result = andThen(ok(10), (x) => divide(x, 0))
    expect(result).toEqual(err('division by zero'))
  })
})

describe('tryCatch', () => {
  it('should return Ok for successful operation', () => {
    const result = tryCatch(() => JSON.parse('{"a": 1}'))
    expect(isOk(result)).toBe(true)
    if (isOk(result)) {
      expect(result.value).toEqual({ a: 1 })
    }
  })

  it('should return Err for throwing operation', () => {
    const result = tryCatch(() => JSON.parse('invalid json'))
    expect(isErr(result)).toBe(true)
    if (isErr(result)) {
      expect(result.error).toBeInstanceOf(Error)
    }
  })

  it('should convert non-Error throws to Error', () => {
    const result = tryCatch(() => {
      throw 'string error'
    })
    expect(isErr(result)).toBe(true)
    if (isErr(result)) {
      expect(result.error).toBeInstanceOf(Error)
      expect(result.error.message).toBe('string error')
    }
  })
})

describe('tryCatchAsync', () => {
  it('should return Ok for successful async operation', async () => {
    const result = await tryCatchAsync(async () => 42)
    expect(result).toEqual(ok(42))
  })

  it('should return Err for rejecting async operation', async () => {
    const result = await tryCatchAsync(async () => {
      throw new Error('async error')
    })
    expect(isErr(result)).toBe(true)
    if (isErr(result)) {
      expect(result.error.message).toBe('async error')
    }
  })
})

describe('all', () => {
  it('should return all values for Ok results', () => {
    const results = [ok(1), ok(2), ok(3)]
    expect(all(results)).toEqual(ok([1, 2, 3]))
  })

  it('should return first error', () => {
    const results: Result<number, string>[] = [ok(1), err('error'), ok(3)]
    expect(all(results)).toEqual(err('error'))
  })

  it('should handle empty array', () => {
    expect(all([])).toEqual(ok([]))
  })

  it('should return first of multiple errors', () => {
    const results: Result<number, string>[] = [err('first'), err('second')]
    expect(all(results)).toEqual(err('first'))
  })
})

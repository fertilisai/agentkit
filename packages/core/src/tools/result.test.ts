import { describe, it, expect } from 'vitest'
import {
  ToolResult,
  isSuccessResult,
  isErrorResult,
  createSuccessResult,
  createErrorResult,
  mapResult,
  unwrapResult,
  unwrapResultOr,
} from './result.js'

describe('ToolResult type guards', () => {
  describe('isSuccessResult', () => {
    it('returns true for success result', () => {
      const result: ToolResult<string> = { success: true, output: 'test', duration: 100 }
      expect(isSuccessResult(result)).toBe(true)
    })

    it('returns false for error result', () => {
      const result: ToolResult<string> = { success: false, error: 'failed', duration: 100 }
      expect(isSuccessResult(result)).toBe(false)
    })

    it('narrows type correctly', () => {
      const result: ToolResult<number> = { success: true, output: 42, duration: 50 }
      if (isSuccessResult(result)) {
        // TypeScript should know output exists
        expect(result.output).toBe(42)
      }
    })
  })

  describe('isErrorResult', () => {
    it('returns true for error result', () => {
      const result: ToolResult<string> = { success: false, error: 'failed', duration: 100 }
      expect(isErrorResult(result)).toBe(true)
    })

    it('returns false for success result', () => {
      const result: ToolResult<string> = { success: true, output: 'test', duration: 100 }
      expect(isErrorResult(result)).toBe(false)
    })

    it('narrows type correctly', () => {
      const result: ToolResult<number> = { success: false, error: 'oops', stack: 'trace', duration: 50 }
      if (isErrorResult(result)) {
        // TypeScript should know error exists
        expect(result.error).toBe('oops')
        expect(result.stack).toBe('trace')
      }
    })
  })
})

describe('createSuccessResult', () => {
  it('creates success result with output', () => {
    const result = createSuccessResult('hello', 100)
    expect(result).toEqual({
      success: true,
      output: 'hello',
      duration: 100,
    })
  })

  it('creates success result with object output', () => {
    const output = { key: 'value', nested: { foo: 'bar' } }
    const result = createSuccessResult(output, 50)
    expect(result.success).toBe(true)
    expect(result.output).toBe(output)
    expect(result.duration).toBe(50)
  })

  it('creates success result with null output', () => {
    const result = createSuccessResult(null, 10)
    expect(result.output).toBeNull()
  })

  it('creates success result with undefined output', () => {
    const result = createSuccessResult(undefined, 10)
    expect(result.output).toBeUndefined()
  })
})

describe('createErrorResult', () => {
  it('creates error result from Error instance', () => {
    const error = new Error('something went wrong')
    const result = createErrorResult(error, 200)

    expect(result).toEqual({
      success: false,
      error: 'something went wrong',
      stack: error.stack,
      duration: 200,
    })
  })

  it('creates error result from string', () => {
    const result = createErrorResult('simple error', 50)

    expect(result).toEqual({
      success: false,
      error: 'simple error',
      duration: 50,
    })
    expect(result.stack).toBeUndefined()
  })

  it('preserves stack trace from Error', () => {
    const error = new Error('test')
    const result = createErrorResult(error, 10)
    expect(result.stack).toContain('Error: test')
  })
})

describe('mapResult', () => {
  it('maps success result', () => {
    const original: ToolResult<number> = { success: true, output: 5, duration: 100 }
    const mapped = mapResult(original, (n) => n * 2)

    expect(mapped).toEqual({
      success: true,
      output: 10,
      duration: 100,
    })
  })

  it('passes error result through unchanged', () => {
    const original: ToolResult<number> = { success: false, error: 'nope', duration: 100 }
    const mapped = mapResult(original, (n) => n * 2)

    expect(mapped).toBe(original)
  })

  it('transforms type', () => {
    const original: ToolResult<number> = { success: true, output: 42, duration: 50 }
    const mapped = mapResult(original, (n) => String(n))

    if (isSuccessResult(mapped)) {
      expect(typeof mapped.output).toBe('string')
      expect(mapped.output).toBe('42')
    }
  })
})

describe('unwrapResult', () => {
  it('returns output for success result', () => {
    const result: ToolResult<string> = { success: true, output: 'value', duration: 100 }
    expect(unwrapResult(result)).toBe('value')
  })

  it('throws for error result', () => {
    const result: ToolResult<string> = { success: false, error: 'failed', duration: 100 }
    expect(() => unwrapResult(result)).toThrow('failed')
  })

  it('throws Error instance', () => {
    const result: ToolResult<string> = { success: false, error: 'my error', duration: 100 }
    expect(() => unwrapResult(result)).toThrow(Error)
  })
})

describe('unwrapResultOr', () => {
  it('returns output for success result', () => {
    const result: ToolResult<number> = { success: true, output: 42, duration: 100 }
    expect(unwrapResultOr(result, 0)).toBe(42)
  })

  it('returns default for error result', () => {
    const result: ToolResult<number> = { success: false, error: 'failed', duration: 100 }
    expect(unwrapResultOr(result, 0)).toBe(0)
  })

  it('returns null output over default', () => {
    const result: ToolResult<number | null> = { success: true, output: null, duration: 100 }
    expect(unwrapResultOr(result, 99)).toBeNull()
  })
})

describe('ToolResult type structure', () => {
  it('success result has correct properties', () => {
    const result: ToolResult<string> = {
      success: true,
      output: 'test',
      duration: 100,
    }
    expect(result.success).toBe(true)
    expect('output' in result).toBe(true)
    expect('error' in result).toBe(false)
  })

  it('error result has correct properties', () => {
    const result: ToolResult<string> = {
      success: false,
      error: 'failed',
      duration: 100,
    }
    expect(result.success).toBe(false)
    expect('error' in result).toBe(true)
    expect('output' in result).toBe(false)
  })

  it('error result can have optional stack', () => {
    const result: ToolResult<string> = {
      success: false,
      error: 'failed',
      stack: 'Error: failed\n    at test',
      duration: 100,
    }
    expect(result.stack).toBeDefined()
  })
})

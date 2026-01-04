import { describe, it, expect } from 'vitest'
import { parseToolArguments, safeJsonParse, ToolArgumentParseError } from './json.js'

describe('parseToolArguments', () => {
  it('parses valid JSON object', () => {
    const result = parseToolArguments('{"name": "test", "value": 123}')
    expect(result).toEqual({ name: 'test', value: 123 })
  })

  it('parses empty object', () => {
    const result = parseToolArguments('{}')
    expect(result).toEqual({})
  })

  it('parses nested objects', () => {
    const result = parseToolArguments('{"config": {"enabled": true}}')
    expect(result).toEqual({ config: { enabled: true } })
  })

  it('throws ToolArgumentParseError for invalid JSON syntax', () => {
    expect(() => parseToolArguments('not valid json')).toThrow(ToolArgumentParseError)
    expect(() => parseToolArguments('not valid json')).toThrow('Failed to parse tool arguments')
  })

  it('throws ToolArgumentParseError for JSON array', () => {
    expect(() => parseToolArguments('[1, 2, 3]')).toThrow(ToolArgumentParseError)
    expect(() => parseToolArguments('[1, 2, 3]')).toThrow('Tool arguments must be a JSON object')
  })

  it('throws ToolArgumentParseError for JSON null', () => {
    expect(() => parseToolArguments('null')).toThrow(ToolArgumentParseError)
    expect(() => parseToolArguments('null')).toThrow('Tool arguments must be a JSON object')
  })

  it('throws ToolArgumentParseError for JSON string', () => {
    expect(() => parseToolArguments('"just a string"')).toThrow(ToolArgumentParseError)
    expect(() => parseToolArguments('"just a string"')).toThrow('Tool arguments must be a JSON object')
  })

  it('throws ToolArgumentParseError for JSON number', () => {
    expect(() => parseToolArguments('42')).toThrow(ToolArgumentParseError)
    expect(() => parseToolArguments('42')).toThrow('Tool arguments must be a JSON object')
  })

  it('throws ToolArgumentParseError for empty string', () => {
    expect(() => parseToolArguments('')).toThrow(ToolArgumentParseError)
    expect(() => parseToolArguments('')).toThrow('Failed to parse tool arguments')
  })

  it('preserves rawInput in error', () => {
    const badJson = '{invalid}'
    try {
      parseToolArguments(badJson)
      expect.fail('Should have thrown')
    } catch (e) {
      expect(e).toBeInstanceOf(ToolArgumentParseError)
      expect((e as ToolArgumentParseError).rawInput).toBe(badJson)
    }
  })

  it('preserves cause in error for syntax errors', () => {
    try {
      parseToolArguments('{invalid}')
      expect.fail('Should have thrown')
    } catch (e) {
      expect(e).toBeInstanceOf(ToolArgumentParseError)
      expect((e as ToolArgumentParseError).cause).toBeInstanceOf(SyntaxError)
    }
  })

  it('does not have cause for type errors', () => {
    try {
      parseToolArguments('[1, 2]')
      expect.fail('Should have thrown')
    } catch (e) {
      expect(e).toBeInstanceOf(ToolArgumentParseError)
      expect((e as ToolArgumentParseError).cause).toBeUndefined()
    }
  })
})

describe('safeJsonParse', () => {
  it('parses valid JSON', () => {
    const result = safeJsonParse('{"key": "value"}', {})
    expect(result).toEqual({ key: 'value' })
  })

  it('returns default for invalid JSON', () => {
    const defaultValue = { fallback: true }
    const result = safeJsonParse('not valid', defaultValue)
    expect(result).toBe(defaultValue)
  })

  it('returns default for empty string', () => {
    const result = safeJsonParse('', 'default')
    expect(result).toBe('default')
  })

  it('parses arrays', () => {
    const result = safeJsonParse<number[]>('[1, 2, 3]', [])
    expect(result).toEqual([1, 2, 3])
  })

  it('parses primitives', () => {
    expect(safeJsonParse('42', 0)).toBe(42)
    expect(safeJsonParse('"hello"', '')).toBe('hello')
    expect(safeJsonParse('true', false)).toBe(true)
    expect(safeJsonParse('null', 'default')).toBe(null)
  })
})

describe('ToolArgumentParseError', () => {
  it('has correct name', () => {
    const error = new ToolArgumentParseError('test', '{}')
    expect(error.name).toBe('ToolArgumentParseError')
  })

  it('stores message, rawInput, and cause', () => {
    const cause = new Error('original')
    const error = new ToolArgumentParseError('test message', 'raw', cause)
    expect(error.message).toBe('test message')
    expect(error.rawInput).toBe('raw')
    expect(error.cause).toBe(cause)
  })

  it('is instanceof Error', () => {
    const error = new ToolArgumentParseError('test', '{}')
    expect(error).toBeInstanceOf(Error)
  })
})

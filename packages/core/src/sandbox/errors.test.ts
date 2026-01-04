import { describe, it, expect } from 'vitest'
import { SandboxViolationError } from './errors.js'

describe('SandboxViolationError', () => {
  describe('constructor', () => {
    it('should create error with type path', () => {
      const error = new SandboxViolationError('Test error', {
        type: 'path',
        path: '/test/path',
      })

      expect(error.message).toBe('Test error')
      expect(error.name).toBe('SandboxViolationError')
      expect(error.type).toBe('path')
      expect(error.path).toBe('/test/path')
    })

    it('should create error with type command', () => {
      const error = new SandboxViolationError('Command not allowed', {
        type: 'command',
        command: 'rm',
      })

      expect(error.type).toBe('command')
      expect(error.command).toBe('rm')
    })

    it('should create error with type size', () => {
      const error = new SandboxViolationError('Size exceeded', {
        type: 'size',
        details: { size: 1000, maxSize: 500 },
      })

      expect(error.type).toBe('size')
      expect(error.details).toEqual({ size: 1000, maxSize: 500 })
    })

    it('should create error with type pattern', () => {
      const error = new SandboxViolationError('Pattern matched', {
        type: 'pattern',
        pattern: '..',
        path: '../escape',
      })

      expect(error.type).toBe('pattern')
      expect(error.pattern).toBe('..')
      expect(error.path).toBe('../escape')
    })

    it('should be instance of Error', () => {
      const error = new SandboxViolationError('Test', { type: 'path' })
      expect(error).toBeInstanceOf(Error)
      expect(error).toBeInstanceOf(SandboxViolationError)
    })

    it('should have a stack trace', () => {
      const error = new SandboxViolationError('Test', { type: 'path' })
      expect(error.stack).toBeDefined()
    })
  })

  describe('pathEscape', () => {
    it('should create path escape error', () => {
      const error = SandboxViolationError.pathEscape('/etc/passwd', '/sandbox')

      expect(error.message).toBe('Path "/etc/passwd" escapes sandbox root')
      expect(error.type).toBe('path')
      expect(error.path).toBe('/etc/passwd')
      expect(error.details).toEqual({ root: '/sandbox' })
    })
  })

  describe('deniedPath', () => {
    it('should create denied path error', () => {
      const error = SandboxViolationError.deniedPath('.git/config', '.git/**')

      expect(error.message).toBe('Path ".git/config" matches denied pattern ".git/**"')
      expect(error.type).toBe('path')
      expect(error.path).toBe('.git/config')
      expect(error.pattern).toBe('.git/**')
    })
  })

  describe('notAllowed', () => {
    it('should create not allowed error', () => {
      const error = SandboxViolationError.notAllowed('/secret/file')

      expect(error.message).toBe('Path "/secret/file" is not in the allowed paths list')
      expect(error.type).toBe('path')
      expect(error.path).toBe('/secret/file')
    })
  })

  describe('deniedPattern', () => {
    it('should create denied pattern error', () => {
      const error = SandboxViolationError.deniedPattern('../escape', '..')

      expect(error.message).toBe('Path "../escape" contains denied pattern ".."')
      expect(error.type).toBe('pattern')
      expect(error.path).toBe('../escape')
      expect(error.pattern).toBe('..')
    })
  })

  describe('deniedCommand', () => {
    it('should create denied command error', () => {
      const error = SandboxViolationError.deniedCommand('rm')

      expect(error.message).toBe('Command "rm" is not allowed')
      expect(error.type).toBe('command')
      expect(error.command).toBe('rm')
    })
  })

  describe('commandNotAllowed', () => {
    it('should create command not allowed error', () => {
      const error = SandboxViolationError.commandNotAllowed('vim')

      expect(error.message).toBe('Command "vim" is not in the allowlist')
      expect(error.type).toBe('command')
      expect(error.command).toBe('vim')
    })
  })

  describe('fileSizeExceeded', () => {
    it('should create file size exceeded error', () => {
      const error = SandboxViolationError.fileSizeExceeded(2000000, 1000000, '/test/large.txt')

      expect(error.message).toBe('File size 2000000 bytes exceeds maximum allowed 1000000 bytes')
      expect(error.type).toBe('size')
      expect(error.path).toBe('/test/large.txt')
      expect(error.details).toEqual({ size: 2000000, maxSize: 1000000 })
    })

    it('should work without path', () => {
      const error = SandboxViolationError.fileSizeExceeded(2000, 1000)

      expect(error.path).toBeUndefined()
      expect(error.details).toEqual({ size: 2000, maxSize: 1000 })
    })
  })

  describe('totalSizeExceeded', () => {
    it('should create total size exceeded error', () => {
      const error = SandboxViolationError.totalSizeExceeded(200000000, 100000000)

      expect(error.message).toBe('Total written size 200000000 bytes exceeds maximum allowed 100000000 bytes')
      expect(error.type).toBe('size')
      expect(error.details).toEqual({ totalSize: 200000000, maxTotalSize: 100000000 })
    })
  })

  describe('toJSON', () => {
    it('should convert to JSON object', () => {
      const error = new SandboxViolationError('Test error', {
        type: 'path',
        path: '/test/path',
        pattern: '*.secret',
        details: { extra: 'info' },
      })

      const json = error.toJSON()

      expect(json).toEqual({
        name: 'SandboxViolationError',
        message: 'Test error',
        type: 'path',
        path: '/test/path',
        command: undefined,
        pattern: '*.secret',
        details: { extra: 'info' },
      })
    })

    it('should handle command type', () => {
      const error = SandboxViolationError.deniedCommand('rm')
      const json = error.toJSON()

      expect(json.type).toBe('command')
      expect(json.command).toBe('rm')
      expect(json.path).toBeUndefined()
    })
  })
})

import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  SandboxContext,
  createSandboxContext,
  createDefaultSandboxContext,
} from './sandbox-context.js'
import { SandboxViolationError } from './errors.js'
import type { SandboxConfig } from './types.js'

describe('SandboxContext', () => {
  const ROOT = '/sandbox/project'
  let context: SandboxContext

  const createConfig = (overrides: Partial<SandboxConfig> = {}): SandboxConfig => ({
    root: ROOT,
    ...overrides,
  })

  beforeEach(() => {
    context = createSandboxContext(createConfig())
  })

  describe('constructor', () => {
    it('should create context with minimal config', () => {
      const ctx = new SandboxContext({ root: '/test' })

      expect(ctx.root).toBe('/test')
      expect(ctx.config.root).toBe('/test')
    })

    it('should apply default config values', () => {
      const ctx = new SandboxContext({ root: '/test' })

      expect(ctx.config.allowedPaths).toEqual(['**/*'])
      expect(ctx.config.deniedPaths).toContain('.git')
      expect(ctx.config.deniedPatterns).toContain('..')
      expect(ctx.config.bashAllowlist).toContain('ls')
      expect(ctx.config.bashDenylist).toContain('rm')
      expect(ctx.config.maxFileSize).toBe(10 * 1024 * 1024)
      expect(ctx.config.maxTotalSize).toBe(100 * 1024 * 1024)
    })

    it('should override defaults with custom config', () => {
      const ctx = new SandboxContext({
        root: '/test',
        allowedPaths: ['src/**'],
        maxFileSize: 1000,
      })

      expect(ctx.config.allowedPaths).toEqual(['src/**'])
      expect(ctx.config.maxFileSize).toBe(1000)
      // Defaults still applied for unspecified values
      expect(ctx.config.deniedPatterns).toContain('..')
    })
  })

  describe('validatePath', () => {
    it('should return resolved path for valid paths', () => {
      const resolved = context.validatePath('src/file.ts')

      expect(resolved).toBe(`${ROOT}/src/file.ts`)
    })

    it('should throw for path traversal', () => {
      expect(() => context.validatePath('../escape')).toThrow(SandboxViolationError)
    })

    it('should throw for denied path', () => {
      expect(() => context.validatePath('.git/config')).toThrow(SandboxViolationError)
    })

    it('should throw for path escaping sandbox', () => {
      const ctx = createSandboxContext({
        root: ROOT,
        deniedPatterns: [], // Remove .. from denied patterns to test escape
      })

      expect(() => ctx.validatePath('../escape')).toThrow(SandboxViolationError)
    })
  })

  describe('isPathValid', () => {
    it('should return true for valid path', () => {
      expect(context.isPathValid('src/file.ts')).toBe(true)
    })

    it('should return false for invalid path', () => {
      expect(context.isPathValid('../escape')).toBe(false)
      expect(context.isPathValid('.git/config')).toBe(false)
    })
  })

  describe('validateBashCommand', () => {
    it('should return parsed command for valid commands', () => {
      const { command, args } = context.validateBashCommand('ls -la')

      expect(command).toBe('ls')
      expect(args).toEqual(['-la'])
    })

    it('should throw for denied commands', () => {
      expect(() => context.validateBashCommand('rm file')).toThrow(SandboxViolationError)
    })

    it('should throw for shell operators', () => {
      expect(() => context.validateBashCommand('ls | grep')).toThrow(SandboxViolationError)
    })
  })

  describe('isBashCommandValid', () => {
    it('should return true for valid command', () => {
      expect(context.isBashCommandValid('ls -la')).toBe(true)
    })

    it('should return false for invalid command', () => {
      expect(context.isBashCommandValid('rm file')).toBe(false)
      expect(context.isBashCommandValid('ls | grep')).toBe(false)
    })
  })

  describe('resolvePath', () => {
    it('should resolve relative to sandbox root', () => {
      expect(context.resolvePath('file.txt')).toBe(`${ROOT}/file.txt`)
      expect(context.resolvePath('a/b/c')).toBe(`${ROOT}/a/b/c`)
    })
  })

  describe('relativePath', () => {
    it('should get path relative to sandbox root', () => {
      expect(context.relativePath(`${ROOT}/src/file.ts`)).toBe('src/file.ts')
      expect(context.relativePath(ROOT)).toBe('')
    })
  })

  describe('validateWriteSize', () => {
    it('should allow write within file size limit', () => {
      expect(() => context.validateWriteSize(1000)).not.toThrow()
    })

    it('should throw for file exceeding max size', () => {
      const ctx = createSandboxContext({
        root: ROOT,
        maxFileSize: 1000,
      })

      expect(() => ctx.validateWriteSize(2000, '/test/file')).toThrow(
        SandboxViolationError
      )
    })

    it('should throw for total session size exceeded', () => {
      const ctx = createSandboxContext({
        root: ROOT,
        maxFileSize: 1000,
        maxTotalSize: 2000,
      })

      // First write succeeds
      ctx.validateWriteSize(1000)
      ctx.trackBytesWritten(1000)

      // Second write succeeds
      ctx.validateWriteSize(800)
      ctx.trackBytesWritten(800)

      // Third write would exceed total
      expect(() => ctx.validateWriteSize(500)).toThrow(SandboxViolationError)
    })
  })

  describe('trackBytesWritten', () => {
    it('should accumulate bytes written', () => {
      context.trackBytesWritten(100)
      context.trackBytesWritten(200)
      context.trackBytesWritten(50)

      expect(context.getTotalBytesWritten()).toBe(350)
    })
  })

  describe('getTotalBytesWritten', () => {
    it('should return 0 initially', () => {
      expect(context.getTotalBytesWritten()).toBe(0)
    })

    it('should return accumulated bytes', () => {
      context.trackBytesWritten(500)
      expect(context.getTotalBytesWritten()).toBe(500)
    })
  })

  describe('resetBytesWritten', () => {
    it('should reset counter to 0', () => {
      context.trackBytesWritten(1000)
      expect(context.getTotalBytesWritten()).toBe(1000)

      context.resetBytesWritten()
      expect(context.getTotalBytesWritten()).toBe(0)
    })
  })

  describe('root getter', () => {
    it('should return sandbox root', () => {
      expect(context.root).toBe(ROOT)
    })
  })

  describe('withValidatedPath', () => {
    it('should execute function with validated path', async () => {
      const result = await context.withValidatedPath('src/file.ts', async (resolved, relative) => {
        return { resolved, relative }
      })

      expect(result.resolved).toBe(`${ROOT}/src/file.ts`)
      expect(result.relative).toBe('src/file.ts')
    })

    it('should throw for invalid path without executing function', async () => {
      const fn = vi.fn()

      await expect(context.withValidatedPath('../escape', fn)).rejects.toThrow(
        SandboxViolationError
      )
      expect(fn).not.toHaveBeenCalled()
    })
  })

  describe('withValidatedCommand', () => {
    it('should execute function with validated command', async () => {
      const result = await context.withValidatedCommand('ls -la', async (cmd, args) => {
        return { cmd, args }
      })

      expect(result.cmd).toBe('ls')
      expect(result.args).toEqual(['-la'])
    })

    it('should throw for invalid command without executing function', async () => {
      const fn = vi.fn()

      await expect(context.withValidatedCommand('rm file', fn)).rejects.toThrow(
        SandboxViolationError
      )
      expect(fn).not.toHaveBeenCalled()
    })
  })

  describe('createSandboxContext', () => {
    it('should create a SandboxContext instance', () => {
      const ctx = createSandboxContext({ root: '/test' })

      expect(ctx).toBeInstanceOf(SandboxContext)
      expect(ctx.root).toBe('/test')
    })
  })

  describe('createDefaultSandboxContext', () => {
    it('should create context with cwd as root', () => {
      const ctx = createDefaultSandboxContext()

      expect(ctx).toBeInstanceOf(SandboxContext)
      expect(ctx.root).toBe(process.cwd())
    })
  })
})

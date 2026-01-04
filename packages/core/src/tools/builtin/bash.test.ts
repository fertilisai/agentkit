import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { createBashTool } from './bash.js'
import { createSandboxContext } from '../../sandbox/index.js'

describe('bash tool', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'bash-tool-test-'))
    await fsPromises.writeFile(path.join(tempDir, 'test.txt'), 'test content')
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('without sandbox', () => {
    it('should execute simple command', async () => {
      const bash = createBashTool()
      const result = await bash.execute({
        command: 'echo hello',
      })

      expect(result.stdout).toContain('hello')
      expect(result.exitCode).toBe(0)
    })

    it('should capture stderr', async () => {
      const bash = createBashTool()
      // ls on nonexistent file writes to stderr
      const result = await bash.execute({
        command: 'ls nonexistent_file_xyz',
        cwd: tempDir,
      })

      expect(result.exitCode).not.toBe(0)
      expect(result.stderr).toBeDefined()
    })

    it('should respect working directory', async () => {
      const bash = createBashTool()
      const result = await bash.execute({
        command: 'ls test.txt',
        cwd: tempDir,
      })

      expect(result.stdout).toContain('test.txt')
      expect(result.exitCode).toBe(0)
    })

    it('should return exit code', async () => {
      const bash = createBashTool()
      const result = await bash.execute({
        command: 'ls',
        cwd: tempDir,
      })

      expect(result.exitCode).toBe(0)
    })

    it('should handle command with arguments', async () => {
      const bash = createBashTool()
      const result = await bash.execute({
        command: 'echo one two three',
      })

      expect(result.stdout).toContain('one two three')
    })
  })

  describe('with sandbox', () => {
    it('should execute allowed command', async () => {
      const sandbox = createSandboxContext({
        root: tempDir,
        enableBash: true,
        allowedCommands: ['echo', 'ls'],
      })
      const bash = createBashTool(sandbox)

      const result = await bash.execute({
        command: 'echo sandboxed',
      })

      expect(result.stdout).toContain('sandboxed')
    })

    it('should block disallowed command', async () => {
      const sandbox = createSandboxContext({
        root: tempDir,
        enableBash: true,
        allowedCommands: ['echo'],
      })
      const bash = createBashTool(sandbox)

      await expect(
        bash.execute({
          command: 'rm -rf /',
        })
      ).rejects.toThrow()
    })

    it('should validate cwd within sandbox', async () => {
      const sandbox = createSandboxContext({
        root: tempDir,
        enableBash: true,
        allowedCommands: ['ls'],
      })
      const bash = createBashTool(sandbox)

      await expect(
        bash.execute({
          command: 'ls',
          cwd: '/tmp',
        })
      ).rejects.toThrow()
    })

    it('should use sandbox root as default cwd', async () => {
      const sandbox = createSandboxContext({
        root: tempDir,
        enableBash: true,
        allowedCommands: ['ls'],
      })
      const bash = createBashTool(sandbox)

      const result = await bash.execute({
        command: 'ls test.txt',
      })

      expect(result.stdout).toContain('test.txt')
    })
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      const bash = createBashTool()
      expect(bash.name).toBe('bash')
    })

    it('should have description', () => {
      const bash = createBashTool()
      expect(bash.description).toContain('bash')
    })

    it('should require approval', () => {
      const bash = createBashTool()
      expect(bash.needsApproval).toBe(true)
    })

    it('should have bash tag', () => {
      const bash = createBashTool()
      expect(bash.tags).toContain('bash')
    })
  })
})

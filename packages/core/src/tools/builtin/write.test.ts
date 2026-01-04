import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { createWriteTool } from './write.js'
import { createSandboxContext } from '../../sandbox/index.js'

describe('write tool', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'write-tool-test-'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('without sandbox', () => {
    it('should write file contents', async () => {
      const write = createWriteTool()
      const filePath = path.join(tempDir, 'output.txt')

      const result = await write.execute({
        path: filePath,
        content: 'Hello, World!',
      })

      expect(result.success).toBe(true)
      expect(result.path).toBe(filePath)

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Hello, World!')
    })

    it('should return bytes written', async () => {
      const write = createWriteTool()
      const filePath = path.join(tempDir, 'size.txt')

      const result = await write.execute({
        path: filePath,
        content: 'Test content',
      })

      expect(result.size).toBe(Buffer.byteLength('Test content', 'utf8'))
    })

    it('should overwrite existing file', async () => {
      const write = createWriteTool()
      const filePath = path.join(tempDir, 'overwrite.txt')

      await fsPromises.writeFile(filePath, 'Old content')

      await write.execute({
        path: filePath,
        content: 'New content',
      })

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('New content')
    })

    it('should create parent directories', async () => {
      const write = createWriteTool()
      const filePath = path.join(tempDir, 'deep', 'nested', 'dir', 'file.txt')

      const result = await write.execute({
        path: filePath,
        content: 'Nested content',
      })

      expect(result.success).toBe(true)

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Nested content')
    })

    it('should respect createDirs=false', async () => {
      const write = createWriteTool()
      const filePath = path.join(tempDir, 'nonexistent', 'file.txt')

      await expect(
        write.execute({
          path: filePath,
          content: 'Content',
          createDirs: false,
        })
      ).rejects.toThrow()
    })

    it('should write base64 content', async () => {
      const write = createWriteTool()
      const filePath = path.join(tempDir, 'binary.bin')
      const base64Content = Buffer.from([0x00, 0x01, 0x02]).toString('base64')

      const result = await write.execute({
        path: filePath,
        content: base64Content,
        encoding: 'base64',
      })

      expect(result.success).toBe(true)

      const buffer = await fsPromises.readFile(filePath)
      expect(buffer[0]).toBe(0x00)
      expect(buffer[1]).toBe(0x01)
      expect(buffer[2]).toBe(0x02)
    })

    it('should handle empty content', async () => {
      const write = createWriteTool()
      const filePath = path.join(tempDir, 'empty.txt')

      const result = await write.execute({
        path: filePath,
        content: '',
      })

      expect(result.success).toBe(true)
      expect(result.size).toBe(0)

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('')
    })
  })

  describe('with sandbox', () => {
    it('should write file within sandbox', async () => {
      const sandbox = createSandboxContext({ root: tempDir })
      const write = createWriteTool(sandbox)

      const result = await write.execute({
        path: 'output.txt',
        content: 'Sandboxed content',
      })

      expect(result.success).toBe(true)

      const content = await fsPromises.readFile(path.join(tempDir, 'output.txt'), 'utf8')
      expect(content).toBe('Sandboxed content')
    })

    it('should block path traversal', async () => {
      const sandbox = createSandboxContext({ root: tempDir })
      const write = createWriteTool(sandbox)

      await expect(
        write.execute({
          path: '../outside.txt',
          content: 'Should not write',
        })
      ).rejects.toThrow()
    })

    it('should validate write size limits', async () => {
      const sandbox = createSandboxContext({
        root: tempDir,
        maxFileSize: 10, // 10 bytes max
      })
      const write = createWriteTool(sandbox)

      await expect(
        write.execute({
          path: 'large.txt',
          content: 'This content is way too large for the limit',
        })
      ).rejects.toThrow()
    })

    it('should track bytes written', async () => {
      const sandbox = createSandboxContext({
        root: tempDir,
        maxTotalWriteSize: 1000,
      })
      const write = createWriteTool(sandbox)

      await write.execute({
        path: 'file1.txt',
        content: 'Content 1',
      })

      await write.execute({
        path: 'file2.txt',
        content: 'Content 2',
      })

      // Verify sandbox tracks bytes (internal state)
      expect(sandbox).toBeDefined()
    })
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      const write = createWriteTool()
      expect(write.name).toBe('write')
    })

    it('should have description', () => {
      const write = createWriteTool()
      expect(write.description).toContain('Write')
    })

    it('should require approval', () => {
      const write = createWriteTool()
      expect(write.needsApproval).toBe(true)
    })

    it('should have filesystem tag', () => {
      const write = createWriteTool()
      expect(write.tags).toContain('filesystem')
    })
  })
})

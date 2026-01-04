import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { createReadTool } from './read.js'
import { createSandboxContext } from '../../sandbox/index.js'

describe('read tool', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'read-tool-test-'))
    // Create test files
    await fsPromises.writeFile(
      path.join(tempDir, 'test.txt'),
      'Line 1\nLine 2\nLine 3\nLine 4\nLine 5'
    )
    await fsPromises.writeFile(
      path.join(tempDir, 'large.txt'),
      Array.from({ length: 100 }, (_, i) => `Line ${i + 1}`).join('\n')
    )
    await fsPromises.writeFile(
      path.join(tempDir, 'binary.bin'),
      Buffer.from([0x00, 0x01, 0x02, 0xff])
    )
    await fsPromises.mkdir(path.join(tempDir, 'subdir'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('without sandbox', () => {
    it('should read file contents', async () => {
      const read = createReadTool()
      const result = await read.execute({
        path: path.join(tempDir, 'test.txt'),
      })

      expect(result.content).toContain('Line 1')
      expect(result.content).toContain('Line 5')
      expect(result.lines).toBe(5)
    })

    it('should return file size', async () => {
      const read = createReadTool()
      const result = await read.execute({
        path: path.join(tempDir, 'test.txt'),
      })

      expect(result.size).toBeGreaterThan(0)
    })

    it('should read with maxLines limit', async () => {
      const read = createReadTool()
      const result = await read.execute({
        path: path.join(tempDir, 'large.txt'),
        maxLines: 10,
      })

      expect(result.lines).toBe(10)
      expect(result.content).toContain('Line 1')
      expect(result.content).toContain('Line 10')
      expect(result.content).not.toContain('Line 11')
    })

    it('should read from specific start line', async () => {
      const read = createReadTool()
      const result = await read.execute({
        path: path.join(tempDir, 'test.txt'),
        startLine: 3,
      })

      expect(result.content).not.toContain('Line 1')
      expect(result.content).not.toContain('Line 2')
      expect(result.content).toContain('Line 3')
      expect(result.content).toContain('Line 5')
    })

    it('should read from start line with max lines', async () => {
      const read = createReadTool()
      const result = await read.execute({
        path: path.join(tempDir, 'large.txt'),
        startLine: 10,
        maxLines: 5,
      })

      expect(result.lines).toBe(5)
      expect(result.content).toContain('Line 10')
      expect(result.content).toContain('Line 14')
      expect(result.content).not.toContain('Line 9')
      expect(result.content).not.toContain('Line 15')
    })

    it('should read binary file as base64', async () => {
      const read = createReadTool()
      const result = await read.execute({
        path: path.join(tempDir, 'binary.bin'),
        encoding: 'base64',
      })

      expect(result.content).toBeDefined()
      expect(result.lines).toBe(1) // base64 returns 1 line
    })

    it('should throw for directory', async () => {
      const read = createReadTool()

      await expect(
        read.execute({
          path: path.join(tempDir, 'subdir'),
        })
      ).rejects.toThrow('Not a file')
    })

    it('should throw for non-existent file', async () => {
      const read = createReadTool()

      await expect(
        read.execute({
          path: path.join(tempDir, 'nonexistent.txt'),
        })
      ).rejects.toThrow()
    })
  })

  describe('with sandbox', () => {
    it('should read file within sandbox', async () => {
      const sandbox = createSandboxContext({ root: tempDir })
      const read = createReadTool(sandbox)

      const result = await read.execute({
        path: 'test.txt',
      })

      expect(result.content).toContain('Line 1')
    })

    it('should block path traversal', async () => {
      const sandbox = createSandboxContext({ root: path.join(tempDir, 'subdir') })
      const read = createReadTool(sandbox)

      await expect(
        read.execute({
          path: '../test.txt',
        })
      ).rejects.toThrow()
    })
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      const read = createReadTool()
      expect(read.name).toBe('read')
    })

    it('should have description', () => {
      const read = createReadTool()
      expect(read.description).toContain('Read')
    })

    it('should have filesystem tag', () => {
      const read = createReadTool()
      expect(read.tags).toContain('filesystem')
    })
  })
})

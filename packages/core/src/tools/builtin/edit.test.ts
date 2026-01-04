import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { createEditTool } from './edit.js'
import { createSandboxContext } from '../../sandbox/index.js'

describe('edit tool', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'edit-tool-test-'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('without sandbox', () => {
    it('should replace text in file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'Hello, World!')

      const edit = createEditTool()
      const result = await edit.execute({
        path: filePath,
        oldText: 'World',
        newText: 'Universe',
      })

      expect(result.success).toBe(true)
      expect(result.replacements).toBe(1)

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Hello, Universe!')
    })

    it('should replace all occurrences', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'foo bar foo baz foo')

      const edit = createEditTool()
      const result = await edit.execute({
        path: filePath,
        oldText: 'foo',
        newText: 'qux',
      })

      expect(result.replacements).toBe(3)

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('qux bar qux baz qux')
    })

    it('should throw when oldText not found', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'Hello, World!')

      const edit = createEditTool()

      await expect(
        edit.execute({
          path: filePath,
          oldText: 'nonexistent',
          newText: 'replacement',
        })
      ).rejects.toThrow('not found')
    })

    it('should handle multiline text', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(
        filePath,
        `function foo() {
  return 'old'
}`
      )

      const edit = createEditTool()
      await edit.execute({
        path: filePath,
        oldText: `function foo() {
  return 'old'
}`,
        newText: `function foo() {
  return 'new'
}`,
      })

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toContain("return 'new'")
    })

    it('should preserve whitespace exactly', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, '  indented  ')

      const edit = createEditTool()
      await edit.execute({
        path: filePath,
        oldText: '  indented  ',
        newText: '    more indent    ',
      })

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('    more indent    ')
    })

    it('should throw for non-existent file', async () => {
      const edit = createEditTool()

      await expect(
        edit.execute({
          path: path.join(tempDir, 'nonexistent.txt'),
          oldText: 'foo',
          newText: 'bar',
        })
      ).rejects.toThrow()
    })

    it('should handle empty newText (deletion)', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'Hello, World!')

      const edit = createEditTool()
      await edit.execute({
        path: filePath,
        oldText: ', World',
        newText: '',
      })

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Hello!')
    })
  })

  describe('with sandbox', () => {
    it('should edit file within sandbox', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'Original content')

      const sandbox = createSandboxContext({ root: tempDir })
      const edit = createEditTool(sandbox)

      const result = await edit.execute({
        path: 'test.txt',
        oldText: 'Original',
        newText: 'Modified',
      })

      expect(result.success).toBe(true)

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Modified content')
    })

    it('should block path traversal', async () => {
      const sandbox = createSandboxContext({ root: tempDir })
      const edit = createEditTool(sandbox)

      await expect(
        edit.execute({
          path: '../outside.txt',
          oldText: 'foo',
          newText: 'bar',
        })
      ).rejects.toThrow()
    })

    it('should validate write size', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'small')

      const sandbox = createSandboxContext({
        root: tempDir,
        maxFileSize: 10,
      })
      const edit = createEditTool(sandbox)

      await expect(
        edit.execute({
          path: 'test.txt',
          oldText: 'small',
          newText: 'this is a much larger replacement text',
        })
      ).rejects.toThrow()
    })
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      const edit = createEditTool()
      expect(edit.name).toBe('edit')
    })

    it('should have description', () => {
      const edit = createEditTool()
      expect(edit.description).toContain('Edit')
    })

    it('should require approval', () => {
      const edit = createEditTool()
      expect(edit.needsApproval).toBe(true)
    })

    it('should have edit tag', () => {
      const edit = createEditTool()
      expect(edit.tags).toContain('edit')
    })
  })
})

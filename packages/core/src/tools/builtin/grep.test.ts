import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { createGrepTool } from './grep.js'
import { createSandboxContext } from '../../sandbox/index.js'

describe('grep tool', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'grep-tool-test-'))
    // Create test files
    await fsPromises.mkdir(path.join(tempDir, 'src'))
    await fsPromises.writeFile(
      path.join(tempDir, 'src', 'index.ts'),
      `import { foo } from './utils'
export function main() {
  console.log('Hello, World!')
  return foo()
}
`
    )
    await fsPromises.writeFile(
      path.join(tempDir, 'src', 'utils.ts'),
      `export function foo() {
  return 'foo'
}

export function bar() {
  return 'bar'
}
`
    )
    await fsPromises.writeFile(
      path.join(tempDir, 'README.md'),
      `# My Project

This is a foo project.
It uses foo and bar.
`
    )
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('without sandbox', () => {
    it('should find matches in files', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'foo',
        path: tempDir,
      })

      expect(result.count).toBeGreaterThan(0)
      expect(result.matches.some((m) => m.content.includes('foo'))).toBe(true)
    })

    it('should return file path and line numbers', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'function',
        path: tempDir,
      })

      expect(result.matches.length).toBeGreaterThan(0)
      expect(result.matches[0]?.file).toBeDefined()
      expect(result.matches[0]?.line).toBeGreaterThan(0)
    })

    it('should search in specific file', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'Hello',
        path: path.join(tempDir, 'src', 'index.ts'),
      })

      expect(result.count).toBe(1)
      expect(result.matches[0]?.content).toContain('Hello')
    })

    it('should filter by glob pattern', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'foo',
        path: tempDir,
        glob: '**/*.ts',
      })

      // Should only find matches in .ts files
      expect(result.matches.every((m) => m.file.endsWith('.ts'))).toBe(true)
    })

    it('should respect maxResults', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'foo',
        path: tempDir,
        maxResults: 2,
      })

      expect(result.count).toBeLessThanOrEqual(2)
    })

    it('should be case sensitive by default', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'FOO',
        path: tempDir,
        caseSensitive: true,
      })

      expect(result.count).toBe(0) // 'foo' exists but not 'FOO'
    })

    it('should support case insensitive search', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'FOO',
        path: tempDir,
        caseSensitive: false,
      })

      expect(result.count).toBeGreaterThan(0)
    })

    it('should support regex patterns', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'function\\s+\\w+',
        path: tempDir,
      })

      expect(result.count).toBeGreaterThan(0)
      expect(result.matches.some((m) => m.content.includes('function'))).toBe(true)
    })

    it('should throw for invalid regex', async () => {
      const grep = createGrepTool()

      await expect(
        grep.execute({
          pattern: '[invalid',
          path: tempDir,
        })
      ).rejects.toThrow('Invalid regex')
    })

    it('should return empty for no matches', async () => {
      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'nonexistent_pattern_xyz',
        path: tempDir,
      })

      expect(result.count).toBe(0)
      expect(result.matches).toEqual([])
    })

    it('should truncate long lines', async () => {
      const longLine = 'x'.repeat(300)
      await fsPromises.writeFile(path.join(tempDir, 'long.txt'), `prefix ${longLine} suffix`)

      const grep = createGrepTool()
      const result = await grep.execute({
        pattern: 'prefix',
        path: path.join(tempDir, 'long.txt'),
      })

      expect(result.matches[0]?.content.length).toBeLessThanOrEqual(200)
    })
  })

  describe('with sandbox', () => {
    it('should search within sandbox', async () => {
      const sandbox = createSandboxContext({ root: tempDir })
      const grep = createGrepTool(sandbox)

      const result = await grep.execute({
        pattern: 'foo',
        path: 'src',
      })

      expect(result.count).toBeGreaterThan(0)
    })

    it('should block path traversal', async () => {
      const subDir = path.join(tempDir, 'subdir')
      await fsPromises.mkdir(subDir)
      const sandbox = createSandboxContext({ root: subDir })
      const grep = createGrepTool(sandbox)

      await expect(
        grep.execute({
          pattern: 'foo',
          path: '..',
        })
      ).rejects.toThrow()
    })
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      const grep = createGrepTool()
      expect(grep.name).toBe('grep')
    })

    it('should have description', () => {
      const grep = createGrepTool()
      expect(grep.description).toContain('Search')
    })

    it('should have search tag', () => {
      const grep = createGrepTool()
      expect(grep.tags).toContain('search')
    })
  })
})

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { createGlobTool } from './glob.js'
import { createSandboxContext } from '../../sandbox/index.js'

describe('glob tool', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'glob-tool-test-'))
    // Create test directory structure
    await fsPromises.mkdir(path.join(tempDir, 'src'))
    await fsPromises.mkdir(path.join(tempDir, 'tests'))
    await fsPromises.writeFile(path.join(tempDir, 'src', 'index.ts'), 'export {}')
    await fsPromises.writeFile(path.join(tempDir, 'src', 'utils.ts'), 'export {}')
    await fsPromises.writeFile(path.join(tempDir, 'tests', 'test.ts'), 'test')
    await fsPromises.writeFile(path.join(tempDir, 'README.md'), '# README')
    await fsPromises.writeFile(path.join(tempDir, 'package.json'), '{}')
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('without sandbox', () => {
    it('should find files matching pattern', async () => {
      const glob = createGlobTool()
      const result = await glob.execute({
        pattern: '**/*.ts',
        cwd: tempDir,
      })

      expect(result.count).toBe(3)
      expect(result.files).toContain('src/index.ts')
      expect(result.files).toContain('src/utils.ts')
      expect(result.files).toContain('tests/test.ts')
    })

    it('should find files in specific directory', async () => {
      const glob = createGlobTool()
      const result = await glob.execute({
        pattern: '*.ts',
        cwd: path.join(tempDir, 'src'),
      })

      expect(result.count).toBe(2)
      expect(result.files).toContain('index.ts')
      expect(result.files).toContain('utils.ts')
    })

    it('should respect ignore patterns', async () => {
      await fsPromises.mkdir(path.join(tempDir, 'node_modules'))
      await fsPromises.writeFile(path.join(tempDir, 'node_modules', 'lib.ts'), '')

      const glob = createGlobTool()
      const result = await glob.execute({
        pattern: '**/*.ts',
        cwd: tempDir,
      })

      // node_modules should be ignored by default
      expect(result.files.every((f) => !f.includes('node_modules'))).toBe(true)
    })

    it('should allow custom ignore patterns', async () => {
      const glob = createGlobTool()
      const result = await glob.execute({
        pattern: '**/*.ts',
        cwd: tempDir,
        ignore: ['**/tests/**'],
      })

      expect(result.files.every((f) => !f.includes('tests'))).toBe(true)
      expect(result.count).toBe(2) // Only src files
    })

    it('should return empty for no matches', async () => {
      const glob = createGlobTool()
      const result = await glob.execute({
        pattern: '**/*.xyz',
        cwd: tempDir,
      })

      expect(result.count).toBe(0)
      expect(result.files).toEqual([])
    })

    it('should find non-ts files', async () => {
      const glob = createGlobTool()
      const result = await glob.execute({
        pattern: '*.md',
        cwd: tempDir,
      })

      expect(result.count).toBe(1)
      expect(result.files).toContain('README.md')
    })
  })

  describe('with sandbox', () => {
    it('should respect sandbox root', async () => {
      const sandbox = createSandboxContext({ root: tempDir })
      const glob = createGlobTool(sandbox)

      const result = await glob.execute({
        pattern: '**/*.ts',
      })

      expect(result.count).toBe(3)
    })

    it('should validate custom cwd is within sandbox', async () => {
      const sandbox = createSandboxContext({ root: tempDir })
      const glob = createGlobTool(sandbox)

      // Using valid path within sandbox
      const result = await glob.execute({
        pattern: '*.ts',
        cwd: 'src',
      })

      expect(result.count).toBe(2)
    })

    it('should filter out files outside sandbox', async () => {
      const subDir = path.join(tempDir, 'subdir')
      await fsPromises.mkdir(subDir)
      await fsPromises.writeFile(path.join(subDir, 'file.ts'), '')

      const sandbox = createSandboxContext({ root: subDir })
      const glob = createGlobTool(sandbox)

      const result = await glob.execute({
        pattern: '**/*.ts',
      })

      // Should only find files in sandbox, not parent
      expect(result.files.every((f) => !f.includes('..'))).toBe(true)
    })
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      const glob = createGlobTool()
      expect(glob.name).toBe('glob')
    })

    it('should have description', () => {
      const glob = createGlobTool()
      expect(glob.description).toContain('Find files')
    })

    it('should have filesystem tag', () => {
      const glob = createGlobTool()
      expect(glob.tags).toContain('filesystem')
    })
  })
})

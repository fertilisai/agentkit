import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'node:fs'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import {
  pathExists,
  pathExistsSync,
  isDirectory,
  isFile,
  readFile,
  writeFile,
  appendFile,
  readDir,
  readDirWithTypes,
  mkdir,
  remove,
  stat,
  findUp,
  createSymlink,
} from './fs-utils.js'

describe('fs-utils', () => {
  let tempDir: string

  beforeEach(async () => {
    // Create temp directory for tests
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'agentkit-test-'))
  })

  afterEach(async () => {
    // Cleanup temp directory
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('pathExists', () => {
    it('should return true for existing file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'test')

      expect(await pathExists(filePath)).toBe(true)
    })

    it('should return false for non-existing file', async () => {
      expect(await pathExists(path.join(tempDir, 'nonexistent.txt'))).toBe(false)
    })

    it('should return true for existing directory', async () => {
      expect(await pathExists(tempDir)).toBe(true)
    })
  })

  describe('pathExistsSync', () => {
    it('should return true for existing file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'test')

      expect(pathExistsSync(filePath)).toBe(true)
    })

    it('should return false for non-existing file', () => {
      expect(pathExistsSync(path.join(tempDir, 'nonexistent.txt'))).toBe(false)
    })
  })

  describe('isDirectory', () => {
    it('should return true for directory', async () => {
      expect(await isDirectory(tempDir)).toBe(true)
    })

    it('should return false for file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'test')

      expect(await isDirectory(filePath)).toBe(false)
    })

    it('should return false for non-existing path', async () => {
      expect(await isDirectory(path.join(tempDir, 'nonexistent'))).toBe(false)
    })
  })

  describe('isFile', () => {
    it('should return true for file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'test')

      expect(await isFile(filePath)).toBe(true)
    })

    it('should return false for directory', async () => {
      expect(await isFile(tempDir)).toBe(false)
    })

    it('should return false for non-existing path', async () => {
      expect(await isFile(path.join(tempDir, 'nonexistent.txt'))).toBe(false)
    })
  })

  describe('readFile', () => {
    it('should read file content', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'Hello World')

      expect(await readFile(filePath)).toBe('Hello World')
    })

    it('should support different encodings', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'UTF-8 content')

      const content = await readFile(filePath, 'utf8')
      expect(content).toBe('UTF-8 content')
    })
  })

  describe('writeFile', () => {
    it('should write content to file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await writeFile(filePath, 'Test content')

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Test content')
    })

    it('should create directories if needed', async () => {
      const filePath = path.join(tempDir, 'nested', 'deep', 'test.txt')
      await writeFile(filePath, 'Nested content')

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Nested content')
    })

    it('should overwrite existing file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'Original')
      await writeFile(filePath, 'Updated')

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Updated')
    })
  })

  describe('appendFile', () => {
    it('should append content to file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'Hello')
      await appendFile(filePath, ' World')

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('Hello World')
    })

    it('should create file if not exists', async () => {
      const filePath = path.join(tempDir, 'new.txt')
      await appendFile(filePath, 'New content')

      const content = await fsPromises.readFile(filePath, 'utf8')
      expect(content).toBe('New content')
    })

    it('should create directories if needed', async () => {
      const filePath = path.join(tempDir, 'nested', 'append.txt')
      await appendFile(filePath, 'Content')

      expect(await pathExists(filePath)).toBe(true)
    })
  })

  describe('readDir', () => {
    it('should read directory contents', async () => {
      await fsPromises.writeFile(path.join(tempDir, 'file1.txt'), '')
      await fsPromises.writeFile(path.join(tempDir, 'file2.txt'), '')

      const entries = await readDir(tempDir)

      expect(entries).toContain('file1.txt')
      expect(entries).toContain('file2.txt')
    })
  })

  describe('readDirWithTypes', () => {
    it('should return entries with types', async () => {
      await fsPromises.writeFile(path.join(tempDir, 'file.txt'), '')
      await fsPromises.mkdir(path.join(tempDir, 'subdir'))

      const entries = await readDirWithTypes(tempDir)

      const fileEntry = entries.find(e => e.name === 'file.txt')
      const dirEntry = entries.find(e => e.name === 'subdir')

      expect(fileEntry?.isFile).toBe(true)
      expect(fileEntry?.isDirectory).toBe(false)
      expect(dirEntry?.isFile).toBe(false)
      expect(dirEntry?.isDirectory).toBe(true)
    })
  })

  describe('mkdir', () => {
    it('should create directory', async () => {
      const dirPath = path.join(tempDir, 'newdir')
      await mkdir(dirPath)

      expect(await isDirectory(dirPath)).toBe(true)
    })

    it('should create nested directories', async () => {
      const dirPath = path.join(tempDir, 'a', 'b', 'c')
      await mkdir(dirPath)

      expect(await isDirectory(dirPath)).toBe(true)
    })

    it('should not throw if directory exists', async () => {
      await mkdir(tempDir)
      await expect(mkdir(tempDir)).resolves.not.toThrow()
    })
  })

  describe('remove', () => {
    it('should remove file', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'test')
      await remove(filePath)

      expect(await pathExists(filePath)).toBe(false)
    })

    it('should remove directory recursively', async () => {
      const dirPath = path.join(tempDir, 'toremove')
      await fsPromises.mkdir(dirPath)
      await fsPromises.writeFile(path.join(dirPath, 'file.txt'), 'test')
      await remove(dirPath)

      expect(await pathExists(dirPath)).toBe(false)
    })

    it('should not throw for non-existing path', async () => {
      await expect(remove(path.join(tempDir, 'nonexistent'))).resolves.not.toThrow()
    })
  })

  describe('stat', () => {
    it('should return file stats', async () => {
      const filePath = path.join(tempDir, 'test.txt')
      await fsPromises.writeFile(filePath, 'Hello World')

      const stats = await stat(filePath)

      expect(stats.size).toBe(11)
      expect(stats.isFile).toBe(true)
      expect(stats.isDirectory).toBe(false)
      expect(stats.mtime).toBeInstanceOf(Date)
    })

    it('should return directory stats', async () => {
      const stats = await stat(tempDir)

      expect(stats.isFile).toBe(false)
      expect(stats.isDirectory).toBe(true)
    })
  })

  describe('findUp', () => {
    it('should find file in current directory', async () => {
      const filePath = path.join(tempDir, 'target.txt')
      await fsPromises.writeFile(filePath, '')

      const found = await findUp('target.txt', tempDir)

      expect(found).toBe(filePath)
    })

    it('should find file in parent directory', async () => {
      const filePath = path.join(tempDir, 'target.txt')
      await fsPromises.writeFile(filePath, '')
      const subDir = path.join(tempDir, 'subdir')
      await fsPromises.mkdir(subDir)

      const found = await findUp('target.txt', subDir)

      expect(found).toBe(filePath)
    })

    it('should return null if not found', async () => {
      const found = await findUp('nonexistent-file.xyz', tempDir)

      expect(found).toBeNull()
    })
  })

  describe('createSymlink', () => {
    it('should create symlink', async () => {
      const targetPath = path.join(tempDir, 'target.txt')
      const linkPath = path.join(tempDir, 'link.txt')
      await fsPromises.writeFile(targetPath, 'target content')

      await createSymlink(targetPath, linkPath)

      const linkStat = await fsPromises.lstat(linkPath)
      expect(linkStat.isSymbolicLink()).toBe(true)
    })

    it('should replace existing symlink', async () => {
      const target1 = path.join(tempDir, 'target1.txt')
      const target2 = path.join(tempDir, 'target2.txt')
      const linkPath = path.join(tempDir, 'link.txt')
      await fsPromises.writeFile(target1, 'target1')
      await fsPromises.writeFile(target2, 'target2')

      await createSymlink(target1, linkPath)
      await createSymlink(target2, linkPath)

      const resolved = await fsPromises.readlink(linkPath)
      expect(resolved).toBe(target2)
    })
  })
})

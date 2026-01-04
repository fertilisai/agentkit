import { describe, it, expect } from 'vitest'
import {
  normalizePath,
  resolvePath,
  relativePath,
  isAbsolute,
  dirname,
  basename,
  extname,
  joinPath,
  isWithinDirectory,
  getParentDirectories,
  makeGlobRelative,
  ensureTrailingSlash,
  removeTrailingSlash,
  parsePath,
  formatPath,
} from './path-utils.js'

describe('path-utils', () => {
  describe('normalizePath', () => {
    it('should normalize forward slashes', () => {
      expect(normalizePath('a/b/c')).toBe('a/b/c')
    })

    it('should resolve single dots', () => {
      expect(normalizePath('./a/./b/./c')).toBe('a/b/c')
    })

    it('should resolve double dots', () => {
      expect(normalizePath('a/b/../c')).toBe('a/c')
    })

    it('should handle trailing slash', () => {
      const result = normalizePath('a/b/')
      expect(result).toBe('a/b/')
    })
  })

  describe('resolvePath', () => {
    it('should resolve relative to base', () => {
      const result = resolvePath('/base', 'file.txt')
      expect(result).toBe('/base/file.txt')
    })

    it('should resolve absolute paths', () => {
      const result = resolvePath('/base', '/absolute/path')
      expect(result).toBe('/absolute/path')
    })

    it('should resolve nested paths', () => {
      const result = resolvePath('/base', 'a/b/c')
      expect(result).toBe('/base/a/b/c')
    })
  })

  describe('relativePath', () => {
    it('should get relative path from base to target', () => {
      expect(relativePath('/base', '/base/file.txt')).toBe('file.txt')
    })

    it('should handle nested paths', () => {
      expect(relativePath('/base', '/base/a/b/c')).toBe('a/b/c')
    })

    it('should handle paths outside base', () => {
      expect(relativePath('/base', '/other/file.txt')).toBe('../other/file.txt')
    })

    it('should return empty for same path', () => {
      expect(relativePath('/base', '/base')).toBe('')
    })
  })

  describe('isAbsolute', () => {
    it('should return true for absolute paths', () => {
      expect(isAbsolute('/path/to/file')).toBe(true)
    })

    it('should return false for relative paths', () => {
      expect(isAbsolute('path/to/file')).toBe(false)
      expect(isAbsolute('./file')).toBe(false)
      expect(isAbsolute('../file')).toBe(false)
    })
  })

  describe('dirname', () => {
    it('should return directory name', () => {
      expect(dirname('/path/to/file.txt')).toBe('/path/to')
    })

    it('should handle root path', () => {
      expect(dirname('/file.txt')).toBe('/')
    })

    it('should handle nested directories', () => {
      expect(dirname('/a/b/c/d/file.txt')).toBe('/a/b/c/d')
    })
  })

  describe('basename', () => {
    it('should return file name', () => {
      expect(basename('/path/to/file.txt')).toBe('file.txt')
    })

    it('should remove extension when specified', () => {
      expect(basename('/path/to/file.txt', '.txt')).toBe('file')
    })

    it('should handle files without extension', () => {
      expect(basename('/path/to/file')).toBe('file')
    })
  })

  describe('extname', () => {
    it('should return extension', () => {
      expect(extname('file.txt')).toBe('.txt')
    })

    it('should return empty for no extension', () => {
      expect(extname('file')).toBe('')
    })

    it('should handle multiple dots', () => {
      expect(extname('file.test.ts')).toBe('.ts')
    })

    it('should handle hidden files', () => {
      expect(extname('.gitignore')).toBe('')
    })
  })

  describe('joinPath', () => {
    it('should join path segments', () => {
      expect(joinPath('a', 'b', 'c')).toBe('a/b/c')
    })

    it('should handle absolute paths', () => {
      expect(joinPath('/base', 'file.txt')).toBe('/base/file.txt')
    })

    it('should normalize result', () => {
      expect(joinPath('a', './b', '../c')).toBe('a/c')
    })
  })

  describe('isWithinDirectory', () => {
    it('should return true when target is within base', () => {
      expect(isWithinDirectory('/base', '/base/file.txt')).toBe(true)
      expect(isWithinDirectory('/base', '/base/a/b/c')).toBe(true)
    })

    it('should return true for same path', () => {
      expect(isWithinDirectory('/base', '/base')).toBe(true)
    })

    it('should return false when target is outside base', () => {
      expect(isWithinDirectory('/base', '/other/file.txt')).toBe(false)
      expect(isWithinDirectory('/base', '/bases/file.txt')).toBe(false)
    })

    it('should handle relative paths', () => {
      const base = process.cwd()
      expect(isWithinDirectory(base, base + '/file.txt')).toBe(true)
    })

    it('should prevent traversal attacks', () => {
      expect(isWithinDirectory('/base', '/base/../other')).toBe(false)
    })
  })

  describe('getParentDirectories', () => {
    it('should return all parent directories', () => {
      const parents = getParentDirectories('/a/b/c/file.txt')
      expect(parents[0]).toBe('/a/b/c')
      expect(parents[1]).toBe('/a/b')
      expect(parents[2]).toBe('/a')
      expect(parents[3]).toBe('/')
    })

    it('should handle root path', () => {
      const parents = getParentDirectories('/file.txt')
      expect(parents).toContain('/')
    })
  })

  describe('makeGlobRelative', () => {
    it('should return relative patterns as-is', () => {
      expect(makeGlobRelative('/base', '**/*.ts')).toBe('**/*.ts')
      expect(makeGlobRelative('/base', 'src/**')).toBe('src/**')
    })

    it('should convert absolute patterns to relative', () => {
      expect(makeGlobRelative('/base', '/base/src/**')).toBe('src/**')
    })
  })

  describe('ensureTrailingSlash', () => {
    it('should add trailing slash if missing', () => {
      expect(ensureTrailingSlash('/path/to/dir')).toBe('/path/to/dir/')
    })

    it('should not add if already present', () => {
      expect(ensureTrailingSlash('/path/to/dir/')).toBe('/path/to/dir/')
    })
  })

  describe('removeTrailingSlash', () => {
    it('should remove trailing slash if present', () => {
      expect(removeTrailingSlash('/path/to/dir/')).toBe('/path/to/dir')
    })

    it('should not modify if no trailing slash', () => {
      expect(removeTrailingSlash('/path/to/dir')).toBe('/path/to/dir')
    })
  })

  describe('parsePath', () => {
    it('should parse path into components', () => {
      const result = parsePath('/path/to/file.txt')
      expect(result.root).toBe('/')
      expect(result.dir).toBe('/path/to')
      expect(result.base).toBe('file.txt')
      expect(result.ext).toBe('.txt')
      expect(result.name).toBe('file')
    })
  })

  describe('formatPath', () => {
    it('should format path from components', () => {
      const result = formatPath({
        dir: '/path/to',
        base: 'file.txt',
      })
      expect(result).toBe('/path/to/file.txt')
    })

    it('should handle name and ext separately', () => {
      const result = formatPath({
        dir: '/path/to',
        name: 'file',
        ext: '.txt',
      })
      expect(result).toBe('/path/to/file.txt')
    })
  })
})

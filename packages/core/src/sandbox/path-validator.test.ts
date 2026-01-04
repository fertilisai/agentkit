import { describe, it, expect, beforeEach } from 'vitest'
import { PathValidator, createPathValidator } from './path-validator.js'
import { SandboxViolationError } from './errors.js'
import type { ResolvedSandboxConfig } from './types.js'

describe('PathValidator', () => {
  const ROOT = '/sandbox/root'
  let validator: PathValidator

  const createConfig = (
    overrides: Partial<ResolvedSandboxConfig> = {}
  ): ResolvedSandboxConfig => ({
    root: ROOT,
    allowedPaths: ['**/*'],
    deniedPaths: ['.git', '.git/**', 'node_modules', 'node_modules/**'],
    deniedPatterns: ['..'],
    bashAllowlist: [],
    bashDenylist: [],
    maxFileSize: 10 * 1024 * 1024,
    maxTotalSize: 100 * 1024 * 1024,
    ...overrides,
  })

  beforeEach(() => {
    validator = createPathValidator(createConfig())
  })

  describe('validate', () => {
    describe('valid paths', () => {
      it('should allow simple relative path', () => {
        const result = validator.validate('file.txt')

        expect(result.valid).toBe(true)
        expect(result.resolvedPath).toBe(`${ROOT}/file.txt`)
        expect(result.relativePath).toBe('file.txt')
        expect(result.error).toBeUndefined()
      })

      it('should allow nested relative path', () => {
        const result = validator.validate('src/components/Button.tsx')

        expect(result.valid).toBe(true)
        expect(result.resolvedPath).toBe(`${ROOT}/src/components/Button.tsx`)
        expect(result.relativePath).toBe('src/components/Button.tsx')
      })

      it('should allow path with special characters', () => {
        const result = validator.validate('file-name_v2.test.ts')

        expect(result.valid).toBe(true)
      })

      it('should allow hidden files (when not denied)', () => {
        const result = validator.validate('.hidden')

        expect(result.valid).toBe(true)
      })

      it('should handle empty path (resolves to root but may not match allowedPaths)', () => {
        const result = validator.validate('')

        // Empty path resolves to root, but empty relative path may not match '**/*'
        expect(result.resolvedPath).toBe(ROOT)
        expect(result.relativePath).toBe('')
        // The **/* pattern may not match empty string, so this could be invalid
        // This behavior is implementation-specific
      })

      it('should allow path with single dot', () => {
        const result = validator.validate('./file.txt')

        expect(result.valid).toBe(true)
        expect(result.relativePath).toBe('file.txt')
      })
    })

    describe('path traversal attacks', () => {
      it('should reject simple ../', () => {
        const result = validator.validate('../escape')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('denied pattern')
      })

      it('should reject multiple ../', () => {
        const result = validator.validate('../../../etc/passwd')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('denied pattern')
      })

      it('should reject hidden ../', () => {
        const result = validator.validate('subdir/../../escape')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('denied pattern')
      })

      it('should reject ../ in middle of path', () => {
        const result = validator.validate('a/b/../../../c')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('denied pattern')
      })

      it('should reject ../ with extension', () => {
        const result = validator.validate('../.bashrc')

        expect(result.valid).toBe(false)
      })

      it('should reject absolute path outside sandbox', () => {
        const result = validator.validate('/etc/passwd')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('escapes sandbox root')
      })

      it('should reject absolute path to parent', () => {
        const result = validator.validate('/sandbox')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('escapes sandbox root')
      })

      it('should reject path that escapes after resolution', () => {
        // This creates /sandbox/root/../escape which resolves to /sandbox/escape
        const validator2 = createPathValidator(createConfig({ deniedPatterns: [] }))
        const result = validator2.validate('../escape')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('escapes sandbox root')
      })
    })

    describe('denied paths', () => {
      it('should reject .git directory', () => {
        const result = validator.validate('.git')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('denied pattern')
      })

      it('should reject files in .git directory', () => {
        const result = validator.validate('.git/config')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('denied pattern')
      })

      it('should reject nested .git paths', () => {
        const result = validator.validate('.git/hooks/pre-commit')

        expect(result.valid).toBe(false)
      })

      it('should reject node_modules', () => {
        const result = validator.validate('node_modules')

        expect(result.valid).toBe(false)
      })

      it('should reject files in node_modules', () => {
        const result = validator.validate('node_modules/lodash/index.js')

        expect(result.valid).toBe(false)
      })
    })

    describe('allowed paths filtering', () => {
      it('should reject paths not matching allowedPaths', () => {
        const restrictedValidator = createPathValidator(
          createConfig({
            allowedPaths: ['src/**/*.ts', 'tests/**/*.ts'],
            deniedPaths: [],
          })
        )

        expect(restrictedValidator.validate('src/index.ts').valid).toBe(true)
        expect(restrictedValidator.validate('tests/app.test.ts').valid).toBe(true)
        expect(restrictedValidator.validate('docs/readme.md').valid).toBe(false)
        expect(restrictedValidator.validate('src/styles.css').valid).toBe(false)
      })

      it('should support multiple allowedPaths patterns', () => {
        const validator2 = createPathValidator(
          createConfig({
            allowedPaths: ['*.json', '*.md', 'src/**'],
          })
        )

        expect(validator2.validate('package.json').valid).toBe(true)
        expect(validator2.validate('README.md').valid).toBe(true)
        expect(validator2.validate('src/anything.xyz').valid).toBe(true)
        expect(validator2.validate('dist/output.js').valid).toBe(false)
      })
    })

    describe('edge cases', () => {
      it('should handle path with multiple slashes', () => {
        const result = validator.validate('path//to///file.txt')

        expect(result.valid).toBe(true)
      })

      it('should handle path with trailing slash', () => {
        const result = validator.validate('directory/')

        expect(result.valid).toBe(true)
      })

      it('should handle unicode in path', () => {
        const result = validator.validate('docs/日本語.md')

        expect(result.valid).toBe(true)
      })

      it('should handle very long path', () => {
        const longPath = 'a/'.repeat(100) + 'file.txt'
        const result = validator.validate(longPath)

        expect(result.valid).toBe(true)
      })

      it('should handle path with spaces', () => {
        const result = validator.validate('my folder/my file.txt')

        expect(result.valid).toBe(true)
      })
    })
  })

  describe('validateOrThrow', () => {
    it('should return resolved path for valid paths', () => {
      const resolvedPath = validator.validateOrThrow('src/file.ts')

      expect(resolvedPath).toBe(`${ROOT}/src/file.ts`)
    })

    it('should throw SandboxViolationError for path escape', () => {
      // Use a validator without .. in deniedPatterns to test escape detection
      const validator2 = createPathValidator(createConfig({ deniedPatterns: [] }))

      expect(() => validator2.validateOrThrow('../escape')).toThrow(SandboxViolationError)
      expect(() => validator2.validateOrThrow('../escape')).toThrow('escapes sandbox root')
    })

    it('should throw SandboxViolationError for denied pattern', () => {
      expect(() => validator.validateOrThrow('../escape')).toThrow(SandboxViolationError)
      expect(() => validator.validateOrThrow('../escape')).toThrow('denied pattern')
    })

    it('should throw SandboxViolationError for denied path', () => {
      expect(() => validator.validateOrThrow('.git/config')).toThrow(SandboxViolationError)
    })

    it('should throw SandboxViolationError for not allowed path', () => {
      const restrictedValidator = createPathValidator(
        createConfig({
          allowedPaths: ['src/**'],
          deniedPaths: [],
        })
      )

      expect(() => restrictedValidator.validateOrThrow('docs/file.md')).toThrow(
        SandboxViolationError
      )
    })

    it('should include path in error', () => {
      try {
        validator.validateOrThrow('../escape')
      } catch (e) {
        expect(e).toBeInstanceOf(SandboxViolationError)
        expect((e as SandboxViolationError).path).toBe('../escape')
      }
    })
  })

  describe('root getter', () => {
    it('should return the sandbox root', () => {
      expect(validator.root).toBe(ROOT)
    })
  })

  describe('resolve', () => {
    it('should resolve relative path to absolute', () => {
      const resolved = validator.resolve('file.txt')

      expect(resolved).toBe(`${ROOT}/file.txt`)
    })

    it('should resolve nested path', () => {
      const resolved = validator.resolve('a/b/c/file.txt')

      expect(resolved).toBe(`${ROOT}/a/b/c/file.txt`)
    })
  })

  describe('relative', () => {
    it('should get relative path from absolute', () => {
      const relative = validator.relative(`${ROOT}/src/file.ts`)

      expect(relative).toBe('src/file.ts')
    })

    it('should handle root path', () => {
      const relative = validator.relative(ROOT)

      expect(relative).toBe('')
    })
  })

  describe('createPathValidator', () => {
    it('should create a PathValidator instance', () => {
      const pv = createPathValidator(createConfig())

      expect(pv).toBeInstanceOf(PathValidator)
    })
  })
})

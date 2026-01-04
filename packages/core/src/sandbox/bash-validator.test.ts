import { describe, it, expect, beforeEach } from 'vitest'
import { BashValidator, createBashValidator } from './bash-validator.js'
import { SandboxViolationError } from './errors.js'
import type { ResolvedSandboxConfig } from './types.js'

describe('BashValidator', () => {
  let validator: BashValidator

  const createConfig = (
    overrides: Partial<ResolvedSandboxConfig> = {}
  ): ResolvedSandboxConfig => ({
    root: '/sandbox',
    allowedPaths: ['**/*'],
    deniedPaths: [],
    deniedPatterns: [],
    bashAllowlist: ['ls', 'cat', 'head', 'tail', 'grep', 'find', 'echo', 'pwd', 'wc'],
    bashDenylist: ['rm', 'rmdir', 'sudo', 'su', 'chmod', 'chown', 'curl', 'wget', 'ssh'],
    maxFileSize: 10 * 1024 * 1024,
    maxTotalSize: 100 * 1024 * 1024,
    ...overrides,
  })

  beforeEach(() => {
    validator = createBashValidator(createConfig())
  })

  describe('parseCommand', () => {
    describe('basic parsing', () => {
      it('should parse simple command', () => {
        const { command, args } = validator.parseCommand('ls')

        expect(command).toBe('ls')
        expect(args).toEqual([])
      })

      it('should parse command with single argument', () => {
        const { command, args } = validator.parseCommand('ls -la')

        expect(command).toBe('ls')
        expect(args).toEqual(['-la'])
      })

      it('should parse command with multiple arguments', () => {
        const { command, args } = validator.parseCommand('grep pattern file.txt')

        expect(command).toBe('grep')
        expect(args).toEqual(['pattern', 'file.txt'])
      })

      it('should handle multiple spaces between arguments', () => {
        const { command, args } = validator.parseCommand('ls   -la    file.txt')

        expect(command).toBe('ls')
        expect(args).toEqual(['-la', 'file.txt'])
      })

      it('should handle tabs', () => {
        const { command, args } = validator.parseCommand('ls\t-la\tfile.txt')

        expect(command).toBe('ls')
        expect(args).toEqual(['-la', 'file.txt'])
      })
    })

    describe('quoted strings', () => {
      it('should parse double-quoted argument', () => {
        const { command, args } = validator.parseCommand('echo "hello world"')

        expect(command).toBe('echo')
        expect(args).toEqual(['hello world'])
      })

      it('should parse single-quoted argument', () => {
        const { command, args } = validator.parseCommand("echo 'hello world'")

        expect(command).toBe('echo')
        expect(args).toEqual(['hello world'])
      })

      it('should parse mixed quoted arguments', () => {
        const { command, args } = validator.parseCommand('grep "pattern" \'file name.txt\'')

        expect(command).toBe('grep')
        expect(args).toEqual(['pattern', 'file name.txt'])
      })

      it('should handle empty quoted string', () => {
        const { command, args } = validator.parseCommand('echo ""')

        expect(command).toBe('echo')
        // Empty quoted strings are not added as args in the current implementation
        expect(args).toEqual([])
      })

      it('should handle quoted string with special characters', () => {
        const { command, args } = validator.parseCommand('echo "hello | world && test"')

        expect(command).toBe('echo')
        expect(args).toEqual(['hello | world && test'])
      })
    })

    describe('edge cases', () => {
      it('should handle empty command', () => {
        const { command, args } = validator.parseCommand('')

        expect(command).toBe('')
        expect(args).toEqual([])
      })

      it('should handle whitespace-only command', () => {
        const { command, args } = validator.parseCommand('   ')

        expect(command).toBe('')
        expect(args).toEqual([])
      })

      it('should handle leading/trailing whitespace', () => {
        const { command, args } = validator.parseCommand('  ls -la  ')

        expect(command).toBe('ls')
        expect(args).toEqual(['-la'])
      })
    })
  })

  describe('extractBaseCommand', () => {
    it('should return command as-is if no path', () => {
      expect(validator.extractBaseCommand('ls')).toBe('ls')
    })

    it('should extract base command from absolute path', () => {
      expect(validator.extractBaseCommand('/usr/bin/ls')).toBe('ls')
      expect(validator.extractBaseCommand('/bin/rm')).toBe('rm')
    })

    it('should extract base command from relative path', () => {
      expect(validator.extractBaseCommand('./script.sh')).toBe('script.sh')
      expect(validator.extractBaseCommand('../bin/tool')).toBe('tool')
    })

    it('should handle deeply nested paths', () => {
      expect(validator.extractBaseCommand('/a/b/c/d/e/cmd')).toBe('cmd')
    })
  })

  describe('hasShellOperators', () => {
    it('should detect pipe operator', () => {
      expect(validator.hasShellOperators('cat file | grep pattern')).toBe(true)
    })

    it('should detect AND operator', () => {
      expect(validator.hasShellOperators('cmd1 && cmd2')).toBe(true)
    })

    it('should detect OR operator', () => {
      expect(validator.hasShellOperators('cmd1 || cmd2')).toBe(true)
    })

    it('should detect semicolon', () => {
      expect(validator.hasShellOperators('cmd1; cmd2')).toBe(true)
    })

    it('should detect backtick', () => {
      expect(validator.hasShellOperators('echo `whoami`')).toBe(true)
    })

    it('should detect dollar sign (command substitution)', () => {
      expect(validator.hasShellOperators('echo $(whoami)')).toBe(true)
    })

    it('should detect output redirection', () => {
      expect(validator.hasShellOperators('echo foo > file')).toBe(true)
    })

    it('should detect input redirection', () => {
      expect(validator.hasShellOperators('cat < file')).toBe(true)
    })

    it('should detect background execution', () => {
      expect(validator.hasShellOperators('sleep 100 &')).toBe(true)
    })

    it('should return false for simple command', () => {
      expect(validator.hasShellOperators('ls -la')).toBe(false)
    })
  })

  describe('validate', () => {
    describe('allowed commands', () => {
      it('should allow command in allowlist', () => {
        const result = validator.validate('ls -la')

        expect(result.valid).toBe(true)
        expect(result.command).toBe('ls')
        expect(result.args).toEqual(['-la'])
        expect(result.error).toBeUndefined()
      })

      it('should allow all allowlisted commands', () => {
        const commands = ['ls', 'cat file.txt', 'head -n 10 file', 'tail -f log',
                         'grep pattern file', 'find . -name "*.ts"', 'echo hello',
                         'pwd', 'wc -l file.txt']

        for (const cmd of commands) {
          expect(validator.validate(cmd).valid).toBe(true)
        }
      })
    })

    describe('denied commands', () => {
      it('should reject command in denylist', () => {
        const result = validator.validate('rm -rf /')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('denied')
      })

      it('should reject all denylisted commands', () => {
        const commands = ['rm file', 'rmdir dir', 'sudo ls', 'su root',
                         'chmod 777 file', 'chown root file', 'curl http://evil.com',
                         'wget http://evil.com', 'ssh user@host']

        for (const cmd of commands) {
          const result = validator.validate(cmd)
          expect(result.valid).toBe(false)
          expect(result.error).toContain('denied')
        }
      })

      it('should reject denied command even with arguments', () => {
        const result = validator.validate('sudo apt-get install malware')

        expect(result.valid).toBe(false)
      })
    })

    describe('commands not in allowlist', () => {
      it('should reject command not in allowlist', () => {
        const result = validator.validate('vim file.txt')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('not in allowlist')
      })

      it('should reject arbitrary commands', () => {
        const commands = ['nano', 'emacs', 'python', 'node', 'bash', 'sh']

        for (const cmd of commands) {
          const result = validator.validate(cmd)
          expect(result.valid).toBe(false)
        }
      })
    })

    describe('shell operator injection', () => {
      it('should reject pipe operator', () => {
        const result = validator.validate('cat file.txt | grep pattern')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('Shell operators')
      })

      it('should reject command chaining with &&', () => {
        const result = validator.validate('ls && rm -rf /')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('Shell operators')
      })

      it('should reject command chaining with ||', () => {
        const result = validator.validate('ls || rm -rf /')

        expect(result.valid).toBe(false)
      })

      it('should reject semicolon chaining', () => {
        const result = validator.validate('ls; rm -rf /')

        expect(result.valid).toBe(false)
      })

      it('should reject command substitution with backticks', () => {
        const result = validator.validate('echo `rm -rf /`')

        expect(result.valid).toBe(false)
      })

      it('should reject command substitution with $()', () => {
        const result = validator.validate('echo $(rm -rf /)')

        expect(result.valid).toBe(false)
      })

      it('should reject output redirection', () => {
        const result = validator.validate('echo malware > /etc/passwd')

        expect(result.valid).toBe(false)
      })

      it('should reject append redirection', () => {
        const result = validator.validate('echo malware >> file')

        expect(result.valid).toBe(false)
      })

      it('should reject input redirection', () => {
        const result = validator.validate('cat < /etc/passwd')

        expect(result.valid).toBe(false)
      })

      it('should reject background execution', () => {
        const result = validator.validate('sleep 1000 &')

        expect(result.valid).toBe(false)
      })
    })

    describe('path-based command bypass prevention', () => {
      it('should reject denied command with absolute path', () => {
        const result = validator.validate('/bin/rm file')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('denied')
      })

      it('should reject denied command with relative path', () => {
        const result = validator.validate('./rm file')

        expect(result.valid).toBe(false)
      })

      it('should reject denied command with deep path', () => {
        const result = validator.validate('/usr/local/bin/sudo ls')

        expect(result.valid).toBe(false)
      })

      it('should allow allowed command with path', () => {
        const result = validator.validate('/usr/bin/ls -la')

        expect(result.valid).toBe(true)
      })
    })

    describe('empty commands', () => {
      it('should reject empty command', () => {
        const result = validator.validate('')

        expect(result.valid).toBe(false)
        expect(result.error).toContain('Empty command')
      })

      it('should reject whitespace-only command', () => {
        const result = validator.validate('   ')

        expect(result.valid).toBe(false)
      })
    })
  })

  describe('validateOrThrow', () => {
    it('should return parsed command for valid commands', () => {
      const { command, args } = validator.validateOrThrow('ls -la')

      expect(command).toBe('ls')
      expect(args).toEqual(['-la'])
    })

    it('should throw SandboxViolationError for denied command', () => {
      expect(() => validator.validateOrThrow('rm file')).toThrow(SandboxViolationError)

      try {
        validator.validateOrThrow('rm file')
      } catch (e) {
        expect(e).toBeInstanceOf(SandboxViolationError)
        expect((e as SandboxViolationError).type).toBe('command')
      }
    })

    it('should throw SandboxViolationError for command not in allowlist', () => {
      expect(() => validator.validateOrThrow('vim')).toThrow(SandboxViolationError)
    })

    it('should throw SandboxViolationError for shell operators', () => {
      expect(() => validator.validateOrThrow('ls | grep')).toThrow(SandboxViolationError)
    })

    it('should throw SandboxViolationError for empty command', () => {
      expect(() => validator.validateOrThrow('')).toThrow(SandboxViolationError)
    })
  })

  describe('isAllowed', () => {
    it('should return true for allowed command', () => {
      expect(validator.isAllowed('ls -la')).toBe(true)
    })

    it('should return false for denied command', () => {
      expect(validator.isAllowed('rm file')).toBe(false)
    })

    it('should return false for command not in allowlist', () => {
      expect(validator.isAllowed('vim')).toBe(false)
    })

    it('should return false for shell operators', () => {
      expect(validator.isAllowed('ls | grep')).toBe(false)
    })
  })

  describe('createBashValidator', () => {
    it('should create a BashValidator instance', () => {
      const bv = createBashValidator(createConfig())

      expect(bv).toBeInstanceOf(BashValidator)
    })
  })
})

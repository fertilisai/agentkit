import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import {
  SessionLoggerImpl,
  createSessionLogger,
  initSessionLogger,
} from './session-logger.js'

describe('session-logger', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'session-logger-test-'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('SessionLoggerImpl', () => {
    describe('constructor', () => {
      it('should create with provided options', () => {
        const logger = new SessionLoggerImpl({
          directory: tempDir,
          level: 'debug',
          outputs: ['file', 'console'],
          sessionId: 'test-123',
        })

        expect(logger.sessionId).toBe('test-123')
        expect(logger.level).toBe('debug')
      })

      it('should generate session ID if not provided', () => {
        const logger = new SessionLoggerImpl({
          directory: tempDir,
          level: 'info',
          outputs: ['file'],
        })

        expect(logger.sessionId).toBeDefined()
        expect(logger.sessionId.length).toBeGreaterThan(5)
      })
    })

    describe('init', () => {
      it('should initialize the session', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })

        await logger.init()

        const sessionDir = logger.getSessionDir()
        expect(sessionDir).not.toBeNull()

        await logger.close()
      })

      it('should be idempotent', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })

        await logger.init()
        const dir1 = logger.getSessionDir()

        await logger.init()
        const dir2 = logger.getSessionDir()

        expect(dir1).toBe(dir2)

        await logger.close()
      })
    })

    describe('log methods', () => {
      it('should log error', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          level: 'error',
          outputs: ['file'],
        })
        await logger.init()

        logger.error('Error message', { code: 'E001' })
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'agent.jsonl'),
          'utf-8'
        )
        expect(content).toContain('Error message')
        expect(content).toContain('E001')

        await logger.close()
      })

      it('should log warn', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          level: 'warn',
          outputs: ['file'],
        })
        await logger.init()

        logger.warn('Warning message')
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'agent.jsonl'),
          'utf-8'
        )
        expect(content).toContain('Warning message')

        await logger.close()
      })

      it('should log info', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          level: 'info',
          outputs: ['file'],
        })
        await logger.init()

        logger.info('Info message')
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'agent.jsonl'),
          'utf-8'
        )
        expect(content).toContain('Info message')

        await logger.close()
      })

      it('should log debug', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          level: 'debug',
          outputs: ['file'],
        })
        await logger.init()

        logger.debug('Debug message')
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'agent.jsonl'),
          'utf-8'
        )
        expect(content).toContain('Debug message')

        await logger.close()
      })

      it('should log trace', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          level: 'trace',
          outputs: ['file'],
        })
        await logger.init()

        logger.trace('Trace message')
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'agent.jsonl'),
          'utf-8'
        )
        expect(content).toContain('Trace message')

        await logger.close()
      })

      it('should respect log level filtering', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          level: 'warn',
          outputs: ['file'],
        })
        await logger.init()

        logger.error('Error')
        logger.warn('Warn')
        logger.info('Info')
        logger.debug('Debug')
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'agent.jsonl'),
          'utf-8'
        )
        expect(content).toContain('Error')
        expect(content).toContain('Warn')
        expect(content).not.toContain('Info')
        expect(content).not.toContain('Debug')

        await logger.close()
      })

      it('should log to console when enabled', async () => {
        const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

        const logger = createSessionLogger({
          directory: tempDir,
          level: 'info',
          outputs: ['console'],
        })

        logger.info('Console message')

        expect(consoleSpy).toHaveBeenCalled()
        consoleSpy.mockRestore()

        await logger.close()
      })

      it('should log to console with data', async () => {
        const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

        const logger = createSessionLogger({
          directory: tempDir,
          level: 'info',
          outputs: ['console'],
        })

        logger.info('Message with data', { key: 'value' })

        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining('[INFO]'),
          'Message with data',
          { key: 'value' }
        )
        consoleSpy.mockRestore()

        await logger.close()
      })
    })

    describe('logMessage', () => {
      it('should log message to messages.jsonl', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        logger.logMessage({
          role: 'user',
          content: 'Hello',
          timestamp: new Date().toISOString(),
        })
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'messages.jsonl'),
          'utf-8'
        )
        expect(content).toContain('Hello')
        expect(content).toContain('user')

        await logger.close()
      })

      it('should update token summary', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        logger.logMessage({
          role: 'user',
          content: 'Hello',
          timestamp: new Date().toISOString(),
          tokens: { input: 10 },
        })

        logger.logMessage({
          role: 'assistant',
          content: 'Hi',
          timestamp: new Date().toISOString(),
          tokens: { output: 5 },
        })

        const summary = logger.getTokenSummary()
        expect(summary.totalInput).toBe(10)
        expect(summary.totalOutput).toBe(5)
        expect(summary.total).toBe(15)

        await logger.close()
      })

      it('should track tokens by role', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        logger.logMessage({
          role: 'user',
          content: 'Hello',
          timestamp: new Date().toISOString(),
          tokens: { input: 10 },
        })

        logger.logMessage({
          role: 'assistant',
          content: 'Hi',
          timestamp: new Date().toISOString(),
          tokens: { output: 5 },
        })

        const summary = logger.getTokenSummary()
        expect(summary.byRole['user']).toBe(10)
        expect(summary.byRole['assistant']).toBe(5)

        await logger.close()
      })
    })

    describe('logToolCall', () => {
      it('should log tool call to tools.jsonl', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        logger.logToolCall({
          name: 'read',
          input: { path: '/test.txt' },
          timestamp: new Date().toISOString(),
        })
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'tools.jsonl'),
          'utf-8'
        )
        expect(content).toContain('read')
        expect(content).toContain('/test.txt')

        await logger.close()
      })
    })

    describe('logEdit', () => {
      it('should log edit to edits.jsonl', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        logger.logEdit({
          file: '/src/test.ts',
          operation: 'replace',
          timestamp: new Date().toISOString(),
        })
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'edits.jsonl'),
          'utf-8'
        )
        expect(content).toContain('/src/test.ts')
        expect(content).toContain('replace')

        await logger.close()
      })
    })

    describe('logSession', () => {
      it('should log session metadata', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        logger.logSession({
          agentName: 'test-agent',
          startedAt: new Date(),
        })
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'session.json'),
          'utf-8'
        )
        const parsed = JSON.parse(content)
        expect(parsed.agentName).toBe('test-agent')

        await logger.close()
      })

      it('should format dates as ISO strings', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        const startDate = new Date('2024-01-01T12:00:00Z')
        const endDate = new Date('2024-01-01T13:00:00Z')

        logger.logSession({
          agentName: 'test',
          startedAt: startDate,
          endedAt: endDate,
        })
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'session.json'),
          'utf-8'
        )
        const parsed = JSON.parse(content)
        expect(parsed.startedAt).toBe('2024-01-01T12:00:00.000Z')
        expect(parsed.endedAt).toBe('2024-01-01T13:00:00.000Z')

        await logger.close()
      })
    })

    describe('flush', () => {
      it('should flush logs and write token summary', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        logger.logMessage({
          role: 'user',
          content: 'Test',
          timestamp: new Date().toISOString(),
          tokens: { input: 50, output: 25 },
        })

        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const tokensContent = await fsPromises.readFile(
          path.join(sessionDir, 'tokens.json'),
          'utf-8'
        )
        const tokens = JSON.parse(tokensContent)
        expect(tokens.totalInput).toBe(50)
        expect(tokens.totalOutput).toBe(25)

        await logger.close()
      })
    })

    describe('getTokenSummary', () => {
      it('should return copy of token summary', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })

        const summary1 = logger.getTokenSummary()
        summary1.total = 999

        const summary2 = logger.getTokenSummary()
        expect(summary2.total).toBe(0)

        await logger.close()
      })
    })

    describe('getSessionDir', () => {
      it('should return null before init', () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })

        expect(logger.getSessionDir()).toBeNull()
      })

      it('should return session directory after init', async () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['file'],
        })
        await logger.init()

        expect(logger.getSessionDir()).not.toBeNull()

        await logger.close()
      })

      it('should return null when not using file output', () => {
        const logger = createSessionLogger({
          directory: tempDir,
          outputs: ['console'],
        })

        expect(logger.getSessionDir()).toBeNull()
      })
    })
  })

  describe('createSessionLogger', () => {
    it('should create SessionLoggerImpl instance', () => {
      const logger = createSessionLogger({
        directory: tempDir,
      })

      expect(logger).toBeInstanceOf(SessionLoggerImpl)
    })

    it('should use default level and outputs', () => {
      const logger = createSessionLogger({
        directory: tempDir,
      })

      expect(logger.level).toBe('info')
    })

    it('should accept custom sessionId', () => {
      const logger = createSessionLogger({
        directory: tempDir,
        sessionId: 'custom-id',
      })

      expect(logger.sessionId).toBe('custom-id')
    })
  })

  describe('initSessionLogger', () => {
    it('should create and initialize logger', async () => {
      const logger = await initSessionLogger({
        directory: tempDir,
      })

      expect(logger).toBeInstanceOf(SessionLoggerImpl)
      expect(logger.getSessionDir()).not.toBeNull()

      await logger.close()
    })

    it('should pass options to logger', async () => {
      const logger = await initSessionLogger({
        directory: tempDir,
        level: 'debug',
        outputs: ['file', 'console'],
      })

      expect(logger.level).toBe('debug')

      await logger.close()
    })
  })
})

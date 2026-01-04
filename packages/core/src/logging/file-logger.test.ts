import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import {
  shouldLog,
  formatLogEntry,
  FileLogger,
  createFileLogger,
} from './file-logger.js'

describe('file-logger', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'logger-test-'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('shouldLog', () => {
    it('should return true for error when level is error', () => {
      expect(shouldLog('error', 'error')).toBe(true)
    })

    it('should return true for warn when level is info', () => {
      expect(shouldLog('warn', 'info')).toBe(true)
    })

    it('should return false for debug when level is info', () => {
      expect(shouldLog('debug', 'info')).toBe(false)
    })

    it('should return true for all levels when level is trace', () => {
      expect(shouldLog('error', 'trace')).toBe(true)
      expect(shouldLog('warn', 'trace')).toBe(true)
      expect(shouldLog('info', 'trace')).toBe(true)
      expect(shouldLog('debug', 'trace')).toBe(true)
      expect(shouldLog('trace', 'trace')).toBe(true)
    })

    it('should return false for trace when level is debug', () => {
      expect(shouldLog('trace', 'debug')).toBe(false)
    })

    it('should return false for info when level is warn', () => {
      expect(shouldLog('info', 'warn')).toBe(false)
    })
  })

  describe('formatLogEntry', () => {
    it('should format basic log entry', () => {
      const entry = formatLogEntry('info', 'Test message')
      const parsed = JSON.parse(entry)

      expect(parsed.level).toBe('info')
      expect(parsed.message).toBe('Test message')
      expect(parsed.timestamp).toBeDefined()
    })

    it('should include additional data', () => {
      const entry = formatLogEntry('error', 'Error occurred', {
        code: 'E001',
        details: { file: 'test.ts' },
      })
      const parsed = JSON.parse(entry)

      expect(parsed.level).toBe('error')
      expect(parsed.message).toBe('Error occurred')
      expect(parsed.code).toBe('E001')
      expect(parsed.details).toEqual({ file: 'test.ts' })
    })

    it('should have valid ISO timestamp', () => {
      const entry = formatLogEntry('info', 'Test')
      const parsed = JSON.parse(entry)

      const date = new Date(parsed.timestamp)
      expect(date.getTime()).not.toBeNaN()
    })
  })

  describe('FileLogger', () => {
    describe('constructor', () => {
      it('should create logger with directory and level', () => {
        const logger = new FileLogger(tempDir, 'debug')
        expect(logger).toBeDefined()
        expect(logger.getSessionDir()).toBeNull()
      })

      it('should default to info level', () => {
        const logger = new FileLogger(tempDir)
        expect(logger).toBeDefined()
      })
    })

    describe('initSession', () => {
      it('should create session directory', async () => {
        const logger = new FileLogger(tempDir)
        const sessionDir = await logger.initSession('test-session')

        expect(sessionDir).toContain('test-session')
        const stat = await fsPromises.stat(sessionDir)
        expect(stat.isDirectory()).toBe(true)

        await logger.close()
      })

      it('should return session directory path', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('my-session')

        const sessionDir = logger.getSessionDir()
        expect(sessionDir).not.toBeNull()
        expect(sessionDir).toContain('my-session')

        await logger.close()
      })
    })

    describe('writeLog', () => {
      it('should throw if session not initialized', async () => {
        const logger = new FileLogger(tempDir)

        await expect(logger.writeLog('test.log', 'content')).rejects.toThrow(
          'Session not initialized'
        )
      })

      it('should write to log file', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('write-test')

        await logger.writeLog('test.log', 'Hello World')

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'test.log'),
          'utf-8'
        )
        expect(content).toContain('Hello World')

        await logger.close()
      })

      it('should append to existing log file', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('append-test')

        await logger.writeLog('test.log', 'Line 1')
        await logger.writeLog('test.log', 'Line 2')

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'test.log'),
          'utf-8'
        )
        expect(content).toContain('Line 1')
        expect(content).toContain('Line 2')

        await logger.close()
      })
    })

    describe('writeJsonLog', () => {
      it('should write JSON to log file', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('json-test')

        await logger.writeJsonLog('data.log', { foo: 'bar', num: 42 })

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'data.log'),
          'utf-8'
        )
        const parsed = JSON.parse(content.trim())
        expect(parsed).toEqual({ foo: 'bar', num: 42 })

        await logger.close()
      })
    })

    describe('bufferLog', () => {
      it('should buffer logs', () => {
        const logger = new FileLogger(tempDir)
        logger.bufferLog('test.log', 'content1')
        logger.bufferLog('test.log', 'content2')
        // Buffer is internal - we verify through flush
        expect(logger).toBeDefined()
      })
    })

    describe('flush', () => {
      it('should do nothing if buffer empty', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('empty-flush')

        await logger.flush()
        // Should not throw

        await logger.close()
      })

      it('should write buffered logs to files', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('buffer-flush')

        logger.bufferLog('test.jsonl', '{"line":1}')
        logger.bufferLog('test.jsonl', '{"line":2}')
        logger.bufferLog('other.jsonl', '{"other":true}')

        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const testContent = await fsPromises.readFile(
          path.join(sessionDir, 'test.jsonl'),
          'utf-8'
        )
        expect(testContent).toContain('{"line":1}')
        expect(testContent).toContain('{"line":2}')

        const otherContent = await fsPromises.readFile(
          path.join(sessionDir, 'other.jsonl'),
          'utf-8'
        )
        expect(otherContent).toContain('{"other":true}')

        await logger.close()
      })
    })

    describe('writeSessionMeta', () => {
      it('should throw if session not initialized', async () => {
        const logger = new FileLogger(tempDir)

        await expect(logger.writeSessionMeta({ test: true })).rejects.toThrow(
          'Session not initialized'
        )
      })

      it('should write session.json', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('meta-test')

        await logger.writeSessionMeta({
          agentName: 'test-agent',
          startedAt: '2024-01-01T00:00:00Z',
        })

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'session.json'),
          'utf-8'
        )
        const parsed = JSON.parse(content)
        expect(parsed.agentName).toBe('test-agent')

        await logger.close()
      })
    })

    describe('writeTokenSummary', () => {
      it('should throw if session not initialized', async () => {
        const logger = new FileLogger(tempDir)

        await expect(logger.writeTokenSummary({ total: 100 })).rejects.toThrow(
          'Session not initialized'
        )
      })

      it('should write tokens.json', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('tokens-test')

        await logger.writeTokenSummary({
          totalInput: 100,
          totalOutput: 50,
          total: 150,
        })

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'tokens.json'),
          'utf-8'
        )
        const parsed = JSON.parse(content)
        expect(parsed.total).toBe(150)

        await logger.close()
      })
    })

    describe('log', () => {
      it('should respect log level', async () => {
        const logger = new FileLogger(tempDir, 'warn')
        await logger.initSession('level-test')

        // These should be buffered
        logger.log('error', 'Error message')
        logger.log('warn', 'Warn message')

        // These should be ignored
        logger.log('info', 'Info message')
        logger.log('debug', 'Debug message')

        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'agent.jsonl'),
          'utf-8'
        )
        expect(content).toContain('Error message')
        expect(content).toContain('Warn message')
        expect(content).not.toContain('Info message')
        expect(content).not.toContain('Debug message')

        await logger.close()
      })

      it('should include data in log entry', async () => {
        const logger = new FileLogger(tempDir, 'debug')
        await logger.initSession('data-test')

        logger.log('info', 'Test', { key: 'value' })
        await logger.flush()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'agent.jsonl'),
          'utf-8'
        )
        expect(content).toContain('"key":"value"')

        await logger.close()
      })
    })

    describe('close', () => {
      it('should flush and clear interval', async () => {
        const logger = new FileLogger(tempDir)
        await logger.initSession('close-test')

        logger.bufferLog('test.log', 'content')
        await logger.close()

        const sessionDir = logger.getSessionDir()!
        const content = await fsPromises.readFile(
          path.join(sessionDir, 'test.log'),
          'utf-8'
        )
        expect(content).toContain('content')
      })
    })
  })

  describe('createFileLogger', () => {
    it('should create FileLogger instance', () => {
      const logger = createFileLogger(tempDir)
      expect(logger).toBeInstanceOf(FileLogger)
    })

    it('should pass level to logger', async () => {
      const logger = createFileLogger(tempDir, 'debug')
      await logger.initSession('create-test')

      // Debug level should be logged
      logger.log('debug', 'Debug message')
      await logger.flush()

      const sessionDir = logger.getSessionDir()!
      const content = await fsPromises.readFile(
        path.join(sessionDir, 'agent.jsonl'),
        'utf-8'
      )
      expect(content).toContain('Debug message')

      await logger.close()
    })
  })
})

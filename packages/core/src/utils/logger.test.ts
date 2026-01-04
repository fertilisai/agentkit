import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  logger,
  configureLogger,
  getLoggerConfig,
  resetLogger,
  createScopedLogger,
  LogCategory,
  type LogLevel,
} from './logger.js'

describe('logger', () => {
  let consoleSpy: {
    debug: ReturnType<typeof vi.spyOn>
    info: ReturnType<typeof vi.spyOn>
    warn: ReturnType<typeof vi.spyOn>
    error: ReturnType<typeof vi.spyOn>
  }

  beforeEach(() => {
    resetLogger()
    consoleSpy = {
      debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
      info: vi.spyOn(console, 'info').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
      error: vi.spyOn(console, 'error').mockImplementation(() => {}),
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetLogger()
  })

  describe('default behavior', () => {
    it('should log warn messages by default', () => {
      logger.warn('TestCategory', 'test warning')
      expect(consoleSpy.warn).toHaveBeenCalledWith('[TestCategory]', 'test warning')
    })

    it('should log error messages by default', () => {
      logger.error('TestCategory', 'test error')
      expect(consoleSpy.error).toHaveBeenCalledWith('[TestCategory]', 'test error')
    })

    it('should not log debug messages by default', () => {
      logger.debug('TestCategory', 'test debug')
      expect(consoleSpy.debug).not.toHaveBeenCalled()
    })

    it('should not log info messages by default', () => {
      logger.info('TestCategory', 'test info')
      expect(consoleSpy.info).not.toHaveBeenCalled()
    })

    it('should include context in message', () => {
      logger.warn('TestCategory', 'test warning', { key: 'value' })
      expect(consoleSpy.warn).toHaveBeenCalledWith('[TestCategory]', 'test warning {"key":"value"}')
    })
  })

  describe('configureLogger', () => {
    it('should change minimum log level', () => {
      configureLogger({ minLevel: 'debug' })
      logger.debug('TestCategory', 'test debug')
      expect(consoleSpy.debug).toHaveBeenCalled()
    })

    it('should disable logging', () => {
      configureLogger({ enabled: false })
      logger.warn('TestCategory', 'test warning')
      logger.error('TestCategory', 'test error')
      expect(consoleSpy.warn).not.toHaveBeenCalled()
      expect(consoleSpy.error).not.toHaveBeenCalled()
    })

    it('should use custom handler', () => {
      const customHandler = vi.fn()
      configureLogger({ handler: customHandler, minLevel: 'debug' })

      logger.warn('TestCategory', 'test warning', { foo: 'bar' })

      expect(customHandler).toHaveBeenCalledWith('warn', 'TestCategory', 'test warning', { foo: 'bar' })
      expect(consoleSpy.warn).not.toHaveBeenCalled()
    })
  })

  describe('getLoggerConfig', () => {
    it('should return current configuration', () => {
      const config = getLoggerConfig()
      expect(config.minLevel).toBe('warn')
      expect(config.enabled).toBe(true)
      expect(config.prefix).toBe('[AgentKit]')
    })

    it('should reflect configuration changes', () => {
      configureLogger({ minLevel: 'info' })
      const config = getLoggerConfig()
      expect(config.minLevel).toBe('info')
    })
  })

  describe('resetLogger', () => {
    it('should reset to default configuration', () => {
      configureLogger({ minLevel: 'debug', enabled: false })
      resetLogger()
      const config = getLoggerConfig()
      expect(config.minLevel).toBe('warn')
      expect(config.enabled).toBe(true)
    })
  })

  describe('log level filtering', () => {
    it.each([
      ['debug', ['debug', 'info', 'warn', 'error']],
      ['info', ['info', 'warn', 'error']],
      ['warn', ['warn', 'error']],
      ['error', ['error']],
    ] as [LogLevel, LogLevel[]][])(
      'should log appropriate levels when minLevel is %s',
      (minLevel, expectedLevels) => {
        configureLogger({ minLevel })

        logger.debug('Cat', 'debug')
        logger.info('Cat', 'info')
        logger.warn('Cat', 'warn')
        logger.error('Cat', 'error')

        expect(consoleSpy.debug).toHaveBeenCalledTimes(expectedLevels.includes('debug') ? 1 : 0)
        expect(consoleSpy.info).toHaveBeenCalledTimes(expectedLevels.includes('info') ? 1 : 0)
        expect(consoleSpy.warn).toHaveBeenCalledTimes(expectedLevels.includes('warn') ? 1 : 0)
        expect(consoleSpy.error).toHaveBeenCalledTimes(expectedLevels.includes('error') ? 1 : 0)
      }
    )
  })

  describe('createScopedLogger', () => {
    it('should create a logger scoped to a category', () => {
      const scopedLogger = createScopedLogger('MyScope')
      scopedLogger.warn('scoped warning')
      expect(consoleSpy.warn).toHaveBeenCalledWith('[MyScope]', 'scoped warning')
    })

    it('should include context', () => {
      const scopedLogger = createScopedLogger('MyScope')
      scopedLogger.error('scoped error', { detail: 'info' })
      expect(consoleSpy.error).toHaveBeenCalledWith('[MyScope]', 'scoped error {"detail":"info"}')
    })

    it('should respect global configuration', () => {
      configureLogger({ enabled: false })
      const scopedLogger = createScopedLogger('MyScope')
      scopedLogger.warn('should not log')
      expect(consoleSpy.warn).not.toHaveBeenCalled()
    })
  })

  describe('LogCategory', () => {
    it('should have predefined categories', () => {
      expect(LogCategory.Context).toBe('AgentKit:Context')
      expect(LogCategory.Config).toBe('AgentKit:Config')
      expect(LogCategory.Skills).toBe('AgentKit:Skills')
      expect(LogCategory.Tools).toBe('AgentKit:Tools')
      expect(LogCategory.Runtime).toBe('AgentKit:Runtime')
      expect(LogCategory.Memory).toBe('AgentKit:Memory')
    })
  })
})

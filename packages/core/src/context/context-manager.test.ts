import { describe, it, expect, vi } from 'vitest'
import {
  createContextManager,
  createDefaultContextManager,
  mergeContextConfigs,
} from './context-manager.js'
import { SlidingWindowContextManager } from './sliding-window.js'
import { SummarizeContextManager } from './summarize-context-manager.js'
import { SmartContextManager } from './smart-context-manager.js'
import { createMockAdapter } from '../adapters/adapter-wrapper.js'

describe('context-manager', () => {
  describe('createContextManager', () => {
    it('should create sliding window manager by default', () => {
      const manager = createContextManager()
      expect(manager).toBeInstanceOf(SlidingWindowContextManager)
    })

    it('should create sliding window manager for sliding strategy', () => {
      const manager = createContextManager({ strategy: 'sliding' })
      expect(manager).toBeInstanceOf(SlidingWindowContextManager)
    })

    it('should fall back to sliding for summarize strategy without adapter', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const manager = createContextManager({ strategy: 'summarize' })

      expect(manager).toBeInstanceOf(SlidingWindowContextManager)
      expect(warnSpy).toHaveBeenCalledWith(
        '[AgentKit:Context]',
        expect.stringContaining('Summarize strategy requires summaryAdapter')
      )

      warnSpy.mockRestore()
    })

    it('should create summarize manager with adapter', () => {
      const mockAdapter = createMockAdapter(['Summary.'])

      const manager = createContextManager({
        strategy: 'summarize',
        summaryAdapter: mockAdapter,
      })

      expect(manager).toBeInstanceOf(SummarizeContextManager)
    })

    it('should create smart manager for smart strategy', () => {
      const manager = createContextManager({ strategy: 'smart' })
      expect(manager).toBeInstanceOf(SmartContextManager)
    })

    it('should pass config to manager', () => {
      const manager = createContextManager({ maxTokens: 5000 }) as SlidingWindowContextManager
      expect(manager.config.maxTokens).toBe(5000)
    })
  })

  describe('createDefaultContextManager', () => {
    it('should create manager with defaults', () => {
      const manager = createDefaultContextManager()
      expect(manager).toBeInstanceOf(SlidingWindowContextManager)
    })
  })

  describe('mergeContextConfigs', () => {
    it('should merge configs with defaults', () => {
      const result = mergeContextConfigs({ maxTokens: 5000 })

      expect(result.maxTokens).toBe(5000)
      expect(result.strategy).toBeDefined() // From defaults
    })

    it('should merge multiple configs', () => {
      const result = mergeContextConfigs(
        { maxTokens: 5000 },
        { reserveTokens: 500 },
        { maxTokens: 10000 } // Override
      )

      expect(result.maxTokens).toBe(10000)
      expect(result.reserveTokens).toBe(500)
    })

    it('should use later configs over earlier', () => {
      const result = mergeContextConfigs(
        { strategy: 'sliding' },
        { strategy: 'summarize' }
      )

      expect(result.strategy).toBe('summarize')
    })
  })
})

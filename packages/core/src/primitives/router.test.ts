import { describe, it, expect, vi } from 'vitest'
import { router, ruleRouter, keywordRouter } from './router.js'
import type { ModelAdapter } from '../adapters/types.js'

// Mock adapter that returns specified classification
function createClassifierAdapter(classification: string): ModelAdapter {
  return {
    modelId: 'classifier',
    async complete() {
      return {
        content: classification,
        usage: { input: 10, output: 5, total: 15 },
      }
    },
    async *stream() {
      yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
    },
  }
}

describe('router', () => {
  describe('router function', () => {
    it('should route to correct handler', async () => {
      const refundHandler = vi.fn().mockResolvedValue('Refund processed')
      const techHandler = vi.fn().mockResolvedValue('Tech support')
      const adapter = createClassifierAdapter('refund')

      const r = router({
        classifier: 'Classify: refund, technical, general',
        routes: {
          refund: refundHandler,
          technical: techHandler,
        },
        adapter,
      })

      const result = await r.handle('I want my money back')

      expect(result.route).toBe('refund')
      expect(result.result).toBe('Refund processed')
      expect(refundHandler).toHaveBeenCalled()
      expect(techHandler).not.toHaveBeenCalled()
    })

    it('should use fallback for unknown route', async () => {
      const fallbackHandler = vi.fn().mockResolvedValue('Fallback result')
      const adapter = createClassifierAdapter('unknown')

      const r = router({
        classifier: 'Classify',
        routes: {
          known: vi.fn(),
        },
        fallback: fallbackHandler,
        adapter,
      })

      const result = await r.handle('Random query')

      expect(result.usedFallback).toBe(true)
      expect(result.result).toBe('Fallback result')
    })

    it('should throw without fallback for unknown route', async () => {
      const adapter = createClassifierAdapter('unknown')

      const r = router({
        classifier: 'Classify',
        routes: {
          known: vi.fn(),
        },
        adapter,
      })

      await expect(r.handle('Query')).rejects.toThrow('No handler for route')
    })

    it('should use adapter passed to handle', async () => {
      const configAdapter = createClassifierAdapter('route1')
      const handleAdapter = createClassifierAdapter('route2')
      const handler1 = vi.fn().mockResolvedValue('Result 1')
      const handler2 = vi.fn().mockResolvedValue('Result 2')

      const r = router({
        classifier: 'Classify',
        routes: {
          route1: handler1,
          route2: handler2,
        },
        adapter: configAdapter,
      })

      // When using handleAdapter, it should classify as route2
      const result = await r.handle('Query', handleAdapter)

      expect(result.route).toBe('route2')
    })

    it('should throw if no adapter provided', async () => {
      const r = router({
        classifier: 'Classify',
        routes: {},
      })

      await expect(r.handle('Query')).rejects.toThrow('No adapter provided')
    })

    it('should classify input', async () => {
      const adapter = createClassifierAdapter('Technical')

      const r = router({
        classifier: 'Classify into categories',
        routes: {},
        adapter,
      })

      const classification = await r.classify('My computer is broken', adapter)

      expect(classification).toBe('technical') // Lowercased
    })

    it('should handle object handler with handle method', async () => {
      const adapter = createClassifierAdapter('route1')
      const handler = {
        handle: vi.fn().mockResolvedValue('Handler result'),
      }

      const r = router({
        classifier: 'Classify',
        routes: { route1: handler },
        adapter,
      })

      const result = await r.handle('Query')

      expect(result.result).toBe('Handler result')
      expect(handler.handle).toHaveBeenCalled()
    })
  })

  describe('ruleRouter', () => {
    it('should match first matching rule', async () => {
      const handler1 = vi.fn().mockResolvedValue('Rule 1')
      const handler2 = vi.fn().mockResolvedValue('Rule 2')

      const r = ruleRouter({
        rules: [
          { match: (input) => (input as string).includes('first'), handler: handler1 },
          { match: (input) => (input as string).includes('second'), handler: handler2 },
        ],
      })

      const result = await r.handle('This is the first item')

      expect(result.route).toBe('rule-0')
      expect(result.result).toBe('Rule 1')
    })

    it('should try rules in order', async () => {
      const handler1 = vi.fn().mockResolvedValue('Rule 1')
      const handler2 = vi.fn().mockResolvedValue('Rule 2')

      const r = ruleRouter({
        rules: [
          { match: () => false, handler: handler1 },
          { match: () => true, handler: handler2 },
        ],
      })

      const result = await r.handle('Input')

      expect(result.route).toBe('rule-1')
      expect(handler1).not.toHaveBeenCalled()
      expect(handler2).toHaveBeenCalled()
    })

    it('should use fallback when no rules match', async () => {
      const fallback = vi.fn().mockResolvedValue('Fallback')

      const r = ruleRouter({
        rules: [
          { match: () => false, handler: vi.fn() },
        ],
        fallback,
      })

      const result = await r.handle('Input')

      expect(result.usedFallback).toBe(true)
      expect(result.route).toBe('fallback')
      expect(result.result).toBe('Fallback')
    })

    it('should throw when no match and no fallback', async () => {
      const r = ruleRouter({
        rules: [
          { match: () => false, handler: vi.fn() },
        ],
      })

      await expect(r.handle('Input')).rejects.toThrow('No matching rule and no fallback')
    })

    it('should handle object handler', async () => {
      const handler = {
        handle: vi.fn().mockResolvedValue('Object handler result'),
      }

      const r = ruleRouter({
        rules: [{ match: () => true, handler }],
      })

      const result = await r.handle('Input')

      expect(result.result).toBe('Object handler result')
    })
  })

  describe('keywordRouter', () => {
    it('should match keywords', async () => {
      const refundHandler = vi.fn().mockResolvedValue('Refund')
      const helpHandler = vi.fn().mockResolvedValue('Help')

      const r = keywordRouter({
        keywords: {
          refund: ['refund', 'money back', 'return'],
          help: ['help', 'support', 'assistance'],
        },
        handlers: {
          refund: refundHandler,
          help: helpHandler,
        },
      })

      const result = await r.handle('I want my money back please')

      expect(result.route).toBe('refund')
      expect(result.result).toBe('Refund')
    })

    it('should be case insensitive', async () => {
      const handler = vi.fn().mockResolvedValue('Matched')

      const r = keywordRouter({
        keywords: {
          test: ['KEYWORD'],
        },
        handlers: {
          test: handler,
        },
      })

      const result = await r.handle('contains keyword here')

      expect(result.route).toBe('test')
    })

    it('should use fallback when no keywords match', async () => {
      const fallback = vi.fn().mockResolvedValue('Fallback')

      const r = keywordRouter({
        keywords: {
          test: ['specific'],
        },
        handlers: {
          test: vi.fn(),
        },
        fallback,
      })

      const result = await r.handle('random text')

      expect(result.usedFallback).toBe(true)
      expect(result.result).toBe('Fallback')
    })

    it('should throw when no match and no fallback', async () => {
      const r = keywordRouter({
        keywords: {
          test: ['specific'],
        },
        handlers: {
          test: vi.fn(),
        },
      })

      await expect(r.handle('random')).rejects.toThrow('No matching keywords and no fallback')
    })

    it('should check all keyword sets', async () => {
      const handler1 = vi.fn().mockResolvedValue('First')
      const handler2 = vi.fn().mockResolvedValue('Second')

      const r = keywordRouter({
        keywords: {
          first: ['aaa'],
          second: ['bbb'],
        },
        handlers: {
          first: handler1,
          second: handler2,
        },
      })

      const result = await r.handle('contains bbb keyword')

      expect(result.route).toBe('second')
    })
  })
})

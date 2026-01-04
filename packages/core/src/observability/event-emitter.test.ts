import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  ObservabilityEmitter,
  createObservabilityEmitter,
} from './event-emitter.js'
import type { ObservabilityEvent, Exporter, EventType } from './types.js'

describe('ObservabilityEmitter', () => {
  let emitter: ObservabilityEmitter

  beforeEach(() => {
    emitter = createObservabilityEmitter({
      level: 'verbose',
      flushInterval: 0, // Disable auto-flush for tests
    })
  })

  afterEach(async () => {
    await emitter.close()
  })

  describe('emit', () => {
    it('should emit events to subscribers', () => {
      const handler = vi.fn()
      emitter.subscribe('session.start', handler)

      emitter.emitEvent('session.start', { sessionId: '123', agentName: 'test' }, {
        traceId: 'trace-1',
      })

      expect(handler).toHaveBeenCalledTimes(1)
      expect(handler.mock.calls[0][0]).toMatchObject({
        type: 'session.start',
        traceId: 'trace-1',
        data: { sessionId: '123', agentName: 'test' },
      })
    })

    it('should emit to wildcard subscribers', () => {
      const handler = vi.fn()
      emitter.subscribe('*', handler)

      emitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      emitter.emitEvent('turn.start', { turnNumber: 1 }, { traceId: 'trace-1' })

      expect(handler).toHaveBeenCalledTimes(2)
    })

    it('should buffer events', () => {
      emitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      emitter.emitEvent('turn.start', { turnNumber: 1 }, { traceId: 'trace-1' })

      const buffer = emitter.getBuffer()
      expect(buffer).toHaveLength(2)
    })
  })

  describe('emitEvent', () => {
    it('should create events with generated IDs', () => {
      const event = emitter.emitEvent('session.start', { sessionId: '123' }, {
        traceId: 'trace-1',
      })

      expect(event.id).toBeDefined()
      expect(event.spanId).toBeDefined()
      expect(event.traceId).toBe('trace-1')
    })

    it('should use provided spanId', () => {
      const event = emitter.emitEvent('session.start', { sessionId: '123' }, {
        traceId: 'trace-1',
        spanId: 'span-1',
      })

      expect(event.spanId).toBe('span-1')
    })

    it('should include parentSpanId when provided', () => {
      const event = emitter.emitEvent('turn.start', { turnNumber: 1 }, {
        traceId: 'trace-1',
        parentSpanId: 'parent-1',
      })

      expect(event.parentSpanId).toBe('parent-1')
    })

    it('should include metadata when provided', () => {
      const event = emitter.emitEvent('session.start', { sessionId: '123' }, {
        traceId: 'trace-1',
        metadata: { custom: 'value' },
      })

      expect(event.metadata).toEqual({ custom: 'value' })
    })
  })

  describe('level filtering', () => {
    it('should filter events based on minimal level', () => {
      const minimalEmitter = createObservabilityEmitter({
        level: 'minimal',
      })

      minimalEmitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      minimalEmitter.emitEvent('turn.start', { turnNumber: 1 }, { traceId: 'trace-1' })
      minimalEmitter.emitEvent('error', { message: 'test' }, { traceId: 'trace-1' })

      // Minimal only captures session and error events
      expect(minimalEmitter.getBuffer()).toHaveLength(2)
    })

    it('should filter events based on standard level', () => {
      const standardEmitter = createObservabilityEmitter({
        level: 'standard',
      })

      standardEmitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      standardEmitter.emitEvent('turn.start', { turnNumber: 1 }, { traceId: 'trace-1' })
      standardEmitter.emitEvent('token.usage', { input: 100, output: 50, total: 150 }, { traceId: 'trace-1' })

      // Standard captures session, turn, tool, but not token.usage
      expect(standardEmitter.getBuffer()).toHaveLength(2)
    })
  })

  describe('subscribe', () => {
    it('should return unsubscribe function', () => {
      const handler = vi.fn()
      const subscription = emitter.subscribe('session.start', handler)

      emitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      expect(handler).toHaveBeenCalledTimes(1)

      subscription.unsubscribe()

      emitter.emitEvent('session.start', { sessionId: '456' }, { traceId: 'trace-2' })
      expect(handler).toHaveBeenCalledTimes(1)
    })
  })

  describe('subscribeWithFilter', () => {
    it('should filter by event types', () => {
      const handler = vi.fn()
      emitter.subscribeWithFilter(
        { types: ['session.start', 'session.end'] },
        handler
      )

      emitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      emitter.emitEvent('turn.start', { turnNumber: 1 }, { traceId: 'trace-1' })
      emitter.emitEvent('session.end', { sessionId: '123' }, { traceId: 'trace-1' })

      expect(handler).toHaveBeenCalledTimes(2)
    })

    it('should filter by traceId', () => {
      const handler = vi.fn()
      emitter.subscribeWithFilter({ traceId: 'trace-1' }, handler)

      emitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      emitter.emitEvent('session.start', { sessionId: '456' }, { traceId: 'trace-2' })

      expect(handler).toHaveBeenCalledTimes(1)
    })

    it('should support custom predicate', () => {
      const handler = vi.fn()
      emitter.subscribeWithFilter(
        {
          predicate: (event) => {
            const data = event.data as { turnNumber?: number }
            return data.turnNumber !== undefined && data.turnNumber > 5
          },
        },
        handler
      )

      emitter.emitEvent('turn.start', { turnNumber: 3 }, { traceId: 'trace-1' })
      emitter.emitEvent('turn.start', { turnNumber: 7 }, { traceId: 'trace-1' })

      expect(handler).toHaveBeenCalledTimes(1)
    })
  })

  describe('metrics', () => {
    it('should track event counts', () => {
      emitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      emitter.emitEvent('turn.start', { turnNumber: 1 }, { traceId: 'trace-1' })
      emitter.emitEvent('turn.end', { turnNumber: 1, duration: 100, tokens: { input: 50, output: 25, total: 75 } }, { traceId: 'trace-1' })

      const metrics = emitter.getMetrics()
      expect(metrics.eventCount).toBe(3)
      expect(metrics.turns.total).toBe(1)
    })

    it('should track token usage', () => {
      emitter.emitEvent('token.usage', { input: 100, output: 50, total: 150 }, { traceId: 'trace-1' })
      emitter.emitEvent('token.usage', { input: 200, output: 100, total: 300 }, { traceId: 'trace-1' })

      const metrics = emitter.getMetrics()
      expect(metrics.tokens.input).toBe(300)
      expect(metrics.tokens.output).toBe(150)
      expect(metrics.tokens.total).toBe(450)
    })

    it('should reset metrics', () => {
      emitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      emitter.resetMetrics()

      const metrics = emitter.getMetrics()
      expect(metrics.eventCount).toBe(0)
    })
  })

  describe('flush', () => {
    it('should call exporters', async () => {
      const exportFn = vi.fn().mockResolvedValue(undefined)
      const closeFn = vi.fn().mockResolvedValue(undefined)
      const exporter: Exporter = {
        name: 'test',
        export: exportFn,
        flush: vi.fn().mockResolvedValue(undefined),
        close: closeFn,
      }

      const flushEmitter = createObservabilityEmitter({
        level: 'verbose',
        exporters: [exporter],
        flushInterval: 0,
      })

      flushEmitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      await flushEmitter.flush()

      expect(exportFn).toHaveBeenCalledTimes(1)
      expect(exportFn.mock.calls[0][0]).toHaveLength(1)

      await flushEmitter.close()
    })

    it('should clear buffer after flush when exporters exist', async () => {
      const exportFn = vi.fn().mockResolvedValue(undefined)
      const exporter: Exporter = {
        name: 'test',
        export: exportFn,
        flush: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
      }

      const flushEmitter = createObservabilityEmitter({
        level: 'verbose',
        exporters: [exporter],
        flushInterval: 0,
      })

      flushEmitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })
      expect(flushEmitter.getBuffer()).toHaveLength(1)

      await flushEmitter.flush()
      expect(flushEmitter.getBuffer()).toHaveLength(0)

      await flushEmitter.close()
    })
  })

  describe('disabled', () => {
    it('should not emit when disabled', () => {
      const disabledEmitter = createObservabilityEmitter({
        enabled: false,
      })

      const handler = vi.fn()
      disabledEmitter.subscribe('session.start', handler)

      disabledEmitter.emitEvent('session.start', { sessionId: '123' }, { traceId: 'trace-1' })

      expect(handler).not.toHaveBeenCalled()
      expect(disabledEmitter.getBuffer()).toHaveLength(0)
    })
  })
})

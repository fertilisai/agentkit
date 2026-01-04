import { describe, it, expect, beforeEach } from 'vitest'
import { MetricsCollector, createMetricsCollector } from './metrics-collector.js'
import type { ObservabilityEvent, TokenUsageData, TurnEndData, ToolEndData, ToolErrorData } from './types.js'

/**
 * Helper to create a base observability event
 */
function createEvent<T>(
  type: ObservabilityEvent['type'],
  data: T,
  timestamp = new Date()
): ObservabilityEvent<T> {
  return {
    id: `event_${Math.random().toString(36).slice(2)}`,
    traceId: 'trace_123',
    spanId: 'span_456',
    type,
    timestamp,
    data,
  }
}

/**
 * Create a token usage event
 */
function createTokenUsageEvent(
  input: number,
  output: number,
  timestamp = new Date()
): ObservabilityEvent<TokenUsageData> {
  return createEvent('token.usage', { input, output, total: input + output }, timestamp)
}

/**
 * Create a turn end event
 */
function createTurnEndEvent(
  turnNumber: number,
  duration: number,
  tokens: TokenUsageData,
  timestamp = new Date()
): ObservabilityEvent<TurnEndData> {
  return createEvent(
    'turn.end',
    {
      turnNumber,
      duration,
      tokens,
      hasToolCalls: false,
    },
    timestamp
  )
}

/**
 * Create a tool end event
 */
function createToolEndEvent(
  toolName: string,
  duration: number,
  success: boolean,
  timestamp = new Date()
): ObservabilityEvent<ToolEndData> {
  return createEvent(
    'tool.end',
    {
      toolCallId: `tc_${Math.random().toString(36).slice(2)}`,
      toolName,
      output: { result: 'success' },
      duration,
      success,
    },
    timestamp
  )
}

/**
 * Create a tool error event
 */
function createToolErrorEvent(
  toolName: string,
  duration: number,
  timestamp = new Date()
): ObservabilityEvent<ToolErrorData> {
  return createEvent(
    'tool.error',
    {
      toolCallId: `tc_${Math.random().toString(36).slice(2)}`,
      toolName,
      error: 'Something went wrong',
      duration,
    },
    timestamp
  )
}

describe('MetricsCollector', () => {
  let collector: MetricsCollector

  beforeEach(() => {
    collector = new MetricsCollector()
  })

  describe('constructor and initialization', () => {
    it('should create an empty collector', () => {
      const metrics = collector.getMetrics()

      expect(metrics.eventCount).toBe(0)
      expect(metrics.tokens).toEqual({ input: 0, output: 0, total: 0 })
      expect(metrics.toolCalls.total).toBe(0)
      expect(metrics.turns.total).toBe(0)
    })

    it('should be creatable via factory function', () => {
      const col = createMetricsCollector()
      expect(col).toBeInstanceOf(MetricsCollector)
    })
  })

  describe('record()', () => {
    describe('generic event tracking', () => {
      it('should increment event count', () => {
        collector.record(createEvent('session.start', {}))
        expect(collector.getMetrics().eventCount).toBe(1)

        collector.record(createEvent('session.end', {}))
        expect(collector.getMetrics().eventCount).toBe(2)
      })

      it('should track events by type', () => {
        collector.record(createEvent('session.start', {}))
        collector.record(createEvent('session.start', {}))
        collector.record(createEvent('error', {}))

        const metrics = collector.getMetrics()
        expect(metrics.eventsByType['session.start']).toBe(2)
        expect(metrics.eventsByType['error']).toBe(1)
      })

      it('should update time range', () => {
        const t1 = new Date('2024-01-01T10:00:00Z')
        const t2 = new Date('2024-01-01T10:05:00Z')

        collector.record(createEvent('session.start', {}, t1))
        collector.record(createEvent('session.end', {}, t2))

        const metrics = collector.getMetrics()
        expect(metrics.timeRange.start).toEqual(t1)
        expect(metrics.timeRange.end).toEqual(t2)
        expect(metrics.timeRange.duration).toBe(5 * 60 * 1000)
      })
    })

    describe('token.usage events', () => {
      it('should accumulate token usage', () => {
        collector.record(createTokenUsageEvent(100, 50))
        collector.record(createTokenUsageEvent(200, 100))

        const metrics = collector.getMetrics()
        expect(metrics.tokens.input).toBe(300)
        expect(metrics.tokens.output).toBe(150)
        expect(metrics.tokens.total).toBe(450)
      })
    })

    describe('turn.end events', () => {
      it('should track turn count', () => {
        const tokens = { input: 100, output: 50, total: 150 }
        collector.record(createTurnEndEvent(1, 1000, tokens))
        collector.record(createTurnEndEvent(2, 2000, tokens))

        const metrics = collector.getMetrics()
        expect(metrics.turns.total).toBe(2)
      })

      it('should calculate average duration', () => {
        const tokens = { input: 100, output: 50, total: 150 }
        collector.record(createTurnEndEvent(1, 1000, tokens))
        collector.record(createTurnEndEvent(2, 3000, tokens))

        const metrics = collector.getMetrics()
        expect(metrics.turns.averageDuration).toBe(2000)
      })

      it('should calculate average tokens', () => {
        collector.record(createTurnEndEvent(1, 1000, { input: 100, output: 100, total: 200 }))
        collector.record(createTurnEndEvent(2, 1000, { input: 200, output: 200, total: 400 }))

        const metrics = collector.getMetrics()
        expect(metrics.turns.averageTokens).toBe(300)
      })
    })

    describe('tool.end events', () => {
      it('should track successful tool calls', () => {
        collector.record(createToolEndEvent('read', 100, true))
        collector.record(createToolEndEvent('write', 200, true))

        const metrics = collector.getMetrics()
        expect(metrics.toolCalls.total).toBe(2)
        expect(metrics.toolCalls.successful).toBe(2)
        expect(metrics.toolCalls.failed).toBe(0)
      })

      it('should track failed tool calls', () => {
        collector.record(createToolEndEvent('read', 100, false))

        const metrics = collector.getMetrics()
        expect(metrics.toolCalls.total).toBe(1)
        expect(metrics.toolCalls.successful).toBe(0)
        expect(metrics.toolCalls.failed).toBe(1)
      })

      it('should calculate average duration', () => {
        collector.record(createToolEndEvent('read', 100, true))
        collector.record(createToolEndEvent('write', 300, true))

        const metrics = collector.getMetrics()
        expect(metrics.toolCalls.averageDuration).toBe(200)
      })

      it('should track per-tool statistics', () => {
        collector.record(createToolEndEvent('read', 100, true))
        collector.record(createToolEndEvent('read', 200, true))
        collector.record(createToolEndEvent('write', 300, false))

        const detailed = collector.getDetailedMetrics()
        expect(detailed.toolCallsByName['read']).toEqual({
          count: 2,
          successful: 2,
          failed: 0,
          totalDuration: 300,
          avgDuration: 150,
        })
        expect(detailed.toolCallsByName['write']).toEqual({
          count: 1,
          successful: 0,
          failed: 1,
          totalDuration: 300,
          avgDuration: 300,
        })
      })
    })

    describe('tool.error events', () => {
      it('should track tool errors', () => {
        collector.record(createToolErrorEvent('bash', 500))

        const metrics = collector.getMetrics()
        expect(metrics.toolCalls.total).toBe(1)
        expect(metrics.toolCalls.successful).toBe(0)
        expect(metrics.toolCalls.failed).toBe(1)
      })

      it('should include errors in average duration', () => {
        collector.record(createToolEndEvent('read', 100, true))
        collector.record(createToolErrorEvent('bash', 500))

        const metrics = collector.getMetrics()
        expect(metrics.toolCalls.averageDuration).toBe(300)
      })

      it('should track per-tool error statistics', () => {
        collector.record(createToolErrorEvent('bash', 100))
        collector.record(createToolErrorEvent('bash', 200))

        const detailed = collector.getDetailedMetrics()
        expect(detailed.toolCallsByName['bash']).toEqual({
          count: 2,
          successful: 0,
          failed: 2,
          totalDuration: 300,
          avgDuration: 150,
        })
      })
    })
  })

  describe('getMetrics()', () => {
    it('should return a copy of metrics', () => {
      collector.record(createTokenUsageEvent(100, 50))
      const m1 = collector.getMetrics()
      const m2 = collector.getMetrics()

      expect(m1).not.toBe(m2)
      expect(m1).toEqual(m2)
    })
  })

  describe('getDetailedMetrics()', () => {
    it('should return empty histograms when no data', () => {
      const detailed = collector.getDetailedMetrics()

      expect(detailed.toolLatencyHistogram.count).toBe(0)
      expect(detailed.turnLatencyHistogram.count).toBe(0)
      expect(detailed.tokensPerTurnHistogram.count).toBe(0)
    })

    it('should calculate tool latency histogram', () => {
      // Add tool calls with latencies: 100, 200, 300, 400, 500
      for (let i = 1; i <= 5; i++) {
        collector.record(createToolEndEvent(`tool${i}`, i * 100, true))
      }

      const detailed = collector.getDetailedMetrics()
      expect(detailed.toolLatencyHistogram.count).toBe(5)
      expect(detailed.toolLatencyHistogram.min).toBe(100)
      expect(detailed.toolLatencyHistogram.max).toBe(500)
      expect(detailed.toolLatencyHistogram.sum).toBe(1500)
      expect(detailed.toolLatencyHistogram.avg).toBe(300)
    })

    it('should calculate turn latency histogram', () => {
      const tokens = { input: 100, output: 50, total: 150 }
      collector.record(createTurnEndEvent(1, 1000, tokens))
      collector.record(createTurnEndEvent(2, 2000, tokens))
      collector.record(createTurnEndEvent(3, 3000, tokens))

      const detailed = collector.getDetailedMetrics()
      expect(detailed.turnLatencyHistogram.count).toBe(3)
      expect(detailed.turnLatencyHistogram.min).toBe(1000)
      expect(detailed.turnLatencyHistogram.max).toBe(3000)
      expect(detailed.turnLatencyHistogram.avg).toBe(2000)
    })

    it('should calculate tokens per turn histogram', () => {
      collector.record(createTurnEndEvent(1, 1000, { input: 100, output: 100, total: 200 }))
      collector.record(createTurnEndEvent(2, 1000, { input: 150, output: 150, total: 300 }))
      collector.record(createTurnEndEvent(3, 1000, { input: 200, output: 200, total: 400 }))

      const detailed = collector.getDetailedMetrics()
      expect(detailed.tokensPerTurnHistogram.count).toBe(3)
      expect(detailed.tokensPerTurnHistogram.min).toBe(200)
      expect(detailed.tokensPerTurnHistogram.max).toBe(400)
      expect(detailed.tokensPerTurnHistogram.avg).toBe(300)
    })

    it('should calculate percentiles correctly', () => {
      // Add 100 values from 1 to 100
      for (let i = 1; i <= 100; i++) {
        collector.record(createToolEndEvent(`tool${i}`, i, true))
      }

      const detailed = collector.getDetailedMetrics()
      expect(detailed.toolLatencyHistogram.p50).toBe(50)
      expect(detailed.toolLatencyHistogram.p90).toBe(90)
      expect(detailed.toolLatencyHistogram.p99).toBe(99)
    })

    it('should handle single value for percentiles', () => {
      collector.record(createToolEndEvent('read', 100, true))

      const detailed = collector.getDetailedMetrics()
      expect(detailed.toolLatencyHistogram.p50).toBe(100)
      expect(detailed.toolLatencyHistogram.p90).toBe(100)
      expect(detailed.toolLatencyHistogram.p99).toBe(100)
    })
  })

  describe('reset()', () => {
    it('should clear all metrics', () => {
      collector.record(createTokenUsageEvent(100, 50))
      collector.record(createToolEndEvent('read', 100, true))
      collector.record(createTurnEndEvent(1, 1000, { input: 100, output: 50, total: 150 }))

      collector.reset()

      const metrics = collector.getMetrics()
      expect(metrics.eventCount).toBe(0)
      expect(metrics.tokens).toEqual({ input: 0, output: 0, total: 0 })
      expect(metrics.toolCalls.total).toBe(0)
      expect(metrics.turns.total).toBe(0)
    })

    it('should clear detailed metrics', () => {
      collector.record(createToolEndEvent('read', 100, true))
      collector.reset()

      const detailed = collector.getDetailedMetrics()
      expect(detailed.toolLatencyHistogram.count).toBe(0)
      expect(Object.keys(detailed.toolCallsByName)).toHaveLength(0)
    })

    it('should allow new data after reset', () => {
      collector.record(createTokenUsageEvent(100, 50))
      collector.reset()
      collector.record(createTokenUsageEvent(200, 100))

      const metrics = collector.getMetrics()
      expect(metrics.tokens.input).toBe(200)
      expect(metrics.tokens.output).toBe(100)
    })
  })

  describe('recordBatch()', () => {
    it('should record multiple events at once', () => {
      const events = [
        createTokenUsageEvent(100, 50),
        createTokenUsageEvent(100, 50),
        createToolEndEvent('read', 100, true),
      ]

      collector.recordBatch(events)

      const metrics = collector.getMetrics()
      expect(metrics.eventCount).toBe(3)
      expect(metrics.tokens.input).toBe(200)
      expect(metrics.toolCalls.total).toBe(1)
    })

    it('should handle empty batch', () => {
      collector.recordBatch([])
      expect(collector.getMetrics().eventCount).toBe(0)
    })
  })

  describe('running averages', () => {
    it('should correctly compute running average for tool durations', () => {
      collector.record(createToolEndEvent('read', 100, true))
      expect(collector.getMetrics().toolCalls.averageDuration).toBe(100)

      collector.record(createToolEndEvent('read', 200, true))
      expect(collector.getMetrics().toolCalls.averageDuration).toBe(150)

      collector.record(createToolEndEvent('read', 300, true))
      expect(collector.getMetrics().toolCalls.averageDuration).toBe(200)
    })

    it('should correctly compute running average for turn durations', () => {
      const tokens = { input: 100, output: 50, total: 150 }
      collector.record(createTurnEndEvent(1, 1000, tokens))
      expect(collector.getMetrics().turns.averageDuration).toBe(1000)

      collector.record(createTurnEndEvent(2, 2000, tokens))
      expect(collector.getMetrics().turns.averageDuration).toBe(1500)

      collector.record(createTurnEndEvent(3, 3000, tokens))
      expect(collector.getMetrics().turns.averageDuration).toBe(2000)
    })
  })

  describe('edge cases', () => {
    it('should handle events with zero values', () => {
      collector.record(createTokenUsageEvent(0, 0))
      collector.record(createToolEndEvent('read', 0, true))
      collector.record(createTurnEndEvent(1, 0, { input: 0, output: 0, total: 0 }))

      const metrics = collector.getMetrics()
      expect(metrics.tokens.total).toBe(0)
      expect(metrics.toolCalls.averageDuration).toBe(0)
      expect(metrics.turns.averageDuration).toBe(0)
    })

    it('should handle large values', () => {
      const largeValue = 1_000_000_000
      collector.record(createTokenUsageEvent(largeValue, largeValue))

      const metrics = collector.getMetrics()
      expect(metrics.tokens.input).toBe(largeValue)
      expect(metrics.tokens.total).toBe(largeValue * 2)
    })

    it('should handle many events', () => {
      for (let i = 0; i < 1000; i++) {
        collector.record(createTokenUsageEvent(1, 1))
      }

      const metrics = collector.getMetrics()
      expect(metrics.eventCount).toBe(1000)
      expect(metrics.tokens.input).toBe(1000)
    })
  })
})

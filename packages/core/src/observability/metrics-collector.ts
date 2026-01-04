/**
 * Metrics collector for AgentKit observability
 *
 * Aggregates and computes metrics from observability events
 * for monitoring and analysis.
 */

import type {
  ObservabilityEvent,
  TokenUsageData,
  MetricsSummary,
  EventType,
  TurnEndData,
  ToolEndData,
  ToolErrorData,
} from './types.js'

/**
 * Histogram for tracking value distributions
 */
export interface Histogram {
  count: number
  sum: number
  min: number
  max: number
  avg: number
  p50: number
  p90: number
  p99: number
}

/**
 * Detailed metrics collected by the collector
 */
export interface DetailedMetrics extends MetricsSummary {
  /**
   * Latency histogram for tool calls (ms)
   */
  toolLatencyHistogram: Histogram

  /**
   * Latency histogram for turns (ms)
   */
  turnLatencyHistogram: Histogram

  /**
   * Token usage histogram per turn
   */
  tokensPerTurnHistogram: Histogram

  /**
   * Tool calls by name
   */
  toolCallsByName: Record<string, {
    count: number
    successful: number
    failed: number
    totalDuration: number
    avgDuration: number
  }>
}

/**
 * Create an empty histogram
 */
function createEmptyHistogram(): Histogram {
  return {
    count: 0,
    sum: 0,
    min: Infinity,
    max: -Infinity,
    avg: 0,
    p50: 0,
    p90: 0,
    p99: 0,
  }
}

/**
 * Metrics collector implementation
 */
export class MetricsCollector {
  private metrics: MetricsSummary
  private toolLatencies: number[] = []
  private turnLatencies: number[] = []
  private tokensPerTurn: number[] = []
  private toolCallsByName: Map<string, {
    count: number
    successful: number
    failed: number
    totalDuration: number
  }> = new Map()

  constructor() {
    this.metrics = this.createEmptyMetrics()
  }

  /**
   * Create empty metrics summary
   */
  private createEmptyMetrics(): MetricsSummary {
    return {
      eventCount: 0,
      eventsByType: {} as Record<EventType, number>,
      tokens: { input: 0, output: 0, total: 0 },
      toolCalls: {
        total: 0,
        successful: 0,
        failed: 0,
        averageDuration: 0,
      },
      turns: {
        total: 0,
        averageDuration: 0,
        averageTokens: 0,
      },
      timeRange: {
        start: new Date(),
        end: new Date(),
        duration: 0,
      },
    }
  }

  /**
   * Record an event
   */
  record(event: ObservabilityEvent): void {
    this.metrics.eventCount++
    this.metrics.eventsByType[event.type] =
      (this.metrics.eventsByType[event.type] ?? 0) + 1

    // Update time range
    if (this.metrics.eventCount === 1) {
      this.metrics.timeRange.start = event.timestamp
    }
    this.metrics.timeRange.end = event.timestamp
    this.metrics.timeRange.duration =
      event.timestamp.getTime() - this.metrics.timeRange.start.getTime()

    // Process specific event types
    switch (event.type) {
      case 'token.usage':
        this.recordTokenUsage(event.data as TokenUsageData)
        break
      case 'turn.end':
        this.recordTurnEnd(event.data as TurnEndData)
        break
      case 'tool.end':
        this.recordToolEnd(event.data as ToolEndData)
        break
      case 'tool.error':
        this.recordToolError(event.data as ToolErrorData)
        break
    }
  }

  /**
   * Record token usage
   */
  private recordTokenUsage(data: TokenUsageData): void {
    this.metrics.tokens.input += data.input
    this.metrics.tokens.output += data.output
    this.metrics.tokens.total += data.total
  }

  /**
   * Record turn end
   */
  private recordTurnEnd(data: TurnEndData): void {
    this.metrics.turns.total++
    this.turnLatencies.push(data.duration)
    this.tokensPerTurn.push(data.tokens.total)

    // Update running averages
    const n = this.metrics.turns.total
    this.metrics.turns.averageDuration =
      (this.metrics.turns.averageDuration * (n - 1) + data.duration) / n
    this.metrics.turns.averageTokens =
      (this.metrics.turns.averageTokens * (n - 1) + data.tokens.total) / n
  }

  /**
   * Record tool end
   */
  private recordToolEnd(data: ToolEndData): void {
    this.metrics.toolCalls.total++
    this.toolLatencies.push(data.duration)

    if (data.success) {
      this.metrics.toolCalls.successful++
    } else {
      this.metrics.toolCalls.failed++
    }

    // Update running average
    const n = this.metrics.toolCalls.total
    this.metrics.toolCalls.averageDuration =
      (this.metrics.toolCalls.averageDuration * (n - 1) + data.duration) / n

    // Track by name
    const existing = this.toolCallsByName.get(data.toolName)
    if (existing) {
      existing.count++
      existing.totalDuration += data.duration
      if (data.success) {
        existing.successful++
      } else {
        existing.failed++
      }
    } else {
      this.toolCallsByName.set(data.toolName, {
        count: 1,
        successful: data.success ? 1 : 0,
        failed: data.success ? 0 : 1,
        totalDuration: data.duration,
      })
    }
  }

  /**
   * Record tool error
   */
  private recordToolError(data: ToolErrorData): void {
    this.metrics.toolCalls.total++
    this.metrics.toolCalls.failed++
    this.toolLatencies.push(data.duration)

    // Update running average
    const n = this.metrics.toolCalls.total
    this.metrics.toolCalls.averageDuration =
      (this.metrics.toolCalls.averageDuration * (n - 1) + data.duration) / n

    // Track by name
    const existing = this.toolCallsByName.get(data.toolName)
    if (existing) {
      existing.count++
      existing.failed++
      existing.totalDuration += data.duration
    } else {
      this.toolCallsByName.set(data.toolName, {
        count: 1,
        successful: 0,
        failed: 1,
        totalDuration: data.duration,
      })
    }
  }

  /**
   * Calculate percentile from sorted array
   */
  private percentile(sorted: number[], p: number): number {
    if (sorted.length === 0) return 0
    const index = Math.ceil((p / 100) * sorted.length) - 1
    return sorted[Math.max(0, index)]!
  }

  /**
   * Calculate histogram from values
   */
  private calculateHistogram(values: number[]): Histogram {
    if (values.length === 0) {
      return createEmptyHistogram()
    }

    const sorted = [...values].sort((a, b) => a - b)
    const sum = values.reduce((a, b) => a + b, 0)

    return {
      count: values.length,
      sum,
      min: sorted[0]!,
      max: sorted[sorted.length - 1]!,
      avg: sum / values.length,
      p50: this.percentile(sorted, 50),
      p90: this.percentile(sorted, 90),
      p99: this.percentile(sorted, 99),
    }
  }

  /**
   * Get current metrics summary
   */
  getMetrics(): MetricsSummary {
    return { ...this.metrics }
  }

  /**
   * Get detailed metrics with histograms
   */
  getDetailedMetrics(): DetailedMetrics {
    const toolCallsByName: DetailedMetrics['toolCallsByName'] = {}

    for (const [name, data] of this.toolCallsByName) {
      toolCallsByName[name] = {
        ...data,
        avgDuration: data.totalDuration / data.count,
      }
    }

    return {
      ...this.metrics,
      toolLatencyHistogram: this.calculateHistogram(this.toolLatencies),
      turnLatencyHistogram: this.calculateHistogram(this.turnLatencies),
      tokensPerTurnHistogram: this.calculateHistogram(this.tokensPerTurn),
      toolCallsByName,
    }
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.metrics = this.createEmptyMetrics()
    this.toolLatencies = []
    this.turnLatencies = []
    this.tokensPerTurn = []
    this.toolCallsByName.clear()
  }

  /**
   * Record multiple events
   */
  recordBatch(events: ObservabilityEvent[]): void {
    for (const event of events) {
      this.record(event)
    }
  }
}

/**
 * Create a metrics collector
 */
export function createMetricsCollector(): MetricsCollector {
  return new MetricsCollector()
}

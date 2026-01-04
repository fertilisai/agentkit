/**
 * Observable event emitter for AgentKit
 *
 * Provides event emission, subscription, buffering, and export
 * capabilities for the observability system.
 */

import type {
  ObservabilityEvent,
  EventType,
  EventHandler,
  EventFilter,
  Exporter,
  ObservabilityConfig,
  MetricsSummary,
  TokenUsageData,
  DEFAULT_OBSERVABILITY_CONFIG,
} from './types.js'

/**
 * Generate a unique ID
 */
function generateId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `${timestamp}-${random}`
}

/**
 * Subscription handle returned when subscribing to events
 */
export interface Subscription {
  /**
   * Unsubscribe from events
   */
  unsubscribe(): void
}

/**
 * Observable event emitter implementation
 */
export class ObservabilityEmitter {
  private readonly config: Required<Omit<ObservabilityConfig, 'exporters'>> & {
    exporters: Exporter[]
  }
  private readonly buffer: ObservabilityEvent[] = []
  private readonly handlers: Map<EventType | '*', Set<EventHandler>> = new Map()
  private readonly filteredHandlers: Map<
    string,
    { filter: EventFilter; handler: EventHandler }
  > = new Map()

  private flushTimer: ReturnType<typeof setInterval> | null = null
  private metrics: MetricsSummary

  constructor(config: ObservabilityConfig = {}) {
    this.config = {
      enabled: config.enabled ?? true,
      level: config.level ?? 'standard',
      exporters: config.exporters ?? [],
      realtime: config.realtime ?? false,
      bufferSize: config.bufferSize ?? 100,
      flushInterval: config.flushInterval ?? 5000,
    }

    this.metrics = this.createEmptyMetrics()

    // Start flush timer if we have exporters
    if (this.config.exporters.length > 0 && this.config.flushInterval > 0) {
      this.flushTimer = setInterval(() => {
        void this.flush()
      }, this.config.flushInterval)
    }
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
   * Check if an event type should be captured at the current level
   */
  private shouldCapture(type: EventType): boolean {
    if (!this.config.enabled) {
      return false
    }

    const level = this.config.level

    // Minimal: only session and error events
    if (level === 'minimal') {
      return (
        type === 'session.start' ||
        type === 'session.end' ||
        type === 'error'
      )
    }

    // Standard: session, turn, tool, and error events
    if (level === 'standard') {
      return (
        type === 'session.start' ||
        type === 'session.end' ||
        type === 'turn.start' ||
        type === 'turn.end' ||
        type === 'tool.start' ||
        type === 'tool.end' ||
        type === 'tool.error' ||
        type === 'error'
      )
    }

    // Verbose: all events
    return true
  }

  /**
   * Emit an event
   */
  emit<T>(event: ObservabilityEvent<T>): void {
    if (!this.shouldCapture(event.type)) {
      return
    }

    // Update metrics
    this.updateMetrics(event)

    // Notify handlers
    this.notifyHandlers(event)

    // Buffer for export
    this.buffer.push(event as ObservabilityEvent)

    // Flush if buffer is full
    if (this.buffer.length >= this.config.bufferSize) {
      void this.flush()
    }
  }

  /**
   * Create and emit an event
   */
  emitEvent<T>(
    type: EventType,
    data: T,
    options: {
      traceId: string
      spanId?: string
      parentSpanId?: string
      metadata?: Record<string, unknown>
    }
  ): ObservabilityEvent<T> {
    const event: ObservabilityEvent<T> = {
      id: generateId(),
      traceId: options.traceId,
      spanId: options.spanId ?? generateId(),
      type,
      timestamp: new Date(),
      data,
    }

    if (options.parentSpanId) {
      event.parentSpanId = options.parentSpanId
    }
    if (options.metadata) {
      event.metadata = options.metadata
    }

    this.emit(event)
    return event
  }

  /**
   * Update metrics based on event
   */
  private updateMetrics(event: ObservabilityEvent): void {
    this.metrics.eventCount++
    this.metrics.eventsByType[event.type] =
      (this.metrics.eventsByType[event.type] ?? 0) + 1
    this.metrics.timeRange.end = event.timestamp
    this.metrics.timeRange.duration =
      event.timestamp.getTime() - this.metrics.timeRange.start.getTime()

    // Update token metrics
    if (event.type === 'token.usage') {
      const data = event.data as TokenUsageData
      this.metrics.tokens.input += data.input
      this.metrics.tokens.output += data.output
      this.metrics.tokens.total += data.total
    }

    // Update tool metrics
    if (event.type === 'tool.end') {
      const data = event.data as { success: boolean; duration: number }
      this.metrics.toolCalls.total++
      if (data.success) {
        this.metrics.toolCalls.successful++
      } else {
        this.metrics.toolCalls.failed++
      }
      // Running average
      const n = this.metrics.toolCalls.total
      this.metrics.toolCalls.averageDuration =
        (this.metrics.toolCalls.averageDuration * (n - 1) + data.duration) / n
    }

    if (event.type === 'tool.error') {
      this.metrics.toolCalls.total++
      this.metrics.toolCalls.failed++
    }

    // Update turn metrics
    if (event.type === 'turn.end') {
      const data = event.data as { duration: number; tokens: TokenUsageData }
      this.metrics.turns.total++
      const n = this.metrics.turns.total
      this.metrics.turns.averageDuration =
        (this.metrics.turns.averageDuration * (n - 1) + data.duration) / n
      this.metrics.turns.averageTokens =
        (this.metrics.turns.averageTokens * (n - 1) + data.tokens.total) / n
    }
  }

  /**
   * Notify all matching handlers
   */
  private notifyHandlers(event: ObservabilityEvent): void {
    // Notify type-specific handlers
    const typeHandlers = this.handlers.get(event.type)
    if (typeHandlers) {
      for (const handler of typeHandlers) {
        try {
          handler(event)
        } catch {
          // Ignore handler errors
        }
      }
    }

    // Notify wildcard handlers
    const wildcardHandlers = this.handlers.get('*')
    if (wildcardHandlers) {
      for (const handler of wildcardHandlers) {
        try {
          handler(event)
        } catch {
          // Ignore handler errors
        }
      }
    }

    // Notify filtered handlers
    for (const { filter, handler } of this.filteredHandlers.values()) {
      if (this.matchesFilter(event, filter)) {
        try {
          handler(event)
        } catch {
          // Ignore handler errors
        }
      }
    }
  }

  /**
   * Check if an event matches a filter
   */
  private matchesFilter(event: ObservabilityEvent, filter: EventFilter): boolean {
    if (filter.types && !filter.types.includes(event.type)) {
      return false
    }
    if (filter.traceId && event.traceId !== filter.traceId) {
      return false
    }
    if (filter.spanId && event.spanId !== filter.spanId) {
      return false
    }
    if (filter.predicate && !filter.predicate(event)) {
      return false
    }
    return true
  }

  /**
   * Subscribe to events of a specific type
   */
  subscribe(type: EventType | '*', handler: EventHandler): Subscription {
    let handlers = this.handlers.get(type)
    if (!handlers) {
      handlers = new Set()
      this.handlers.set(type, handlers)
    }
    handlers.add(handler)

    return {
      unsubscribe: () => {
        handlers!.delete(handler)
      },
    }
  }

  /**
   * Subscribe with a filter
   */
  subscribeWithFilter(filter: EventFilter, handler: EventHandler): Subscription {
    const id = generateId()
    this.filteredHandlers.set(id, { filter, handler })

    return {
      unsubscribe: () => {
        this.filteredHandlers.delete(id)
      },
    }
  }

  /**
   * Get buffered events
   */
  getBuffer(): ObservabilityEvent[] {
    return [...this.buffer]
  }

  /**
   * Get current metrics
   */
  getMetrics(): MetricsSummary {
    return { ...this.metrics }
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = this.createEmptyMetrics()
  }

  /**
   * Flush buffered events to exporters
   */
  async flush(): Promise<void> {
    if (this.buffer.length === 0 || this.config.exporters.length === 0) {
      return
    }

    const events = [...this.buffer]
    this.buffer.length = 0

    await Promise.all(
      this.config.exporters.map((exporter) =>
        exporter.export(events).catch(() => {
          // Ignore export errors
        })
      )
    )
  }

  /**
   * Close the emitter and flush remaining events
   */
  async close(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer)
      this.flushTimer = null
    }

    await this.flush()

    await Promise.all(
      this.config.exporters.map((exporter) =>
        exporter.close().catch(() => {
          // Ignore close errors
        })
      )
    )
  }

  /**
   * Check if observability is enabled
   */
  isEnabled(): boolean {
    return this.config.enabled
  }

  /**
   * Get the current configuration
   */
  getConfig(): ObservabilityConfig {
    return { ...this.config }
  }
}

/**
 * Create an observability emitter
 */
export function createObservabilityEmitter(
  config?: ObservabilityConfig
): ObservabilityEmitter {
  return new ObservabilityEmitter(config)
}

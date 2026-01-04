/**
 * Observability module for AgentKit
 *
 * Provides event-based observability with trace correlation,
 * metrics collection, and flexible export options.
 *
 * @example
 * ```typescript
 * import {
 *   createObservabilityEmitter,
 *   createTraceContext,
 *   createJsonlExporter,
 * } from '@agentkit/core'
 *
 * const exporter = createJsonlExporter({ directory: '.project/logs' })
 * const emitter = createObservabilityEmitter({
 *   level: 'standard',
 *   exporters: [exporter],
 * })
 *
 * const trace = createTraceContext('my-operation')
 *
 * emitter.emitEvent('session.start', {
 *   sessionId: 'session-123',
 *   agentName: 'my-agent',
 * }, { traceId: trace.traceId, spanId: trace.spanId })
 * ```
 */

// Types
export type {
  EventType,
  ObservabilityEvent,
  SessionStartData,
  SessionEndData,
  TurnStartData,
  TurnEndData,
  ToolStartData,
  ToolEndData,
  ToolErrorData,
  TokenUsageData,
  ContextPruneData,
  ContextSummarizeData,
  MemoryCheckpointData,
  MemoryRestoreData,
  ErrorData,
  EventHandler,
  Exporter,
  ObservabilityConfig,
  EventFilter,
  MetricsSummary,
} from './types.js'

export { DEFAULT_OBSERVABILITY_CONFIG } from './types.js'

// Event emitter
export {
  ObservabilityEmitter,
  createObservabilityEmitter,
  type Subscription,
} from './event-emitter.js'

// Trace context
export {
  TraceContext,
  Span,
  createTraceContext,
  createSpan,
} from './trace-context.js'

// Metrics collector
export {
  MetricsCollector,
  createMetricsCollector,
  type Histogram,
  type DetailedMetrics,
} from './metrics-collector.js'

// Exporters
export {
  JsonlExporter,
  createJsonlExporter,
  type JsonlExporterConfig,
} from './exporters/jsonl-exporter.js'

/**
 * Observability system types for AgentKit
 *
 * Provides structured event tracking for agent operations including
 * sessions, turns, tool calls, token usage, and context management.
 */

/**
 * Event types emitted by the observability system
 */
export type EventType =
  | 'session.start'
  | 'session.end'
  | 'turn.start'
  | 'turn.end'
  | 'tool.start'
  | 'tool.end'
  | 'tool.error'
  | 'token.usage'
  | 'context.prune'
  | 'context.summarize'
  | 'memory.checkpoint'
  | 'memory.restore'
  | 'error'

/**
 * Base observability event
 */
export interface ObservabilityEvent<T = unknown> {
  /**
   * Unique event ID
   */
  id: string

  /**
   * Trace ID for correlating related events
   */
  traceId: string

  /**
   * Span ID for this specific operation
   */
  spanId: string

  /**
   * Parent span ID for nested operations
   */
  parentSpanId?: string

  /**
   * Event type
   */
  type: EventType

  /**
   * Event timestamp
   */
  timestamp: Date

  /**
   * Event-specific data
   */
  data: T

  /**
   * Optional metadata
   */
  metadata?: Record<string, unknown>
}

/**
 * Session start event data
 */
export interface SessionStartData {
  sessionId: string
  agentName: string
  adapter?: string
  config?: Record<string, unknown>
}

/**
 * Session end event data
 */
export interface SessionEndData {
  sessionId: string
  duration: number
  totalTokens: TokenUsageData
  totalToolCalls: number
  exitReason: 'completed' | 'aborted' | 'error' | 'max_iterations'
}

/**
 * Turn start event data
 */
export interface TurnStartData {
  turnNumber: number
  messageCount: number
  contextTokens: number
}

/**
 * Turn end event data
 */
export interface TurnEndData {
  turnNumber: number
  duration: number
  tokens: TokenUsageData
  hasToolCalls: boolean
  stopReason?: string
}

/**
 * Tool start event data
 */
export interface ToolStartData {
  toolCallId: string
  toolName: string
  input: unknown
}

/**
 * Tool end event data
 */
export interface ToolEndData {
  toolCallId: string
  toolName: string
  output: unknown
  duration: number
  success: boolean
}

/**
 * Tool error event data
 */
export interface ToolErrorData {
  toolCallId: string
  toolName: string
  error: string
  stack?: string
  duration: number
}

/**
 * Token usage event data
 */
export interface TokenUsageData {
  input: number
  output: number
  total: number
}

/**
 * Context prune event data
 */
export interface ContextPruneData {
  messagesPruned: number
  tokensFreed: number
  strategy: 'sliding' | 'summarize' | 'smart'
  beforeTokens: number
  afterTokens: number
}

/**
 * Context summarize event data
 */
export interface ContextSummarizeData {
  messagesCount: number
  originalTokens: number
  summaryTokens: number
  compressionRatio: number
}

/**
 * Memory checkpoint event data
 */
export interface MemoryCheckpointData {
  checkpointId: string
  sessionId: string
  messageCount: number
  memoryItemCount: number
}

/**
 * Memory restore event data
 */
export interface MemoryRestoreData {
  checkpointId: string
  sessionId: string
  success: boolean
}

/**
 * Error event data
 */
export interface ErrorData {
  message: string
  code?: string
  stack?: string
  context?: Record<string, unknown>
}

/**
 * Event handler function type
 */
export type EventHandler<T = unknown> = (event: ObservabilityEvent<T>) => void

/**
 * Exporter interface for persisting events
 */
export interface Exporter {
  /**
   * Exporter name
   */
  readonly name: string

  /**
   * Export a batch of events
   */
  export(events: ObservabilityEvent[]): Promise<void>

  /**
   * Flush any buffered events
   */
  flush(): Promise<void>

  /**
   * Close the exporter
   */
  close(): Promise<void>
}

/**
 * Observability configuration
 */
export interface ObservabilityConfig {
  /**
   * Whether observability is enabled
   * @default true
   */
  enabled?: boolean

  /**
   * Level of detail for event capture
   * - minimal: session and error events only
   * - standard: session, turn, tool, and error events
   * - verbose: all events including token usage and context changes
   * @default 'standard'
   */
  level?: 'minimal' | 'standard' | 'verbose'

  /**
   * Exporters for persisting events
   */
  exporters?: Exporter[]

  /**
   * Enable real-time event streaming
   * @default false
   */
  realtime?: boolean

  /**
   * Buffer size for batched exports
   * @default 100
   */
  bufferSize?: number

  /**
   * Flush interval in milliseconds
   * @default 5000
   */
  flushInterval?: number
}

/**
 * Default observability configuration
 */
export const DEFAULT_OBSERVABILITY_CONFIG: Required<Omit<ObservabilityConfig, 'exporters'>> & {
  exporters: Exporter[]
} = {
  enabled: true,
  level: 'standard',
  exporters: [],
  realtime: false,
  bufferSize: 100,
  flushInterval: 5000,
}

/**
 * Event filter for subscriptions
 */
export interface EventFilter {
  /**
   * Filter by event types
   */
  types?: EventType[]

  /**
   * Filter by trace ID
   */
  traceId?: string

  /**
   * Filter by span ID
   */
  spanId?: string

  /**
   * Custom filter function
   */
  predicate?: (event: ObservabilityEvent) => boolean
}

/**
 * Metrics summary for a session or time period
 */
export interface MetricsSummary {
  /**
   * Total events captured
   */
  eventCount: number

  /**
   * Events by type
   */
  eventsByType: Record<EventType, number>

  /**
   * Total token usage
   */
  tokens: TokenUsageData

  /**
   * Total tool calls
   */
  toolCalls: {
    total: number
    successful: number
    failed: number
    averageDuration: number
  }

  /**
   * Turn statistics
   */
  turns: {
    total: number
    averageDuration: number
    averageTokens: number
  }

  /**
   * Time range
   */
  timeRange: {
    start: Date
    end: Date
    duration: number
  }
}

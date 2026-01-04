/**
 * Trace context for distributed tracing in AgentKit
 *
 * Provides trace and span management for correlating events
 * across agent operations, sub-agents, and tool calls.
 */

/**
 * Generate a unique ID
 */
function generateId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `${timestamp}-${random}`
}

/**
 * Options for creating a TraceContext
 */
interface TraceContextOptions {
  traceId?: string
  spanId?: string
  parentSpanId?: string
  name?: string
  metadata?: Record<string, unknown>
}

/**
 * Trace context for correlating events
 */
export class TraceContext {
  /**
   * Unique trace ID for the entire operation
   */
  readonly traceId: string

  /**
   * Unique span ID for this specific context
   */
  readonly spanId: string

  /**
   * Parent span ID if this is a child context
   */
  readonly parentSpanId?: string

  /**
   * Name of the operation this context represents
   */
  readonly name?: string

  /**
   * Start time of this context
   */
  readonly startTime: Date

  /**
   * Metadata associated with this context
   */
  private metadata: Record<string, unknown> = {}

  /**
   * Child contexts created from this context
   */
  private children: TraceContext[] = []

  constructor(options?: TraceContextOptions) {
    this.traceId = options?.traceId ?? generateId()
    this.spanId = options?.spanId ?? generateId()
    if (options?.parentSpanId) {
      this.parentSpanId = options.parentSpanId
    }
    if (options?.name) {
      this.name = options.name
    }
    this.startTime = new Date()
    if (options?.metadata) {
      this.metadata = { ...options.metadata }
    }
  }

  /**
   * Create a child context for nested operations
   */
  createChild(name?: string, metadata?: Record<string, unknown>): TraceContext {
    const options: TraceContextOptions = {
      traceId: this.traceId,
      parentSpanId: this.spanId,
    }
    if (name) {
      options.name = name
    }
    if (metadata) {
      options.metadata = metadata
    }
    const child = new TraceContext(options)
    this.children.push(child)
    return child
  }

  /**
   * Create a sibling context (same parent)
   */
  createSibling(name?: string, metadata?: Record<string, unknown>): TraceContext {
    const options: TraceContextOptions = {
      traceId: this.traceId,
    }
    if (this.parentSpanId) {
      options.parentSpanId = this.parentSpanId
    }
    if (name) {
      options.name = name
    }
    if (metadata) {
      options.metadata = metadata
    }
    return new TraceContext(options)
  }

  /**
   * Set metadata on this context
   */
  setMetadata(key: string, value: unknown): void {
    this.metadata[key] = value
  }

  /**
   * Get metadata from this context
   */
  getMetadata(key: string): unknown {
    return this.metadata[key]
  }

  /**
   * Get all metadata
   */
  getAllMetadata(): Record<string, unknown> {
    return { ...this.metadata }
  }

  /**
   * Get elapsed time in milliseconds
   */
  getElapsedMs(): number {
    return Date.now() - this.startTime.getTime()
  }

  /**
   * Get child contexts
   */
  getChildren(): TraceContext[] {
    return [...this.children]
  }

  /**
   * Convert to a serializable object
   */
  toJSON(): {
    traceId: string
    spanId: string
    parentSpanId?: string
    name?: string
    startTime: string
    metadata: Record<string, unknown>
  } {
    const result: {
      traceId: string
      spanId: string
      parentSpanId?: string
      name?: string
      startTime: string
      metadata: Record<string, unknown>
    } = {
      traceId: this.traceId,
      spanId: this.spanId,
      startTime: this.startTime.toISOString(),
      metadata: this.metadata,
    }
    if (this.parentSpanId) {
      result.parentSpanId = this.parentSpanId
    }
    if (this.name) {
      result.name = this.name
    }
    return result
  }

  /**
   * Create a new root context (new trace)
   */
  static create(name?: string, metadata?: Record<string, unknown>): TraceContext {
    const options: TraceContextOptions = {}
    if (name) {
      options.name = name
    }
    if (metadata) {
      options.metadata = metadata
    }
    return new TraceContext(options)
  }

  /**
   * Create a context from a parent
   */
  static fromParent(parent?: TraceContext, name?: string): TraceContext {
    if (!parent) {
      return TraceContext.create(name)
    }
    return parent.createChild(name)
  }

  /**
   * Create a context from serialized data
   */
  static fromJSON(data: {
    traceId: string
    spanId: string
    parentSpanId?: string
    name?: string
    metadata?: Record<string, unknown>
  }): TraceContext {
    const options: TraceContextOptions = {
      traceId: data.traceId,
      spanId: data.spanId,
    }
    if (data.parentSpanId) {
      options.parentSpanId = data.parentSpanId
    }
    if (data.name) {
      options.name = data.name
    }
    if (data.metadata) {
      options.metadata = data.metadata
    }
    return new TraceContext(options)
  }
}

/**
 * Span represents a single operation within a trace
 */
export class Span {
  readonly context: TraceContext
  private endTime?: Date
  private status: 'running' | 'completed' | 'error' = 'running'
  private error?: Error

  constructor(context: TraceContext) {
    this.context = context
  }

  /**
   * End the span successfully
   */
  end(): void {
    if (this.status !== 'running') {
      return
    }
    this.endTime = new Date()
    this.status = 'completed'
  }

  /**
   * End the span with an error
   */
  endWithError(error: Error): void {
    if (this.status !== 'running') {
      return
    }
    this.endTime = new Date()
    this.status = 'error'
    this.error = error
  }

  /**
   * Get the duration in milliseconds
   */
  getDuration(): number {
    const end = this.endTime ?? new Date()
    return end.getTime() - this.context.startTime.getTime()
  }

  /**
   * Get the span status
   */
  getStatus(): 'running' | 'completed' | 'error' {
    return this.status
  }

  /**
   * Get the error if any
   */
  getError(): Error | undefined {
    return this.error
  }

  /**
   * Check if the span is still running
   */
  isRunning(): boolean {
    return this.status === 'running'
  }

  /**
   * Create a child span
   */
  createChild(name: string): Span {
    const childContext = this.context.createChild(name)
    return new Span(childContext)
  }

  /**
   * Convert to a serializable object
   */
  toJSON(): {
    context: ReturnType<TraceContext['toJSON']>
    endTime?: string
    status: string
    duration: number
    error?: { message: string; stack?: string }
  } {
    const result: {
      context: ReturnType<TraceContext['toJSON']>
      endTime?: string
      status: string
      duration: number
      error?: { message: string; stack?: string }
    } = {
      context: this.context.toJSON(),
      status: this.status,
      duration: this.getDuration(),
    }
    if (this.endTime) {
      result.endTime = this.endTime.toISOString()
    }
    if (this.error) {
      const errorObj: { message: string; stack?: string } = {
        message: this.error.message,
      }
      if (this.error.stack) {
        errorObj.stack = this.error.stack
      }
      result.error = errorObj
    }
    return result
  }
}

/**
 * Create a new trace context
 */
export function createTraceContext(
  name?: string,
  metadata?: Record<string, unknown>
): TraceContext {
  return TraceContext.create(name, metadata)
}

/**
 * Create a new span
 */
export function createSpan(
  context: TraceContext,
  name?: string
): Span {
  const spanContext = name ? context.createChild(name) : context
  return new Span(spanContext)
}

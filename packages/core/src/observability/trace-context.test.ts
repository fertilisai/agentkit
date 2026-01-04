import { describe, it, expect } from 'vitest'
import {
  TraceContext,
  Span,
  createTraceContext,
  createSpan,
} from './trace-context.js'

describe('TraceContext', () => {
  describe('constructor', () => {
    it('should generate unique IDs by default', () => {
      const ctx1 = new TraceContext()
      const ctx2 = new TraceContext()

      expect(ctx1.traceId).toBeDefined()
      expect(ctx1.spanId).toBeDefined()
      expect(ctx1.traceId).not.toBe(ctx2.traceId)
      expect(ctx1.spanId).not.toBe(ctx2.spanId)
    })

    it('should use provided IDs', () => {
      const ctx = new TraceContext({
        traceId: 'trace-1',
        spanId: 'span-1',
      })

      expect(ctx.traceId).toBe('trace-1')
      expect(ctx.spanId).toBe('span-1')
    })

    it('should set optional properties when provided', () => {
      const ctx = new TraceContext({
        parentSpanId: 'parent-1',
        name: 'test-operation',
        metadata: { key: 'value' },
      })

      expect(ctx.parentSpanId).toBe('parent-1')
      expect(ctx.name).toBe('test-operation')
      expect(ctx.getMetadata('key')).toBe('value')
    })

    it('should not have optional properties when not provided', () => {
      const ctx = new TraceContext()

      expect(ctx.parentSpanId).toBeUndefined()
      expect(ctx.name).toBeUndefined()
    })
  })

  describe('createChild', () => {
    it('should create child with same traceId', () => {
      const parent = new TraceContext({ traceId: 'trace-1' })
      const child = parent.createChild()

      expect(child.traceId).toBe('trace-1')
      expect(child.parentSpanId).toBe(parent.spanId)
      expect(child.spanId).not.toBe(parent.spanId)
    })

    it('should set child name when provided', () => {
      const parent = new TraceContext()
      const child = parent.createChild('child-op')

      expect(child.name).toBe('child-op')
    })

    it('should track children', () => {
      const parent = new TraceContext()
      parent.createChild('child1')
      parent.createChild('child2')

      const children = parent.getChildren()
      expect(children).toHaveLength(2)
    })
  })

  describe('createSibling', () => {
    it('should create sibling with same traceId and parentSpanId', () => {
      const parent = new TraceContext({ traceId: 'trace-1', spanId: 'parent-1' })
      const child = parent.createChild()
      const sibling = child.createSibling('sibling-op')

      expect(sibling.traceId).toBe('trace-1')
      expect(sibling.parentSpanId).toBe('parent-1')
      expect(sibling.spanId).not.toBe(child.spanId)
    })
  })

  describe('metadata', () => {
    it('should set and get metadata', () => {
      const ctx = new TraceContext()
      ctx.setMetadata('key1', 'value1')
      ctx.setMetadata('key2', { nested: true })

      expect(ctx.getMetadata('key1')).toBe('value1')
      expect(ctx.getMetadata('key2')).toEqual({ nested: true })
    })

    it('should return all metadata', () => {
      const ctx = new TraceContext()
      ctx.setMetadata('key1', 'value1')
      ctx.setMetadata('key2', 'value2')

      const all = ctx.getAllMetadata()
      expect(all).toEqual({ key1: 'value1', key2: 'value2' })
    })

    it('should return copy of metadata', () => {
      const ctx = new TraceContext()
      ctx.setMetadata('key1', 'value1')

      const all = ctx.getAllMetadata()
      all.key1 = 'modified'

      expect(ctx.getMetadata('key1')).toBe('value1')
    })
  })

  describe('timing', () => {
    it('should track start time', () => {
      const before = new Date()
      const ctx = new TraceContext()
      const after = new Date()

      expect(ctx.startTime.getTime()).toBeGreaterThanOrEqual(before.getTime())
      expect(ctx.startTime.getTime()).toBeLessThanOrEqual(after.getTime())
    })

    it('should calculate elapsed time', async () => {
      const ctx = new TraceContext()
      await new Promise((r) => setTimeout(r, 10))

      expect(ctx.getElapsedMs()).toBeGreaterThanOrEqual(10)
    })
  })

  describe('toJSON', () => {
    it('should serialize required fields', () => {
      const ctx = new TraceContext({
        traceId: 'trace-1',
        spanId: 'span-1',
      })

      const json = ctx.toJSON()
      expect(json.traceId).toBe('trace-1')
      expect(json.spanId).toBe('span-1')
      expect(json.startTime).toBeDefined()
      expect(json.metadata).toEqual({})
    })

    it('should include optional fields when present', () => {
      const ctx = new TraceContext({
        traceId: 'trace-1',
        spanId: 'span-1',
        parentSpanId: 'parent-1',
        name: 'test',
      })

      const json = ctx.toJSON()
      expect(json.parentSpanId).toBe('parent-1')
      expect(json.name).toBe('test')
    })

    it('should not include optional fields when absent', () => {
      const ctx = new TraceContext()

      const json = ctx.toJSON()
      expect('parentSpanId' in json).toBe(false)
      expect('name' in json).toBe(false)
    })
  })

  describe('static methods', () => {
    it('create should create root context', () => {
      const ctx = TraceContext.create('root-op')

      expect(ctx.name).toBe('root-op')
      expect(ctx.parentSpanId).toBeUndefined()
    })

    it('fromParent should create child when parent provided', () => {
      const parent = TraceContext.create()
      const child = TraceContext.fromParent(parent, 'child-op')

      expect(child.traceId).toBe(parent.traceId)
      expect(child.parentSpanId).toBe(parent.spanId)
    })

    it('fromParent should create root when no parent', () => {
      const ctx = TraceContext.fromParent(undefined, 'root-op')

      expect(ctx.parentSpanId).toBeUndefined()
      expect(ctx.name).toBe('root-op')
    })

    it('fromJSON should reconstruct context', () => {
      const original = new TraceContext({
        traceId: 'trace-1',
        spanId: 'span-1',
        parentSpanId: 'parent-1',
        name: 'test',
        metadata: { key: 'value' },
      })

      const json = original.toJSON()
      const reconstructed = TraceContext.fromJSON({
        ...json,
        metadata: original.getAllMetadata(),
      })

      expect(reconstructed.traceId).toBe(original.traceId)
      expect(reconstructed.spanId).toBe(original.spanId)
      expect(reconstructed.parentSpanId).toBe(original.parentSpanId)
      expect(reconstructed.name).toBe(original.name)
    })
  })
})

describe('Span', () => {
  describe('lifecycle', () => {
    it('should start in running status', () => {
      const ctx = new TraceContext()
      const span = new Span(ctx)

      expect(span.getStatus()).toBe('running')
      expect(span.isRunning()).toBe(true)
    })

    it('should end successfully', () => {
      const ctx = new TraceContext()
      const span = new Span(ctx)

      span.end()

      expect(span.getStatus()).toBe('completed')
      expect(span.isRunning()).toBe(false)
    })

    it('should end with error', () => {
      const ctx = new TraceContext()
      const span = new Span(ctx)
      const error = new Error('test error')

      span.endWithError(error)

      expect(span.getStatus()).toBe('error')
      expect(span.getError()).toBe(error)
    })

    it('should not end twice', () => {
      const ctx = new TraceContext()
      const span = new Span(ctx)

      span.end()
      span.endWithError(new Error('test'))

      expect(span.getStatus()).toBe('completed')
      expect(span.getError()).toBeUndefined()
    })
  })

  describe('duration', () => {
    it('should calculate duration after end', async () => {
      const ctx = new TraceContext()
      const span = new Span(ctx)

      await new Promise((r) => setTimeout(r, 10))
      span.end()

      expect(span.getDuration()).toBeGreaterThanOrEqual(10)
    })

    it('should calculate running duration', async () => {
      const ctx = new TraceContext()
      const span = new Span(ctx)

      await new Promise((r) => setTimeout(r, 10))

      expect(span.getDuration()).toBeGreaterThanOrEqual(10)
    })
  })

  describe('createChild', () => {
    it('should create child span', () => {
      const ctx = new TraceContext({ traceId: 'trace-1' })
      const parentSpan = new Span(ctx)
      const childSpan = parentSpan.createChild('child-op')

      expect(childSpan.context.traceId).toBe('trace-1')
      expect(childSpan.context.parentSpanId).toBe(ctx.spanId)
    })
  })

  describe('toJSON', () => {
    it('should serialize span', () => {
      const ctx = new TraceContext()
      const span = new Span(ctx)
      span.end()

      const json = span.toJSON()
      expect(json.context).toBeDefined()
      expect(json.status).toBe('completed')
      expect(json.duration).toBeGreaterThanOrEqual(0)
      expect(json.endTime).toBeDefined()
    })

    it('should include error when present', () => {
      const ctx = new TraceContext()
      const span = new Span(ctx)
      span.endWithError(new Error('test error'))

      const json = span.toJSON()
      expect(json.error).toBeDefined()
      expect(json.error?.message).toBe('test error')
    })
  })
})

describe('createTraceContext', () => {
  it('should create context with name', () => {
    const ctx = createTraceContext('test-op')
    expect(ctx.name).toBe('test-op')
  })
})

describe('createSpan', () => {
  it('should create span from context', () => {
    const ctx = createTraceContext()
    const span = createSpan(ctx)
    expect(span.context).toBe(ctx)
  })

  it('should create child span when name provided', () => {
    const ctx = createTraceContext()
    const span = createSpan(ctx, 'child-op')
    expect(span.context.name).toBe('child-op')
    expect(span.context.parentSpanId).toBe(ctx.spanId)
  })
})

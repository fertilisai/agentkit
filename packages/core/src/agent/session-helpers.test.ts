import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  resolveRunOptions,
  executeToolCall,
  emitTurnEndEvent,
  emitTurnStartEvent,
  emitSessionStartEvent,
} from './session-helpers.js'
import type { ToolExecutionContext } from './session-helpers.js'
import type { Toolkit, Tool } from '../tools/types.js'
import type { ObservabilityEmitter, TraceContext } from '../observability/index.js'
import type { MemoryManager } from '../memory/types.js'

// Mock factories
function createMockTrace(): TraceContext {
  return {
    traceId: 'trace-123',
    spanId: 'span-123',
    createChild: vi.fn().mockReturnValue({
      traceId: 'trace-123',
      spanId: 'child-span-123',
      createChild: vi.fn(),
    }),
  } as unknown as TraceContext
}

function createMockObservability(): ObservabilityEmitter {
  return {
    emitEvent: vi.fn(),
  } as unknown as ObservabilityEmitter
}

function createMockToolkit(tools: Record<string, Tool>): Toolkit {
  return {
    getTool: vi.fn((name: string) => tools[name]),
    tools: Object.values(tools),
  } as unknown as Toolkit
}

function createMockTool(name: string, result: unknown): Tool {
  return {
    name,
    execute: vi.fn().mockResolvedValue(result),
  } as unknown as Tool
}

function createMockMemory(): MemoryManager {
  return {
    remember: vi.fn(),
    checkpoints: null,
  } as unknown as MemoryManager
}

describe('resolveRunOptions', () => {
  it('resolves string task to options', () => {
    const result = resolveRunOptions('Do something', 20)

    expect(result).toEqual({
      task: 'Do something',
      initialMessages: [],
      additionalPrompts: [],
      maxIterations: 20,
      abortSignal: undefined,
      onToolCall: undefined,
      onToolResult: undefined,
    })
  })

  it('resolves full options object', () => {
    const abortController = new AbortController()
    const onToolCall = vi.fn()
    const onToolResult = vi.fn()

    const result = resolveRunOptions({
      task: 'Do something',
      messages: [{ role: 'user', content: 'prior' }] as never,
      systemPrompts: ['system'],
      maxIterations: 10,
      abortSignal: abortController.signal,
      onToolCall,
      onToolResult,
    }, 20)

    expect(result.task).toBe('Do something')
    expect(result.initialMessages).toHaveLength(1)
    expect(result.additionalPrompts).toEqual(['system'])
    expect(result.maxIterations).toBe(10)
    expect(result.abortSignal).toBe(abortController.signal)
    expect(result.onToolCall).toBe(onToolCall)
    expect(result.onToolResult).toBe(onToolResult)
  })

  it('uses default maxIterations when not provided', () => {
    const result = resolveRunOptions({ task: 'test' }, 50)
    expect(result.maxIterations).toBe(50)
  })
})

describe('executeToolCall', () => {
  let ctx: ToolExecutionContext

  beforeEach(() => {
    ctx = {
      toolkit: createMockToolkit({
        'test-tool': createMockTool('test-tool', { success: true }),
      }),
      trace: createMockTrace(),
      turnTrace: createMockTrace(),
      observability: createMockObservability(),
      memory: null,
      onToolCall: vi.fn(),
      onToolResult: vi.fn(),
    }
  })

  it('executes tool successfully', async () => {
    const tc = { id: 'tc-1', name: 'test-tool', arguments: '{"key": "value"}' }
    const result = await executeToolCall(tc, ctx)

    expect(result.result).toEqual({ success: true })
    expect(result.error).toBeUndefined()
    expect(result.duration).toBeGreaterThanOrEqual(0)
  })

  it('emits tool.start event', async () => {
    const tc = { id: 'tc-1', name: 'test-tool', arguments: '{}' }
    await executeToolCall(tc, ctx)

    expect(ctx.observability.emitEvent).toHaveBeenCalledWith(
      'tool.start',
      expect.objectContaining({
        toolCallId: 'tc-1',
        toolName: 'test-tool',
      }),
      expect.any(Object)
    )
  })

  it('emits tool.end event on success', async () => {
    const tc = { id: 'tc-1', name: 'test-tool', arguments: '{}' }
    await executeToolCall(tc, ctx)

    expect(ctx.observability.emitEvent).toHaveBeenCalledWith(
      'tool.end',
      expect.objectContaining({
        toolCallId: 'tc-1',
        toolName: 'test-tool',
        success: true,
      }),
      expect.any(Object)
    )
  })

  it('returns error for unknown tool', async () => {
    const tc = { id: 'tc-1', name: 'unknown-tool', arguments: '{}' }
    const result = await executeToolCall(tc, ctx)

    expect(result.error).toBeDefined()
    expect(result.error?.message).toContain('Unknown tool')
    expect(result.result).toEqual({ error: expect.stringContaining('Unknown tool') })
  })

  it('emits tool.error event on failure', async () => {
    const tc = { id: 'tc-1', name: 'unknown-tool', arguments: '{}' }
    await executeToolCall(tc, ctx)

    expect(ctx.observability.emitEvent).toHaveBeenCalledWith(
      'tool.error',
      expect.objectContaining({
        toolCallId: 'tc-1',
        toolName: 'unknown-tool',
        error: expect.stringContaining('Unknown tool'),
      }),
      expect.any(Object)
    )
  })

  it('calls onToolCall and onToolResult callbacks', async () => {
    const tc = { id: 'tc-1', name: 'test-tool', arguments: '{"data": 123}' }
    await executeToolCall(tc, ctx)

    expect(ctx.onToolCall).toHaveBeenCalledWith('test-tool', '{"data": 123}')
    expect(ctx.onToolResult).toHaveBeenCalledWith('test-tool', { success: true })
  })

  it('tracks tool call in memory when configured', async () => {
    ctx.memory = createMockMemory()
    const tc = { id: 'tc-1', name: 'test-tool', arguments: '{}' }
    await executeToolCall(tc, ctx)

    expect(ctx.memory.remember).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'context',
        content: 'Tool call: test-tool',
      })
    )
  })

  it('handles invalid JSON arguments', async () => {
    const tc = { id: 'tc-1', name: 'test-tool', arguments: 'not json' }
    const result = await executeToolCall(tc, ctx)

    expect(result.error).toBeDefined()
    expect(result.error?.message).toContain('Failed to parse tool arguments')
  })
})

describe('emitTurnEndEvent', () => {
  it('emits turn.end event with tool_use reason', () => {
    const observability = createMockObservability()
    const trace = createMockTrace()
    const turnTrace = createMockTrace()
    const tokens = { input: 100, output: 50, total: 150 }

    emitTurnEndEvent(observability, trace, turnTrace, 1, 1000, tokens, true)

    expect(observability.emitEvent).toHaveBeenCalledWith(
      'turn.end',
      expect.objectContaining({
        turnNumber: 1,
        duration: 1000,
        tokens,
        hasToolCalls: true,
        stopReason: 'tool_use',
      }),
      expect.any(Object)
    )
  })

  it('emits turn.end event with end_turn reason', () => {
    const observability = createMockObservability()
    const trace = createMockTrace()
    const turnTrace = createMockTrace()
    const tokens = { input: 100, output: 50, total: 150 }

    emitTurnEndEvent(observability, trace, turnTrace, 2, 500, tokens, false)

    expect(observability.emitEvent).toHaveBeenCalledWith(
      'turn.end',
      expect.objectContaining({
        stopReason: 'end_turn',
        hasToolCalls: false,
      }),
      expect.any(Object)
    )
  })
})

describe('emitTurnStartEvent', () => {
  it('emits turn.start event', () => {
    const observability = createMockObservability()
    const trace = createMockTrace()
    const turnTrace = createMockTrace()

    emitTurnStartEvent(observability, trace, turnTrace, 1, 5, 1000)

    expect(observability.emitEvent).toHaveBeenCalledWith(
      'turn.start',
      expect.objectContaining({
        turnNumber: 1,
        messageCount: 5,
        contextTokens: 1000,
      }),
      expect.any(Object)
    )
  })
})

describe('emitSessionStartEvent', () => {
  it('emits session.start event', () => {
    const observability = createMockObservability()
    const trace = createMockTrace()

    emitSessionStartEvent(observability, trace, 'test-agent', 'anthropic', 20)

    expect(observability.emitEvent).toHaveBeenCalledWith(
      'session.start',
      expect.objectContaining({
        sessionId: 'trace-123',
        agentName: 'test-agent',
        adapter: 'anthropic',
        config: { maxIterations: 20 },
      }),
      expect.any(Object)
    )
  })
})

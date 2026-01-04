/**
 * Session helper utilities for AgentRuntime.
 * Extracted from run() and stream() methods to reduce duplication.
 */

import type { RunOptions } from './types.js'
import type { Toolkit, Tool } from '../tools/types.js'
import type { TokenUsage } from '../streaming/types.js'
import type { MemoryManager } from '../memory/types.js'
import type { ContextManager } from '../context/index.js'
import type {
  ObservabilityEmitter,
  TraceContext,
} from '../observability/index.js'
import type {
  SessionStartData,
  SessionEndData,
  TurnStartData,
  TurnEndData,
  ToolStartData,
  ToolEndData,
  ToolErrorData,
  MemoryCheckpointData,
} from '../observability/types.js'
import { parseToolArguments, ToolArgumentParseError } from '../utils/json.js'
import { safeExecuteTool } from '../utils/safe-execute.js'
import type { ToolResult } from '../tools/result.js'

/**
 * Parsed and resolved run options with defaults applied
 */
export interface ResolvedRunOptions {
  task: string
  initialMessages: RunOptions['messages']
  additionalPrompts: string[]
  maxIterations: number
  abortSignal?: AbortSignal
  onToolCall?: RunOptions['onToolCall']
  onToolResult?: RunOptions['onToolResult']
}

/**
 * Parse taskOrOptions into resolved options with defaults
 */
export function resolveRunOptions(
  taskOrOptions: string | RunOptions,
  defaultMaxIterations: number
): ResolvedRunOptions {
  const options = typeof taskOrOptions === 'string'
    ? { task: taskOrOptions }
    : taskOrOptions

  return {
    task: options.task,
    initialMessages: options.messages ?? [],
    additionalPrompts: options.systemPrompts ?? [],
    maxIterations: options.maxIterations ?? defaultMaxIterations,
    abortSignal: options.abortSignal,
    onToolCall: options.onToolCall,
    onToolResult: options.onToolResult,
  }
}

/**
 * Tool execution context for the executeToolCall helper
 */
export interface ToolExecutionContext {
  toolkit: Toolkit
  trace: TraceContext
  turnTrace: TraceContext
  observability: ObservabilityEmitter
  memory: MemoryManager | null
  onToolCall?: (name: string, input: string) => void
  onToolResult?: (name: string, result: unknown) => void
}

/**
 * Result of executing a tool call
 */
export interface ToolExecutionResult {
  result: unknown
  error?: Error
  duration: number
}

/**
 * Execute a single tool call with observability events and memory tracking.
 * Returns the result and any error that occurred.
 */
export async function executeToolCall(
  tc: { id: string; name: string; arguments: string },
  ctx: ToolExecutionContext
): Promise<ToolExecutionResult> {
  const toolTrace = ctx.turnTrace.createChild(`tool-${tc.name}`)

  // Emit tool start event
  ctx.observability.emitEvent<ToolStartData>(
    'tool.start',
    {
      toolCallId: tc.id,
      toolName: tc.name,
      input: tc.arguments,
    },
    { traceId: ctx.trace.traceId, spanId: toolTrace.spanId, parentSpanId: ctx.turnTrace.spanId }
  )

  ctx.onToolCall?.(tc.name, tc.arguments)

  // Execute tool safely with timing
  const toolResult = await safeExecuteTool(async () => {
    const tool = ctx.toolkit.getTool(tc.name)
    if (!tool) {
      throw new Error(`Unknown tool: ${tc.name}`)
    }

    const input = parseToolArguments(tc.arguments)
    return tool.execute(input)
  })

  // Prepare result
  let result: unknown
  let error: Error | undefined

  if (toolResult.success) {
    result = toolResult.output
  } else {
    error = new Error(toolResult.error)
    if (toolResult.stack) {
      error.stack = toolResult.stack
    }
    result = { error: toolResult.error }
  }

  // Emit tool end/error event
  if (error) {
    const toolErrorData: ToolErrorData = {
      toolCallId: tc.id,
      toolName: tc.name,
      error: error.message,
      duration: toolResult.duration,
    }
    if (error.stack) {
      toolErrorData.stack = error.stack
    }
    ctx.observability.emitEvent<ToolErrorData>(
      'tool.error',
      toolErrorData,
      { traceId: ctx.trace.traceId, spanId: toolTrace.spanId, parentSpanId: ctx.turnTrace.spanId }
    )
  } else {
    ctx.observability.emitEvent<ToolEndData>(
      'tool.end',
      {
        toolCallId: tc.id,
        toolName: tc.name,
        output: result,
        duration: toolResult.duration,
        success: true,
      },
      { traceId: ctx.trace.traceId, spanId: toolTrace.spanId, parentSpanId: ctx.turnTrace.spanId }
    )
  }

  // Track in memory if configured
  if (ctx.memory) {
    ctx.memory.remember({
      type: 'context',
      content: `Tool call: ${tc.name}`,
      source: 'system',
      metadata: {
        toolCallId: tc.id,
        toolName: tc.name,
        input: tc.arguments,
        output: result,
        duration: toolResult.duration,
        timestamp: new Date().toISOString(),
      },
    })
  }

  ctx.onToolResult?.(tc.name, result)

  return {
    result,
    error,
    duration: toolResult.duration,
  }
}

/**
 * Emit a turn end event
 */
export function emitTurnEndEvent(
  observability: ObservabilityEmitter,
  trace: TraceContext,
  turnTrace: TraceContext,
  turnNumber: number,
  duration: number,
  tokens: TokenUsage,
  hasToolCalls: boolean
): void {
  observability.emitEvent<TurnEndData>(
    'turn.end',
    {
      turnNumber,
      duration,
      tokens,
      hasToolCalls,
      stopReason: hasToolCalls ? 'tool_use' : 'end_turn',
    },
    { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
  )
}

/**
 * Emit a turn start event
 */
export function emitTurnStartEvent(
  observability: ObservabilityEmitter,
  trace: TraceContext,
  turnTrace: TraceContext,
  turnNumber: number,
  messageCount: number,
  contextTokens: number
): void {
  observability.emitEvent<TurnStartData>(
    'turn.start',
    {
      turnNumber,
      messageCount,
      contextTokens,
    },
    { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
  )
}

/**
 * Session finalization context
 */
export interface SessionFinalizationContext {
  observability: ObservabilityEmitter
  trace: TraceContext
  sessionStartTime: number
  totalTokens: TokenUsage
  totalToolCalls: number
  exitReason: 'completed' | 'aborted' | 'error' | 'max_iterations'
  memory: MemoryManager | null
  contextManager: ContextManager
  agentName: string
  iterations: number
  toolCalls: Array<{ id: string; name: string; input: unknown; output: unknown; duration: number }>
  maxTokens: number
}

/**
 * Finalize a session - emit end event and create checkpoint if configured.
 * This is a best-effort operation for checkpoints.
 */
export async function finalizeSession(ctx: SessionFinalizationContext): Promise<void> {
  const sessionDuration = Date.now() - ctx.sessionStartTime

  // Emit session end event
  ctx.observability.emitEvent<SessionEndData>(
    'session.end',
    {
      sessionId: ctx.trace.traceId,
      duration: sessionDuration,
      totalTokens: ctx.totalTokens,
      totalToolCalls: ctx.totalToolCalls,
      exitReason: ctx.exitReason,
    },
    { traceId: ctx.trace.traceId, spanId: ctx.trace.spanId }
  )

  // Create checkpoint if memory and checkpoints are configured
  if (ctx.memory?.checkpoints) {
    try {
      const checkpoint = await ctx.memory.checkpoint({
        sessionId: ctx.trace.traceId,
        agentName: ctx.agentName,
        messages: ctx.contextManager.getMessages(),
        contextStats: {
          messageCount: ctx.contextManager.getMessages().length,
          tokenCount: ctx.contextManager.getTokenCount(),
          utilization: ctx.contextManager.getTokenCount() / ctx.maxTokens,
        },
        toolCalls: ctx.toolCalls.map(tc => ({
          ...tc,
          timestamp: new Date(),
        })),
        tokens: ctx.totalTokens,
        iteration: ctx.iterations,
      })

      if (checkpoint) {
        ctx.observability.emitEvent<MemoryCheckpointData>(
          'memory.checkpoint',
          {
            checkpointId: checkpoint.id,
            sessionId: ctx.trace.traceId,
            messageCount: checkpoint.messages.length,
            memoryItemCount: checkpoint.memory.length,
          },
          { traceId: ctx.trace.traceId, spanId: ctx.trace.spanId }
        )
      }
    } catch {
      // Checkpoint creation is best-effort, don't fail the run
    }
  }
}

/**
 * Emit session start event
 */
export function emitSessionStartEvent(
  observability: ObservabilityEmitter,
  trace: TraceContext,
  agentName: string,
  adapterName: string,
  maxIterations: number
): void {
  observability.emitEvent<SessionStartData>(
    'session.start',
    {
      sessionId: trace.traceId,
      agentName,
      adapter: adapterName,
      config: { maxIterations },
    },
    { traceId: trace.traceId, spanId: trace.spanId }
  )
}

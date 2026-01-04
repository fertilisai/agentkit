import type {
  AgentConfig,
  RunOptions,
  AgentResult,
  Agent,
} from './types.js'
import type { ChatMessage } from '../adapters/types.js'
import type { StreamChunk, TokenUsage } from '../streaming/types.js'
import type { Tool, Toolkit } from '../tools/types.js'
import type { Skill } from '../skills/types.js'
import {
  createUserMessage,
  createAssistantMessage,
  createToolMessage,
  generateMessageId,
} from '../adapters/adapter-wrapper.js'
import { createSandboxContext, SandboxContext } from '../sandbox/index.js'
import { createContextManager } from '../context/index.js'
import type { ContextManager } from '../context/index.js'
import { createToolkit } from '../tools/index.js'
import type { BuiltinToolName } from '../tools/types.js'
import type { CreateToolkitOptions } from '../tools/create-toolkit.js'
import {
  ObservabilityEmitter,
  createObservabilityEmitter,
  TraceContext,
  createTraceContext,
} from '../observability/index.js'
import type {
  SessionStartData,
  SessionEndData,
  TurnStartData,
  TurnEndData,
  ToolStartData,
  ToolEndData,
  ToolErrorData,
  TokenUsageData,
  MemoryCheckpointData,
} from '../observability/types.js'
import type { MemoryManager, ToolCallRecord } from '../memory/types.js'
import { createMemoryManager } from '../memory/index.js'
import type { RuntimeDependencies } from './runtime-deps.js'

/**
 * Agent runtime implementation
 */
export class AgentRuntime implements Agent {
  readonly name: string
  readonly config: AgentConfig

  private toolkit: Toolkit
  private skills: Skill[] = []
  private sandbox: SandboxContext
  private contextManager: ContextManager
  private systemPrompts: string[] = []
  private observability: ObservabilityEmitter
  private memory: MemoryManager | null = null

  /**
   * Create an AgentRuntime instance.
   *
   * @param config - Agent configuration
   * @param deps - Optional dependencies for testing/customization.
   *               When provided, these override the defaults created from config.
   */
  constructor(config: AgentConfig, deps?: RuntimeDependencies) {
    this.config = config
    this.name = config.name ?? 'agent'

    // Initialize sandbox (use provided or create from config)
    this.sandbox = deps?.sandbox ?? createSandboxContext({
      root: config.sandbox?.root ?? process.cwd(),
      ...config.sandbox,
    })

    // Initialize context manager (use provided or create from config)
    this.contextManager = deps?.contextManager ?? createContextManager(config.context)

    // Initialize toolkit (use provided or create from config)
    this.toolkit = deps?.toolkit ?? this.resolveToolkit(config.tools ?? [])

    // Initialize observability (use provided or create from config)
    this.observability = deps?.observability ?? createObservabilityEmitter(config.observability)

    // Initialize memory manager (use provided, or create from config if configured)
    if (deps?.memory !== undefined) {
      this.memory = deps.memory
    } else if (config.memory) {
      this.memory = createMemoryManager(config.memory)
    }

    // Initialize system prompts
    if (config.systemPrompts) {
      this.systemPrompts = [...config.systemPrompts]
    }

    // Add AGENT.md content if provided
    if (config.agentMd) {
      this.systemPrompts.unshift(config.agentMd)
    }
  }

  /**
   * Resolve tools from config
   */
  private resolveToolkit(tools: Array<string | Tool>): Toolkit {
    const builtinNames: BuiltinToolName[] = []
    const customTools: Tool[] = []

    for (const tool of tools) {
      if (typeof tool === 'string') {
        builtinNames.push(tool as BuiltinToolName)
      } else {
        customTools.push(tool)
      }
    }

    const options: CreateToolkitOptions = {
      name: `${this.name}-toolkit`,
      sandbox: this.sandbox,
      customTools,
    }

    if (builtinNames.length > 0) {
      options.builtinTools = builtinNames
    }

    return createToolkit(options)
  }

  /**
   * Run the agent
   */
  async run(taskOrOptions: string | RunOptions): Promise<AgentResult> {
    const options = typeof taskOrOptions === 'string'
      ? { task: taskOrOptions }
      : taskOrOptions

    const {
      task,
      messages: initialMessages = [],
      systemPrompts: additionalPrompts = [],
      maxIterations = this.config.maxIterations ?? 20,
      abortSignal,
      onToolCall,
      onToolResult,
    } = options

    // Create trace context for this run
    const trace = createTraceContext(this.name)
    const sessionStartTime = Date.now()

    // Emit session start event
    this.observability.emitEvent<SessionStartData>(
      'session.start',
      {
        sessionId: trace.traceId,
        agentName: this.name,
        adapter: this.config.adapter.name,
        config: { maxIterations },
      },
      { traceId: trace.traceId, spanId: trace.spanId }
    )

    // Set up context
    this.contextManager.clear()
    this.contextManager.setSystemPrompts([
      ...this.systemPrompts,
      ...additionalPrompts,
    ])

    // Add initial messages
    for (const msg of initialMessages) {
      this.contextManager.addMessage(msg)
    }

    // Add user task
    const userMessage = createUserMessage(task)
    this.contextManager.addMessage(userMessage)

    // Track execution
    const toolCalls: AgentResult['toolCalls'] = []
    let totalTokens: TokenUsage = { input: 0, output: 0, total: 0 }
    let iterations = 0
    let finalContent = ''
    let exitReason: 'completed' | 'aborted' | 'error' | 'max_iterations' = 'completed'

    try {
      // Agent loop
      while (iterations < maxIterations) {
        // Check abort
        if (abortSignal?.aborted) {
          exitReason = 'aborted'
          break
        }

        iterations++
        const turnStartTime = Date.now()
        const turnTrace = trace.createChild(`turn-${iterations}`)

        // Emit turn start event
        this.observability.emitEvent<TurnStartData>(
          'turn.start',
          {
            turnNumber: iterations,
            messageCount: this.contextManager.getMessages().length,
            contextTokens: this.contextManager.getTokenCount(),
          },
          { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
        )

        // Get messages for API call
        const messages = this.contextManager.getMessagesForApi()
        const allSystemPrompts = this.contextManager.getSystemPrompts()

        // Call model
        const chatOptions = {
          messages,
          systemPrompts: allSystemPrompts,
          tools: this.toolkit.tools,
          ...(abortSignal && { abortSignal }),
        }
        const response = await this.config.adapter.complete(chatOptions)

        // Update tokens
        totalTokens.input += response.usage.input
        totalTokens.output += response.usage.output
        totalTokens.total += response.usage.total

        // Emit token usage event
        this.observability.emitEvent<TokenUsageData>(
          'token.usage',
          response.usage,
          { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
        )

        // Add assistant message
        const assistantMessage = createAssistantMessage(
          response.content,
          response.toolCalls
        )
        this.contextManager.addMessage(assistantMessage)

        // Check for tool calls
        if (response.toolCalls && response.toolCalls.length > 0) {
          // Execute each tool call
          for (const tc of response.toolCalls) {
            const toolTrace = turnTrace.createChild(`tool-${tc.name}`)

            // Emit tool start event
            this.observability.emitEvent<ToolStartData>(
              'tool.start',
              {
                toolCallId: tc.id,
                toolName: tc.name,
                input: tc.arguments,
              },
              { traceId: trace.traceId, spanId: toolTrace.spanId, parentSpanId: turnTrace.spanId }
            )

            onToolCall?.(tc.name, tc.arguments)

            const startTime = Date.now()
            let result: unknown
            let error: Error | undefined

            try {
              const tool = this.toolkit.getTool(tc.name)
              if (!tool) {
                throw new Error(`Unknown tool: ${tc.name}`)
              }

              const input = JSON.parse(tc.arguments) as unknown
              result = await tool.execute(input)
            } catch (e) {
              error = e instanceof Error ? e : new Error(String(e))
              result = { error: error.message }
            }

            const duration = Date.now() - startTime

            // Emit tool end/error event
            if (error) {
              const toolErrorData: ToolErrorData = {
                toolCallId: tc.id,
                toolName: tc.name,
                error: error.message,
                duration,
              }
              if (error.stack) {
                toolErrorData.stack = error.stack
              }
              this.observability.emitEvent<ToolErrorData>(
                'tool.error',
                toolErrorData,
                { traceId: trace.traceId, spanId: toolTrace.spanId, parentSpanId: turnTrace.spanId }
              )
            } else {
              this.observability.emitEvent<ToolEndData>(
                'tool.end',
                {
                  toolCallId: tc.id,
                  toolName: tc.name,
                  output: result,
                  duration,
                  success: true,
                },
                { traceId: trace.traceId, spanId: toolTrace.spanId, parentSpanId: turnTrace.spanId }
              )
            }

            // Record tool call
            const toolCallRecord = {
              id: tc.id,
              name: tc.name,
              input: tc.arguments,
              output: result,
              duration,
            }
            toolCalls.push(toolCallRecord)

            // Track tool call in memory if configured
            if (this.memory) {
              this.memory.remember({
                type: 'context',
                content: `Tool call: ${tc.name}`,
                source: 'system',
                metadata: {
                  toolCallId: tc.id,
                  toolName: tc.name,
                  input: tc.arguments,
                  output: result,
                  duration,
                  timestamp: new Date().toISOString(),
                },
              })
            }

            onToolResult?.(tc.name, result)

            // Add tool result message
            const toolMessage = createToolMessage(
              tc.id,
              JSON.stringify(result)
            )
            this.contextManager.addMessage(toolMessage)
          }

          // Emit turn end event
          const turnDuration = Date.now() - turnStartTime
          this.observability.emitEvent<TurnEndData>(
            'turn.end',
            {
              turnNumber: iterations,
              duration: turnDuration,
              tokens: response.usage,
              hasToolCalls: true,
              stopReason: 'tool_use',
            },
            { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
          )

          // Continue loop to get next response
          continue
        }

        // No tool calls - we're done
        finalContent = response.content

        // Emit turn end event
        const turnDuration = Date.now() - turnStartTime
        this.observability.emitEvent<TurnEndData>(
          'turn.end',
          {
            turnNumber: iterations,
            duration: turnDuration,
            tokens: response.usage,
            hasToolCalls: false,
            stopReason: 'end_turn',
          },
          { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
        )

        break
      }

      if (iterations >= maxIterations) {
        exitReason = 'max_iterations'
      }
    } catch (e) {
      exitReason = 'error'
      throw e
    } finally {
      // Emit session end event
      const sessionDuration = Date.now() - sessionStartTime
      this.observability.emitEvent<SessionEndData>(
        'session.end',
        {
          sessionId: trace.traceId,
          duration: sessionDuration,
          totalTokens,
          totalToolCalls: toolCalls.length,
          exitReason,
        },
        { traceId: trace.traceId, spanId: trace.spanId }
      )

      // Create checkpoint if memory and checkpoints are configured
      if (this.memory?.checkpoints) {
        try {
          const checkpoint = await this.memory.checkpoint({
            sessionId: trace.traceId,
            agentName: this.name,
            messages: this.contextManager.getMessages(),
            contextStats: {
              messageCount: this.contextManager.getMessages().length,
              tokenCount: this.contextManager.getTokenCount(),
              utilization: this.contextManager.getTokenCount() / (this.config.context?.maxTokens ?? 100000),
            },
            toolCalls: toolCalls.map(tc => ({
              ...tc,
              timestamp: new Date(),
            })),
            tokens: totalTokens,
            iteration: iterations,
          })

          if (checkpoint) {
            this.observability.emitEvent<MemoryCheckpointData>(
              'memory.checkpoint',
              {
                checkpointId: checkpoint.id,
                sessionId: trace.traceId,
                messageCount: checkpoint.messages.length,
                memoryItemCount: checkpoint.memory.length,
              },
              { traceId: trace.traceId, spanId: trace.spanId }
            )
          }
        } catch {
          // Checkpoint creation is best-effort, don't fail the run
        }
      }
    }

    return {
      content: finalContent,
      messages: this.contextManager.getMessages(),
      toolCalls,
      tokens: totalTokens,
      iterations,
      maxIterationsReached: iterations >= maxIterations,
    }
  }

  /**
   * Stream agent execution
   */
  async *stream(taskOrOptions: string | RunOptions): AsyncIterable<StreamChunk> {
    const options = typeof taskOrOptions === 'string'
      ? { task: taskOrOptions }
      : taskOrOptions

    const {
      task,
      messages: initialMessages = [],
      systemPrompts: additionalPrompts = [],
      maxIterations = this.config.maxIterations ?? 20,
      abortSignal,
      onToolCall,
      onToolResult,
    } = options

    // Create trace context for this run
    const trace = createTraceContext(this.name)
    const sessionStartTime = Date.now()
    let toolCallCount = 0

    // Emit session start event
    this.observability.emitEvent<SessionStartData>(
      'session.start',
      {
        sessionId: trace.traceId,
        agentName: this.name,
        adapter: this.config.adapter.name,
        config: { maxIterations },
      },
      { traceId: trace.traceId, spanId: trace.spanId }
    )

    // Set up context
    this.contextManager.clear()
    this.contextManager.setSystemPrompts([
      ...this.systemPrompts,
      ...additionalPrompts,
    ])

    // Add initial messages
    for (const msg of initialMessages) {
      this.contextManager.addMessage(msg)
    }

    // Add user task
    const userMessage = createUserMessage(task)
    this.contextManager.addMessage(userMessage)

    let totalTokens: TokenUsage = { input: 0, output: 0, total: 0 }
    let iterations = 0
    let exitReason: 'completed' | 'aborted' | 'error' | 'max_iterations' = 'completed'

    try {
      // Agent loop
      while (iterations < maxIterations) {
        if (abortSignal?.aborted) {
          exitReason = 'aborted'
          break
        }

        iterations++
        const turnStartTime = Date.now()
        const turnTrace = trace.createChild(`turn-${iterations}`)

        // Emit turn start event
        this.observability.emitEvent<TurnStartData>(
          'turn.start',
          {
            turnNumber: iterations,
            messageCount: this.contextManager.getMessages().length,
            contextTokens: this.contextManager.getTokenCount(),
          },
          { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
        )

        const messages = this.contextManager.getMessagesForApi()
        const allSystemPrompts = this.contextManager.getSystemPrompts()

        let accumulatedContent = ''
        const toolCalls: Array<{ id: string; name: string; arguments: string }> = []
        let turnTokens: TokenUsage = { input: 0, output: 0, total: 0 }

        // Stream from model
        const streamOptions = {
          messages,
          systemPrompts: allSystemPrompts,
          tools: this.toolkit.tools,
          ...(abortSignal && { abortSignal }),
        }
        for await (const chunk of this.config.adapter.stream(streamOptions)) {
          yield chunk

          if (chunk.type === 'content') {
            accumulatedContent = chunk.content
          } else if (chunk.type === 'tool_call') {
            toolCalls.push(chunk.toolCall)
          } else if (chunk.type === 'done') {
            turnTokens = chunk.usage
            totalTokens.input += chunk.usage.input
            totalTokens.output += chunk.usage.output
            totalTokens.total += chunk.usage.total

            // Emit token usage event
            this.observability.emitEvent<TokenUsageData>(
              'token.usage',
              chunk.usage,
              { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
            )
          }
        }

        // Add assistant message
        const assistantMessage = createAssistantMessage(
          accumulatedContent,
          toolCalls.length > 0 ? toolCalls : undefined
        )
        this.contextManager.addMessage(assistantMessage)

        // Execute tool calls
        if (toolCalls.length > 0) {
          for (const tc of toolCalls) {
            const toolTrace = turnTrace.createChild(`tool-${tc.name}`)

            // Emit tool start event
            this.observability.emitEvent<ToolStartData>(
              'tool.start',
              {
                toolCallId: tc.id,
                toolName: tc.name,
                input: tc.arguments,
              },
              { traceId: trace.traceId, spanId: toolTrace.spanId, parentSpanId: turnTrace.spanId }
            )

            onToolCall?.(tc.name, tc.arguments)

            const startTime = Date.now()
            let result: unknown
            let error: Error | undefined

            try {
              const tool = this.toolkit.getTool(tc.name)
              if (!tool) {
                throw new Error(`Unknown tool: ${tc.name}`)
              }

              const input = JSON.parse(tc.arguments) as unknown
              result = await tool.execute(input)
            } catch (e) {
              error = e instanceof Error ? e : new Error(String(e))
              result = { error: error.message }
            }

            const duration = Date.now() - startTime

            // Emit tool end/error event
            if (error) {
              const toolErrorData: ToolErrorData = {
                toolCallId: tc.id,
                toolName: tc.name,
                error: error.message,
                duration,
              }
              if (error.stack) {
                toolErrorData.stack = error.stack
              }
              this.observability.emitEvent<ToolErrorData>(
                'tool.error',
                toolErrorData,
                { traceId: trace.traceId, spanId: toolTrace.spanId, parentSpanId: turnTrace.spanId }
              )
            } else {
              this.observability.emitEvent<ToolEndData>(
                'tool.end',
                {
                  toolCallId: tc.id,
                  toolName: tc.name,
                  output: result,
                  duration,
                  success: true,
                },
                { traceId: trace.traceId, spanId: toolTrace.spanId, parentSpanId: turnTrace.spanId }
              )
            }

            toolCallCount++

            // Track tool call in memory if configured
            if (this.memory) {
              this.memory.remember({
                type: 'context',
                content: `Tool call: ${tc.name}`,
                source: 'system',
                metadata: {
                  toolCallId: tc.id,
                  toolName: tc.name,
                  input: tc.arguments,
                  output: result,
                  duration,
                  timestamp: new Date().toISOString(),
                },
              })
            }

            onToolResult?.(tc.name, result)

            // Yield tool result
            yield {
              type: 'tool_result',
              toolCallId: tc.id,
              result,
            }

            // Add tool message
            const toolMessage = createToolMessage(tc.id, JSON.stringify(result))
            this.contextManager.addMessage(toolMessage)
          }

          // Emit turn end event
          const turnDuration = Date.now() - turnStartTime
          this.observability.emitEvent<TurnEndData>(
            'turn.end',
            {
              turnNumber: iterations,
              duration: turnDuration,
              tokens: turnTokens,
              hasToolCalls: true,
              stopReason: 'tool_use',
            },
            { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
          )

          continue
        }

        // No tool calls - done
        const turnDuration = Date.now() - turnStartTime
        this.observability.emitEvent<TurnEndData>(
          'turn.end',
          {
            turnNumber: iterations,
            duration: turnDuration,
            tokens: turnTokens,
            hasToolCalls: false,
            stopReason: 'end_turn',
          },
          { traceId: trace.traceId, spanId: turnTrace.spanId, parentSpanId: trace.spanId }
        )

        break
      }

      if (iterations >= maxIterations) {
        exitReason = 'max_iterations'
      }
    } catch (e) {
      exitReason = 'error'
      throw e
    } finally {
      // Emit session end event
      const sessionDuration = Date.now() - sessionStartTime
      this.observability.emitEvent<SessionEndData>(
        'session.end',
        {
          sessionId: trace.traceId,
          duration: sessionDuration,
          totalTokens,
          totalToolCalls: toolCallCount,
          exitReason,
        },
        { traceId: trace.traceId, spanId: trace.spanId }
      )

      // Create checkpoint if memory and checkpoints are configured
      if (this.memory?.checkpoints) {
        try {
          const checkpoint = await this.memory.checkpoint({
            sessionId: trace.traceId,
            agentName: this.name,
            messages: this.contextManager.getMessages(),
            contextStats: {
              messageCount: this.contextManager.getMessages().length,
              tokenCount: this.contextManager.getTokenCount(),
              utilization: this.contextManager.getTokenCount() / (this.config.context?.maxTokens ?? 100000),
            },
            toolCalls: [], // Tool call details not tracked in streaming mode
            tokens: totalTokens,
            iteration: iterations,
          })

          if (checkpoint) {
            this.observability.emitEvent<MemoryCheckpointData>(
              'memory.checkpoint',
              {
                checkpointId: checkpoint.id,
                sessionId: trace.traceId,
                messageCount: checkpoint.messages.length,
                memoryItemCount: checkpoint.memory.length,
              },
              { traceId: trace.traceId, spanId: trace.spanId }
            )
          }
        } catch {
          // Checkpoint creation is best-effort, don't fail the stream
        }
      }
    }

    // Final done chunk
    yield {
      type: 'done',
      usage: totalTokens,
      stopReason: iterations >= maxIterations ? 'max_tokens' : 'end_turn',
    }
  }

  /**
   * Get the toolkit
   */
  getToolkit(): Toolkit {
    return this.toolkit
  }

  /**
   * Get loaded skills
   */
  getSkills(): Skill[] {
    return this.skills
  }

  /**
   * Add a skill
   */
  addSkill(skill: Skill): void {
    this.skills.push(skill)
    if (skill.instructions) {
      this.systemPrompts.push(skill.instructions)
    }
  }

  /**
   * Get the observability emitter
   */
  getObservability(): ObservabilityEmitter {
    return this.observability
  }

  /**
   * Get the memory manager (if configured)
   */
  getMemory(): MemoryManager | null {
    return this.memory
  }

  /**
   * Close the agent and flush any pending data
   */
  async close(): Promise<void> {
    await Promise.all([
      this.observability.close(),
      this.memory?.close(),
    ])
  }
}

/**
 * Create an agent runtime
 */
export function createAgentRuntime(config: AgentConfig): AgentRuntime {
  return new AgentRuntime(config)
}

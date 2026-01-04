import type { ModelAdapter, ChatMessage } from '../adapters/types.js'
import type { Tool, Toolkit } from '../tools/types.js'
import type { Skill } from '../skills/types.js'
import type { SandboxConfig } from '../sandbox/types.js'
import type { ContextManagerConfig } from '../context/types.js'
import type { ObservabilityConfig } from '../observability/types.js'
import type { MemoryConfig } from '../memory/types.js'
import type { StreamChunk, TokenUsage } from '../streaming/types.js'

/**
 * Configuration for defining an agent
 */
export interface AgentConfig {
  /**
   * Agent name
   */
  name?: string

  /**
   * Model adapter to use
   */
  adapter: ModelAdapter

  /**
   * Path to AGENT.md file or the content itself
   */
  agentMd?: string

  /**
   * Tools to enable (names of built-in tools or Tool instances)
   */
  tools?: Array<string | Tool>

  /**
   * Skills to enable (names or Skill instances)
   */
  skills?: Array<string | Skill>

  /**
   * Sandbox configuration
   */
  sandbox?: Partial<SandboxConfig>

  /**
   * Context management configuration
   */
  context?: Partial<ContextManagerConfig>

  /**
   * Observability configuration for event tracking
   */
  observability?: ObservabilityConfig

  /**
   * Memory configuration for session memory, persistence, and checkpointing
   */
  memory?: MemoryConfig

  /**
   * Maximum iterations for the agent loop
   * @default 20
   */
  maxIterations?: number

  /**
   * System prompts to always include
   */
  systemPrompts?: string[]
}

/**
 * Options for running an agent
 */
export interface RunOptions {
  /**
   * The task or message to process
   */
  task: string

  /**
   * Initial message history
   */
  messages?: ChatMessage[]

  /**
   * Additional system prompts for this run
   */
  systemPrompts?: string[]

  /**
   * Override max iterations
   */
  maxIterations?: number

  /**
   * Abort signal for cancellation
   */
  abortSignal?: AbortSignal

  /**
   * Callback for tool calls
   */
  onToolCall?: (name: string, input: unknown) => void

  /**
   * Callback for tool results
   */
  onToolResult?: (name: string, result: unknown) => void
}

/**
 * Result from running an agent
 */
export interface AgentResult {
  /**
   * Final content from the agent
   */
  content: string

  /**
   * Full message history
   */
  messages: ChatMessage[]

  /**
   * Tool calls made during execution
   */
  toolCalls: Array<{
    id: string
    name: string
    input: unknown
    output: unknown
    duration: number
  }>

  /**
   * Token usage
   */
  tokens: TokenUsage

  /**
   * Number of iterations taken
   */
  iterations: number

  /**
   * Whether max iterations was reached
   */
  maxIterationsReached: boolean
}

/**
 * Agent interface
 */
export interface Agent {
  /**
   * Agent name
   */
  readonly name: string

  /**
   * Agent configuration
   */
  readonly config: AgentConfig

  /**
   * Run the agent with a task (non-streaming)
   */
  run(task: string | RunOptions): Promise<AgentResult>

  /**
   * Run the agent with streaming output
   */
  stream(task: string | RunOptions): AsyncIterable<StreamChunk>

  /**
   * Get the toolkit
   */
  getToolkit(): Toolkit

  /**
   * Get loaded skills
   */
  getSkills(): Skill[]
}

/**
 * Sub-agent configuration
 */
export interface SubAgentConfig {
  /**
   * Sub-agent name
   */
  name: string

  /**
   * Description of the sub-agent's capabilities
   */
  description: string

  /**
   * Capabilities (tool names this agent can use)
   */
  capabilities: string[]

  /**
   * Skills available to this sub-agent
   */
  skills?: string[]

  /**
   * Maximum iterations for this sub-agent
   */
  maxIterations?: number
}

/**
 * Sub-agent interface
 */
export interface SubAgent {
  /**
   * Sub-agent name
   */
  readonly name: string

  /**
   * Sub-agent description
   */
  readonly description: string

  /**
   * Run the sub-agent
   */
  run(task: string, parentAgent: Agent): Promise<AgentResult>
}

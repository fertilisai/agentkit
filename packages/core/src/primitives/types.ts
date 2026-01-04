import type { ModelAdapter, ChatMessage } from '../adapters/types.js'
import type { StreamChunk } from '../streaming/types.js'

/**
 * A step in a chain
 */
export interface ChainStep {
  /**
   * Prompt for this step
   */
  prompt: string

  /**
   * Input data for the step (injected into prompt)
   */
  input?: unknown

  /**
   * Optional gate function that determines if this step should run
   * If returns false, the chain stops
   */
  gate?: (previousResult: unknown) => boolean

  /**
   * Transform the output before passing to next step
   */
  transform?: (output: string) => unknown
}

/**
 * Options for running a chain
 */
export interface ChainOptions {
  /**
   * Model adapter to use
   */
  adapter: ModelAdapter

  /**
   * Callback for each step completion
   */
  onStep?: (stepIndex: number, result: unknown) => void

  /**
   * System prompts to include
   */
  systemPrompts?: string[]

  /**
   * Maximum tokens per step
   */
  maxTokensPerStep?: number
}

/**
 * Result of a chain execution
 */
export interface ChainResult {
  /**
   * Final output
   */
  output: unknown

  /**
   * Results from each step
   */
  steps: Array<{
    index: number
    prompt: string
    result: string
    skipped: boolean
  }>

  /**
   * Whether chain completed all steps
   */
  completed: boolean
}

/**
 * Route handler - can be an agent or function
 */
export type RouteHandler = {
  handle: (input: unknown) => Promise<unknown>
} | ((input: unknown) => Promise<unknown>)

/**
 * Router configuration
 */
export interface RouterConfig {
  /**
   * Classifier prompt
   */
  classifier: string

  /**
   * Route handlers by name
   */
  routes: Record<string, RouteHandler>

  /**
   * Fallback handler if no route matches
   */
  fallback?: RouteHandler

  /**
   * Model adapter for classification
   */
  adapter?: ModelAdapter
}

/**
 * Result of routing
 */
export interface RouterResult {
  /**
   * Classification result
   */
  route: string

  /**
   * Handler result
   */
  result: unknown

  /**
   * Whether fallback was used
   */
  usedFallback: boolean
}

/**
 * A task for parallel execution
 */
export interface ParallelTask {
  /**
   * Prompt for the task
   */
  prompt: string

  /**
   * Input for the task
   */
  input?: unknown

  /**
   * ID for the task
   */
  id?: string
}

/**
 * Options for parallel section execution
 */
export interface ParallelSectionOptions {
  /**
   * Model adapter to use
   */
  adapter: ModelAdapter

  /**
   * System prompts
   */
  systemPrompts?: string[]

  /**
   * Max concurrent tasks
   */
  maxConcurrency?: number
}

/**
 * Options for parallel voting
 */
export interface ParallelVoteOptions {
  /**
   * Prompt for voting
   */
  prompt: string

  /**
   * Input for voting
   */
  input: unknown

  /**
   * Number of voters
   */
  voters: number

  /**
   * Threshold for consensus (0-1)
   */
  threshold: number

  /**
   * Model adapter
   */
  adapter: ModelAdapter

  /**
   * System prompts
   */
  systemPrompts?: string[]
}

/**
 * Result of voting
 */
export interface VoteResult {
  /**
   * Final decision
   */
  decision: boolean

  /**
   * Individual votes
   */
  votes: boolean[]

  /**
   * Consensus achieved
   */
  consensus: boolean

  /**
   * Ratio of positive votes
   */
  ratio: number
}

/**
 * Orchestrator configuration
 */
export interface OrchestrateConfig {
  /**
   * Planner prompt for task decomposition
   */
  planner: string

  /**
   * Workers by name
   */
  workers: Record<string, RouteHandler>

  /**
   * Synthesizer prompt for combining results
   */
  synthesizer: string

  /**
   * Model adapter
   */
  adapter?: ModelAdapter

  /**
   * Maximum delegation depth
   */
  maxDepth?: number
}

/**
 * Subtask from planning
 */
export interface Subtask {
  /**
   * Worker to assign to
   */
  worker: string

  /**
   * Task description
   */
  task: string

  /**
   * Dependencies (other subtask IDs)
   */
  dependencies?: string[]

  /**
   * Task ID
   */
  id: string
}

/**
 * Orchestration result
 */
export interface OrchestrateResult {
  /**
   * Final synthesized output
   */
  output: unknown

  /**
   * Subtask results
   */
  subtasks: Array<{
    id: string
    worker: string
    task: string
    result: unknown
  }>

  /**
   * Planning output
   */
  plan: Subtask[]
}

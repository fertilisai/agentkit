/**
 * Memory system types for AgentKit
 *
 * Provides interfaces for session memory, persistent memory,
 * and checkpoint/resume functionality.
 */

import type { ChatMessage } from '../adapters/types.js'
import type { TokenUsage } from '../streaming/types.js'

/**
 * Memory item types
 */
export type MemoryItemType = 'fact' | 'preference' | 'context' | 'custom'

/**
 * Memory item source
 */
export type MemoryItemSource = 'extracted' | 'user' | 'system'

/**
 * A single memory item
 */
export interface MemoryItem {
  /**
   * Unique ID for this memory item
   */
  id: string

  /**
   * Type of memory item
   */
  type: MemoryItemType

  /**
   * The memory content
   */
  content: string

  /**
   * Source of this memory
   */
  source: MemoryItemSource

  /**
   * When this memory was created
   */
  timestamp: Date

  /**
   * Relevance score (0-1, higher is more relevant)
   */
  relevance?: number

  /**
   * Optional metadata
   */
  metadata?: Record<string, unknown>
}

/**
 * Session memory configuration
 */
export interface SessionMemoryConfig {
  /**
   * Maximum number of items to keep
   * @default 1000
   */
  maxItems?: number

  /**
   * Time-to-live in seconds (0 = no expiry)
   * @default 0
   */
  ttlSeconds?: number
}

/**
 * Default session memory configuration
 */
export const DEFAULT_SESSION_MEMORY_CONFIG: Required<SessionMemoryConfig> = {
  maxItems: 1000,
  ttlSeconds: 0,
}

/**
 * Persistent memory configuration
 */
export interface PersistentMemoryConfig {
  /**
   * Directory to store persistent memory files
   */
  directory: string

  /**
   * Maximum number of facts to keep
   * @default 10000
   */
  maxFacts?: number

  /**
   * Maximum age in days (0 = no limit)
   * @default 0
   */
  maxAgeDays?: number
}

/**
 * Default persistent memory configuration
 */
export const DEFAULT_PERSISTENT_MEMORY_CONFIG: Omit<Required<PersistentMemoryConfig>, 'directory'> = {
  maxFacts: 10000,
  maxAgeDays: 0,
}

/**
 * Checkpoint configuration
 */
export interface CheckpointConfig {
  /**
   * Whether checkpointing is enabled
   * @default false
   */
  enabled?: boolean

  /**
   * Directory to store checkpoints
   */
  directory: string

  /**
   * Auto-save interval in milliseconds (0 = disabled)
   * @default 0
   */
  autoSaveInterval?: number

  /**
   * Maximum number of checkpoints to keep per session
   * @default 10
   */
  maxCheckpoints?: number
}

/**
 * Default checkpoint configuration
 */
export const DEFAULT_CHECKPOINT_CONFIG: Omit<Required<CheckpointConfig>, 'directory'> = {
  enabled: false,
  autoSaveInterval: 0,
  maxCheckpoints: 10,
}

/**
 * Tool call record for checkpoints
 */
export interface ToolCallRecord {
  id: string
  name: string
  input: unknown
  output: unknown
  duration: number
  timestamp: Date
}

/**
 * Context statistics for checkpoints
 */
export interface ContextStats {
  messageCount: number
  tokenCount: number
  utilization: number
}

/**
 * A checkpoint snapshot
 */
export interface Checkpoint {
  /**
   * Unique checkpoint ID
   */
  id: string

  /**
   * Session ID this checkpoint belongs to
   */
  sessionId: string

  /**
   * When this checkpoint was created
   */
  timestamp: Date

  /**
   * Agent name
   */
  agentName: string

  /**
   * Message history at checkpoint time
   */
  messages: ChatMessage[]

  /**
   * Memory items at checkpoint time
   */
  memory: MemoryItem[]

  /**
   * Context statistics
   */
  contextStats: ContextStats

  /**
   * Tool calls made up to this point
   */
  toolCalls: ToolCallRecord[]

  /**
   * Total token usage at checkpoint time
   */
  tokens: TokenUsage

  /**
   * Current iteration count
   */
  iteration: number

  /**
   * Optional metadata
   */
  metadata?: Record<string, unknown>
}

/**
 * Serialized checkpoint for storage
 */
export interface SerializedCheckpoint {
  id: string
  sessionId: string
  timestamp: string
  agentName: string
  messages: ChatMessage[]
  memory: Array<Omit<MemoryItem, 'timestamp'> & { timestamp: string }>
  contextStats: ContextStats
  toolCalls: Array<Omit<ToolCallRecord, 'timestamp'> & { timestamp: string }>
  tokens: TokenUsage
  iteration: number
  metadata?: Record<string, unknown>
}

/**
 * Memory configuration
 */
export interface MemoryConfig {
  /**
   * Session memory configuration
   */
  session?: SessionMemoryConfig

  /**
   * Persistent memory configuration
   */
  persistent?: PersistentMemoryConfig

  /**
   * Checkpoint configuration
   */
  checkpoint?: CheckpointConfig
}

/**
 * Session memory interface
 */
export interface SessionMemory {
  /**
   * Add a memory item
   */
  remember(item: Omit<MemoryItem, 'id' | 'timestamp'>): MemoryItem

  /**
   * Recall memory items matching a query
   */
  recall(query?: string, limit?: number): MemoryItem[]

  /**
   * Forget a specific memory item
   */
  forget(id: string): boolean

  /**
   * Get all memory items
   */
  getAll(): MemoryItem[]

  /**
   * Clear all memory items
   */
  clear(): void

  /**
   * Get the number of items
   */
  size(): number
}

/**
 * Persistent memory interface
 */
export interface PersistentMemory {
  /**
   * Save a fact to persistent storage
   */
  saveFact(content: string, metadata?: Record<string, unknown>): Promise<MemoryItem>

  /**
   * Load facts from persistent storage
   */
  loadFacts(query?: string, limit?: number): Promise<MemoryItem[]>

  /**
   * Delete a fact
   */
  deleteFact(id: string): Promise<boolean>

  /**
   * Get fact count
   */
  getFactCount(): Promise<number>

  /**
   * Prune old facts based on configuration
   */
  prune(): Promise<number>
}

/**
 * Checkpoint manager interface
 */
export interface CheckpointManager {
  /**
   * Create a checkpoint
   */
  save(data: Omit<Checkpoint, 'id' | 'timestamp'>): Promise<Checkpoint>

  /**
   * Load a checkpoint by ID
   */
  load(checkpointId: string): Promise<Checkpoint | null>

  /**
   * List all checkpoints for a session
   */
  list(sessionId?: string): Promise<Checkpoint[]>

  /**
   * Delete a checkpoint
   */
  delete(checkpointId: string): Promise<boolean>

  /**
   * Get the latest checkpoint for a session
   */
  getLatest(sessionId: string): Promise<Checkpoint | null>

  /**
   * Prune old checkpoints based on configuration
   */
  prune(sessionId: string): Promise<number>
}

/**
 * Memory manager interface - unified access to all memory types
 */
export interface MemoryManager {
  /**
   * Session memory access
   */
  readonly session: SessionMemory

  /**
   * Persistent memory access (if configured)
   */
  readonly persistent: PersistentMemory | null

  /**
   * Checkpoint manager (if configured)
   */
  readonly checkpoints: CheckpointManager | null

  /**
   * Quick remember (adds to session memory)
   */
  remember(item: Omit<MemoryItem, 'id' | 'timestamp'>): MemoryItem

  /**
   * Quick recall (from session memory)
   */
  recall(query?: string, limit?: number): MemoryItem[]

  /**
   * Quick forget (from session memory)
   */
  forget(id: string): boolean

  /**
   * Save a fact to persistent memory
   */
  saveFact(content: string, metadata?: Record<string, unknown>): Promise<MemoryItem | null>

  /**
   * Load facts from persistent memory
   */
  loadFacts(query?: string, limit?: number): Promise<MemoryItem[]>

  /**
   * Create a checkpoint
   */
  checkpoint(data: Omit<Checkpoint, 'id' | 'timestamp' | 'memory'>): Promise<Checkpoint | null>

  /**
   * Restore from a checkpoint
   */
  restore(checkpointId: string): Promise<Checkpoint | null>

  /**
   * List available checkpoints
   */
  listCheckpoints(sessionId?: string): Promise<Checkpoint[]>

  /**
   * Close and cleanup resources
   */
  close(): Promise<void>
}

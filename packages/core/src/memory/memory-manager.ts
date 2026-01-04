/**
 * Memory manager for AgentKit
 *
 * Provides a unified facade for accessing session memory,
 * persistent memory, and checkpoint functionality.
 */

import type {
  MemoryManager,
  MemoryConfig,
  SessionMemory,
  PersistentMemory,
  CheckpointManager,
  MemoryItem,
  Checkpoint,
} from './types.js'
import { SessionMemoryImpl, createSessionMemory } from './session-memory.js'
import {
  FilePersistentMemory,
  createPersistentMemory,
} from './persistent-memory.js'
import {
  FileCheckpointManager,
  createCheckpointManager,
} from './checkpoint.js'

/**
 * Memory manager implementation
 */
export class MemoryManagerImpl implements MemoryManager {
  readonly session: SessionMemory
  readonly persistent: PersistentMemory | null
  readonly checkpoints: CheckpointManager | null

  private readonly sessionImpl: SessionMemoryImpl

  constructor(config?: MemoryConfig) {
    // Initialize session memory (always available)
    this.sessionImpl = createSessionMemory(config?.session)
    this.session = this.sessionImpl

    // Initialize persistent memory if configured
    if (config?.persistent) {
      this.persistent = createPersistentMemory(config.persistent)
    } else {
      this.persistent = null
    }

    // Initialize checkpoint manager if configured
    if (config?.checkpoint?.enabled && config?.checkpoint?.directory) {
      this.checkpoints = createCheckpointManager(config.checkpoint)
    } else {
      this.checkpoints = null
    }
  }

  /**
   * Add a memory item to session memory
   */
  remember(item: Omit<MemoryItem, 'id' | 'timestamp'>): MemoryItem {
    return this.session.remember(item)
  }

  /**
   * Recall memory items from session memory
   */
  recall(query?: string, limit?: number): MemoryItem[] {
    return this.session.recall(query, limit)
  }

  /**
   * Forget a memory item from session memory
   */
  forget(id: string): boolean {
    return this.session.forget(id)
  }

  /**
   * Save a fact to persistent memory
   */
  async saveFact(
    content: string,
    metadata?: Record<string, unknown>
  ): Promise<MemoryItem | null> {
    if (!this.persistent) {
      return null
    }
    return this.persistent.saveFact(content, metadata)
  }

  /**
   * Load facts from persistent memory
   */
  async loadFacts(query?: string, limit?: number): Promise<MemoryItem[]> {
    if (!this.persistent) {
      return []
    }
    return this.persistent.loadFacts(query, limit)
  }

  /**
   * Create a checkpoint
   */
  async checkpoint(
    data: Omit<Checkpoint, 'id' | 'timestamp' | 'memory'>
  ): Promise<Checkpoint | null> {
    if (!this.checkpoints) {
      return null
    }

    // Include current session memory in checkpoint
    const memory = this.session.getAll()

    return this.checkpoints.save({
      ...data,
      memory,
    })
  }

  /**
   * Restore from a checkpoint
   */
  async restore(checkpointId: string): Promise<Checkpoint | null> {
    if (!this.checkpoints) {
      return null
    }

    const checkpoint = await this.checkpoints.load(checkpointId)
    if (!checkpoint) {
      return null
    }

    // Restore session memory from checkpoint
    this.session.clear()
    for (const item of checkpoint.memory) {
      const memItem: Omit<MemoryItem, 'id' | 'timestamp'> = {
        type: item.type,
        content: item.content,
        source: item.source,
      }
      if (item.relevance !== undefined) {
        memItem.relevance = item.relevance
      }
      if (item.metadata) {
        memItem.metadata = item.metadata
      }
      this.session.remember(memItem)
    }

    return checkpoint
  }

  /**
   * List available checkpoints
   */
  async listCheckpoints(sessionId?: string): Promise<Checkpoint[]> {
    if (!this.checkpoints) {
      return []
    }
    return this.checkpoints.list(sessionId)
  }

  /**
   * Close and cleanup resources
   */
  async close(): Promise<void> {
    // Close session memory
    this.sessionImpl.close()
  }
}

/**
 * Create a memory manager
 */
export function createMemoryManager(config?: MemoryConfig): MemoryManagerImpl {
  return new MemoryManagerImpl(config)
}

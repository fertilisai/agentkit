/**
 * Session memory implementation for AgentKit
 *
 * Provides in-memory storage for session-scoped memory items
 * with optional TTL and size limits.
 */

import type {
  SessionMemory,
  SessionMemoryConfig,
  MemoryItem,
  MemoryItemType,
  MemoryItemSource,
} from './types.js'
import { DEFAULT_SESSION_MEMORY_CONFIG } from './types.js'

/**
 * Generate a unique ID
 */
function generateId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `mem-${timestamp}-${random}`
}

/**
 * Session memory implementation
 */
export class SessionMemoryImpl implements SessionMemory {
  private readonly config: Required<SessionMemoryConfig>
  private items: Map<string, MemoryItem> = new Map()
  private cleanupTimer: ReturnType<typeof setInterval> | null = null

  constructor(config: SessionMemoryConfig = {}) {
    this.config = {
      maxItems: config.maxItems ?? DEFAULT_SESSION_MEMORY_CONFIG.maxItems,
      ttlSeconds: config.ttlSeconds ?? DEFAULT_SESSION_MEMORY_CONFIG.ttlSeconds,
    }

    // Start cleanup timer if TTL is set
    if (this.config.ttlSeconds > 0) {
      this.cleanupTimer = setInterval(() => {
        this.cleanupExpired()
      }, Math.min(this.config.ttlSeconds * 1000, 60000)) // Check at least every minute
    }
  }

  /**
   * Add a memory item
   */
  remember(item: Omit<MemoryItem, 'id' | 'timestamp'>): MemoryItem {
    const memoryItem: MemoryItem = {
      id: generateId(),
      type: item.type,
      content: item.content,
      source: item.source,
      timestamp: new Date(),
    }

    if (item.relevance !== undefined) {
      memoryItem.relevance = item.relevance
    }
    if (item.metadata) {
      memoryItem.metadata = item.metadata
    }

    // Enforce max items limit
    if (this.items.size >= this.config.maxItems) {
      this.evictOldest()
    }

    this.items.set(memoryItem.id, memoryItem)
    return memoryItem
  }

  /**
   * Recall memory items matching a query
   */
  recall(query?: string, limit?: number): MemoryItem[] {
    let items = Array.from(this.items.values())

    // Filter expired items
    if (this.config.ttlSeconds > 0) {
      const cutoff = Date.now() - this.config.ttlSeconds * 1000
      items = items.filter((item) => item.timestamp.getTime() > cutoff)
    }

    // Filter by query if provided
    if (query) {
      const lowerQuery = query.toLowerCase()
      items = items.filter((item) =>
        item.content.toLowerCase().includes(lowerQuery)
      )
    }

    // Sort by relevance (if available) then by recency
    items.sort((a, b) => {
      if (a.relevance !== undefined && b.relevance !== undefined) {
        if (a.relevance !== b.relevance) {
          return b.relevance - a.relevance
        }
      }
      return b.timestamp.getTime() - a.timestamp.getTime()
    })

    // Apply limit
    if (limit !== undefined && limit > 0) {
      items = items.slice(0, limit)
    }

    return items
  }

  /**
   * Forget a specific memory item
   */
  forget(id: string): boolean {
    return this.items.delete(id)
  }

  /**
   * Get all memory items
   */
  getAll(): MemoryItem[] {
    return Array.from(this.items.values())
  }

  /**
   * Clear all memory items
   */
  clear(): void {
    this.items.clear()
  }

  /**
   * Get the number of items
   */
  size(): number {
    return this.items.size
  }

  /**
   * Cleanup expired items
   */
  private cleanupExpired(): void {
    if (this.config.ttlSeconds <= 0) {
      return
    }

    const cutoff = Date.now() - this.config.ttlSeconds * 1000
    for (const [id, item] of this.items) {
      if (item.timestamp.getTime() <= cutoff) {
        this.items.delete(id)
      }
    }
  }

  /**
   * Evict the oldest item
   */
  private evictOldest(): void {
    let oldest: MemoryItem | null = null
    for (const item of this.items.values()) {
      if (!oldest || item.timestamp.getTime() < oldest.timestamp.getTime()) {
        oldest = item
      }
    }
    if (oldest) {
      this.items.delete(oldest.id)
    }
  }

  /**
   * Close and cleanup resources
   */
  close(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = null
    }
  }
}

/**
 * Create a session memory instance
 */
export function createSessionMemory(config?: SessionMemoryConfig): SessionMemoryImpl {
  return new SessionMemoryImpl(config)
}

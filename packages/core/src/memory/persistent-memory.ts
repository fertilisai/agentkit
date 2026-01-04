/**
 * Persistent memory implementation for AgentKit
 *
 * Provides file-based storage for long-term memory items
 * that persist across sessions.
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import type {
  PersistentMemory,
  PersistentMemoryConfig,
  MemoryItem,
} from './types.js'
import { DEFAULT_PERSISTENT_MEMORY_CONFIG } from './types.js'

/**
 * Generate a unique ID
 */
function generateId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `fact-${timestamp}-${random}`
}

/**
 * Serialized memory item for storage
 */
interface SerializedMemoryItem {
  id: string
  type: string
  content: string
  source: string
  timestamp: string
  relevance?: number
  metadata?: Record<string, unknown>
}

/**
 * File-based persistent memory implementation
 */
export class FilePersistentMemory implements PersistentMemory {
  private readonly directory: string
  private readonly maxFacts: number
  private readonly maxAgeDays: number
  private readonly factsFile: string
  private initialized = false

  constructor(config: PersistentMemoryConfig) {
    this.directory = config.directory
    this.maxFacts = config.maxFacts ?? DEFAULT_PERSISTENT_MEMORY_CONFIG.maxFacts
    this.maxAgeDays =
      config.maxAgeDays ?? DEFAULT_PERSISTENT_MEMORY_CONFIG.maxAgeDays
    this.factsFile = path.join(this.directory, 'facts.jsonl')
  }

  /**
   * Initialize the persistent memory directory
   */
  private async init(): Promise<void> {
    if (this.initialized) {
      return
    }

    await fs.mkdir(this.directory, { recursive: true })
    this.initialized = true
  }

  /**
   * Read all facts from storage
   */
  private async readFacts(): Promise<MemoryItem[]> {
    await this.init()

    try {
      const content = await fs.readFile(this.factsFile, 'utf-8')
      const lines = content.split('\n').filter((line) => line.trim())
      const items: MemoryItem[] = []

      for (const line of lines) {
        try {
          const serialized = JSON.parse(line) as SerializedMemoryItem
          const item: MemoryItem = {
            id: serialized.id,
            type: serialized.type as MemoryItem['type'],
            content: serialized.content,
            source: serialized.source as MemoryItem['source'],
            timestamp: new Date(serialized.timestamp),
          }
          if (serialized.relevance !== undefined) {
            item.relevance = serialized.relevance
          }
          if (serialized.metadata) {
            item.metadata = serialized.metadata
          }
          items.push(item)
        } catch {
          // Skip invalid lines
        }
      }

      return items
    } catch {
      // File doesn't exist
      return []
    }
  }

  /**
   * Write all facts to storage
   */
  private async writeFacts(items: MemoryItem[]): Promise<void> {
    await this.init()

    const lines = items.map((item) => {
      const serialized: SerializedMemoryItem = {
        id: item.id,
        type: item.type,
        content: item.content,
        source: item.source,
        timestamp: item.timestamp.toISOString(),
      }

      if (item.relevance !== undefined) {
        serialized.relevance = item.relevance
      }
      if (item.metadata) {
        serialized.metadata = item.metadata
      }

      return JSON.stringify(serialized)
    })

    await fs.writeFile(this.factsFile, lines.join('\n') + '\n', 'utf-8')
  }

  /**
   * Append a single fact to storage
   */
  private async appendFact(item: MemoryItem): Promise<void> {
    await this.init()

    const serialized: SerializedMemoryItem = {
      id: item.id,
      type: item.type,
      content: item.content,
      source: item.source,
      timestamp: item.timestamp.toISOString(),
    }

    if (item.relevance !== undefined) {
      serialized.relevance = item.relevance
    }
    if (item.metadata) {
      serialized.metadata = item.metadata
    }

    const line = JSON.stringify(serialized) + '\n'
    await fs.appendFile(this.factsFile, line, 'utf-8')
  }

  /**
   * Save a fact to persistent storage
   */
  async saveFact(
    content: string,
    metadata?: Record<string, unknown>
  ): Promise<MemoryItem> {
    const item: MemoryItem = {
      id: generateId(),
      type: 'fact',
      content,
      source: 'extracted',
      timestamp: new Date(),
    }

    if (metadata) {
      item.metadata = metadata
    }

    // Check if we need to prune before adding
    const currentCount = await this.getFactCount()
    if (currentCount >= this.maxFacts) {
      await this.prune()
    }

    await this.appendFact(item)
    return item
  }

  /**
   * Load facts from persistent storage
   */
  async loadFacts(query?: string, limit?: number): Promise<MemoryItem[]> {
    let items = await this.readFacts()

    // Filter expired items if maxAgeDays is set
    if (this.maxAgeDays > 0) {
      const cutoff = Date.now() - this.maxAgeDays * 24 * 60 * 60 * 1000
      items = items.filter((item) => item.timestamp.getTime() > cutoff)
    }

    // Filter by query if provided
    if (query) {
      const lowerQuery = query.toLowerCase()
      items = items.filter((item) =>
        item.content.toLowerCase().includes(lowerQuery)
      )
    }

    // Sort by recency (newest first)
    items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())

    // Apply limit
    if (limit !== undefined && limit > 0) {
      items = items.slice(0, limit)
    }

    return items
  }

  /**
   * Delete a fact
   */
  async deleteFact(id: string): Promise<boolean> {
    const items = await this.readFacts()
    const filtered = items.filter((item) => item.id !== id)

    if (filtered.length === items.length) {
      return false
    }

    await this.writeFacts(filtered)
    return true
  }

  /**
   * Get fact count
   */
  async getFactCount(): Promise<number> {
    const items = await this.readFacts()
    return items.length
  }

  /**
   * Prune old facts based on configuration
   */
  async prune(): Promise<number> {
    let items = await this.readFacts()
    const originalCount = items.length

    // Remove expired items if maxAgeDays is set
    if (this.maxAgeDays > 0) {
      const cutoff = Date.now() - this.maxAgeDays * 24 * 60 * 60 * 1000
      items = items.filter((item) => item.timestamp.getTime() > cutoff)
    }

    // Remove oldest items if over maxFacts limit
    if (items.length > this.maxFacts) {
      // Sort by timestamp (oldest first for pruning)
      items.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      items = items.slice(items.length - this.maxFacts)
    }

    const pruned = originalCount - items.length

    if (pruned > 0) {
      await this.writeFacts(items)
    }

    return pruned
  }
}

/**
 * Create a file-based persistent memory
 */
export function createPersistentMemory(
  config: PersistentMemoryConfig
): FilePersistentMemory {
  return new FilePersistentMemory(config)
}

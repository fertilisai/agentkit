import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { SessionMemoryImpl, createSessionMemory } from './session-memory.js'
import type { MemoryItem } from './types.js'

describe('SessionMemoryImpl', () => {
  let memory: SessionMemoryImpl

  beforeEach(() => {
    memory = createSessionMemory()
  })

  afterEach(() => {
    memory.close()
  })

  describe('remember', () => {
    it('should add a memory item', () => {
      const item = memory.remember({
        type: 'fact',
        content: 'Test fact',
        source: 'user',
      })

      expect(item.id).toBeDefined()
      expect(item.type).toBe('fact')
      expect(item.content).toBe('Test fact')
      expect(item.source).toBe('user')
      expect(item.timestamp).toBeInstanceOf(Date)
    })

    it('should include optional relevance', () => {
      const item = memory.remember({
        type: 'fact',
        content: 'Test',
        source: 'user',
        relevance: 0.8,
      })

      expect(item.relevance).toBe(0.8)
    })

    it('should include optional metadata', () => {
      const item = memory.remember({
        type: 'fact',
        content: 'Test',
        source: 'user',
        metadata: { key: 'value' },
      })

      expect(item.metadata).toEqual({ key: 'value' })
    })

    it('should enforce maxItems limit', () => {
      const smallMemory = createSessionMemory({ maxItems: 3 })

      smallMemory.remember({ type: 'fact', content: 'First', source: 'user' })
      smallMemory.remember({ type: 'fact', content: 'Second', source: 'user' })
      smallMemory.remember({ type: 'fact', content: 'Third', source: 'user' })
      smallMemory.remember({ type: 'fact', content: 'Fourth', source: 'user' })

      expect(smallMemory.size()).toBe(3)
      const items = smallMemory.getAll()
      expect(items.map((i) => i.content)).toEqual(['Second', 'Third', 'Fourth'])

      smallMemory.close()
    })
  })

  describe('recall', () => {
    beforeEach(() => {
      memory.remember({ type: 'fact', content: 'Apple is a fruit', source: 'user' })
      memory.remember({ type: 'fact', content: 'Banana is yellow', source: 'user' })
      memory.remember({ type: 'preference', content: 'User prefers apples', source: 'extracted' })
    })

    it('should return all items when no query', () => {
      const items = memory.recall()
      expect(items).toHaveLength(3)
    })

    it('should filter by query', () => {
      const items = memory.recall('apple')
      expect(items).toHaveLength(2)
    })

    it('should be case insensitive', () => {
      const items = memory.recall('APPLE')
      expect(items).toHaveLength(2)
    })

    it('should respect limit', () => {
      const items = memory.recall(undefined, 2)
      expect(items).toHaveLength(2)
    })

    it('should sort by relevance when available', () => {
      memory.clear()
      memory.remember({ type: 'fact', content: 'Low relevance', source: 'user', relevance: 0.2 })
      memory.remember({ type: 'fact', content: 'High relevance', source: 'user', relevance: 0.9 })
      memory.remember({ type: 'fact', content: 'Mid relevance', source: 'user', relevance: 0.5 })

      const items = memory.recall()
      expect(items.map((i) => i.content)).toEqual([
        'High relevance',
        'Mid relevance',
        'Low relevance',
      ])
    })
  })

  describe('forget', () => {
    it('should remove an item by id', () => {
      const item = memory.remember({ type: 'fact', content: 'Test', source: 'user' })
      expect(memory.size()).toBe(1)

      const result = memory.forget(item.id)
      expect(result).toBe(true)
      expect(memory.size()).toBe(0)
    })

    it('should return false for non-existent id', () => {
      const result = memory.forget('non-existent')
      expect(result).toBe(false)
    })
  })

  describe('getAll', () => {
    it('should return all items', () => {
      memory.remember({ type: 'fact', content: 'First', source: 'user' })
      memory.remember({ type: 'fact', content: 'Second', source: 'user' })

      const items = memory.getAll()
      expect(items).toHaveLength(2)
    })
  })

  describe('clear', () => {
    it('should remove all items', () => {
      memory.remember({ type: 'fact', content: 'First', source: 'user' })
      memory.remember({ type: 'fact', content: 'Second', source: 'user' })

      memory.clear()
      expect(memory.size()).toBe(0)
    })
  })

  describe('size', () => {
    it('should return correct count', () => {
      expect(memory.size()).toBe(0)
      memory.remember({ type: 'fact', content: 'First', source: 'user' })
      expect(memory.size()).toBe(1)
      memory.remember({ type: 'fact', content: 'Second', source: 'user' })
      expect(memory.size()).toBe(2)
    })
  })

  describe('TTL expiration', () => {
    it('should filter expired items on recall', async () => {
      const ttlMemory = createSessionMemory({ ttlSeconds: 1 })

      ttlMemory.remember({ type: 'fact', content: 'Will expire', source: 'user' })

      // Immediately available
      expect(ttlMemory.recall()).toHaveLength(1)

      // Wait for expiration
      await new Promise((r) => setTimeout(r, 1100))

      // Should be filtered out
      expect(ttlMemory.recall()).toHaveLength(0)

      ttlMemory.close()
    })
  })
})

describe('createSessionMemory', () => {
  it('should create instance with default config', () => {
    const memory = createSessionMemory()
    expect(memory).toBeInstanceOf(SessionMemoryImpl)
    memory.close()
  })

  it('should create instance with custom config', () => {
    const memory = createSessionMemory({ maxItems: 500, ttlSeconds: 3600 })
    expect(memory).toBeInstanceOf(SessionMemoryImpl)
    memory.close()
  })
})

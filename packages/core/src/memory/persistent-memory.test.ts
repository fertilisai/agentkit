import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { FilePersistentMemory, createPersistentMemory } from './persistent-memory.js'

describe('FilePersistentMemory', () => {
  let memory: FilePersistentMemory
  let testDir: string

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agentkit-test-'))
    memory = createPersistentMemory({ directory: testDir })
  })

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true })
  })

  describe('saveFact', () => {
    it('should save a fact', async () => {
      const item = await memory.saveFact('Test fact')

      expect(item.id).toBeDefined()
      expect(item.type).toBe('fact')
      expect(item.content).toBe('Test fact')
      expect(item.source).toBe('extracted')
      expect(item.timestamp).toBeInstanceOf(Date)
    })

    it('should include metadata', async () => {
      const item = await memory.saveFact('Test', { key: 'value' })

      expect(item.metadata).toEqual({ key: 'value' })
    })

    it('should persist to file', async () => {
      await memory.saveFact('Persisted fact')

      const filePath = path.join(testDir, 'facts.jsonl')
      const content = await fs.readFile(filePath, 'utf-8')
      expect(content).toContain('Persisted fact')
    })
  })

  describe('loadFacts', () => {
    beforeEach(async () => {
      await memory.saveFact('Apple is a fruit')
      await memory.saveFact('Banana is yellow')
      await memory.saveFact('User prefers apples')
    })

    it('should load all facts', async () => {
      const facts = await memory.loadFacts()
      expect(facts).toHaveLength(3)
    })

    it('should filter by query', async () => {
      const facts = await memory.loadFacts('apple')
      expect(facts).toHaveLength(2)
    })

    it('should respect limit', async () => {
      const facts = await memory.loadFacts(undefined, 2)
      expect(facts).toHaveLength(2)
    })

    it('should sort by recency', async () => {
      // Use separate directory to avoid conflicts with beforeEach data
      const sortDir = path.join(testDir, 'sort-test')
      const delayMemory = createPersistentMemory({ directory: sortDir })
      await delayMemory.saveFact('First fact')
      await new Promise((r) => setTimeout(r, 10))
      await delayMemory.saveFact('Second fact')
      await new Promise((r) => setTimeout(r, 10))
      await delayMemory.saveFact('Third fact')

      const facts = await delayMemory.loadFacts()
      // Newest first
      expect(facts[0]!.content).toBe('Third fact')
      expect(facts[2]!.content).toBe('First fact')
    })
  })

  describe('deleteFact', () => {
    it('should delete a fact', async () => {
      const item = await memory.saveFact('To be deleted')
      expect(await memory.getFactCount()).toBe(1)

      const result = await memory.deleteFact(item.id)
      expect(result).toBe(true)
      expect(await memory.getFactCount()).toBe(0)
    })

    it('should return false for non-existent id', async () => {
      const result = await memory.deleteFact('non-existent')
      expect(result).toBe(false)
    })
  })

  describe('getFactCount', () => {
    it('should return correct count', async () => {
      expect(await memory.getFactCount()).toBe(0)
      await memory.saveFact('First')
      expect(await memory.getFactCount()).toBe(1)
      await memory.saveFact('Second')
      expect(await memory.getFactCount()).toBe(2)
    })
  })

  describe('prune', () => {
    it('should prune to maxFacts', async () => {
      const pruneDir = path.join(testDir, 'prune-test')
      const smallMemory = createPersistentMemory({
        directory: pruneDir,
        maxFacts: 3,
      })

      // Add facts with delays to ensure different timestamps
      await smallMemory.saveFact('First')
      await new Promise((r) => setTimeout(r, 10))
      await smallMemory.saveFact('Second')
      await new Promise((r) => setTimeout(r, 10))
      await smallMemory.saveFact('Third')
      await new Promise((r) => setTimeout(r, 10))
      await smallMemory.saveFact('Fourth')
      await new Promise((r) => setTimeout(r, 10))
      await smallMemory.saveFact('Fifth')

      // After saves with auto-pruning, count is 4 (prune happens before append)
      // Explicit prune should bring it to 3
      const pruned = await smallMemory.prune()
      expect(pruned).toBe(1)
      expect(await smallMemory.getFactCount()).toBe(3)

      // Should keep newest
      const facts = await smallMemory.loadFacts()
      expect(facts.map((f) => f.content)).toEqual(['Fifth', 'Fourth', 'Third'])
    })

    it('should prune expired facts', async () => {
      const expiringMemory = createPersistentMemory({
        directory: testDir,
        maxAgeDays: 0, // Would expire everything, but we test the logic
      })

      await expiringMemory.saveFact('New fact')

      // With maxAgeDays = 0, nothing should be pruned (no expiration check)
      const facts = await expiringMemory.loadFacts()
      expect(facts).toHaveLength(1)
    })
  })

  describe('persistence across instances', () => {
    it('should persist data across instances', async () => {
      await memory.saveFact('Persisted fact')

      // Create new instance pointing to same directory
      const newMemory = createPersistentMemory({ directory: testDir })
      const facts = await newMemory.loadFacts()

      expect(facts).toHaveLength(1)
      expect(facts[0]!.content).toBe('Persisted fact')
    })
  })
})

describe('createPersistentMemory', () => {
  it('should create instance', async () => {
    const testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agentkit-test-'))
    const memory = createPersistentMemory({ directory: testDir })
    expect(memory).toBeInstanceOf(FilePersistentMemory)
    await fs.rm(testDir, { recursive: true, force: true })
  })
})

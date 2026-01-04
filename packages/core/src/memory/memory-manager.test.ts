import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { MemoryManagerImpl, createMemoryManager } from './memory-manager.js'
import type { Checkpoint } from './types.js'

describe('MemoryManagerImpl', () => {
  let manager: MemoryManagerImpl
  let testDir: string

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agentkit-memman-'))
    manager = createMemoryManager({
      session: { maxItems: 100 },
      persistent: { directory: path.join(testDir, 'persistent') },
      checkpoint: {
        enabled: true,
        directory: path.join(testDir, 'checkpoints'),
      },
    })
  })

  afterEach(async () => {
    await manager.close()
    await fs.rm(testDir, { recursive: true, force: true })
  })

  describe('session memory delegation', () => {
    it('should remember items', () => {
      const item = manager.remember({
        type: 'fact',
        content: 'Test fact',
        source: 'user',
      })

      expect(item.id).toBeDefined()
      expect(item.content).toBe('Test fact')
    })

    it('should recall items', () => {
      manager.remember({ type: 'fact', content: 'Apple', source: 'user' })
      manager.remember({ type: 'fact', content: 'Banana', source: 'user' })

      const items = manager.recall('apple')
      expect(items).toHaveLength(1)
    })

    it('should forget items', () => {
      const item = manager.remember({
        type: 'fact',
        content: 'Test',
        source: 'user',
      })

      const result = manager.forget(item.id)
      expect(result).toBe(true)
      expect(manager.session.size()).toBe(0)
    })
  })

  describe('persistent memory delegation', () => {
    it('should save facts', async () => {
      const item = await manager.saveFact('Persistent fact')

      expect(item).not.toBeNull()
      expect(item!.content).toBe('Persistent fact')
    })

    it('should load facts', async () => {
      await manager.saveFact('Fact 1')
      await manager.saveFact('Fact 2')

      const facts = await manager.loadFacts()
      expect(facts).toHaveLength(2)
    })

    it('should return null when persistent not configured', async () => {
      const noPeristManager = createMemoryManager({
        session: { maxItems: 100 },
      })

      const result = await noPeristManager.saveFact('Test')
      expect(result).toBeNull()

      const facts = await noPeristManager.loadFacts()
      expect(facts).toHaveLength(0)

      await noPeristManager.close()
    })
  })

  describe('checkpoint functionality', () => {
    const createCheckpointData = (): Omit<
      Checkpoint,
      'id' | 'timestamp' | 'memory'
    > => ({
      sessionId: 'session-1',
      agentName: 'test-agent',
      messages: [{ id: 'msg-1', role: 'user', content: 'Hello' }],
      contextStats: { messageCount: 1, tokenCount: 50, utilization: 0.05 },
      toolCalls: [],
      tokens: { input: 25, output: 25, total: 50 },
      iteration: 1,
    })

    it('should create checkpoints with session memory', async () => {
      manager.remember({ type: 'fact', content: 'Session fact', source: 'user' })

      const checkpoint = await manager.checkpoint(createCheckpointData())

      expect(checkpoint).not.toBeNull()
      expect(checkpoint!.memory).toHaveLength(1)
      expect(checkpoint!.memory[0]!.content).toBe('Session fact')
    })

    it('should restore from checkpoints', async () => {
      manager.remember({ type: 'fact', content: 'Original fact', source: 'user' })

      const checkpoint = await manager.checkpoint(createCheckpointData())

      // Clear and add new items
      manager.session.clear()
      manager.remember({ type: 'fact', content: 'New fact', source: 'user' })

      // Restore
      await manager.restore(checkpoint!.id)

      const items = manager.recall()
      expect(items).toHaveLength(1)
      expect(items[0]!.content).toBe('Original fact')
    })

    it('should list checkpoints', async () => {
      await manager.checkpoint(createCheckpointData())
      await manager.checkpoint(createCheckpointData())

      const checkpoints = await manager.listCheckpoints('session-1')
      expect(checkpoints).toHaveLength(2)
    })

    it('should return null when checkpoints not configured', async () => {
      const noCheckpointManager = createMemoryManager({
        session: { maxItems: 100 },
      })

      const result = await noCheckpointManager.checkpoint(createCheckpointData())
      expect(result).toBeNull()

      const checkpoints = await noCheckpointManager.listCheckpoints()
      expect(checkpoints).toHaveLength(0)

      await noCheckpointManager.close()
    })

    it('should return null when restoring non-existent checkpoint', async () => {
      const result = await manager.restore('non-existent')
      expect(result).toBeNull()
    })
  })

  describe('component access', () => {
    it('should expose session memory', () => {
      expect(manager.session).toBeDefined()
      expect(typeof manager.session.remember).toBe('function')
    })

    it('should expose persistent memory when configured', () => {
      expect(manager.persistent).not.toBeNull()
      expect(typeof manager.persistent!.saveFact).toBe('function')
    })

    it('should expose checkpoint manager when configured', () => {
      expect(manager.checkpoints).not.toBeNull()
      expect(typeof manager.checkpoints!.save).toBe('function')
    })

    it('should return null for unconfigured components', async () => {
      const minimalManager = createMemoryManager()

      expect(minimalManager.persistent).toBeNull()
      expect(minimalManager.checkpoints).toBeNull()

      await minimalManager.close()
    })
  })
})

describe('createMemoryManager', () => {
  it('should create instance with default config', async () => {
    const manager = createMemoryManager()
    expect(manager).toBeInstanceOf(MemoryManagerImpl)
    await manager.close()
  })

  it('should create instance with full config', async () => {
    const testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agentkit-test-'))

    const manager = createMemoryManager({
      session: { maxItems: 500, ttlSeconds: 3600 },
      persistent: { directory: path.join(testDir, 'persistent'), maxFacts: 1000 },
      checkpoint: {
        enabled: true,
        directory: path.join(testDir, 'checkpoints'),
        maxCheckpoints: 5,
      },
    })

    expect(manager).toBeInstanceOf(MemoryManagerImpl)
    expect(manager.session).toBeDefined()
    expect(manager.persistent).not.toBeNull()
    expect(manager.checkpoints).not.toBeNull()

    await manager.close()
    await fs.rm(testDir, { recursive: true, force: true })
  })
})

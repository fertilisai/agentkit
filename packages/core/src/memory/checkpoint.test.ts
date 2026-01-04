import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { FileCheckpointManager, createCheckpointManager } from './checkpoint.js'
import type { Checkpoint } from './types.js'

describe('FileCheckpointManager', () => {
  let manager: FileCheckpointManager
  let testDir: string

  const createTestCheckpointData = (
    sessionId: string = 'session-1',
    agentName: string = 'test-agent'
  ): Omit<Checkpoint, 'id' | 'timestamp'> => ({
    sessionId,
    agentName,
    messages: [
      { id: 'msg-1', role: 'user', content: 'Hello' },
      { id: 'msg-2', role: 'assistant', content: 'Hi there!' },
    ],
    memory: [
      {
        id: 'mem-1',
        type: 'fact',
        content: 'Test fact',
        source: 'user',
        timestamp: new Date(),
      },
    ],
    contextStats: {
      messageCount: 2,
      tokenCount: 100,
      utilization: 0.1,
    },
    toolCalls: [
      {
        id: 'tool-1',
        name: 'read',
        input: { path: '/test' },
        output: 'file content',
        duration: 50,
        timestamp: new Date(),
      },
    ],
    tokens: {
      input: 50,
      output: 50,
      total: 100,
    },
    iteration: 3,
  })

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agentkit-checkpoint-'))
    manager = createCheckpointManager({ directory: testDir, enabled: true })
  })

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true })
  })

  describe('save', () => {
    it('should save a checkpoint', async () => {
      const data = createTestCheckpointData()
      const checkpoint = await manager.save(data)

      expect(checkpoint.id).toBeDefined()
      expect(checkpoint.id.startsWith('ckpt-')).toBe(true)
      expect(checkpoint.timestamp).toBeInstanceOf(Date)
      expect(checkpoint.sessionId).toBe('session-1')
      expect(checkpoint.agentName).toBe('test-agent')
      expect(checkpoint.messages).toHaveLength(2)
      expect(checkpoint.memory).toHaveLength(1)
      expect(checkpoint.iteration).toBe(3)
    })

    it('should persist to file', async () => {
      const data = createTestCheckpointData()
      const checkpoint = await manager.save(data)

      const sessionDir = path.join(testDir, 'sessions', 'session-1')
      const filePath = path.join(sessionDir, `${checkpoint.id}.json`)
      const exists = await fs.stat(filePath).then(() => true).catch(() => false)
      expect(exists).toBe(true)
    })

    it('should include optional metadata', async () => {
      const data = {
        ...createTestCheckpointData(),
        metadata: { custom: 'value' },
      }
      const checkpoint = await manager.save(data)

      expect(checkpoint.metadata).toEqual({ custom: 'value' })
    })
  })

  describe('load', () => {
    it('should load a checkpoint by id', async () => {
      const data = createTestCheckpointData()
      const saved = await manager.save(data)

      const loaded = await manager.load(saved.id)

      expect(loaded).not.toBeNull()
      expect(loaded!.id).toBe(saved.id)
      expect(loaded!.sessionId).toBe('session-1')
      expect(loaded!.messages).toHaveLength(2)
      expect(loaded!.memory).toHaveLength(1)
      expect(loaded!.memory[0]!.timestamp).toBeInstanceOf(Date)
      expect(loaded!.toolCalls[0]!.timestamp).toBeInstanceOf(Date)
    })

    it('should return null for non-existent id', async () => {
      const loaded = await manager.load('non-existent')
      expect(loaded).toBeNull()
    })
  })

  describe('list', () => {
    it('should list all checkpoints for a session', async () => {
      await manager.save(createTestCheckpointData('session-1'))
      await manager.save(createTestCheckpointData('session-1'))
      await manager.save(createTestCheckpointData('session-2'))

      const session1Checkpoints = await manager.list('session-1')
      expect(session1Checkpoints).toHaveLength(2)

      const session2Checkpoints = await manager.list('session-2')
      expect(session2Checkpoints).toHaveLength(1)
    })

    it('should list all checkpoints across sessions', async () => {
      await manager.save(createTestCheckpointData('session-1'))
      await manager.save(createTestCheckpointData('session-2'))
      await manager.save(createTestCheckpointData('session-3'))

      const allCheckpoints = await manager.list()
      expect(allCheckpoints).toHaveLength(3)
    })

    it('should sort by timestamp (newest first)', async () => {
      await manager.save(createTestCheckpointData('session-1'))
      await new Promise((r) => setTimeout(r, 10))
      await manager.save(createTestCheckpointData('session-1'))
      await new Promise((r) => setTimeout(r, 10))
      const newest = await manager.save(createTestCheckpointData('session-1'))

      const checkpoints = await manager.list('session-1')
      expect(checkpoints[0]!.id).toBe(newest.id)
    })
  })

  describe('delete', () => {
    it('should delete a checkpoint', async () => {
      const checkpoint = await manager.save(createTestCheckpointData())

      const result = await manager.delete(checkpoint.id)
      expect(result).toBe(true)

      const loaded = await manager.load(checkpoint.id)
      expect(loaded).toBeNull()
    })

    it('should return false for non-existent id', async () => {
      const result = await manager.delete('non-existent')
      expect(result).toBe(false)
    })
  })

  describe('getLatest', () => {
    it('should return latest checkpoint for session', async () => {
      await manager.save(createTestCheckpointData('session-1'))
      await new Promise((r) => setTimeout(r, 10))
      const latest = await manager.save(createTestCheckpointData('session-1'))

      const result = await manager.getLatest('session-1')
      expect(result).not.toBeNull()
      expect(result!.id).toBe(latest.id)
    })

    it('should return null for empty session', async () => {
      const result = await manager.getLatest('non-existent-session')
      expect(result).toBeNull()
    })
  })

  describe('prune', () => {
    it('should prune old checkpoints', async () => {
      const smallManager = createCheckpointManager({
        directory: testDir,
        enabled: true,
        maxCheckpoints: 2,
      })

      await smallManager.save(createTestCheckpointData('session-1'))
      await new Promise((r) => setTimeout(r, 10))
      await smallManager.save(createTestCheckpointData('session-1'))
      await new Promise((r) => setTimeout(r, 10))
      await smallManager.save(createTestCheckpointData('session-1'))

      const checkpoints = await smallManager.list('session-1')
      expect(checkpoints).toHaveLength(2)
    })
  })

  describe('persistence across instances', () => {
    it('should persist data across instances', async () => {
      const checkpoint = await manager.save(createTestCheckpointData())

      // Create new instance pointing to same directory
      const newManager = createCheckpointManager({
        directory: testDir,
        enabled: true,
      })
      const loaded = await newManager.load(checkpoint.id)

      expect(loaded).not.toBeNull()
      expect(loaded!.id).toBe(checkpoint.id)
    })
  })
})

describe('createCheckpointManager', () => {
  it('should create instance', async () => {
    const testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agentkit-test-'))
    const manager = createCheckpointManager({ directory: testDir, enabled: true })
    expect(manager).toBeInstanceOf(FileCheckpointManager)
    await fs.rm(testDir, { recursive: true, force: true })
  })
})

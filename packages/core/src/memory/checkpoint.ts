/**
 * Checkpoint manager for AgentKit
 *
 * Provides checkpoint/resume functionality for agent sessions,
 * allowing sessions to be saved and restored across restarts.
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import type {
  Checkpoint,
  CheckpointConfig,
  CheckpointManager,
  SerializedCheckpoint,
  MemoryItem,
  ToolCallRecord,
} from './types.js'
import { DEFAULT_CHECKPOINT_CONFIG } from './types.js'

/**
 * Generate a unique checkpoint ID
 */
function generateCheckpointId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `ckpt-${timestamp}-${random}`
}

/**
 * Serialize a checkpoint for storage
 */
function serializeCheckpoint(checkpoint: Checkpoint): SerializedCheckpoint {
  const serialized: SerializedCheckpoint = {
    id: checkpoint.id,
    sessionId: checkpoint.sessionId,
    timestamp: checkpoint.timestamp.toISOString(),
    agentName: checkpoint.agentName,
    messages: checkpoint.messages,
    memory: checkpoint.memory.map((item) => {
      const serializedItem: Omit<MemoryItem, 'timestamp'> & { timestamp: string } = {
        id: item.id,
        type: item.type,
        content: item.content,
        source: item.source,
        timestamp: item.timestamp.toISOString(),
      }
      if (item.relevance !== undefined) {
        serializedItem.relevance = item.relevance
      }
      if (item.metadata) {
        serializedItem.metadata = item.metadata
      }
      return serializedItem
    }),
    contextStats: checkpoint.contextStats,
    toolCalls: checkpoint.toolCalls.map((tc) => {
      const serializedTc: Omit<ToolCallRecord, 'timestamp'> & { timestamp: string } = {
        id: tc.id,
        name: tc.name,
        input: tc.input,
        output: tc.output,
        duration: tc.duration,
        timestamp: tc.timestamp.toISOString(),
      }
      return serializedTc
    }),
    tokens: checkpoint.tokens,
    iteration: checkpoint.iteration,
  }

  if (checkpoint.metadata) {
    serialized.metadata = checkpoint.metadata
  }

  return serialized
}

/**
 * Deserialize a checkpoint from storage
 */
function deserializeCheckpoint(serialized: SerializedCheckpoint): Checkpoint {
  const checkpoint: Checkpoint = {
    id: serialized.id,
    sessionId: serialized.sessionId,
    timestamp: new Date(serialized.timestamp),
    agentName: serialized.agentName,
    messages: serialized.messages,
    memory: serialized.memory.map((item) => ({
      ...item,
      timestamp: new Date(item.timestamp),
    })) as MemoryItem[],
    contextStats: serialized.contextStats,
    toolCalls: serialized.toolCalls.map((tc) => ({
      ...tc,
      timestamp: new Date(tc.timestamp),
    })) as ToolCallRecord[],
    tokens: serialized.tokens,
    iteration: serialized.iteration,
  }

  if (serialized.metadata) {
    checkpoint.metadata = serialized.metadata
  }

  return checkpoint
}

/**
 * File-based checkpoint manager implementation
 */
export class FileCheckpointManager implements CheckpointManager {
  private readonly directory: string
  private readonly maxCheckpoints: number
  private initialized = false

  constructor(config: CheckpointConfig) {
    this.directory = config.directory
    this.maxCheckpoints =
      config.maxCheckpoints ?? DEFAULT_CHECKPOINT_CONFIG.maxCheckpoints
  }

  /**
   * Initialize the checkpoint directory
   */
  private async init(): Promise<void> {
    if (this.initialized) {
      return
    }

    await fs.mkdir(this.directory, { recursive: true })
    this.initialized = true
  }

  /**
   * Get the file path for a checkpoint
   */
  private getCheckpointPath(checkpointId: string): string {
    return path.join(this.directory, `${checkpointId}.json`)
  }

  /**
   * Get the session directory path
   */
  private getSessionDir(sessionId: string): string {
    return path.join(this.directory, 'sessions', sessionId)
  }

  /**
   * Save a checkpoint
   */
  async save(
    data: Omit<Checkpoint, 'id' | 'timestamp'>
  ): Promise<Checkpoint> {
    await this.init()

    const checkpoint: Checkpoint = {
      id: generateCheckpointId(),
      timestamp: new Date(),
      sessionId: data.sessionId,
      agentName: data.agentName,
      messages: data.messages,
      memory: data.memory,
      contextStats: data.contextStats,
      toolCalls: data.toolCalls,
      tokens: data.tokens,
      iteration: data.iteration,
    }

    if (data.metadata) {
      checkpoint.metadata = data.metadata
    }

    // Ensure session directory exists
    const sessionDir = this.getSessionDir(checkpoint.sessionId)
    await fs.mkdir(sessionDir, { recursive: true })

    // Write checkpoint file
    const filePath = path.join(sessionDir, `${checkpoint.id}.json`)
    const serialized = serializeCheckpoint(checkpoint)
    await fs.writeFile(filePath, JSON.stringify(serialized, null, 2), 'utf-8')

    // Prune old checkpoints if needed
    await this.prune(checkpoint.sessionId)

    return checkpoint
  }

  /**
   * Load a checkpoint by ID
   */
  async load(checkpointId: string): Promise<Checkpoint | null> {
    await this.init()

    // Search all session directories for the checkpoint
    try {
      const sessionsDir = path.join(this.directory, 'sessions')
      const sessions = await fs.readdir(sessionsDir)

      for (const sessionId of sessions) {
        const filePath = path.join(sessionsDir, sessionId, `${checkpointId}.json`)
        try {
          const content = await fs.readFile(filePath, 'utf-8')
          const serialized = JSON.parse(content) as SerializedCheckpoint
          return deserializeCheckpoint(serialized)
        } catch {
          // Checkpoint not in this session, continue
        }
      }
    } catch {
      // Sessions directory doesn't exist
    }

    return null
  }

  /**
   * List all checkpoints for a session
   */
  async list(sessionId?: string): Promise<Checkpoint[]> {
    await this.init()

    const checkpoints: Checkpoint[] = []

    try {
      if (sessionId) {
        // List checkpoints for specific session
        const sessionDir = this.getSessionDir(sessionId)
        checkpoints.push(...(await this.listSessionCheckpoints(sessionDir)))
      } else {
        // List all checkpoints across all sessions
        const sessionsDir = path.join(this.directory, 'sessions')
        try {
          const sessions = await fs.readdir(sessionsDir)
          for (const session of sessions) {
            const sessionDir = path.join(sessionsDir, session)
            checkpoints.push(...(await this.listSessionCheckpoints(sessionDir)))
          }
        } catch {
          // Sessions directory doesn't exist
        }
      }
    } catch {
      // Directory doesn't exist
    }

    // Sort by timestamp (newest first)
    checkpoints.sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    )

    return checkpoints
  }

  /**
   * List checkpoints in a session directory
   */
  private async listSessionCheckpoints(
    sessionDir: string
  ): Promise<Checkpoint[]> {
    const checkpoints: Checkpoint[] = []

    try {
      const files = await fs.readdir(sessionDir)
      for (const file of files) {
        if (file.endsWith('.json')) {
          try {
            const content = await fs.readFile(
              path.join(sessionDir, file),
              'utf-8'
            )
            const serialized = JSON.parse(content) as SerializedCheckpoint
            checkpoints.push(deserializeCheckpoint(serialized))
          } catch {
            // Skip invalid files
          }
        }
      }
    } catch {
      // Directory doesn't exist
    }

    return checkpoints
  }

  /**
   * Delete a checkpoint
   */
  async delete(checkpointId: string): Promise<boolean> {
    await this.init()

    try {
      const sessionsDir = path.join(this.directory, 'sessions')
      const sessions = await fs.readdir(sessionsDir)

      for (const sessionId of sessions) {
        const filePath = path.join(sessionsDir, sessionId, `${checkpointId}.json`)
        try {
          await fs.unlink(filePath)
          return true
        } catch {
          // Checkpoint not in this session, continue
        }
      }
    } catch {
      // Sessions directory doesn't exist
    }

    return false
  }

  /**
   * Get the latest checkpoint for a session
   */
  async getLatest(sessionId: string): Promise<Checkpoint | null> {
    const checkpoints = await this.list(sessionId)
    return checkpoints.length > 0 ? checkpoints[0]! : null
  }

  /**
   * Prune old checkpoints based on configuration
   */
  async prune(sessionId: string): Promise<number> {
    const checkpoints = await this.list(sessionId)

    if (checkpoints.length <= this.maxCheckpoints) {
      return 0
    }

    // Delete oldest checkpoints
    const toDelete = checkpoints.slice(this.maxCheckpoints)
    let deleted = 0

    for (const checkpoint of toDelete) {
      if (await this.delete(checkpoint.id)) {
        deleted++
      }
    }

    return deleted
  }
}

/**
 * Create a file-based checkpoint manager
 */
export function createCheckpointManager(
  config: CheckpointConfig
): FileCheckpointManager {
  return new FileCheckpointManager(config)
}

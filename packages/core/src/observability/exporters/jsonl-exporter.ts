/**
 * JSONL file exporter for observability events
 *
 * Exports events to JSON Lines format, one event per line,
 * for easy parsing and analysis.
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import type { Exporter, ObservabilityEvent } from '../types.js'

/**
 * Configuration for JSONL exporter
 */
export interface JsonlExporterConfig {
  /**
   * Directory to write JSONL files
   */
  directory: string

  /**
   * File name pattern (supports {date}, {traceId})
   * @default 'events-{date}.jsonl'
   */
  filePattern?: string

  /**
   * Whether to create directory if it doesn't exist
   * @default true
   */
  createDirectory?: boolean

  /**
   * Whether to append to existing files
   * @default true
   */
  append?: boolean

  /**
   * Maximum file size in bytes before rotation
   * @default undefined (no rotation)
   */
  maxFileSize?: number
}

/**
 * JSONL file exporter implementation
 */
export class JsonlExporter implements Exporter {
  readonly name = 'jsonl'

  private readonly directory: string
  private readonly filePattern: string
  private readonly createDirectory: boolean
  private readonly append: boolean
  private readonly maxFileSize?: number

  private currentFile: string | null = null
  private currentFileSize = 0
  private writeQueue: Promise<void> = Promise.resolve()
  private initialized = false

  constructor(config: JsonlExporterConfig) {
    this.directory = config.directory
    this.filePattern = config.filePattern ?? 'events-{date}.jsonl'
    this.createDirectory = config.createDirectory ?? true
    this.append = config.append ?? true
    if (config.maxFileSize !== undefined) {
      this.maxFileSize = config.maxFileSize
    }
  }

  /**
   * Initialize the exporter
   */
  private async init(): Promise<void> {
    if (this.initialized) {
      return
    }

    if (this.createDirectory) {
      await fs.mkdir(this.directory, { recursive: true })
    }

    this.initialized = true
  }

  /**
   * Get the current file path
   */
  private getFilePath(event?: ObservabilityEvent): string {
    const date = new Date().toISOString().split('T')[0]
    const traceId = event?.traceId ?? 'unknown'

    const fileName = this.filePattern
      .replace('{date}', date!)
      .replace('{traceId}', traceId)

    return path.join(this.directory, fileName)
  }

  /**
   * Check if file rotation is needed
   */
  private async shouldRotate(): Promise<boolean> {
    if (!this.maxFileSize || !this.currentFile) {
      return false
    }

    try {
      const stats = await fs.stat(this.currentFile)
      return stats.size >= this.maxFileSize
    } catch {
      return false
    }
  }

  /**
   * Rotate the current file
   */
  private async rotateFile(): Promise<void> {
    if (!this.currentFile) {
      return
    }

    const timestamp = Date.now()
    const ext = path.extname(this.currentFile)
    const base = path.basename(this.currentFile, ext)
    const dir = path.dirname(this.currentFile)
    const rotatedName = `${base}-${timestamp}${ext}`

    await fs.rename(this.currentFile, path.join(dir, rotatedName))
    this.currentFile = null
    this.currentFileSize = 0
  }

  /**
   * Export events to JSONL file
   */
  async export(events: ObservabilityEvent[]): Promise<void> {
    if (events.length === 0) {
      return
    }

    await this.init()

    // Serialize events to JSONL
    const lines = events.map((event) => {
      return JSON.stringify({
        ...event,
        timestamp: event.timestamp.toISOString(),
      })
    })

    const content = lines.join('\n') + '\n'

    // Queue the write to ensure sequential file access
    this.writeQueue = this.writeQueue.then(async () => {
      // Check for rotation
      if (await this.shouldRotate()) {
        await this.rotateFile()
      }

      // Get file path
      const filePath = this.getFilePath(events[0])

      // Update current file tracking
      if (this.currentFile !== filePath) {
        this.currentFile = filePath
        this.currentFileSize = 0

        // Get existing file size if appending
        if (this.append) {
          try {
            const stats = await fs.stat(filePath)
            this.currentFileSize = stats.size
          } catch {
            // File doesn't exist yet
          }
        }
      }

      // Write content
      const flag = this.append ? 'a' : 'w'
      await fs.writeFile(filePath, content, { flag })
      this.currentFileSize += Buffer.byteLength(content, 'utf8')
    })

    await this.writeQueue
  }

  /**
   * Flush any pending writes
   */
  async flush(): Promise<void> {
    await this.writeQueue
  }

  /**
   * Close the exporter
   */
  async close(): Promise<void> {
    await this.flush()
  }
}

/**
 * Create a JSONL exporter
 */
export function createJsonlExporter(config: JsonlExporterConfig): JsonlExporter {
  return new JsonlExporter(config)
}

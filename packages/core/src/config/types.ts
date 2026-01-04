import type { SandboxConfig } from '../sandbox/types.js'
import type { ContextManagerConfig } from '../context/types.js'

/**
 * Log level for observability
 */
export type LogLevel = 'error' | 'warn' | 'info' | 'debug' | 'trace'

/**
 * Output destination for logs
 */
export type LogOutput = 'file' | 'console'

/**
 * Logging configuration
 */
export interface LoggingConfig {
  /**
   * Minimum log level to output
   * @default 'info'
   */
  level: LogLevel

  /**
   * Where to output logs
   * @default ['file']
   */
  outputs: LogOutput[]

  /**
   * Directory for log files (relative to project root)
   * @default '.project/logs'
   */
  directory?: string
}

/**
 * Agent configuration that can be loaded from files
 */
export interface AgentFileConfig {
  /**
   * Agent name
   */
  name?: string

  /**
   * Path to AGENT.md file
   */
  agentMd?: string

  /**
   * Tools to enable (by name)
   */
  tools?: string[]

  /**
   * Skills to enable (by name)
   */
  skills?: string[]

  /**
   * Sandbox configuration
   */
  sandbox?: Partial<SandboxConfig>

  /**
   * Context management configuration
   */
  context?: Partial<ContextManagerConfig>

  /**
   * Logging configuration
   */
  observability?: Partial<LoggingConfig>

  /**
   * Maximum iterations for agentic loops
   */
  maxIterations?: number
}

/**
 * Global framework configuration (from ~/.agentkit/config.json)
 */
export interface GlobalConfig {
  /**
   * Default model adapter to use
   */
  defaultAdapter?: string

  /**
   * Default sandbox configuration
   */
  sandbox?: Partial<SandboxConfig>

  /**
   * Default logging configuration
   */
  observability?: Partial<LoggingConfig>

  /**
   * Paths to search for skills
   */
  skillPaths?: string[]

  /**
   * Paths to search for tools
   */
  toolPaths?: string[]

  /**
   * Log retention in days
   */
  logRetentionDays?: number
}

/**
 * Project configuration (from .project/config.json)
 */
export interface ProjectConfig extends AgentFileConfig {
  /**
   * Project name
   */
  projectName?: string

  /**
   * Paths to search for skills (project-level)
   */
  skillPaths?: string[]

  /**
   * Paths to search for tools (project-level)
   */
  toolPaths?: string[]
}

/**
 * Resolved configuration (merged from all sources)
 */
export interface ResolvedConfig {
  /**
   * Agent name
   */
  name: string

  /**
   * AGENT.md content (if found)
   */
  agentMdContent?: string

  /**
   * Resolved sandbox configuration
   */
  sandbox: SandboxConfig

  /**
   * Resolved context configuration
   */
  context: ContextManagerConfig

  /**
   * Resolved logging configuration
   */
  observability: LoggingConfig

  /**
   * Tools to enable
   */
  tools: string[]

  /**
   * Skills to enable
   */
  skills: string[]

  /**
   * Maximum iterations
   */
  maxIterations: number

  /**
   * All skill search paths
   */
  skillPaths: string[]

  /**
   * All tool search paths
   */
  toolPaths: string[]
}

/**
 * AGENT.md parsed content
 */
export interface AgentMdContent {
  /**
   * Raw content of the file
   */
  raw: string

  /**
   * Parsed sections
   */
  sections: Record<string, string>

  /**
   * File path where it was found
   */
  path: string
}

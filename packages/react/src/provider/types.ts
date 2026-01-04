import type { ReactNode } from 'react'
import type {
  ModelAdapter,
  SandboxConfig,
  LoggingConfig,
  Agent,
  SkillRegistry,
} from '@agentkit/core'

/**
 * Configuration for the AgentProvider
 */
export interface AgentProviderConfig {
  /**
   * Default model adapter for agents
   */
  adapter: ModelAdapter

  /**
   * Project root directory
   * @default process.cwd()
   */
  projectRoot?: string

  /**
   * Sandbox configuration
   */
  sandbox?: Partial<SandboxConfig>

  /**
   * Logging configuration
   */
  observability?: Partial<LoggingConfig>

  /**
   * Pre-defined agents by name
   */
  agents?: Record<string, Agent>

  /**
   * Auto-discover skills
   * @default true
   */
  discoverSkills?: boolean

  /**
   * Callback for skill discovery errors
   */
  onSkillDiscoveryError?: (error: Error) => void
}

/**
 * Props for AgentProvider component
 */
export interface AgentProviderProps {
  /**
   * Provider configuration
   */
  config: AgentProviderConfig

  /**
   * Child components
   */
  children: ReactNode
}

/**
 * Context value provided by AgentProvider
 */
export interface AgentContextValue {
  /**
   * Default adapter
   */
  adapter: ModelAdapter

  /**
   * Project root
   */
  projectRoot: string

  /**
   * Sandbox config
   */
  sandbox?: Partial<SandboxConfig> | undefined

  /**
   * Logging config
   */
  observability?: Partial<LoggingConfig> | undefined

  /**
   * Get an agent by name
   */
  getAgent(name: string): Agent | undefined

  /**
   * Register an agent
   */
  registerAgent(name: string, agent: Agent): void

  /**
   * Skill registry
   */
  skillRegistry?: SkillRegistry | undefined

  /**
   * Skill discovery error (if any)
   */
  skillDiscoveryError?: Error | undefined

  /**
   * Whether skill discovery is in progress
   */
  isDiscoveringSkills: boolean
}

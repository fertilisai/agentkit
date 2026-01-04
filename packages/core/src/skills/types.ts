/**
 * Skill metadata - loaded at L1 (always available)
 * Note: Optional properties use `| undefined` to align with parsed frontmatter
 */
export interface SkillMetadata {
  /**
   * Unique name for the skill
   */
  name: string

  /**
   * Description of what the skill does
   */
  description: string

  /**
   * Keywords that trigger this skill
   */
  triggers?: string[] | undefined

  /**
   * Version of the skill
   */
  version?: string | undefined

  /**
   * Author of the skill
   */
  author?: string | undefined

  /**
   * Tags for categorization
   */
  tags?: string[] | undefined
}

/**
 * Skill loading level
 */
export type SkillLoadLevel = 'metadata' | 'instructions' | 'resources'

/**
 * A skill with its content
 */
export interface Skill {
  /**
   * Skill metadata (always present)
   */
  metadata: SkillMetadata

  /**
   * Instructions content from SKILL.md body (L2)
   */
  instructions?: string | undefined

  /**
   * Current load level
   */
  loadLevel: SkillLoadLevel

  /**
   * Path to the skill directory
   */
  path: string

  /**
   * Available scripts (L3)
   */
  scripts?: string[] | undefined

  /**
   * Available resources/templates (L3)
   */
  resources?: string[] | undefined
}

/**
 * Configuration for defining a skill programmatically
 */
export interface SkillDefinitionConfig {
  /**
   * Unique name for the skill
   */
  name: string

  /**
   * Description of what the skill does
   */
  description: string

  /**
   * Keywords that trigger this skill
   */
  triggers?: string[]

  /**
   * Instructions for using the skill
   */
  instructions: string

  /**
   * Executable scripts
   */
  scripts?: Record<string, SkillScript>

  /**
   * Tags for categorization
   */
  tags?: string[]
}

/**
 * A skill script function
 */
export type SkillScript = (...args: unknown[]) => Promise<unknown>

/**
 * Result of executing a skill script
 */
export interface ScriptResult {
  /**
   * Whether the script executed successfully
   */
  success: boolean

  /**
   * Exit code (for shell scripts)
   */
  exitCode: number

  /**
   * Standard output
   */
  stdout: string

  /**
   * Standard error
   */
  stderr: string

  /**
   * Execution duration in milliseconds
   */
  duration: number

  /**
   * Error if execution failed
   */
  error?: Error
}

/**
 * Configuration for script execution
 */
export interface ScriptExecutorConfig {
  /**
   * Working directory for script execution
   * @default skill's directory
   */
  cwd?: string

  /**
   * Environment variables to pass to the script
   */
  env?: Record<string, string>

  /**
   * Timeout in milliseconds
   * @default 30000
   */
  timeout?: number

  /**
   * Whether to inherit environment variables from parent process
   * @default true
   */
  inheritEnv?: boolean
}

/**
 * Default script executor configuration
 */
export const DEFAULT_SCRIPT_EXECUTOR_CONFIG: Required<Omit<ScriptExecutorConfig, 'cwd'>> = {
  env: {},
  timeout: 30000,
  inheritEnv: true,
}

/**
 * Loaded resource content
 */
export interface ResourceContent {
  /**
   * Resource name/path
   */
  name: string

  /**
   * Raw content of the resource
   */
  content: string

  /**
   * File extension (e.g., 'md', 'json', 'yaml')
   */
  extension: string

  /**
   * Size in bytes
   */
  size: number
}

/**
 * Script executor interface
 */
export interface ScriptExecutor {
  /**
   * Execute a script by name
   */
  execute(
    skill: Skill,
    scriptName: string,
    args?: string[],
    config?: ScriptExecutorConfig
  ): Promise<ScriptResult>

  /**
   * Check if a script type is supported
   */
  isSupported(scriptName: string): boolean

  /**
   * List supported script extensions
   */
  supportedExtensions(): string[]
}

/**
 * Resource loader interface
 */
export interface ResourceLoader {
  /**
   * Load a resource by name
   */
  load(skill: Skill, resourceName: string): Promise<ResourceContent | null>

  /**
   * Load all resources for a skill
   */
  loadAll(skill: Skill): Promise<ResourceContent[]>

  /**
   * Check if a resource exists
   */
  exists(skill: Skill, resourceName: string): Promise<boolean>
}

/**
 * Skill registry interface
 */
export interface SkillRegistry {
  /**
   * List all known skills (metadata only)
   */
  list(): SkillMetadata[]

  /**
   * Get a skill by name
   */
  get(name: string): Skill | undefined

  /**
   * Check if a skill exists
   */
  has(name: string): boolean

  /**
   * Load a skill to a specific level
   */
  load(name: string, level?: SkillLoadLevel): Promise<Skill>

  /**
   * Find skills matching trigger keywords
   */
  matchTriggers(query: string): SkillMetadata[]

  /**
   * Register a new skill
   */
  register(skill: Skill): void

  /**
   * Get skill count
   */
  count(): number
}

/**
 * Options for discovering skills
 */
export interface DiscoverSkillsOptions {
  /**
   * Paths to search for skills
   */
  paths: string[]

  /**
   * Whether to load instructions immediately
   * @default false
   */
  loadInstructions?: boolean
}

/**
 * SKILL.md frontmatter format
 */
export interface SkillFrontmatter {
  name: string
  description: string
  triggers?: string[]
  version?: string
  author?: string
  tags?: string[]
}

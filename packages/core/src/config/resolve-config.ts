import * as path from 'node:path'
import * as os from 'node:os'
import { pathExists, readFile } from '../utils/fs-utils.js'
import { DEFAULT_SANDBOX_CONFIG } from '../sandbox/types.js'
import { DEFAULT_CONTEXT_CONFIG } from '../context/types.js'
import type {
  GlobalConfig,
  ProjectConfig,
  AgentFileConfig,
  ResolvedConfig,
  LoggingConfig,
} from './types.js'
import { findAgentMd, formatAsSystemPrompt } from './agent-md-parser.js'
import { logger, LogCategory } from '../utils/logger.js'

/**
 * Default logging configuration
 */
const DEFAULT_LOGGING_CONFIG: LoggingConfig = {
  level: 'info',
  outputs: ['file'],
  directory: '.project/logs',
}

/**
 * Default resolved configuration
 */
const DEFAULT_RESOLVED: Omit<ResolvedConfig, 'agentMdContent'> = {
  name: 'agent',
  sandbox: {
    root: process.cwd(),
    ...DEFAULT_SANDBOX_CONFIG,
  },
  context: DEFAULT_CONTEXT_CONFIG,
  observability: DEFAULT_LOGGING_CONFIG,
  tools: [],
  skills: [],
  maxIterations: 20,
  skillPaths: ['.project/skills'],
  toolPaths: ['.project/tools'],
}

/**
 * Get the global config directory (~/.agentkit)
 */
export function getGlobalConfigDir(): string {
  return path.join(os.homedir(), '.agentkit')
}

/**
 * Get the project config directory (.project)
 */
export function getProjectConfigDir(projectRoot: string = process.cwd()): string {
  return path.join(projectRoot, '.project')
}

/**
 * Load global configuration from ~/.agentkit/config.json
 */
export async function loadGlobalConfig(): Promise<GlobalConfig | null> {
  const configPath = path.join(getGlobalConfigDir(), 'config.json')

  if (!(await pathExists(configPath))) {
    return null
  }

  try {
    const content = await readFile(configPath)
    return JSON.parse(content) as GlobalConfig
  } catch {
    logger.warn(LogCategory.Config, `Failed to parse global config at ${configPath}`)
    return null
  }
}

/**
 * Load project configuration from .project/config.json
 */
export async function loadProjectConfig(
  projectRoot: string = process.cwd()
): Promise<ProjectConfig | null> {
  const configPath = path.join(getProjectConfigDir(projectRoot), 'config.json')

  if (!(await pathExists(configPath))) {
    return null
  }

  try {
    const content = await readFile(configPath)
    return JSON.parse(content) as ProjectConfig
  } catch {
    logger.warn(LogCategory.Config, `Failed to parse project config at ${configPath}`)
    return null
  }
}

/**
 * Resolve configuration from all sources
 *
 * Priority (highest to lowest):
 * 1. Inline options
 * 2. Project config (.project/config.json)
 * 3. Global config (~/.agentkit/config.json)
 * 4. Defaults
 */
export async function resolveConfig(
  inlineConfig: Partial<AgentFileConfig> = {},
  projectRoot: string = process.cwd()
): Promise<ResolvedConfig> {
  // Load configs
  const globalConfig = await loadGlobalConfig()
  const projectConfig = await loadProjectConfig(projectRoot)

  // Find and load AGENT.md
  const agentMd = await findAgentMd(projectRoot)
  const agentMdContent = agentMd ? formatAsSystemPrompt(agentMd) : undefined

  // Merge sandbox configs
  const sandbox = {
    root: projectRoot,
    ...DEFAULT_SANDBOX_CONFIG,
    ...(globalConfig?.sandbox ?? {}),
    ...(projectConfig?.sandbox ?? {}),
    ...(inlineConfig.sandbox ?? {}),
  }

  // Merge context configs
  const context = {
    ...DEFAULT_CONTEXT_CONFIG,
    ...(projectConfig?.context ?? {}),
    ...(inlineConfig.context ?? {}),
  }

  // Merge logging configs
  const observability = {
    ...DEFAULT_LOGGING_CONFIG,
    ...(globalConfig?.observability ?? {}),
    ...(projectConfig?.observability ?? {}),
    ...(inlineConfig.observability ?? {}),
  }

  // Merge skill paths
  const skillPaths = [
    ...DEFAULT_RESOLVED.skillPaths,
    ...(globalConfig?.skillPaths ?? [path.join(getGlobalConfigDir(), 'skills')]),
    ...(projectConfig?.skillPaths ?? []),
  ]

  // Merge tool paths
  const toolPaths = [
    ...DEFAULT_RESOLVED.toolPaths,
    ...(globalConfig?.toolPaths ?? [path.join(getGlobalConfigDir(), 'tools')]),
    ...(projectConfig?.toolPaths ?? []),
  ]

  // Merge tools and skills
  const tools = [
    ...(projectConfig?.tools ?? []),
    ...(inlineConfig.tools ?? []),
  ]

  const skills = [
    ...(projectConfig?.skills ?? []),
    ...(inlineConfig.skills ?? []),
  ]

  const resolved: ResolvedConfig = {
    name: inlineConfig.name ?? projectConfig?.name ?? DEFAULT_RESOLVED.name,
    sandbox,
    context,
    observability,
    tools: [...new Set(tools)], // Deduplicate
    skills: [...new Set(skills)], // Deduplicate
    maxIterations:
      inlineConfig.maxIterations ??
      projectConfig?.maxIterations ??
      DEFAULT_RESOLVED.maxIterations,
    skillPaths: [...new Set(skillPaths)], // Deduplicate
    toolPaths: [...new Set(toolPaths)], // Deduplicate
  }

  if (agentMdContent) {
    resolved.agentMdContent = agentMdContent
  }

  return resolved
}

/**
 * Create default project configuration files
 */
export async function initProjectConfig(
  projectRoot: string = process.cwd()
): Promise<void> {
  const { writeFile, mkdir } = await import('../utils/fs-utils.js')
  const projectDir = getProjectConfigDir(projectRoot)

  // Create .project directory structure
  await mkdir(path.join(projectDir, 'skills'))
  await mkdir(path.join(projectDir, 'tools'))
  await mkdir(path.join(projectDir, 'workflows'))
  await mkdir(path.join(projectDir, 'memory'))
  await mkdir(path.join(projectDir, 'logs'))

  // Create default config
  const defaultConfig: ProjectConfig = {
    projectName: path.basename(projectRoot),
    tools: ['read', 'write', 'edit', 'glob', 'grep'],
    skills: [],
    maxIterations: 20,
  }

  await writeFile(
    path.join(projectDir, 'config.json'),
    JSON.stringify(defaultConfig, null, 2)
  )
}

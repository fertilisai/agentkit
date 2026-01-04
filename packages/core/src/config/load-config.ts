import type { AgentFileConfig, ResolvedConfig } from './types.js'
import { resolveConfig, loadGlobalConfig, loadProjectConfig } from './resolve-config.js'

/**
 * Load and resolve configuration for an agent
 *
 * @example
 * ```typescript
 * const config = await loadConfig({
 *   tools: ['read', 'write', 'edit'],
 *   maxIterations: 30
 * })
 * ```
 */
export async function loadConfig(
  inlineConfig: Partial<AgentFileConfig> = {},
  projectRoot: string = process.cwd()
): Promise<ResolvedConfig> {
  return resolveConfig(inlineConfig, projectRoot)
}

/**
 * Load only the global configuration
 */
export { loadGlobalConfig }

/**
 * Load only the project configuration
 */
export { loadProjectConfig }

/**
 * Quick helper to get resolved config with defaults
 */
export async function getConfig(
  projectRoot: string = process.cwd()
): Promise<ResolvedConfig> {
  return loadConfig({}, projectRoot)
}

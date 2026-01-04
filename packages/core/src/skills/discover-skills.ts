import * as path from 'node:path'
import { pathExists, readDirWithTypes } from '../utils/fs-utils.js'
import type { SkillRegistry, DiscoverSkillsOptions, Skill } from './types.js'
import { createSkillRegistry } from './skill-registry.js'
import { loadSkillFromDir } from './skill-parser.js'

/**
 * Discover skills from multiple paths
 *
 * @example
 * ```typescript
 * const registry = await discoverSkills({
 *   paths: [
 *     '~/.agentkit/skills',
 *     '.project/skills'
 *   ]
 * })
 *
 * console.log(registry.list()) // All skill metadata
 * ```
 */
export async function discoverSkills(
  options: DiscoverSkillsOptions
): Promise<SkillRegistry> {
  const registry = createSkillRegistry()

  for (const searchPath of options.paths) {
    // Expand ~ to home directory
    const expandedPath = searchPath.replace(/^~/, process.env['HOME'] ?? '')

    if (!(await pathExists(expandedPath))) {
      continue
    }

    // Get directories in the search path
    const entries = await readDirWithTypes(expandedPath)
    const directories = entries.filter((e) => e.isDirectory)

    for (const dir of directories) {
      const skillDir = path.join(expandedPath, dir.name)
      const loadLevel = options.loadInstructions ? 'instructions' : 'metadata'

      const skill = await loadSkillFromDir(skillDir, loadLevel)

      if (skill) {
        registry.register(skill)
      }
    }
  }

  return registry
}

/**
 * Discover skills from default paths
 */
export async function discoverDefaultSkills(
  projectRoot: string = process.cwd()
): Promise<SkillRegistry> {
  const homeDir = process.env['HOME'] ?? ''

  return discoverSkills({
    paths: [
      path.join(homeDir, '.agentkit', 'skills'),
      path.join(projectRoot, '.project', 'skills'),
    ],
  })
}

/**
 * Find a single skill by name across multiple paths
 */
export async function findSkill(
  name: string,
  searchPaths: string[]
): Promise<Skill | null> {
  for (const searchPath of searchPaths) {
    const expandedPath = searchPath.replace(/^~/, process.env['HOME'] ?? '')
    const skillDir = path.join(expandedPath, name)

    if (await pathExists(skillDir)) {
      return loadSkillFromDir(skillDir, 'instructions')
    }
  }

  return null
}

/**
 * Resolve skill paths from config
 */
export function resolveSkillPaths(
  skillPaths: string[],
  projectRoot: string = process.cwd()
): string[] {
  const homeDir = process.env['HOME'] ?? ''

  return skillPaths.map((p) => {
    // Expand home directory
    if (p.startsWith('~')) {
      return p.replace(/^~/, homeDir)
    }
    // Make relative paths absolute
    if (!path.isAbsolute(p)) {
      return path.join(projectRoot, p)
    }
    return p
  })
}

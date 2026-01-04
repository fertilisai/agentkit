import type { Skill, SkillRegistry, SkillLoadLevel } from './types.js'
import { findSkill } from './discover-skills.js'
import { logger, LogCategory } from '../utils/logger.js'

/**
 * Load a skill by name from the registry or search paths
 *
 * @example
 * ```typescript
 * // Load from registry (already discovered)
 * const skill = await loadSkill('pdf-processor', registry)
 *
 * // Load directly by searching paths
 * const skill = await loadSkill('pdf-processor', null, {
 *   searchPaths: ['.project/skills', '~/.agentkit/skills']
 * })
 * ```
 */
export async function loadSkill(
  name: string,
  registry?: SkillRegistry | null,
  options?: {
    searchPaths?: string[]
    level?: SkillLoadLevel
  }
): Promise<Skill | null> {
  const level = options?.level ?? 'instructions'

  // Try registry first
  if (registry) {
    if (registry.has(name)) {
      return registry.load(name, level)
    }
  }

  // Search paths if provided
  if (options?.searchPaths) {
    const skill = await findSkill(name, options.searchPaths)
    if (skill && registry) {
      registry.register(skill)
    }
    return skill
  }

  return null
}

/**
 * Load multiple skills by name
 */
export async function loadSkills(
  names: string[],
  registry: SkillRegistry,
  level: SkillLoadLevel = 'instructions'
): Promise<Map<string, Skill>> {
  const loaded = new Map<string, Skill>()

  for (const name of names) {
    try {
      const skill = await registry.load(name, level)
      loaded.set(name, skill)
    } catch {
      // Skip skills that fail to load
      logger.warn(LogCategory.Skills, `Failed to load skill: ${name}`)
    }
  }

  return loaded
}

/**
 * Get instructions from multiple skills combined
 */
export function combineSkillInstructions(skills: Skill[]): string {
  const parts: string[] = []

  for (const skill of skills) {
    if (skill.instructions) {
      parts.push(`## ${skill.metadata.name}\n\n${skill.instructions}`)
    }
  }

  return parts.join('\n\n---\n\n')
}

/**
 * Auto-load skills based on trigger matching
 */
export async function autoLoadSkills(
  query: string,
  registry: SkillRegistry
): Promise<Skill[]> {
  const matches = registry.matchTriggers(query)
  const skills: Skill[] = []

  for (const metadata of matches) {
    try {
      const skill = await registry.load(metadata.name, 'instructions')
      skills.push(skill)
    } catch {
      // Skip skills that fail to load
    }
  }

  return skills
}

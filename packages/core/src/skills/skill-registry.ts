import type {
  Skill,
  SkillMetadata,
  SkillRegistry,
  SkillLoadLevel,
  ScriptResult,
  ScriptExecutorConfig,
  ResourceContent,
  ScriptExecutor,
  ResourceLoader,
} from './types.js'
import { loadSkillFromDir } from './skill-parser.js'
import { DefaultScriptExecutor } from './script-executor.js'
import { DefaultResourceLoader } from './resource-loader.js'

/**
 * Extended skill registry with L3 capabilities
 */
export interface ExtendedSkillRegistry extends SkillRegistry {
  /**
   * Execute a script from a skill
   */
  executeScript(
    skillName: string,
    scriptName: string,
    args?: string[],
    config?: ScriptExecutorConfig
  ): Promise<ScriptResult>

  /**
   * Load a resource from a skill
   */
  loadResource(skillName: string, resourceName: string): Promise<ResourceContent | null>

  /**
   * Load all resources from a skill
   */
  loadAllResources(skillName: string): Promise<ResourceContent[]>

  /**
   * Check if a script exists in a skill
   */
  hasScript(skillName: string, scriptName: string): boolean

  /**
   * Check if a resource exists in a skill
   */
  hasResource(skillName: string, resourceName: string): Promise<boolean>
}

/**
 * In-memory skill registry with lazy loading and L3 capabilities
 */
export class InMemorySkillRegistry implements ExtendedSkillRegistry {
  private skills: Map<string, Skill> = new Map()
  private scriptExecutor: ScriptExecutor
  private resourceLoader: ResourceLoader

  constructor(
    scriptExecutor?: ScriptExecutor,
    resourceLoader?: ResourceLoader
  ) {
    this.scriptExecutor = scriptExecutor ?? new DefaultScriptExecutor()
    this.resourceLoader = resourceLoader ?? new DefaultResourceLoader()
  }

  /**
   * List all known skills (metadata only)
   */
  list(): SkillMetadata[] {
    return Array.from(this.skills.values()).map((s) => s.metadata)
  }

  /**
   * Get a skill by name
   */
  get(name: string): Skill | undefined {
    return this.skills.get(name)
  }

  /**
   * Check if a skill exists
   */
  has(name: string): boolean {
    return this.skills.has(name)
  }

  /**
   * Load a skill to a specific level
   */
  async load(
    name: string,
    level: SkillLoadLevel = 'instructions'
  ): Promise<Skill> {
    const existing = this.skills.get(name)

    if (!existing) {
      throw new Error(`Skill not found: ${name}`)
    }

    // Check if already loaded to requested level
    const levelOrder: SkillLoadLevel[] = ['metadata', 'instructions', 'resources']
    const currentIndex = levelOrder.indexOf(existing.loadLevel)
    const requestedIndex = levelOrder.indexOf(level)

    if (currentIndex >= requestedIndex) {
      return existing
    }

    // Need to reload with higher level
    const reloaded = await loadSkillFromDir(existing.path, level)
    if (!reloaded) {
      throw new Error(`Failed to reload skill: ${name}`)
    }

    this.skills.set(name, reloaded)
    return reloaded
  }

  /**
   * Find skills matching trigger keywords
   */
  matchTriggers(query: string): SkillMetadata[] {
    const queryLower = query.toLowerCase()
    const matches: SkillMetadata[] = []

    for (const skill of this.skills.values()) {
      const triggers = skill.metadata.triggers ?? []

      // Check if any trigger matches
      const hasMatch = triggers.some((trigger) =>
        queryLower.includes(trigger.toLowerCase())
      )

      // Also check if query contains skill name
      const nameMatch = queryLower.includes(
        skill.metadata.name.toLowerCase()
      )

      if (hasMatch || nameMatch) {
        matches.push(skill.metadata)
      }
    }

    return matches
  }

  /**
   * Register a new skill
   */
  register(skill: Skill): void {
    this.skills.set(skill.metadata.name, skill)
  }

  /**
   * Get skill count
   */
  count(): number {
    return this.skills.size
  }

  /**
   * Clear all skills
   */
  clear(): void {
    this.skills.clear()
  }

  /**
   * Get all skills as an array
   */
  getAll(): Skill[] {
    return Array.from(this.skills.values())
  }

  /**
   * Get skills by tag
   */
  getByTag(tag: string): Skill[] {
    return this.getAll().filter((skill) =>
      skill.metadata.tags?.includes(tag)
    )
  }

  // ============================================================================
  // L3 Capabilities
  // ============================================================================

  /**
   * Execute a script from a skill
   */
  async executeScript(
    skillName: string,
    scriptName: string,
    args: string[] = [],
    config?: ScriptExecutorConfig
  ): Promise<ScriptResult> {
    const skill = this.skills.get(skillName)

    if (!skill) {
      return {
        success: false,
        exitCode: 1,
        stdout: '',
        stderr: `Skill not found: ${skillName}`,
        duration: 0,
        error: new Error(`Skill not found: ${skillName}`),
      }
    }

    // Ensure skill is loaded to resources level
    if (skill.loadLevel !== 'resources') {
      await this.load(skillName, 'resources')
    }

    return this.scriptExecutor.execute(skill, scriptName, args, config)
  }

  /**
   * Load a resource from a skill
   */
  async loadResource(skillName: string, resourceName: string): Promise<ResourceContent | null> {
    const skill = this.skills.get(skillName)

    if (!skill) {
      return null
    }

    return this.resourceLoader.load(skill, resourceName)
  }

  /**
   * Load all resources from a skill
   */
  async loadAllResources(skillName: string): Promise<ResourceContent[]> {
    const skill = this.skills.get(skillName)

    if (!skill) {
      return []
    }

    return this.resourceLoader.loadAll(skill)
  }

  /**
   * Check if a script exists in a skill
   */
  hasScript(skillName: string, scriptName: string): boolean {
    const skill = this.skills.get(skillName)

    if (!skill || !skill.scripts) {
      return false
    }

    return skill.scripts.includes(scriptName)
  }

  /**
   * Check if a resource exists in a skill
   */
  async hasResource(skillName: string, resourceName: string): Promise<boolean> {
    const skill = this.skills.get(skillName)

    if (!skill) {
      return false
    }

    return this.resourceLoader.exists(skill, resourceName)
  }
}

/**
 * Create a new skill registry with L3 capabilities
 */
export function createSkillRegistry(
  scriptExecutor?: ScriptExecutor,
  resourceLoader?: ResourceLoader
): ExtendedSkillRegistry {
  return new InMemorySkillRegistry(scriptExecutor, resourceLoader)
}

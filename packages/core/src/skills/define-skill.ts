import type { Skill, SkillDefinitionConfig, SkillScript } from './types.js'

/**
 * Define a skill programmatically (as an alternative to SKILL.md)
 *
 * @example
 * ```typescript
 * const mySkill = defineSkill({
 *   name: 'data-viz',
 *   description: 'Create charts and visualizations from data',
 *   triggers: ['chart', 'graph', 'visualize'],
 *   instructions: `
 *     Use D3.js for complex visualizations.
 *     Use Chart.js for simple charts.
 *     Always include axis labels and legends.
 *   `,
 *   scripts: {
 *     'generate-chart': async (data, type) => {
 *       // Implementation
 *     }
 *   }
 * })
 * ```
 */
export function defineSkill(config: SkillDefinitionConfig): Skill {
  return {
    metadata: {
      name: config.name,
      description: config.description,
      triggers: config.triggers,
      tags: config.tags,
    },
    instructions: config.instructions,
    loadLevel: 'resources', // Programmatic skills are fully loaded
    path: '<programmatic>',
    scripts: config.scripts ? Object.keys(config.scripts) : undefined,
  }
}

/**
 * Create a skill builder for fluent API
 */
export function skillBuilder(name: string) {
  const config: Partial<SkillDefinitionConfig> = { name }

  return {
    description(desc: string) {
      config.description = desc
      return this
    },

    triggers(...triggers: string[]) {
      config.triggers = triggers
      return this
    },

    instructions(inst: string) {
      config.instructions = inst
      return this
    },

    script(name: string, fn: SkillScript) {
      if (!config.scripts) {
        config.scripts = {}
      }
      config.scripts[name] = fn
      return this
    },

    tags(...tags: string[]) {
      config.tags = tags
      return this
    },

    build(): Skill {
      if (!config.description) {
        throw new Error('Skill description is required')
      }
      if (!config.instructions) {
        throw new Error('Skill instructions are required')
      }

      return defineSkill(config as SkillDefinitionConfig)
    },
  }
}

/**
 * Create a minimal skill with just a name and instructions
 */
export function quickSkill(name: string, instructions: string): Skill {
  return defineSkill({
    name,
    description: instructions.slice(0, 100),
    instructions,
  })
}

import { describe, it, expect } from 'vitest'
import { defineSkill, skillBuilder, quickSkill } from './define-skill.js'

describe('define-skill', () => {
  describe('defineSkill', () => {
    it('should create skill with basic config', () => {
      const skill = defineSkill({
        name: 'test-skill',
        description: 'A test skill',
        instructions: 'Follow these instructions',
      })

      expect(skill.metadata.name).toBe('test-skill')
      expect(skill.metadata.description).toBe('A test skill')
      expect(skill.instructions).toBe('Follow these instructions')
      expect(skill.loadLevel).toBe('resources')
      expect(skill.path).toBe('<programmatic>')
    })

    it('should include triggers', () => {
      const skill = defineSkill({
        name: 'my-skill',
        description: 'Description',
        instructions: 'Instructions',
        triggers: ['activate', 'run skill'],
      })

      expect(skill.metadata.triggers).toEqual(['activate', 'run skill'])
    })

    it('should include tags', () => {
      const skill = defineSkill({
        name: 'tagged-skill',
        description: 'Description',
        instructions: 'Instructions',
        tags: ['test', 'demo'],
      })

      expect(skill.metadata.tags).toEqual(['test', 'demo'])
    })

    it('should include scripts names', () => {
      const skill = defineSkill({
        name: 'scripted-skill',
        description: 'Description',
        instructions: 'Instructions',
        scripts: {
          'run-task': async () => 'result',
          'cleanup': async () => {},
        },
      })

      expect(skill.scripts).toContain('run-task')
      expect(skill.scripts).toContain('cleanup')
    })

    it('should not include scripts if none provided', () => {
      const skill = defineSkill({
        name: 'no-scripts',
        description: 'Description',
        instructions: 'Instructions',
      })

      expect(skill.scripts).toBeUndefined()
    })
  })

  describe('skillBuilder', () => {
    it('should build skill with fluent API', () => {
      const skill = skillBuilder('fluent-skill')
        .description('Built with builder')
        .instructions('Do the thing')
        .build()

      expect(skill.metadata.name).toBe('fluent-skill')
      expect(skill.metadata.description).toBe('Built with builder')
      expect(skill.instructions).toBe('Do the thing')
    })

    it('should support chaining triggers', () => {
      const skill = skillBuilder('triggers-skill')
        .description('Description')
        .triggers('trigger1', 'trigger2', 'trigger3')
        .instructions('Instructions')
        .build()

      expect(skill.metadata.triggers).toEqual(['trigger1', 'trigger2', 'trigger3'])
    })

    it('should support adding scripts', () => {
      const skill = skillBuilder('scripts-skill')
        .description('Description')
        .instructions('Instructions')
        .script('run', async () => 'done')
        .script('check', async () => true)
        .build()

      expect(skill.scripts).toContain('run')
      expect(skill.scripts).toContain('check')
    })

    it('should support tags', () => {
      const skill = skillBuilder('tags-skill')
        .description('Description')
        .instructions('Instructions')
        .tags('tag1', 'tag2')
        .build()

      expect(skill.metadata.tags).toEqual(['tag1', 'tag2'])
    })

    it('should throw if description missing', () => {
      expect(() => {
        skillBuilder('no-desc')
          .instructions('Instructions')
          .build()
      }).toThrow('description is required')
    })

    it('should throw if instructions missing', () => {
      expect(() => {
        skillBuilder('no-inst')
          .description('Description')
          .build()
      }).toThrow('instructions are required')
    })

    it('should allow method chaining in any order', () => {
      const skill = skillBuilder('order-test')
        .instructions('Instructions first')
        .tags('tag')
        .description('Description second')
        .triggers('trigger')
        .build()

      expect(skill.metadata.name).toBe('order-test')
      expect(skill.instructions).toBe('Instructions first')
      expect(skill.metadata.description).toBe('Description second')
    })
  })

  describe('quickSkill', () => {
    it('should create minimal skill', () => {
      const skill = quickSkill('quick', 'Just do it')

      expect(skill.metadata.name).toBe('quick')
      expect(skill.instructions).toBe('Just do it')
    })

    it('should use first 100 chars of instructions as description', () => {
      const longInstructions = 'x'.repeat(200)
      const skill = quickSkill('long-desc', longInstructions)

      expect(skill.metadata.description).toHaveLength(100)
    })

    it('should use full instructions if shorter than 100 chars', () => {
      const skill = quickSkill('short', 'Short instructions')

      expect(skill.metadata.description).toBe('Short instructions')
    })
  })
})

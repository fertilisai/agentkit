import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  InMemorySkillRegistry,
  createSkillRegistry,
} from './skill-registry.js'
import type { Skill } from './types.js'

// Mock skill-parser
vi.mock('./skill-parser.js', () => ({
  loadSkillFromDir: vi.fn(),
}))

describe('InMemorySkillRegistry', () => {
  let registry: InMemorySkillRegistry

  const createTestSkill = (name: string, overrides: Partial<Skill> = {}): Skill => ({
    metadata: {
      name,
      description: `Test skill: ${name}`,
      triggers: [`use ${name}`, name],
      tags: ['test'],
      ...overrides.metadata,
    },
    loadLevel: 'metadata',
    path: `/skills/${name}`,
    ...overrides,
  })

  beforeEach(() => {
    registry = new InMemorySkillRegistry()
  })

  describe('register', () => {
    it('should register a skill', () => {
      const skill = createTestSkill('test-skill')
      registry.register(skill)

      expect(registry.has('test-skill')).toBe(true)
    })

    it('should overwrite existing skill with same name', () => {
      const skill1 = createTestSkill('test', { path: '/path1' })
      const skill2 = createTestSkill('test', { path: '/path2' })

      registry.register(skill1)
      registry.register(skill2)

      expect(registry.get('test')?.path).toBe('/path2')
    })
  })

  describe('list', () => {
    it('should return empty array when no skills', () => {
      expect(registry.list()).toEqual([])
    })

    it('should list all skill metadata', () => {
      registry.register(createTestSkill('skill1'))
      registry.register(createTestSkill('skill2'))

      const list = registry.list()

      expect(list).toHaveLength(2)
      expect(list.map((s) => s.name)).toContain('skill1')
      expect(list.map((s) => s.name)).toContain('skill2')
    })
  })

  describe('get', () => {
    it('should return skill by name', () => {
      const skill = createTestSkill('my-skill')
      registry.register(skill)

      expect(registry.get('my-skill')).toBe(skill)
    })

    it('should return undefined for unknown skill', () => {
      expect(registry.get('unknown')).toBeUndefined()
    })
  })

  describe('has', () => {
    it('should return true for registered skill', () => {
      registry.register(createTestSkill('exists'))
      expect(registry.has('exists')).toBe(true)
    })

    it('should return false for unregistered skill', () => {
      expect(registry.has('missing')).toBe(false)
    })
  })

  describe('load', () => {
    it('should throw for unknown skill', async () => {
      await expect(registry.load('unknown')).rejects.toThrow('Skill not found')
    })

    it('should return skill if already at requested level', async () => {
      const skill = createTestSkill('loaded', {
        loadLevel: 'instructions',
        instructions: 'Do stuff',
      })
      registry.register(skill)

      const loaded = await registry.load('loaded', 'instructions')
      expect(loaded).toBe(skill)
    })

    it('should return skill if at higher level', async () => {
      const skill = createTestSkill('loaded', {
        loadLevel: 'resources',
        instructions: 'Do stuff',
        resources: ['file.md'],
      })
      registry.register(skill)

      const loaded = await registry.load('loaded', 'metadata')
      expect(loaded).toBe(skill)
    })
  })

  describe('matchTriggers', () => {
    beforeEach(() => {
      registry.register(
        createTestSkill('commit', {
          metadata: {
            name: 'commit',
            description: 'Git commits',
            triggers: ['create commit', 'make commit', 'git commit'],
          },
        })
      )
      registry.register(
        createTestSkill('review', {
          metadata: {
            name: 'review',
            description: 'Code review',
            triggers: ['review code', 'code review'],
          },
        })
      )
    })

    it('should match trigger keywords', () => {
      const matches = registry.matchTriggers('I want to create commit')

      expect(matches).toHaveLength(1)
      expect(matches[0]?.name).toBe('commit')
    })

    it('should match skill name', () => {
      const matches = registry.matchTriggers('run commit skill')

      expect(matches).toHaveLength(1)
    })

    it('should be case insensitive', () => {
      const matches = registry.matchTriggers('Create Commit')

      expect(matches).toHaveLength(1)
    })

    it('should return empty for no matches', () => {
      const matches = registry.matchTriggers('something unrelated')

      expect(matches).toHaveLength(0)
    })

    it('should return multiple matches', () => {
      registry.register(
        createTestSkill('git-helper', {
          metadata: {
            name: 'git-helper',
            description: 'Git helper',
            triggers: ['git commit'],
          },
        })
      )

      const matches = registry.matchTriggers('git commit please')

      expect(matches.length).toBeGreaterThanOrEqual(1)
    })
  })

  describe('count', () => {
    it('should return 0 for empty registry', () => {
      expect(registry.count()).toBe(0)
    })

    it('should return skill count', () => {
      registry.register(createTestSkill('a'))
      registry.register(createTestSkill('b'))
      registry.register(createTestSkill('c'))

      expect(registry.count()).toBe(3)
    })
  })

  describe('clear', () => {
    it('should remove all skills', () => {
      registry.register(createTestSkill('a'))
      registry.register(createTestSkill('b'))

      registry.clear()

      expect(registry.count()).toBe(0)
      expect(registry.list()).toEqual([])
    })
  })

  describe('getAll', () => {
    it('should return all skills', () => {
      const skill1 = createTestSkill('skill1')
      const skill2 = createTestSkill('skill2')
      registry.register(skill1)
      registry.register(skill2)

      const all = registry.getAll()

      expect(all).toHaveLength(2)
      expect(all).toContain(skill1)
      expect(all).toContain(skill2)
    })
  })

  describe('getByTag', () => {
    beforeEach(() => {
      registry.register(
        createTestSkill('skill1', {
          metadata: { name: 'skill1', description: '', tags: ['git', 'vcs'] },
        })
      )
      registry.register(
        createTestSkill('skill2', {
          metadata: { name: 'skill2', description: '', tags: ['npm', 'package'] },
        })
      )
      registry.register(
        createTestSkill('skill3', {
          metadata: { name: 'skill3', description: '', tags: ['git', 'github'] },
        })
      )
    })

    it('should return skills with matching tag', () => {
      const gitSkills = registry.getByTag('git')

      expect(gitSkills).toHaveLength(2)
      expect(gitSkills.map((s) => s.metadata.name)).toContain('skill1')
      expect(gitSkills.map((s) => s.metadata.name)).toContain('skill3')
    })

    it('should return empty for unknown tag', () => {
      expect(registry.getByTag('unknown')).toHaveLength(0)
    })
  })
})

describe('createSkillRegistry', () => {
  it('should create registry instance', () => {
    const registry = createSkillRegistry()
    expect(registry).toBeInstanceOf(InMemorySkillRegistry)
  })
})

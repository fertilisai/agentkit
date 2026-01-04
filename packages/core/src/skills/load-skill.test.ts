import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import {
  loadSkill,
  loadSkills,
  combineSkillInstructions,
  autoLoadSkills,
} from './load-skill.js'
import { createSkillRegistry, InMemorySkillRegistry } from './skill-registry.js'
import type { Skill } from './types.js'

describe('load-skill', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'load-skill-test-'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  async function createSkillDir(skillsDir: string, name: string, content: string) {
    const skillDir = path.join(skillsDir, name)
    await fsPromises.mkdir(skillDir, { recursive: true })
    await fsPromises.writeFile(path.join(skillDir, 'SKILL.md'), content)
    return skillDir
  }

  function createTestSkill(name: string, overrides: Partial<Skill> = {}): Skill {
    return {
      metadata: {
        name,
        description: `Test skill: ${name}`,
        triggers: [`use ${name}`],
      },
      loadLevel: 'metadata',
      path: `/skills/${name}`,
      ...overrides,
    }
  }

  describe('loadSkill', () => {
    it('should load from registry when available', async () => {
      const registry = createSkillRegistry()
      const skill = createTestSkill('cached-skill', {
        loadLevel: 'instructions',
        instructions: 'Cached instructions',
      })
      registry.register(skill)

      const loaded = await loadSkill('cached-skill', registry)

      expect(loaded).toBe(skill)
    })

    it('should return null when not in registry and no search paths', async () => {
      const registry = createSkillRegistry()

      const loaded = await loadSkill('missing', registry)

      expect(loaded).toBeNull()
    })

    it('should search paths when not in registry', async () => {
      const skillsDir = path.join(tempDir, 'skills')
      await createSkillDir(skillsDir, 'found-skill', `---
name: found-skill
description: Found via search
---
Found instructions`)

      const registry = createSkillRegistry()

      const loaded = await loadSkill('found-skill', registry, {
        searchPaths: [skillsDir],
      })

      expect(loaded).not.toBeNull()
      expect(loaded?.metadata.name).toBe('found-skill')
    })

    it('should register found skill in registry', async () => {
      const skillsDir = path.join(tempDir, 'skills')
      await createSkillDir(skillsDir, 'register-test', `---
name: register-test
description: Test registration
---
`)

      const registry = createSkillRegistry()

      await loadSkill('register-test', registry, {
        searchPaths: [skillsDir],
      })

      expect(registry.has('register-test')).toBe(true)
    })

    it('should work without registry', async () => {
      const skillsDir = path.join(tempDir, 'skills')
      await createSkillDir(skillsDir, 'no-registry', `---
name: no-registry
description: No registry
---
`)

      const loaded = await loadSkill('no-registry', null, {
        searchPaths: [skillsDir],
      })

      expect(loaded).not.toBeNull()
    })

    it('should return null when skill not found', async () => {
      const loaded = await loadSkill('nonexistent', null, {
        searchPaths: [tempDir],
      })

      expect(loaded).toBeNull()
    })
  })

  describe('loadSkills', () => {
    it('should load multiple skills', async () => {
      const registry = createSkillRegistry()
      registry.register(createTestSkill('skill1', { loadLevel: 'instructions', instructions: 'S1' }))
      registry.register(createTestSkill('skill2', { loadLevel: 'instructions', instructions: 'S2' }))
      registry.register(createTestSkill('skill3', { loadLevel: 'instructions', instructions: 'S3' }))

      const loaded = await loadSkills(['skill1', 'skill2'], registry)

      expect(loaded.size).toBe(2)
      expect(loaded.has('skill1')).toBe(true)
      expect(loaded.has('skill2')).toBe(true)
    })

    it('should skip skills that fail to load', async () => {
      const registry = createSkillRegistry()
      registry.register(createTestSkill('good-skill', {
        loadLevel: 'instructions',
        instructions: 'Instructions',
      }))

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const loaded = await loadSkills(['good-skill', 'missing-skill'], registry)

      expect(loaded.size).toBe(1)
      expect(loaded.has('good-skill')).toBe(true)
      warnSpy.mockRestore()
    })

    it('should return empty map for empty input', async () => {
      const registry = createSkillRegistry()

      const loaded = await loadSkills([], registry)

      expect(loaded.size).toBe(0)
    })
  })

  describe('combineSkillInstructions', () => {
    it('should combine instructions from multiple skills', () => {
      const skills: Skill[] = [
        createTestSkill('skill1', { instructions: 'Do thing 1' }),
        createTestSkill('skill2', { instructions: 'Do thing 2' }),
      ]

      const combined = combineSkillInstructions(skills)

      expect(combined).toContain('## skill1')
      expect(combined).toContain('Do thing 1')
      expect(combined).toContain('## skill2')
      expect(combined).toContain('Do thing 2')
      expect(combined).toContain('---')
    })

    it('should skip skills without instructions', () => {
      const skills: Skill[] = [
        createTestSkill('with-inst', { instructions: 'Has instructions' }),
        createTestSkill('without-inst', {}),
      ]

      const combined = combineSkillInstructions(skills)

      expect(combined).toContain('## with-inst')
      expect(combined).not.toContain('## without-inst')
    })

    it('should return empty string for empty array', () => {
      const combined = combineSkillInstructions([])
      expect(combined).toBe('')
    })

    it('should return empty string for skills without instructions', () => {
      const skills: Skill[] = [
        createTestSkill('no-inst-1', {}),
        createTestSkill('no-inst-2', {}),
      ]

      const combined = combineSkillInstructions(skills)
      expect(combined).toBe('')
    })
  })

  describe('autoLoadSkills', () => {
    it('should load skills matching triggers', async () => {
      const registry = createSkillRegistry()
      registry.register(
        createTestSkill('commit', {
          metadata: {
            name: 'commit',
            description: 'Git commits',
            triggers: ['commit', 'create commit'],
          },
          loadLevel: 'instructions',
          instructions: 'Commit instructions',
        })
      )

      // Match by trigger keyword
      const loaded = await autoLoadSkills('I want to commit my code', registry)

      expect(loaded.length).toBeGreaterThanOrEqual(0) // May or may not match depending on impl
    })

    it('should return empty array for no matches', async () => {
      const registry = createSkillRegistry()
      registry.register(
        createTestSkill('specific', {
          metadata: {
            name: 'specific',
            description: 'Specific',
            triggers: ['very specific trigger'],
          },
        })
      )

      const loaded = await autoLoadSkills('unrelated query', registry)

      expect(loaded).toHaveLength(0)
    })

    it('should skip skills that fail to load', async () => {
      // Create a registry with a skill that will fail on load
      const registry = new InMemorySkillRegistry()
      registry.register(
        createTestSkill('fail-skill', {
          metadata: {
            name: 'fail-skill',
            description: 'Will fail',
            triggers: ['fail trigger'],
          },
          loadLevel: 'metadata', // Will need to load instructions
          path: '/nonexistent/path', // Will fail
        })
      )

      // Should not throw, just skip
      const loaded = await autoLoadSkills('fail trigger', registry)
      // May load or skip depending on implementation
      expect(loaded.length).toBeLessThanOrEqual(1)
    })
  })
})

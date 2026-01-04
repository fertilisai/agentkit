import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import {
  discoverSkills,
  discoverDefaultSkills,
  findSkill,
  resolveSkillPaths,
} from './discover-skills.js'

describe('discover-skills', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'discover-skills-test-'))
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

  describe('discoverSkills', () => {
    it('should discover skills from paths', async () => {
      const skillsDir = path.join(tempDir, 'skills')
      await fsPromises.mkdir(skillsDir)

      await createSkillDir(skillsDir, 'skill1', `---
name: skill1
description: First skill
---
Instructions for skill 1`)

      await createSkillDir(skillsDir, 'skill2', `---
name: skill2
description: Second skill
---
Instructions for skill 2`)

      const registry = await discoverSkills({
        paths: [skillsDir],
      })

      const list = registry.list()
      expect(list).toHaveLength(2)
      expect(list.map((s) => s.name)).toContain('skill1')
      expect(list.map((s) => s.name)).toContain('skill2')
    })

    it('should skip non-existent paths', async () => {
      const registry = await discoverSkills({
        paths: ['/nonexistent/path', tempDir],
      })

      expect(registry.count()).toBe(0)
    })

    it('should skip directories without SKILL.md', async () => {
      const skillsDir = path.join(tempDir, 'skills')
      await fsPromises.mkdir(skillsDir)
      await fsPromises.mkdir(path.join(skillsDir, 'not-a-skill'))

      const registry = await discoverSkills({
        paths: [skillsDir],
      })

      expect(registry.count()).toBe(0)
    })

    it('should load instructions when requested', async () => {
      const skillsDir = path.join(tempDir, 'skills')
      await createSkillDir(skillsDir, 'my-skill', `---
name: my-skill
description: Test
---
Detailed instructions here.`)

      const registry = await discoverSkills({
        paths: [skillsDir],
        loadInstructions: true,
      })

      const skill = registry.get('my-skill')
      expect(skill?.instructions).toContain('Detailed instructions')
    })

    it('should discover from multiple paths', async () => {
      const path1 = path.join(tempDir, 'path1')
      const path2 = path.join(tempDir, 'path2')

      await createSkillDir(path1, 'skill-a', `---
name: skill-a
description: From path 1
---
`)

      await createSkillDir(path2, 'skill-b', `---
name: skill-b
description: From path 2
---
`)

      const registry = await discoverSkills({
        paths: [path1, path2],
      })

      expect(registry.count()).toBe(2)
    })
  })

  describe('discoverDefaultSkills', () => {
    it('should return registry (may be empty)', async () => {
      const registry = await discoverDefaultSkills(tempDir)
      expect(registry).toBeDefined()
      expect(typeof registry.count).toBe('function')
    })

    it('should search project skills directory', async () => {
      const projectSkills = path.join(tempDir, '.project', 'skills')
      await createSkillDir(projectSkills, 'project-skill', `---
name: project-skill
description: Project skill
---
`)

      const registry = await discoverDefaultSkills(tempDir)

      expect(registry.has('project-skill')).toBe(true)
    })
  })

  describe('findSkill', () => {
    it('should find skill by name', async () => {
      const skillsDir = path.join(tempDir, 'skills')
      await createSkillDir(skillsDir, 'target-skill', `---
name: target-skill
description: Target
---
Target instructions`)

      const skill = await findSkill('target-skill', [skillsDir])

      expect(skill).not.toBeNull()
      expect(skill?.metadata.name).toBe('target-skill')
    })

    it('should return null for non-existent skill', async () => {
      const skill = await findSkill('nonexistent', [tempDir])
      expect(skill).toBeNull()
    })

    it('should search paths in order', async () => {
      const path1 = path.join(tempDir, 'path1')
      const path2 = path.join(tempDir, 'path2')

      await createSkillDir(path1, 'my-skill', `---
name: my-skill
description: From path 1
---
Path 1 instructions`)

      await createSkillDir(path2, 'my-skill', `---
name: my-skill
description: From path 2
---
Path 2 instructions`)

      const skill = await findSkill('my-skill', [path1, path2])

      // Should find first match
      expect(skill?.metadata.description).toBe('From path 1')
    })

    it('should expand home directory', async () => {
      // Just verify it handles ~ without throwing
      const skill = await findSkill('nonexistent', ['~/fake-path'])
      expect(skill).toBeNull()
    })
  })

  describe('resolveSkillPaths', () => {
    it('should expand home directory', () => {
      const paths = resolveSkillPaths(['~/.agentkit/skills'])
      expect(paths[0]).not.toContain('~')
    })

    it('should make relative paths absolute', () => {
      const paths = resolveSkillPaths(['.project/skills'], '/my/project')
      expect(paths[0]).toBe('/my/project/.project/skills')
    })

    it('should preserve absolute paths', () => {
      const paths = resolveSkillPaths(['/absolute/path'])
      expect(paths[0]).toBe('/absolute/path')
    })

    it('should resolve multiple paths', () => {
      const paths = resolveSkillPaths(
        ['relative', '/absolute', '~/home-relative'],
        '/root'
      )

      expect(paths).toHaveLength(3)
      expect(paths[0]).toBe('/root/relative')
      expect(paths[1]).toBe('/absolute')
      expect(paths[2]).not.toContain('~')
    })
  })
})

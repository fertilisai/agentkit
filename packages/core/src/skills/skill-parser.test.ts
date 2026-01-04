import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import {
  parseSkillMd,
  loadSkillFromDir,
  getSkillResource,
  getAdditionalInstructions,
} from './skill-parser.js'

describe('skill-parser', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'skill-test-'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('parseSkillMd', () => {
    it('should return null for non-existent file', async () => {
      const result = await parseSkillMd('/nonexistent/SKILL.md')
      expect(result).toBeNull()
    })

    it('should parse SKILL.md with frontmatter', async () => {
      const skillDir = path.join(tempDir, 'my-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(
        path.join(skillDir, 'SKILL.md'),
        `---
name: my-skill
description: A test skill
triggers:
  - run skill
  - use skill
version: 1.0.0
author: Test Author
tags:
  - test
  - example
---
# My Skill

Instructions for using this skill.
`
      )

      const result = await parseSkillMd(path.join(skillDir, 'SKILL.md'))

      expect(result).not.toBeNull()
      expect(result?.metadata.name).toBe('my-skill')
      expect(result?.metadata.description).toBe('A test skill')
      expect(result?.metadata.triggers).toEqual(['run skill', 'use skill'])
      expect(result?.metadata.version).toBe('1.0.0')
      expect(result?.metadata.author).toBe('Test Author')
      expect(result?.metadata.tags).toEqual(['test', 'example'])
      expect(result?.instructions).toContain('Instructions for using this skill')
    })

    it('should parse SKILL.md without frontmatter', async () => {
      const skillDir = path.join(tempDir, 'simple-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(
        path.join(skillDir, 'SKILL.md'),
        `# Simple Skill

This is a simple skill without frontmatter.
`
      )

      const result = await parseSkillMd(path.join(skillDir, 'SKILL.md'))

      expect(result).not.toBeNull()
      expect(result?.metadata.name).toBe('Simple Skill')
      expect(result?.instructions).toContain('This is a simple skill')
    })

    it('should use directory name when no name in content', async () => {
      const skillDir = path.join(tempDir, 'unnamed-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(
        path.join(skillDir, 'SKILL.md'),
        `Just some instructions without a heading.`
      )

      const result = await parseSkillMd(path.join(skillDir, 'SKILL.md'))

      expect(result?.metadata.name).toBe('unnamed-skill')
    })
  })

  describe('loadSkillFromDir', () => {
    it('should return null for directory without SKILL.md', async () => {
      const result = await loadSkillFromDir(tempDir)
      expect(result).toBeNull()
    })

    it('should load skill with metadata level', async () => {
      const skillDir = path.join(tempDir, 'test-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(
        path.join(skillDir, 'SKILL.md'),
        `---
name: test-skill
description: Test
---
Instructions here.
`
      )

      const skill = await loadSkillFromDir(skillDir, 'metadata')

      expect(skill).not.toBeNull()
      expect(skill?.metadata.name).toBe('test-skill')
      expect(skill?.loadLevel).toBe('metadata')
      expect(skill?.path).toBe(skillDir)
      expect(skill?.instructions).toBeUndefined()
    })

    it('should load skill with instructions level', async () => {
      const skillDir = path.join(tempDir, 'test-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(
        path.join(skillDir, 'SKILL.md'),
        `---
name: test-skill
description: Test
---
Instructions here.
`
      )

      const skill = await loadSkillFromDir(skillDir, 'instructions')

      expect(skill?.loadLevel).toBe('instructions')
      expect(skill?.instructions).toContain('Instructions here')
    })

    it('should load skill with resources level', async () => {
      const skillDir = path.join(tempDir, 'test-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.mkdir(path.join(skillDir, 'scripts'))
      await fsPromises.mkdir(path.join(skillDir, 'templates'))

      await fsPromises.writeFile(
        path.join(skillDir, 'SKILL.md'),
        `---
name: test-skill
description: Test
---
Instructions.
`
      )
      await fsPromises.writeFile(path.join(skillDir, 'scripts', 'run.sh'), '#!/bin/bash')
      await fsPromises.writeFile(path.join(skillDir, 'scripts', 'helper.py'), '# Python')
      await fsPromises.writeFile(path.join(skillDir, 'templates', 'template.md'), '# Template')
      await fsPromises.writeFile(path.join(skillDir, 'extra.md'), '# Extra docs')

      const skill = await loadSkillFromDir(skillDir, 'resources')

      expect(skill?.loadLevel).toBe('resources')
      expect(skill?.scripts).toContain('run.sh')
      expect(skill?.scripts).toContain('helper.py')
      expect(skill?.resources).toContain('templates/template.md')
      expect(skill?.resources).toContain('extra.md')
    })

    it('should handle missing scripts directory', async () => {
      const skillDir = path.join(tempDir, 'test-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(
        path.join(skillDir, 'SKILL.md'),
        `---
name: test
description: Test
---
Content.
`
      )

      const skill = await loadSkillFromDir(skillDir, 'resources')

      expect(skill?.scripts).toEqual([])
    })
  })

  describe('getSkillResource', () => {
    it('should return resource content', async () => {
      const skillDir = path.join(tempDir, 'test-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(path.join(skillDir, 'SKILL.md'), '---\nname: test\n---\n')
      await fsPromises.writeFile(path.join(skillDir, 'extra.md'), 'Extra content')

      const skill = await loadSkillFromDir(skillDir, 'resources')
      const content = await getSkillResource(skill!, 'extra.md')

      expect(content).toBe('Extra content')
    })

    it('should return null for missing resource', async () => {
      const skillDir = path.join(tempDir, 'test-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(path.join(skillDir, 'SKILL.md'), '---\nname: test\n---\n')

      const skill = await loadSkillFromDir(skillDir, 'metadata')
      const content = await getSkillResource(skill!, 'missing.md')

      expect(content).toBeNull()
    })
  })

  describe('getAdditionalInstructions', () => {
    it('should return empty array when no resources', async () => {
      const skill = {
        metadata: { name: 'test', description: 'Test' },
        loadLevel: 'metadata' as const,
        path: tempDir,
      }

      const instructions = await getAdditionalInstructions(skill)
      expect(instructions).toEqual([])
    })

    it('should return content of markdown resources', async () => {
      const skillDir = path.join(tempDir, 'test-skill')
      await fsPromises.mkdir(skillDir)
      await fsPromises.writeFile(path.join(skillDir, 'SKILL.md'), '---\nname: test\n---\n')
      await fsPromises.writeFile(path.join(skillDir, 'guide.md'), 'Guide content')
      await fsPromises.writeFile(path.join(skillDir, 'examples.md'), 'Examples content')

      const skill = await loadSkillFromDir(skillDir, 'resources')
      const instructions = await getAdditionalInstructions(skill!)

      expect(instructions).toHaveLength(2)
      expect(instructions).toContain('Guide content')
      expect(instructions).toContain('Examples content')
    })
  })
})

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdir, writeFile, rm, chmod } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { InMemorySkillRegistry, createSkillRegistry } from './skill-registry.js'
import type { Skill } from './types.js'

describe('SkillRegistry L3 Capabilities', () => {
  let testDir: string
  let skill: Skill
  let registry: InMemorySkillRegistry

  beforeEach(async () => {
    // Create temp directory for test skill
    testDir = join(tmpdir(), `skill-test-${Date.now()}-${Math.random().toString(36).slice(2)}`)
    await mkdir(join(testDir, 'scripts'), { recursive: true })
    await mkdir(join(testDir, 'resources'), { recursive: true })
    await mkdir(join(testDir, 'templates'), { recursive: true })

    // Create a test script
    const scriptPath = join(testDir, 'scripts', 'hello.sh')
    await writeFile(scriptPath, '#!/bin/bash\necho "Hello from script"')
    await chmod(scriptPath, 0o755)

    // Create some resources
    await writeFile(join(testDir, 'resources', 'config.json'), '{"setting": true}')
    await writeFile(join(testDir, 'templates', 'page.html'), '<html></html>')
    await writeFile(join(testDir, 'reference.md'), '# Reference Guide')

    skill = {
      metadata: { name: 'test-skill', description: 'Test skill' },
      loadLevel: 'resources',
      path: testDir,
      scripts: ['hello.sh'],
      resources: ['resources/config.json', 'templates/page.html', 'reference.md'],
    }

    registry = new InMemorySkillRegistry()
    registry.register(skill)
  })

  afterEach(async () => {
    // Clean up temp directory
    await rm(testDir, { recursive: true, force: true })
  })

  describe('executeScript', () => {
    it('should execute a script from a registered skill', async () => {
      const result = await registry.executeScript('test-skill', 'hello.sh')

      expect(result.success).toBe(true)
      expect(result.stdout.trim()).toBe('Hello from script')
    })

    it('should return error for non-existent skill', async () => {
      const result = await registry.executeScript('nonexistent', 'hello.sh')

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
      expect(result.stderr).toContain('Skill not found')
    })

    it('should return error for non-existent script', async () => {
      const result = await registry.executeScript('test-skill', 'nonexistent.sh')

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
      expect(result.stderr).toContain('Script not found')
    })

    it('should pass arguments to script', async () => {
      const scriptPath = join(testDir, 'scripts', 'echo-args.sh')
      await writeFile(scriptPath, '#!/bin/bash\necho "$1 $2"')
      await chmod(scriptPath, 0o755)

      const result = await registry.executeScript('test-skill', 'echo-args.sh', ['arg1', 'arg2'])

      expect(result.success).toBe(true)
      expect(result.stdout.trim()).toBe('arg1 arg2')
    })

    it('should use custom configuration', async () => {
      const result = await registry.executeScript('test-skill', 'hello.sh', [], {
        env: { CUSTOM_VAR: 'custom_value' },
      })

      expect(result.success).toBe(true)
    })
  })

  describe('loadResource', () => {
    it('should load a resource from a registered skill', async () => {
      const resource = await registry.loadResource('test-skill', 'config.json')

      expect(resource).not.toBeNull()
      expect(resource!.content).toBe('{"setting": true}')
      expect(resource!.extension).toBe('json')
    })

    it('should load resource from templates', async () => {
      const resource = await registry.loadResource('test-skill', 'page.html')

      expect(resource).not.toBeNull()
      expect(resource!.content).toBe('<html></html>')
    })

    it('should load root .md file', async () => {
      const resource = await registry.loadResource('test-skill', 'reference.md')

      expect(resource).not.toBeNull()
      expect(resource!.content).toBe('# Reference Guide')
    })

    it('should return null for non-existent skill', async () => {
      const resource = await registry.loadResource('nonexistent', 'config.json')

      expect(resource).toBeNull()
    })

    it('should return null for non-existent resource', async () => {
      const resource = await registry.loadResource('test-skill', 'nonexistent.txt')

      expect(resource).toBeNull()
    })
  })

  describe('loadAllResources', () => {
    it('should load all resources from a registered skill', async () => {
      const resources = await registry.loadAllResources('test-skill')

      expect(resources.length).toBe(3)
      const names = resources.map((r) => r.name)
      expect(names).toContain('resources/config.json')
      expect(names).toContain('templates/page.html')
      expect(names).toContain('reference.md')
    })

    it('should return empty array for non-existent skill', async () => {
      const resources = await registry.loadAllResources('nonexistent')

      expect(resources).toEqual([])
    })

    it('should return empty array for skill with no resources', async () => {
      const emptySkill: Skill = {
        metadata: { name: 'empty-skill', description: 'Empty' },
        loadLevel: 'resources',
        path: testDir,
      }
      registry.register(emptySkill)

      // Create an empty temp dir for this skill
      const emptyDir = join(tmpdir(), `empty-skill-${Date.now()}`)
      await mkdir(emptyDir, { recursive: true })
      emptySkill.path = emptyDir

      const resources = await registry.loadAllResources('empty-skill')

      expect(resources).toEqual([])

      await rm(emptyDir, { recursive: true, force: true })
    })
  })

  describe('hasScript', () => {
    it('should return true for existing script', () => {
      expect(registry.hasScript('test-skill', 'hello.sh')).toBe(true)
    })

    it('should return false for non-existent script', () => {
      expect(registry.hasScript('test-skill', 'nonexistent.sh')).toBe(false)
    })

    it('should return false for non-existent skill', () => {
      expect(registry.hasScript('nonexistent', 'hello.sh')).toBe(false)
    })

    it('should return false for skill without scripts array', () => {
      const noScriptsSkill: Skill = {
        metadata: { name: 'no-scripts', description: 'No scripts' },
        loadLevel: 'resources',
        path: testDir,
      }
      registry.register(noScriptsSkill)

      expect(registry.hasScript('no-scripts', 'hello.sh')).toBe(false)
    })
  })

  describe('hasResource', () => {
    it('should return true for existing resource', async () => {
      expect(await registry.hasResource('test-skill', 'config.json')).toBe(true)
    })

    it('should return false for non-existent resource', async () => {
      expect(await registry.hasResource('test-skill', 'nonexistent.txt')).toBe(false)
    })

    it('should return false for non-existent skill', async () => {
      expect(await registry.hasResource('nonexistent', 'config.json')).toBe(false)
    })
  })

  describe('createSkillRegistry', () => {
    it('should create an extended skill registry', () => {
      const registry = createSkillRegistry()

      expect(registry).toBeInstanceOf(InMemorySkillRegistry)
      expect(typeof registry.executeScript).toBe('function')
      expect(typeof registry.loadResource).toBe('function')
      expect(typeof registry.loadAllResources).toBe('function')
      expect(typeof registry.hasScript).toBe('function')
      expect(typeof registry.hasResource).toBe('function')
    })
  })
})

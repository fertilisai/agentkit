import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DefaultResourceLoader, createResourceLoader } from './resource-loader.js'
import type { Skill } from './types.js'

describe('ResourceLoader', () => {
  let testDir: string
  let skill: Skill
  let loader: DefaultResourceLoader

  beforeEach(async () => {
    // Create temp directory for test skill
    testDir = join(tmpdir(), `skill-test-${Date.now()}-${Math.random().toString(36).slice(2)}`)
    await mkdir(testDir, { recursive: true })

    skill = {
      metadata: { name: 'test-skill', description: 'Test skill' },
      loadLevel: 'resources',
      path: testDir,
      resources: [],
    }

    loader = new DefaultResourceLoader()
  })

  afterEach(async () => {
    // Clean up temp directory
    await rm(testDir, { recursive: true, force: true })
  })

  describe('load', () => {
    it('should load resource from resources/ directory', async () => {
      await mkdir(join(testDir, 'resources'), { recursive: true })
      await writeFile(join(testDir, 'resources', 'config.json'), '{"key": "value"}')

      const resource = await loader.load(skill, 'config.json')

      expect(resource).not.toBeNull()
      expect(resource!.name).toBe('config.json')
      expect(resource!.content).toBe('{"key": "value"}')
      expect(resource!.extension).toBe('json')
      expect(resource!.size).toBeGreaterThan(0)
    })

    it('should load resource from templates/ directory', async () => {
      await mkdir(join(testDir, 'templates'), { recursive: true })
      await writeFile(join(testDir, 'templates', 'page.html'), '<html></html>')

      const resource = await loader.load(skill, 'page.html')

      expect(resource).not.toBeNull()
      expect(resource!.name).toBe('page.html')
      expect(resource!.content).toBe('<html></html>')
      expect(resource!.extension).toBe('html')
    })

    it('should load resource with subdirectory path', async () => {
      await mkdir(join(testDir, 'templates'), { recursive: true })
      await writeFile(join(testDir, 'templates', 'main.css'), 'body {}')

      const resource = await loader.load(skill, 'templates/main.css')

      expect(resource).not.toBeNull()
      expect(resource!.name).toBe('templates/main.css')
      expect(resource!.content).toBe('body {}')
    })

    it('should load root .md files', async () => {
      await writeFile(join(testDir, 'reference.md'), '# Reference')

      const resource = await loader.load(skill, 'reference.md')

      expect(resource).not.toBeNull()
      expect(resource!.name).toBe('reference.md')
      expect(resource!.content).toBe('# Reference')
      expect(resource!.extension).toBe('md')
    })

    it('should return null for non-existent resource', async () => {
      const resource = await loader.load(skill, 'nonexistent.txt')

      expect(resource).toBeNull()
    })

    it('should return null for directory', async () => {
      await mkdir(join(testDir, 'resources', 'subdir'), { recursive: true })

      const resource = await loader.load(skill, 'subdir')

      expect(resource).toBeNull()
    })
  })

  describe('loadAll', () => {
    it('should load all resources from resources/ directory', async () => {
      await mkdir(join(testDir, 'resources'), { recursive: true })
      await writeFile(join(testDir, 'resources', 'a.json'), '{}')
      await writeFile(join(testDir, 'resources', 'b.txt'), 'text')

      const resources = await loader.loadAll(skill)

      const names = resources.map((r) => r.name)
      expect(names).toContain('resources/a.json')
      expect(names).toContain('resources/b.txt')
    })

    it('should load all resources from templates/ directory', async () => {
      await mkdir(join(testDir, 'templates'), { recursive: true })
      await writeFile(join(testDir, 'templates', 'page.html'), '<html></html>')
      await writeFile(join(testDir, 'templates', 'style.css'), 'body {}')

      const resources = await loader.loadAll(skill)

      const names = resources.map((r) => r.name)
      expect(names).toContain('templates/page.html')
      expect(names).toContain('templates/style.css')
    })

    it('should load root .md files (except SKILL.md)', async () => {
      await writeFile(join(testDir, 'SKILL.md'), '# Skill')
      await writeFile(join(testDir, 'reference.md'), '# Reference')
      await writeFile(join(testDir, 'guide.md'), '# Guide')

      const resources = await loader.loadAll(skill)

      const names = resources.map((r) => r.name)
      expect(names).toContain('reference.md')
      expect(names).toContain('guide.md')
      expect(names).not.toContain('SKILL.md')
    })

    it('should return empty array for skill with no resources', async () => {
      const resources = await loader.loadAll(skill)

      expect(resources).toEqual([])
    })

    it('should load from multiple directories', async () => {
      await mkdir(join(testDir, 'resources'), { recursive: true })
      await mkdir(join(testDir, 'templates'), { recursive: true })
      await writeFile(join(testDir, 'resources', 'data.json'), '{}')
      await writeFile(join(testDir, 'templates', 'page.html'), '<html></html>')
      await writeFile(join(testDir, 'reference.md'), '# Reference')

      const resources = await loader.loadAll(skill)

      expect(resources.length).toBe(3)
      const names = resources.map((r) => r.name)
      expect(names).toContain('resources/data.json')
      expect(names).toContain('templates/page.html')
      expect(names).toContain('reference.md')
    })
  })

  describe('exists', () => {
    it('should return true for existing resource in resources/', async () => {
      await mkdir(join(testDir, 'resources'), { recursive: true })
      await writeFile(join(testDir, 'resources', 'config.json'), '{}')

      const exists = await loader.exists(skill, 'config.json')

      expect(exists).toBe(true)
    })

    it('should return true for existing resource in templates/', async () => {
      await mkdir(join(testDir, 'templates'), { recursive: true })
      await writeFile(join(testDir, 'templates', 'page.html'), '<html></html>')

      const exists = await loader.exists(skill, 'page.html')

      expect(exists).toBe(true)
    })

    it('should return true for existing resource with path', async () => {
      await mkdir(join(testDir, 'templates'), { recursive: true })
      await writeFile(join(testDir, 'templates', 'page.html'), '<html></html>')

      const exists = await loader.exists(skill, 'templates/page.html')

      expect(exists).toBe(true)
    })

    it('should return true for root .md file', async () => {
      await writeFile(join(testDir, 'reference.md'), '# Reference')

      const exists = await loader.exists(skill, 'reference.md')

      expect(exists).toBe(true)
    })

    it('should return false for non-existent resource', async () => {
      const exists = await loader.exists(skill, 'nonexistent.txt')

      expect(exists).toBe(false)
    })

    it('should return false for directory', async () => {
      await mkdir(join(testDir, 'resources', 'subdir'), { recursive: true })

      const exists = await loader.exists(skill, 'subdir')

      expect(exists).toBe(false)
    })
  })

  describe('createResourceLoader', () => {
    it('should create a DefaultResourceLoader instance', () => {
      const loader = createResourceLoader()
      expect(loader).toBeInstanceOf(DefaultResourceLoader)
    })
  })
})

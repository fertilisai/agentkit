import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import { loadConfig, getConfig } from './load-config.js'

describe('load-config', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'load-config-test-'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('loadConfig', () => {
    it('should load default config when no options provided', async () => {
      const config = await loadConfig({}, tempDir)

      expect(config.name).toBe('agent')
      expect(config.sandbox.root).toBe(tempDir)
      expect(config.maxIterations).toBe(20)
    })

    it('should merge inline options', async () => {
      const config = await loadConfig(
        {
          name: 'custom-agent',
          tools: ['read', 'write'],
          maxIterations: 50,
        },
        tempDir
      )

      expect(config.name).toBe('custom-agent')
      expect(config.tools).toEqual(['read', 'write'])
      expect(config.maxIterations).toBe(50)
    })

    it('should load project config', async () => {
      const projectDir = path.join(tempDir, '.project')
      await fsPromises.mkdir(projectDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(projectDir, 'config.json'),
        JSON.stringify({
          name: 'project-agent',
          tools: ['glob', 'grep'],
        })
      )

      const config = await loadConfig({}, tempDir)

      expect(config.name).toBe('project-agent')
      expect(config.tools).toContain('glob')
    })
  })

  describe('getConfig', () => {
    it('should get default config for project', async () => {
      const config = await getConfig(tempDir)

      expect(config.name).toBe('agent')
      expect(config.sandbox.root).toBe(tempDir)
    })

    it('should get project config when exists', async () => {
      const projectDir = path.join(tempDir, '.project')
      await fsPromises.mkdir(projectDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(projectDir, 'config.json'),
        JSON.stringify({
          name: 'my-project',
          maxIterations: 100,
        })
      )

      const config = await getConfig(tempDir)

      expect(config.name).toBe('my-project')
      expect(config.maxIterations).toBe(100)
    })
  })
})

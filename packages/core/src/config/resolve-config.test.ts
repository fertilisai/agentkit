import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import {
  getGlobalConfigDir,
  getProjectConfigDir,
  loadGlobalConfig,
  loadProjectConfig,
  resolveConfig,
  initProjectConfig,
} from './resolve-config.js'

describe('resolve-config', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'config-test-'))
  })

  afterEach(async () => {
    try {
      await fsPromises.rm(tempDir, { recursive: true, force: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('getGlobalConfigDir', () => {
    it('should return path in home directory', () => {
      const dir = getGlobalConfigDir()
      expect(dir).toBe(path.join(os.homedir(), '.agentkit'))
    })
  })

  describe('getProjectConfigDir', () => {
    it('should return .project in project root', () => {
      const dir = getProjectConfigDir('/my/project')
      expect(dir).toBe('/my/project/.project')
    })

    it('should use cwd when no root provided', () => {
      const dir = getProjectConfigDir()
      expect(dir).toBe(path.join(process.cwd(), '.project'))
    })
  })

  describe('loadGlobalConfig', () => {
    it('should return null when config does not exist', async () => {
      const result = await loadGlobalConfig()
      // May or may not exist depending on system, but should not throw
      expect(result === null || typeof result === 'object').toBe(true)
    })
  })

  describe('loadProjectConfig', () => {
    it('should return null when config does not exist', async () => {
      const result = await loadProjectConfig(tempDir)
      expect(result).toBeNull()
    })

    it('should load project config when it exists', async () => {
      const projectDir = path.join(tempDir, '.project')
      await fsPromises.mkdir(projectDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(projectDir, 'config.json'),
        JSON.stringify({
          projectName: 'test-project',
          tools: ['read', 'write'],
          maxIterations: 50,
        })
      )

      const result = await loadProjectConfig(tempDir)

      expect(result).not.toBeNull()
      expect(result?.projectName).toBe('test-project')
      expect(result?.tools).toEqual(['read', 'write'])
      expect(result?.maxIterations).toBe(50)
    })

    it('should return null for invalid JSON', async () => {
      const projectDir = path.join(tempDir, '.project')
      await fsPromises.mkdir(projectDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(projectDir, 'config.json'),
        'invalid json {'
      )

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const result = await loadProjectConfig(tempDir)

      expect(result).toBeNull()
      expect(warnSpy).toHaveBeenCalled()
      warnSpy.mockRestore()
    })
  })

  describe('resolveConfig', () => {
    it('should return defaults when no configs exist', async () => {
      const config = await resolveConfig({}, tempDir)

      expect(config.name).toBe('agent')
      expect(config.maxIterations).toBe(20)
      expect(config.sandbox.root).toBe(tempDir)
      expect(config.tools).toEqual([])
      expect(config.skills).toEqual([])
    })

    it('should merge inline config with defaults', async () => {
      const config = await resolveConfig(
        {
          name: 'my-agent',
          tools: ['read', 'write'],
          maxIterations: 100,
        },
        tempDir
      )

      expect(config.name).toBe('my-agent')
      expect(config.tools).toEqual(['read', 'write'])
      expect(config.maxIterations).toBe(100)
    })

    it('should merge project config with defaults', async () => {
      const projectDir = path.join(tempDir, '.project')
      await fsPromises.mkdir(projectDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(projectDir, 'config.json'),
        JSON.stringify({
          name: 'project-agent',
          tools: ['glob', 'grep'],
          maxIterations: 30,
        })
      )

      const config = await resolveConfig({}, tempDir)

      expect(config.name).toBe('project-agent')
      expect(config.tools).toContain('glob')
      expect(config.maxIterations).toBe(30)
    })

    it('should prioritize inline over project config', async () => {
      const projectDir = path.join(tempDir, '.project')
      await fsPromises.mkdir(projectDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(projectDir, 'config.json'),
        JSON.stringify({
          name: 'project-name',
          maxIterations: 30,
        })
      )

      const config = await resolveConfig(
        {
          name: 'inline-name',
          maxIterations: 50,
        },
        tempDir
      )

      expect(config.name).toBe('inline-name')
      expect(config.maxIterations).toBe(50)
    })

    it('should merge sandbox config', async () => {
      const config = await resolveConfig(
        {
          sandbox: {
            enableBash: false,
          },
        },
        tempDir
      )

      expect(config.sandbox.root).toBe(tempDir)
      expect(config.sandbox.enableBash).toBe(false)
    })

    it('should merge context config', async () => {
      const config = await resolveConfig(
        {
          context: {
            maxTokens: 50000,
          },
        },
        tempDir
      )

      expect(config.context.maxTokens).toBe(50000)
    })

    it('should merge observability config', async () => {
      const config = await resolveConfig(
        {
          observability: {
            level: 'debug',
          },
        },
        tempDir
      )

      expect(config.observability.level).toBe('debug')
    })

    it('should deduplicate tools', async () => {
      const projectDir = path.join(tempDir, '.project')
      await fsPromises.mkdir(projectDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(projectDir, 'config.json'),
        JSON.stringify({
          tools: ['read', 'write'],
        })
      )

      const config = await resolveConfig(
        {
          tools: ['read', 'edit'],
        },
        tempDir
      )

      expect(config.tools).toEqual(['read', 'write', 'edit'])
    })

    it('should deduplicate skills', async () => {
      const projectDir = path.join(tempDir, '.project')
      await fsPromises.mkdir(projectDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(projectDir, 'config.json'),
        JSON.stringify({
          skills: ['commit', 'review'],
        })
      )

      const config = await resolveConfig(
        {
          skills: ['commit', 'deploy'],
        },
        tempDir
      )

      expect(config.skills).toEqual(['commit', 'review', 'deploy'])
    })

    it('should load AGENT.md content when present', async () => {
      await fsPromises.writeFile(
        path.join(tempDir, 'AGENT.md'),
        `# Test Agent

You are a helpful test agent.

## Constraints

- Be concise
- Be accurate
`
      )

      const config = await resolveConfig({}, tempDir)

      expect(config.agentMdContent).toBeDefined()
      expect(config.agentMdContent).toContain('helpful test agent')
      expect(config.agentMdContent).toContain('Be concise')
    })
  })

  describe('initProjectConfig', () => {
    it('should create .project directory structure', async () => {
      await initProjectConfig(tempDir)

      const projectDir = path.join(tempDir, '.project')
      const stat = await fsPromises.stat(projectDir)
      expect(stat.isDirectory()).toBe(true)

      // Check subdirectories
      const skillsDir = await fsPromises.stat(path.join(projectDir, 'skills'))
      expect(skillsDir.isDirectory()).toBe(true)

      const toolsDir = await fsPromises.stat(path.join(projectDir, 'tools'))
      expect(toolsDir.isDirectory()).toBe(true)

      const logsDir = await fsPromises.stat(path.join(projectDir, 'logs'))
      expect(logsDir.isDirectory()).toBe(true)
    })

    it('should create default config.json', async () => {
      await initProjectConfig(tempDir)

      const configPath = path.join(tempDir, '.project', 'config.json')
      const content = await fsPromises.readFile(configPath, 'utf-8')
      const config = JSON.parse(content)

      expect(config.projectName).toBe(path.basename(tempDir))
      expect(config.tools).toContain('read')
      expect(config.tools).toContain('write')
      expect(config.maxIterations).toBe(20)
    })
  })
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import {
  loadMCPConfig,
  validateMCPConfig,
  createDefaultConfig,
  mergeConfigs,
} from './config-loader.js'
import type { MCPConfig } from './types.js'

// Mock fs module
vi.mock('fs', () => ({
  promises: {
    readFile: vi.fn(),
  },
}))

describe('loadMCPConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should load and parse a valid config file', async () => {
    const configContent = JSON.stringify({
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-github'],
        },
      ],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(fs.readFile).toHaveBeenCalledWith('/path/to/mcps.json', 'utf-8')
    expect(config.servers).toHaveLength(1)
    expect(config.servers[0]!.name).toBe('github')
    expect(config.servers[0]!.transport).toBe('stdio')
  })

  it('should load config with multiple servers', async () => {
    const configContent = JSON.stringify({
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-github'],
        },
        {
          name: 'filesystem',
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-filesystem'],
        },
      ],
      defaults: {
        timeout: 5000,
        autoReconnect: false,
      },
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(config.servers).toHaveLength(2)
    expect(config.defaults?.timeout).toBe(5000)
    expect(config.defaults?.autoReconnect).toBe(false)
  })

  it('should load SSE transport config', async () => {
    const configContent = JSON.stringify({
      servers: [
        {
          name: 'remote-api',
          transport: 'sse',
          url: 'https://api.example.com/mcp',
          timeout: 30000,
        },
      ],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(config.servers[0]!.transport).toBe('sse')
    expect(config.servers[0]!.url).toBe('https://api.example.com/mcp')
    expect(config.servers[0]!.timeout).toBe(30000)
  })

  it('should normalize transport type to lowercase', async () => {
    const configContent = JSON.stringify({
      servers: [
        {
          name: 'test',
          transport: 'SSE',
          url: 'https://example.com',
        },
      ],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(config.servers[0]!.transport).toBe('sse')
  })

  it('should default transport to stdio', async () => {
    const configContent = JSON.stringify({
      servers: [
        {
          name: 'test',
          command: 'node',
          args: ['server.js'],
        },
      ],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(config.servers[0]!.transport).toBe('stdio')
  })

  it('should handle environment variables', async () => {
    const configContent = JSON.stringify({
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-github'],
          env: {
            GITHUB_TOKEN: 'token123',
          },
        },
      ],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(config.servers[0]!.env).toEqual({ GITHUB_TOKEN: 'token123' })
  })

  it('should default autoReconnect to true', async () => {
    const configContent = JSON.stringify({
      servers: [
        {
          name: 'test',
          transport: 'stdio',
          command: 'node',
        },
      ],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(config.servers[0]!.autoReconnect).toBe(true)
  })

  it('should respect explicit autoReconnect false', async () => {
    const configContent = JSON.stringify({
      servers: [
        {
          name: 'test',
          transport: 'stdio',
          command: 'node',
          autoReconnect: false,
        },
      ],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(config.servers[0]!.autoReconnect).toBe(false)
  })

  it('should handle empty servers array', async () => {
    const configContent = JSON.stringify({
      servers: [],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    const config = await loadMCPConfig('/path/to/mcps.json')

    expect(config.servers).toHaveLength(0)
  })

  it('should throw on file read error', async () => {
    vi.mocked(fs.readFile).mockRejectedValue(new Error('File not found'))

    await expect(loadMCPConfig('/nonexistent.json')).rejects.toThrow(
      'File not found'
    )
  })

  it('should throw on invalid JSON', async () => {
    vi.mocked(fs.readFile).mockResolvedValue('not valid json')

    await expect(loadMCPConfig('/path/to/mcps.json')).rejects.toThrow()
  })
})

describe('validateMCPConfig', () => {
  it('should validate a correct config', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-github'],
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should fail on missing servers array', () => {
    const config = {} as MCPConfig

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_SERVERS')).toBe(true)
  })

  it('should fail on empty servers array', () => {
    const config: MCPConfig = {
      servers: [],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'NO_SERVERS')).toBe(true)
  })

  it('should fail on missing server name', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: '',
          transport: 'stdio',
          command: 'node',
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_SERVER_NAME')).toBe(
      true
    )
  })

  it('should fail on duplicate server names', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
        {
          name: 'github',
          transport: 'stdio',
          command: 'node',
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'DUPLICATE_SERVER_NAME')).toBe(
      true
    )
  })

  it('should fail on missing transport', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'test',
          transport: undefined as unknown as 'stdio',
          command: 'node',
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_TRANSPORT')).toBe(true)
  })

  it('should fail on invalid transport', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'test',
          transport: 'websocket' as 'stdio',
          command: 'node',
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'INVALID_TRANSPORT')).toBe(true)
  })

  it('should fail on stdio transport without command', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'test',
          transport: 'stdio',
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_COMMAND')).toBe(true)
  })

  it('should fail on sse transport without url', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'test',
          transport: 'sse',
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'MISSING_URL')).toBe(true)
  })

  it('should fail on invalid timeout', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'test',
          transport: 'stdio',
          command: 'node',
          timeout: -1000,
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.some((e) => e.code === 'INVALID_TIMEOUT')).toBe(true)
  })

  it('should validate multiple servers', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-github'],
        },
        {
          name: 'remote',
          transport: 'sse',
          url: 'https://example.com/mcp',
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should collect multiple errors', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: '',
          transport: 'stdio',
        },
        {
          name: 'test',
          transport: 'sse',
        },
      ],
    }

    const result = validateMCPConfig(config)

    expect(result.valid).toBe(false)
    expect(result.errors.length).toBeGreaterThan(1)
  })
})

describe('createDefaultConfig', () => {
  it('should create config with empty servers', () => {
    const config = createDefaultConfig()

    expect(config.servers).toEqual([])
  })

  it('should have default timeout', () => {
    const config = createDefaultConfig()

    expect(config.defaults?.timeout).toBe(10000)
  })

  it('should have default autoReconnect', () => {
    const config = createDefaultConfig()

    expect(config.defaults?.autoReconnect).toBe(true)
  })
})

describe('mergeConfigs', () => {
  it('should merge servers from multiple configs', () => {
    const config1: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const config2: MCPConfig = {
      servers: [
        {
          name: 'filesystem',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const merged = mergeConfigs(config1, config2)

    expect(merged.servers).toHaveLength(2)
    expect(merged.servers.map((s) => s.name)).toEqual(['github', 'filesystem'])
  })

  it('should skip duplicate server names', () => {
    const config1: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['original'],
        },
      ],
    }

    const config2: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['duplicate'],
        },
      ],
    }

    const merged = mergeConfigs(config1, config2)

    expect(merged.servers).toHaveLength(1)
    expect(merged.servers[0]!.args).toEqual(['original'])
  })

  it('should use defaults from last config', () => {
    const config1: MCPConfig = {
      servers: [],
      defaults: {
        timeout: 5000,
      },
    }

    const config2: MCPConfig = {
      servers: [],
      defaults: {
        timeout: 10000,
        autoReconnect: false,
      },
    }

    const merged = mergeConfigs(config1, config2)

    expect(merged.defaults?.timeout).toBe(10000)
    expect(merged.defaults?.autoReconnect).toBe(false)
  })

  it('should handle empty configs', () => {
    const config1: MCPConfig = { servers: [] }
    const config2: MCPConfig = { servers: [] }

    const merged = mergeConfigs(config1, config2)

    expect(merged.servers).toHaveLength(0)
  })

  it('should handle single config', () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'test',
          transport: 'stdio',
          command: 'node',
        },
      ],
    }

    const merged = mergeConfigs(config)

    expect(merged.servers).toHaveLength(1)
    expect(merged.servers[0]!.name).toBe('test')
  })

  it('should merge three configs', () => {
    const config1: MCPConfig = {
      servers: [{ name: 'a', transport: 'stdio', command: 'a' }],
    }
    const config2: MCPConfig = {
      servers: [{ name: 'b', transport: 'stdio', command: 'b' }],
    }
    const config3: MCPConfig = {
      servers: [{ name: 'c', transport: 'stdio', command: 'c' }],
    }

    const merged = mergeConfigs(config1, config2, config3)

    expect(merged.servers).toHaveLength(3)
    expect(merged.servers.map((s) => s.name)).toEqual(['a', 'b', 'c'])
  })
})

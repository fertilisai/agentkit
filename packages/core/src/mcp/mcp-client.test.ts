import { describe, it, expect, vi, beforeEach } from 'vitest'
import { promises as fs } from 'fs'
import { createMCPClient, createMCPClientFromConfig } from './mcp-client.js'
import type { MCPConfig, MCPClientOptions } from './types.js'

// Mock fs module
vi.mock('fs', () => ({
  promises: {
    readFile: vi.fn(),
  },
}))

describe('createMCPClient', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should create client from config file', async () => {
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

    const client = await createMCPClient('/path/to/mcps.json')

    expect(fs.readFile).toHaveBeenCalledWith('/path/to/mcps.json', 'utf-8')
    expect(client.servers.size).toBe(1)
    expect(client.getServer('github')).toBeDefined()
  })

  it('should throw on invalid config file', async () => {
    const configContent = JSON.stringify({
      servers: [],
    })

    vi.mocked(fs.readFile).mockResolvedValue(configContent)

    await expect(createMCPClient('/path/to/mcps.json')).rejects.toThrow(
      'Invalid MCP configuration'
    )
  })
})

describe('createMCPClientFromConfig', () => {
  it('should create client from config object', async () => {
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

    const client = await createMCPClientFromConfig(config)

    expect(client.servers.size).toBe(1)
    expect(client.getServer('github')).toBeDefined()
  })

  it('should create client with multiple servers', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
        {
          name: 'filesystem',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const client = await createMCPClientFromConfig(config)

    expect(client.servers.size).toBe(2)
    expect(client.getServer('github')).toBeDefined()
    expect(client.getServer('filesystem')).toBeDefined()
  })

  it('should throw on empty servers array', async () => {
    const config: MCPConfig = {
      servers: [],
    }

    await expect(createMCPClientFromConfig(config)).rejects.toThrow(
      'Invalid MCP configuration'
    )
  })

  it('should throw on invalid server config', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: '',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    await expect(createMCPClientFromConfig(config)).rejects.toThrow(
      'Invalid MCP configuration'
    )
  })
})

describe('MCPClient interface', () => {
  let config: MCPConfig

  beforeEach(() => {
    config = {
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
    }
  })

  describe('getServer', () => {
    it('should return server by name', async () => {
      const client = await createMCPClientFromConfig(config)

      const server = client.getServer('github')

      expect(server).toBeDefined()
      expect(server!.name).toBe('github')
    })

    it('should return undefined for unknown server', async () => {
      const client = await createMCPClientFromConfig(config)

      const server = client.getServer('unknown')

      expect(server).toBeUndefined()
    })
  })

  describe('listServers', () => {
    it('should list all server configs', async () => {
      const client = await createMCPClientFromConfig(config)

      const servers = client.listServers()

      expect(servers).toHaveLength(2)
      expect(servers[0]!.name).toBe('github')
      expect(servers[1]!.name).toBe('filesystem')
    })
  })

  describe('connect', () => {
    it('should connect to specific server', async () => {
      const client = await createMCPClientFromConfig(config)

      await client.connect('github')

      const server = client.getServer('github')
      expect(server!.status).toBe('connected')
    })

    it('should connect to all servers', async () => {
      const client = await createMCPClientFromConfig(config)

      await client.connect()

      expect(client.getServer('github')!.status).toBe('connected')
      expect(client.getServer('filesystem')!.status).toBe('connected')
    })

    it('should throw for unknown server', async () => {
      const client = await createMCPClientFromConfig(config)

      await expect(client.connect('unknown')).rejects.toThrow(
        'Server not found: unknown'
      )
    })

    it('should call onConnect callback', async () => {
      const onConnect = vi.fn()
      const options: MCPClientOptions = { onConnect }

      const client = await createMCPClientFromConfig(config, options)
      await client.connect('github')

      expect(onConnect).toHaveBeenCalledWith('github')
    })
  })

  describe('disconnect', () => {
    it('should disconnect from specific server', async () => {
      const client = await createMCPClientFromConfig(config)
      await client.connect('github')

      await client.disconnect('github')

      expect(client.getServer('github')!.status).toBe('disconnected')
    })

    it('should disconnect from all servers', async () => {
      const client = await createMCPClientFromConfig(config)
      await client.connect()

      await client.disconnect()

      expect(client.getServer('github')!.status).toBe('disconnected')
      expect(client.getServer('filesystem')!.status).toBe('disconnected')
    })

    it('should throw for unknown server', async () => {
      const client = await createMCPClientFromConfig(config)

      await expect(client.disconnect('unknown')).rejects.toThrow(
        'Server not found: unknown'
      )
    })

    it('should call onDisconnect callback', async () => {
      const onDisconnect = vi.fn()
      const options: MCPClientOptions = { onDisconnect }

      const client = await createMCPClientFromConfig(config, options)
      await client.connect('github')
      await client.disconnect('github')

      expect(onDisconnect).toHaveBeenCalledWith('github')
    })
  })

  describe('close', () => {
    it('should disconnect all servers and clear map', async () => {
      const client = await createMCPClientFromConfig(config)
      await client.connect()

      await client.close()

      expect(client.servers.size).toBe(0)
    })
  })

  describe('listTools', () => {
    it('should list tools from specific server', async () => {
      const client = await createMCPClientFromConfig(config)
      await client.connect('github')

      const tools = await client.listTools('github')

      // Stub implementation returns empty array
      expect(Array.isArray(tools)).toBe(true)
    })

    it('should list tools from all connected servers', async () => {
      const client = await createMCPClientFromConfig(config)
      await client.connect()

      const tools = await client.listTools()

      expect(Array.isArray(tools)).toBe(true)
    })

    it('should throw for unknown server', async () => {
      const client = await createMCPClientFromConfig(config)

      await expect(client.listTools('unknown')).rejects.toThrow(
        'Server not found: unknown'
      )
    })

    it('should throw if server not connected', async () => {
      const client = await createMCPClientFromConfig(config)

      await expect(client.listTools('github')).rejects.toThrow(
        'Server not connected'
      )
    })
  })

  describe('callTool', () => {
    it('should throw for unknown server', async () => {
      const client = await createMCPClientFromConfig(config)
      await client.connect('github')

      await expect(
        client.callTool('unknown', 'some_tool', {})
      ).rejects.toThrow('Server not found: unknown')
    })

    it('should throw if server not connected', async () => {
      const client = await createMCPClientFromConfig(config)

      await expect(
        client.callTool('github', 'some_tool', {})
      ).rejects.toThrow('Server not connected')
    })

    it('should throw not implemented error (stub)', async () => {
      const client = await createMCPClientFromConfig(config)
      await client.connect('github')

      await expect(
        client.callTool('github', 'some_tool', {})
      ).rejects.toThrow('MCP tool execution not implemented')
    })
  })

  describe('getToolkit', () => {
    it('should return toolkit from server tools', async () => {
      const client = await createMCPClientFromConfig(config)
      await client.connect('github')

      const toolkit = await client.getToolkit('github')

      expect(toolkit).toBeDefined()
      expect(toolkit.tools).toBeDefined()
      expect(toolkit.metadata?.source).toBe('mcp')
    })
  })

  describe('autoConnect option', () => {
    it('should auto-connect when option is true', async () => {
      const client = await createMCPClientFromConfig(config, {
        autoConnect: true,
      })

      expect(client.getServer('github')!.status).toBe('connected')
      expect(client.getServer('filesystem')!.status).toBe('connected')
    })

    it('should not auto-connect when option is false', async () => {
      const client = await createMCPClientFromConfig(config, {
        autoConnect: false,
      })

      expect(client.getServer('github')!.status).toBe('disconnected')
      expect(client.getServer('filesystem')!.status).toBe('disconnected')
    })
  })
})

describe('MCPServer interface', () => {
  it('should have name property', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const client = await createMCPClientFromConfig(config)
    const server = client.getServer('github')

    expect(server!.name).toBe('github')
  })

  it('should have config property', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
          args: ['arg1', 'arg2'],
        },
      ],
    }

    const client = await createMCPClientFromConfig(config)
    const server = client.getServer('github')

    expect(server!.config.name).toBe('github')
    expect(server!.config.transport).toBe('stdio')
    expect(server!.config.command).toBe('npx')
    expect(server!.config.args).toEqual(['arg1', 'arg2'])
  })

  it('should have status property', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const client = await createMCPClientFromConfig(config)
    const server = client.getServer('github')

    expect(server!.status).toBe('disconnected')

    await server!.connect()
    expect(server!.status).toBe('connected')
  })

  it('should have serverInfo after connection', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const client = await createMCPClientFromConfig(config)
    const server = client.getServer('github')

    expect(server!.serverInfo).toBeUndefined()

    await server!.connect()

    expect(server!.serverInfo).toBeDefined()
    expect(server!.serverInfo!.name).toBe('github')
    expect(server!.serverInfo!.capabilities).toBeDefined()
  })

  it('should clear serverInfo after disconnect', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const client = await createMCPClientFromConfig(config)
    const server = client.getServer('github')

    await server!.connect()
    expect(server!.serverInfo).toBeDefined()

    await server!.disconnect()
    expect(server!.serverInfo).toBeUndefined()
  })

  it('should not reconnect if already connected', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const client = await createMCPClientFromConfig(config)
    const server = client.getServer('github')

    await server!.connect()
    const serverInfo1 = server!.serverInfo

    await server!.connect()
    const serverInfo2 = server!.serverInfo

    expect(serverInfo1).toBe(serverInfo2)
  })

  it('should not disconnect if already disconnected', async () => {
    const config: MCPConfig = {
      servers: [
        {
          name: 'github',
          transport: 'stdio',
          command: 'npx',
        },
      ],
    }

    const client = await createMCPClientFromConfig(config)
    const server = client.getServer('github')

    // Should not throw
    await server!.disconnect()
    expect(server!.status).toBe('disconnected')
  })

  describe('listResources', () => {
    it('should throw if not connected', async () => {
      const config: MCPConfig = {
        servers: [
          {
            name: 'github',
            transport: 'stdio',
            command: 'npx',
          },
        ],
      }

      const client = await createMCPClientFromConfig(config)
      const server = client.getServer('github')

      await expect(server!.listResources()).rejects.toThrow(
        'Server not connected'
      )
    })

    it('should return empty array (stub)', async () => {
      const config: MCPConfig = {
        servers: [
          {
            name: 'github',
            transport: 'stdio',
            command: 'npx',
          },
        ],
      }

      const client = await createMCPClientFromConfig(config)
      const server = client.getServer('github')
      await server!.connect()

      const resources = await server!.listResources()

      expect(resources).toEqual([])
    })
  })

  describe('readResource', () => {
    it('should throw if not connected', async () => {
      const config: MCPConfig = {
        servers: [
          {
            name: 'github',
            transport: 'stdio',
            command: 'npx',
          },
        ],
      }

      const client = await createMCPClientFromConfig(config)
      const server = client.getServer('github')

      await expect(server!.readResource('uri://test')).rejects.toThrow(
        'Server not connected'
      )
    })

    it('should throw not implemented error (stub)', async () => {
      const config: MCPConfig = {
        servers: [
          {
            name: 'github',
            transport: 'stdio',
            command: 'npx',
          },
        ],
      }

      const client = await createMCPClientFromConfig(config)
      const server = client.getServer('github')
      await server!.connect()

      await expect(server!.readResource('uri://test')).rejects.toThrow(
        'MCP resource reading not implemented'
      )
    })
  })

  describe('listPrompts', () => {
    it('should throw if not connected', async () => {
      const config: MCPConfig = {
        servers: [
          {
            name: 'github',
            transport: 'stdio',
            command: 'npx',
          },
        ],
      }

      const client = await createMCPClientFromConfig(config)
      const server = client.getServer('github')

      await expect(server!.listPrompts()).rejects.toThrow(
        'Server not connected'
      )
    })

    it('should return empty array (stub)', async () => {
      const config: MCPConfig = {
        servers: [
          {
            name: 'github',
            transport: 'stdio',
            command: 'npx',
          },
        ],
      }

      const client = await createMCPClientFromConfig(config)
      const server = client.getServer('github')
      await server!.connect()

      const prompts = await server!.listPrompts()

      expect(prompts).toEqual([])
    })
  })

  describe('getPrompt', () => {
    it('should throw if not connected', async () => {
      const config: MCPConfig = {
        servers: [
          {
            name: 'github',
            transport: 'stdio',
            command: 'npx',
          },
        ],
      }

      const client = await createMCPClientFromConfig(config)
      const server = client.getServer('github')

      await expect(server!.getPrompt('test')).rejects.toThrow(
        'Server not connected'
      )
    })

    it('should throw not implemented error (stub)', async () => {
      const config: MCPConfig = {
        servers: [
          {
            name: 'github',
            transport: 'stdio',
            command: 'npx',
          },
        ],
      }

      const client = await createMCPClientFromConfig(config)
      const server = client.getServer('github')
      await server!.connect()

      await expect(server!.getPrompt('test')).rejects.toThrow(
        'MCP prompt retrieval not implemented'
      )
    })
  })
})

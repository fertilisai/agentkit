import type {
  MCPConfig,
  MCPServerConfig,
  MCPClient,
  MCPServer,
  MCPToolDefinition,
  MCPConnectionStatus,
  MCPServerInfo,
  MCPClientOptions,
  MCPResource,
  MCPPrompt,
} from './types.js'
import type { Toolkit, Tool } from '../tools/types.js'
import { loadMCPConfig, validateMCPConfig } from './config-loader.js'
import { mcpToolsToToolkit } from './tool-adapter.js'

/**
 * Create an MCP client from a configuration file
 *
 * @example
 * ```typescript
 * const client = await createMCPClient('.project/mcps.json')
 * await client.connect()
 *
 * const tools = await client.listTools()
 * console.log('Available tools:', tools.map(t => t.name))
 *
 * const result = await client.callTool('github', 'create_issue', {
 *   title: 'New issue',
 *   body: 'Issue body'
 * })
 * ```
 */
export async function createMCPClient(
  configPath: string,
  options: MCPClientOptions = {}
): Promise<MCPClient> {
  const config = await loadMCPConfig(configPath)
  return createMCPClientFromConfig(config, options)
}

/**
 * Create an MCP client from a configuration object
 *
 * @example
 * ```typescript
 * const client = await createMCPClientFromConfig({
 *   servers: [
 *     {
 *       name: 'github',
 *       transport: 'stdio',
 *       command: 'npx',
 *       args: ['-y', '@modelcontextprotocol/server-github']
 *     }
 *   ]
 * })
 * ```
 */
export async function createMCPClientFromConfig(
  config: MCPConfig,
  options: MCPClientOptions = {}
): Promise<MCPClient> {
  // Validate configuration
  const validation = validateMCPConfig(config)
  if (!validation.valid) {
    throw new Error(
      `Invalid MCP configuration: ${validation.errors.map((e) => e.message).join(', ')}`
    )
  }

  // Create servers map
  const servers = new Map<string, MCPServer>()

  for (const serverConfig of config.servers) {
    const server = createMCPServer(serverConfig, options)
    servers.set(serverConfig.name, server)
  }

  // Create client
  const client: MCPClient = {
    servers,

    getServer(name: string): MCPServer | undefined {
      return servers.get(name)
    },

    listServers(): MCPServerConfig[] {
      return config.servers
    },

    async listTools(serverName?: string): Promise<MCPToolDefinition[]> {
      if (serverName) {
        const server = servers.get(serverName)
        if (!server) {
          throw new Error(`Server not found: ${serverName}`)
        }
        return server.listTools()
      }

      // List from all servers
      const allTools: MCPToolDefinition[] = []
      for (const server of servers.values()) {
        if (server.status === 'connected') {
          const tools = await server.listTools()
          // Prefix tool names with server name to avoid conflicts
          allTools.push(
            ...tools.map((t) => ({
              ...t,
              name: `${server.name}_${t.name}`,
            }))
          )
        }
      }
      return allTools
    },

    async callTool(
      serverName: string,
      toolName: string,
      args: unknown
    ): Promise<unknown> {
      const server = servers.get(serverName)
      if (!server) {
        throw new Error(`Server not found: ${serverName}`)
      }
      if (server.status !== 'connected') {
        throw new Error(`Server not connected: ${serverName}`)
      }
      return server.callTool(toolName, args)
    },

    async getToolkit(serverName?: string): Promise<Toolkit> {
      const tools = await this.listTools(serverName)
      return mcpToolsToToolkit(tools, this, serverName)
    },

    async connect(serverName?: string): Promise<void> {
      if (serverName) {
        const server = servers.get(serverName)
        if (!server) {
          throw new Error(`Server not found: ${serverName}`)
        }
        await server.connect()
        return
      }

      // Connect to all servers
      await Promise.all(
        Array.from(servers.values()).map((server) =>
          server.connect().catch((err) => {
            options.onError?.(server.name, err)
          })
        )
      )
    },

    async disconnect(serverName?: string): Promise<void> {
      if (serverName) {
        const server = servers.get(serverName)
        if (!server) {
          throw new Error(`Server not found: ${serverName}`)
        }
        await server.disconnect()
        return
      }

      // Disconnect from all servers
      await Promise.all(
        Array.from(servers.values()).map((server) =>
          server.disconnect().catch(() => {
            // Ignore disconnect errors
          })
        )
      )
    },

    async close(): Promise<void> {
      await this.disconnect()
      servers.clear()
    },
  }

  // Auto-connect if requested
  if (options.autoConnect) {
    await client.connect()
  }

  return client
}

/**
 * Create an MCP server instance
 */
function createMCPServer(
  config: MCPServerConfig,
  options: MCPClientOptions
): MCPServer {
  let status: MCPConnectionStatus = 'disconnected'
  let serverInfo: MCPServerInfo | undefined
  let tools: MCPToolDefinition[] = []
  let resources: MCPResource[] = []
  let prompts: MCPPrompt[] = []

  // This is a stub implementation
  // The actual implementation would use @modelcontextprotocol/sdk
  const server: MCPServer = {
    get name() {
      return config.name
    },

    get config() {
      return config
    },

    get status() {
      return status
    },

    get serverInfo() {
      return serverInfo
    },

    async connect(): Promise<void> {
      if (status === 'connected') {
        return
      }

      status = 'connecting'

      try {
        // In a real implementation, this would:
        // 1. For stdio: spawn the process and establish JSON-RPC
        // 2. For SSE: connect to the SSE endpoint

        // Simulate connection
        await new Promise((resolve) => setTimeout(resolve, 100))

        status = 'connected'
        serverInfo = {
          name: config.name,
          version: '1.0.0',
          protocolVersion: '2024-11-05',
          capabilities: {
            tools: true,
            resources: true,
            prompts: true,
          },
        }

        options.onConnect?.(config.name)
      } catch (error) {
        status = 'error'
        options.onError?.(
          config.name,
          error instanceof Error ? error : new Error(String(error))
        )
        throw error
      }
    },

    async disconnect(): Promise<void> {
      if (status === 'disconnected' || status === 'closed') {
        return
      }

      try {
        // In a real implementation, this would close the connection
        await new Promise((resolve) => setTimeout(resolve, 50))

        status = 'disconnected'
        serverInfo = undefined
        tools = []
        resources = []
        prompts = []

        options.onDisconnect?.(config.name)
      } catch {
        status = 'error'
      }
    },

    async listTools(): Promise<MCPToolDefinition[]> {
      if (status !== 'connected') {
        throw new Error(`Server not connected: ${config.name}`)
      }

      // In a real implementation, this would call tools/list
      // For now, return cached tools or empty array
      return tools
    },

    async callTool(name: string, args: unknown): Promise<unknown> {
      if (status !== 'connected') {
        throw new Error(`Server not connected: ${config.name}`)
      }

      // In a real implementation, this would call tools/call
      // For now, throw an error indicating not implemented
      throw new Error(
        `MCP tool execution not implemented. Install @modelcontextprotocol/sdk for full support.`
      )
    },

    async listResources(): Promise<MCPResource[]> {
      if (status !== 'connected') {
        throw new Error(`Server not connected: ${config.name}`)
      }

      // In a real implementation, this would call resources/list
      return resources
    },

    async readResource(uri: string): Promise<unknown> {
      if (status !== 'connected') {
        throw new Error(`Server not connected: ${config.name}`)
      }

      // In a real implementation, this would call resources/read
      throw new Error(
        `MCP resource reading not implemented. Install @modelcontextprotocol/sdk for full support.`
      )
    },

    async listPrompts(): Promise<MCPPrompt[]> {
      if (status !== 'connected') {
        throw new Error(`Server not connected: ${config.name}`)
      }

      // In a real implementation, this would call prompts/list
      return prompts
    },

    async getPrompt(
      name: string,
      args?: Record<string, string>
    ): Promise<string> {
      if (status !== 'connected') {
        throw new Error(`Server not connected: ${config.name}`)
      }

      // In a real implementation, this would call prompts/get
      throw new Error(
        `MCP prompt retrieval not implemented. Install @modelcontextprotocol/sdk for full support.`
      )
    },
  }

  return server
}

import type { Tool, Toolkit } from '../tools/types.js'

/**
 * MCP transport type
 */
export type MCPTransport = 'stdio' | 'sse'

/**
 * MCP server configuration
 */
export interface MCPServerConfig {
  /**
   * Server name (unique identifier)
   */
  name: string

  /**
   * Transport type
   */
  transport: MCPTransport

  /**
   * Command to execute (for stdio transport)
   */
  command?: string

  /**
   * Arguments for the command (for stdio transport)
   */
  args?: string[]

  /**
   * Environment variables (for stdio transport)
   */
  env?: Record<string, string>

  /**
   * URL for SSE transport
   */
  url?: string

  /**
   * Connection timeout in milliseconds
   * @default 10000
   */
  timeout?: number

  /**
   * Auto-reconnect on disconnect
   * @default true
   */
  autoReconnect?: boolean
}

/**
 * MCP configuration file format (mcps.json)
 */
export interface MCPConfig {
  /**
   * Server configurations
   */
  servers: MCPServerConfig[]

  /**
   * Global configuration
   */
  defaults?: {
    timeout?: number
    autoReconnect?: boolean
  }
}

/**
 * MCP tool definition (from server)
 */
export interface MCPToolDefinition {
  /**
   * Tool name
   */
  name: string

  /**
   * Tool description
   */
  description: string

  /**
   * Input schema (JSON Schema)
   */
  inputSchema: object
}

/**
 * MCP resource definition
 */
export interface MCPResource {
  /**
   * Resource URI
   */
  uri: string

  /**
   * Resource name
   */
  name: string

  /**
   * Resource description
   */
  description?: string

  /**
   * MIME type
   */
  mimeType?: string
}

/**
 * MCP prompt definition
 */
export interface MCPPrompt {
  /**
   * Prompt name
   */
  name: string

  /**
   * Prompt description
   */
  description?: string

  /**
   * Prompt arguments
   */
  arguments?: Array<{
    name: string
    description?: string
    required?: boolean
  }>
}

/**
 * MCP server connection status
 */
export type MCPConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'closed'

/**
 * MCP server information
 */
export interface MCPServerInfo {
  /**
   * Server name
   */
  name: string

  /**
   * Server version
   */
  version?: string

  /**
   * Protocol version
   */
  protocolVersion?: string

  /**
   * Server capabilities
   */
  capabilities?: {
    tools?: boolean
    resources?: boolean
    prompts?: boolean
  }
}

/**
 * MCP server instance
 */
export interface MCPServer {
  /**
   * Server name
   */
  readonly name: string

  /**
   * Server configuration
   */
  readonly config: MCPServerConfig

  /**
   * Connection status
   */
  readonly status: MCPConnectionStatus

  /**
   * Server info (after connection)
   */
  readonly serverInfo?: MCPServerInfo

  /**
   * Connect to the server
   */
  connect(): Promise<void>

  /**
   * Disconnect from the server
   */
  disconnect(): Promise<void>

  /**
   * List available tools
   */
  listTools(): Promise<MCPToolDefinition[]>

  /**
   * Call a tool
   */
  callTool(name: string, args: unknown): Promise<unknown>

  /**
   * List available resources
   */
  listResources(): Promise<MCPResource[]>

  /**
   * Read a resource
   */
  readResource(uri: string): Promise<unknown>

  /**
   * List available prompts
   */
  listPrompts(): Promise<MCPPrompt[]>

  /**
   * Get a prompt
   */
  getPrompt(name: string, args?: Record<string, string>): Promise<string>
}

/**
 * MCP client interface
 */
export interface MCPClient {
  /**
   * Connected servers
   */
  readonly servers: Map<string, MCPServer>

  /**
   * Get a specific server
   */
  getServer(name: string): MCPServer | undefined

  /**
   * List all server configurations
   */
  listServers(): MCPServerConfig[]

  /**
   * List tools from a specific server or all servers
   */
  listTools(serverName?: string): Promise<MCPToolDefinition[]>

  /**
   * Call a tool on a specific server
   */
  callTool(serverName: string, toolName: string, args: unknown): Promise<unknown>

  /**
   * Get an AgentKit toolkit from MCP tools
   */
  getToolkit(serverName?: string): Promise<Toolkit>

  /**
   * Connect to a specific server or all servers
   */
  connect(serverName?: string): Promise<void>

  /**
   * Disconnect from a specific server or all servers
   */
  disconnect(serverName?: string): Promise<void>

  /**
   * Close the client and cleanup
   */
  close(): Promise<void>
}

/**
 * MCP client options
 */
export interface MCPClientOptions {
  /**
   * Auto-connect to all servers on creation
   * @default false
   */
  autoConnect?: boolean

  /**
   * Connection timeout in milliseconds
   * @default 10000
   */
  timeout?: number

  /**
   * Callback when a server connects
   */
  onConnect?: (serverName: string) => void

  /**
   * Callback when a server disconnects
   */
  onDisconnect?: (serverName: string) => void

  /**
   * Callback when a server errors
   */
  onError?: (serverName: string, error: Error) => void
}

/**
 * Validation result for MCP configuration
 */
export interface MCPConfigValidationResult {
  /**
   * Whether validation passed
   */
  valid: boolean

  /**
   * Validation errors
   */
  errors: MCPConfigValidationError[]
}

/**
 * Validation error
 */
export interface MCPConfigValidationError {
  /**
   * Error code
   */
  code: string

  /**
   * Error message
   */
  message: string

  /**
   * Path to the problematic element
   */
  path?: string
}

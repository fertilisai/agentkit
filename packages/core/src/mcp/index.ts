/**
 * MCP (Model Context Protocol) Client Integration
 *
 * Provides integration with MCP servers, allowing AgentKit agents
 * to use tools from external MCP-compliant servers.
 *
 * @example
 * ```typescript
 * import { createMCPClient } from '@agentkit/core/mcp'
 *
 * // Create client from config file
 * const client = await createMCPClient('.project/mcps.json')
 * await client.connect()
 *
 * // Get tools as AgentKit toolkit
 * const toolkit = await client.getToolkit('github')
 *
 * // Use with agent
 * const agent = defineAgent({
 *   adapter,
 *   tools: [...Object.values(toolkit.tools)]
 * })
 * ```
 *
 * @packageDocumentation
 */

// Types
export type {
  MCPTransport,
  MCPServerConfig,
  MCPConfig,
  MCPToolDefinition,
  MCPResource,
  MCPPrompt,
  MCPConnectionStatus,
  MCPServerInfo,
  MCPServer,
  MCPClient,
  MCPClientOptions,
  MCPConfigValidationResult,
  MCPConfigValidationError,
} from './types.js'

// Client creation
export { createMCPClient, createMCPClientFromConfig } from './mcp-client.js'

// Configuration
export {
  loadMCPConfig,
  validateMCPConfig,
  createDefaultConfig,
  mergeConfigs,
} from './config-loader.js'

// Tool adapters
export {
  mcpToolToAgentKitTool,
  mcpToolsToToolkit,
  mergeWithMCPToolkit,
  getToolDefinitionsForPrompt,
  filterToolkit,
  filterMCPToolsByPattern,
} from './tool-adapter.js'

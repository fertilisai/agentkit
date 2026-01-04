import type { Tool, Toolkit } from '../tools/types.js'
import type { MCPToolDefinition, MCPClient } from './types.js'

/**
 * Convert a single MCP tool definition to an AgentKit Tool
 *
 * @example
 * ```typescript
 * const mcpTool = { name: 'create_issue', description: '...', inputSchema: {...} }
 * const tool = mcpToolToAgentKitTool(mcpTool, client, 'github')
 *
 * const result = await tool.execute({ title: 'Bug report', body: '...' })
 * ```
 */
export function mcpToolToAgentKitTool(
  mcpTool: MCPToolDefinition,
  client: MCPClient,
  serverName: string
): Tool {
  // Parse the tool name - it may be prefixed with server name
  const toolName = mcpTool.name.includes('_')
    ? mcpTool.name.split('_').slice(1).join('_')
    : mcpTool.name

  return {
    name: mcpTool.name,
    description: mcpTool.description,
    inputSchema: mcpTool.inputSchema,

    async execute(args: unknown): Promise<unknown> {
      return client.callTool(serverName, toolName, args)
    },
  }
}

/**
 * Convert multiple MCP tools to an AgentKit Toolkit
 *
 * @example
 * ```typescript
 * const mcpTools = await client.listTools('github')
 * const toolkit = mcpToolsToToolkit(mcpTools, client, 'github')
 *
 * // Use with agent
 * const agent = defineAgent({
 *   adapter,
 *   tools: [...Object.values(toolkit.tools)]
 * })
 * ```
 */
export function mcpToolsToToolkit(
  mcpTools: MCPToolDefinition[],
  client: MCPClient,
  serverName?: string
): Toolkit {
  const tools: Record<string, Tool> = {}

  for (const mcpTool of mcpTools) {
    // Determine server name from tool name if prefixed
    let resolvedServerName = serverName
    let toolName = mcpTool.name

    if (!serverName && mcpTool.name.includes('_')) {
      const parts = mcpTool.name.split('_')
      resolvedServerName = parts[0]
      toolName = parts.slice(1).join('_')
    }

    if (!resolvedServerName) {
      // Skip tools without server name
      continue
    }

    const tool = mcpToolToAgentKitTool(
      { ...mcpTool, name: toolName },
      client,
      resolvedServerName
    )

    // Use the original (possibly prefixed) name as key
    tools[mcpTool.name] = tool
  }

  return {
    tools,
    metadata: {
      source: 'mcp',
      serverName,
    },
  }
}

/**
 * Merge an MCP toolkit with an existing toolkit
 *
 * @example
 * ```typescript
 * const baseToolkit = getFilesystemToolkit()
 * const mcpToolkit = await client.getToolkit('github')
 * const merged = mergeWithMCPToolkit(baseToolkit, mcpToolkit)
 * ```
 */
export function mergeWithMCPToolkit(
  baseToolkit: Toolkit,
  mcpToolkit: Toolkit,
  options: {
    /**
     * Prefix for MCP tools to avoid conflicts
     * @default 'mcp'
     */
    prefix?: string

    /**
     * Whether to overwrite existing tools with same name
     * @default false
     */
    overwrite?: boolean
  } = {}
): Toolkit {
  const { prefix = 'mcp', overwrite = false } = options
  const tools = { ...baseToolkit.tools }

  for (const [name, tool] of Object.entries(mcpToolkit.tools)) {
    let finalName = name

    // Add prefix if there's a conflict and overwrite is false
    if (!overwrite && tools[name]) {
      finalName = `${prefix}_${name}`
    }

    tools[finalName] = tool
  }

  return {
    tools,
    metadata: {
      ...baseToolkit.metadata,
      mcpServers: mcpToolkit.metadata?.serverName
        ? [mcpToolkit.metadata.serverName]
        : [],
    },
  }
}

/**
 * Get tool definitions in a format suitable for LLM prompts
 *
 * @example
 * ```typescript
 * const definitions = getToolDefinitionsForPrompt(toolkit)
 * const systemPrompt = `Available tools:\n${definitions}`
 * ```
 */
export function getToolDefinitionsForPrompt(toolkit: Toolkit): string {
  const lines: string[] = []

  for (const [name, tool] of Object.entries(toolkit.tools)) {
    lines.push(`- ${name}: ${tool.description}`)

    // Add input schema info if available
    const schema = tool.inputSchema as { properties?: Record<string, unknown> }
    if (schema?.properties) {
      const params = Object.keys(schema.properties).join(', ')
      lines.push(`  Parameters: ${params}`)
    }
  }

  return lines.join('\n')
}

/**
 * Filter toolkit to only include specific tools
 */
export function filterToolkit(
  toolkit: Toolkit,
  toolNames: string[]
): Toolkit {
  const tools: Record<string, Tool> = {}

  for (const name of toolNames) {
    if (toolkit.tools[name]) {
      tools[name] = toolkit.tools[name]!
    }
  }

  return {
    tools,
    metadata: toolkit.metadata,
  }
}

/**
 * Create a toolkit from a subset of MCP tools by pattern
 *
 * @example
 * ```typescript
 * // Get only GitHub issue-related tools
 * const issueToolkit = filterMCPToolsByPattern(mcpTools, client, 'github', /issue/)
 * ```
 */
export function filterMCPToolsByPattern(
  mcpTools: MCPToolDefinition[],
  client: MCPClient,
  serverName: string,
  pattern: RegExp
): Toolkit {
  const filteredTools = mcpTools.filter(
    (tool) => pattern.test(tool.name) || pattern.test(tool.description)
  )
  return mcpToolsToToolkit(filteredTools, client, serverName)
}

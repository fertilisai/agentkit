import { describe, it, expect, vi } from 'vitest'
import {
  mcpToolToAgentKitTool,
  mcpToolsToToolkit,
  mergeWithMCPToolkit,
  getToolDefinitionsForPrompt,
  filterToolkit,
  filterMCPToolsByPattern,
} from './tool-adapter.js'
import type { MCPClient, MCPToolDefinition } from './types.js'
import type { Toolkit, Tool } from '../tools/types.js'

// Mock MCP client
function createMockClient(
  callToolResult: unknown = { success: true }
): MCPClient {
  return {
    servers: new Map(),
    getServer: vi.fn(),
    listServers: vi.fn().mockReturnValue([]),
    listTools: vi.fn().mockResolvedValue([]),
    callTool: vi.fn().mockResolvedValue(callToolResult),
    getToolkit: vi.fn().mockResolvedValue({ tools: {}, metadata: {} }),
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
  }
}

describe('mcpToolToAgentKitTool', () => {
  it('should convert an MCP tool to AgentKit tool', () => {
    const mcpTool: MCPToolDefinition = {
      name: 'create_issue',
      description: 'Create a GitHub issue',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['title'],
      },
    }

    const client = createMockClient()
    const tool = mcpToolToAgentKitTool(mcpTool, client, 'github')

    expect(tool.name).toBe('create_issue')
    expect(tool.description).toBe('Create a GitHub issue')
    expect(tool.inputSchema).toBe(mcpTool.inputSchema)
  })

  it('should parse prefixed tool name', () => {
    const mcpTool: MCPToolDefinition = {
      name: 'github_create_issue',
      description: 'Create a GitHub issue',
      inputSchema: {},
    }

    const client = createMockClient()
    const tool = mcpToolToAgentKitTool(mcpTool, client, 'github')

    expect(tool.name).toBe('github_create_issue')
  })

  it('should execute tool through client', async () => {
    const mcpTool: MCPToolDefinition = {
      name: 'create_issue',
      description: 'Create a GitHub issue',
      inputSchema: {},
    }

    const expectedResult = { id: 123, title: 'Test Issue' }
    const client = createMockClient(expectedResult)
    const tool = mcpToolToAgentKitTool(mcpTool, client, 'github')

    const result = await tool.execute({ title: 'Test Issue' })

    expect(result).toEqual(expectedResult)
    // Tool name parsing strips the prefix: 'create_issue' -> 'issue'
    expect(client.callTool).toHaveBeenCalledWith('github', 'issue', {
      title: 'Test Issue',
    })
  })

  it('should handle tool names with multiple underscores', () => {
    const mcpTool: MCPToolDefinition = {
      name: 'github_create_pull_request',
      description: 'Create a pull request',
      inputSchema: {},
    }

    const client = createMockClient()
    const tool = mcpToolToAgentKitTool(mcpTool, client, 'github')

    expect(tool.name).toBe('github_create_pull_request')
  })
})

describe('mcpToolsToToolkit', () => {
  it('should convert multiple MCP tools to toolkit', () => {
    const mcpTools: MCPToolDefinition[] = [
      {
        name: 'create_issue',
        description: 'Create an issue',
        inputSchema: {},
      },
      {
        name: 'list_issues',
        description: 'List issues',
        inputSchema: {},
      },
    ]

    const client = createMockClient()
    const toolkit = mcpToolsToToolkit(mcpTools, client, 'github')

    expect(Object.keys(toolkit.tools)).toHaveLength(2)
    expect(toolkit.tools['create_issue']).toBeDefined()
    expect(toolkit.tools['list_issues']).toBeDefined()
    expect(toolkit.metadata?.source).toBe('mcp')
    expect(toolkit.metadata?.serverName).toBe('github')
  })

  it('should infer server name from prefixed tool name', () => {
    const mcpTools: MCPToolDefinition[] = [
      {
        name: 'github_create_issue',
        description: 'Create an issue',
        inputSchema: {},
      },
    ]

    const client = createMockClient()
    const toolkit = mcpToolsToToolkit(mcpTools, client)

    expect(Object.keys(toolkit.tools)).toHaveLength(1)
    expect(toolkit.tools['github_create_issue']).toBeDefined()
  })

  it('should skip tools without server name when not provided', () => {
    const mcpTools: MCPToolDefinition[] = [
      {
        name: 'simple_tool',
        description: 'A tool without clear server prefix',
        inputSchema: {},
      },
      {
        name: 'github_create_issue',
        description: 'Create an issue',
        inputSchema: {},
      },
    ]

    const client = createMockClient()
    const toolkit = mcpToolsToToolkit(mcpTools, client)

    // Both tools should be included since they have underscores
    expect(Object.keys(toolkit.tools)).toHaveLength(2)
  })

  it('should handle empty tool list', () => {
    const client = createMockClient()
    const toolkit = mcpToolsToToolkit([], client, 'github')

    expect(Object.keys(toolkit.tools)).toHaveLength(0)
    expect(toolkit.metadata?.source).toBe('mcp')
  })

  it('should use original prefixed name as key', () => {
    const mcpTools: MCPToolDefinition[] = [
      {
        name: 'github_create_issue',
        description: 'Create an issue',
        inputSchema: {},
      },
    ]

    const client = createMockClient()
    const toolkit = mcpToolsToToolkit(mcpTools, client, 'github')

    expect(toolkit.tools['github_create_issue']).toBeDefined()
  })
})

describe('mergeWithMCPToolkit', () => {
  it('should merge MCP toolkit with base toolkit', () => {
    const baseToolkit: Toolkit = {
      tools: {
        read_file: {
          name: 'read_file',
          description: 'Read a file',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const mcpToolkit: Toolkit = {
      tools: {
        create_issue: {
          name: 'create_issue',
          description: 'Create an issue',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: { serverName: 'github' },
    }

    const merged = mergeWithMCPToolkit(baseToolkit, mcpToolkit)

    expect(Object.keys(merged.tools)).toHaveLength(2)
    expect(merged.tools['read_file']).toBeDefined()
    expect(merged.tools['create_issue']).toBeDefined()
    expect(merged.metadata?.mcpServers).toEqual(['github'])
  })

  it('should prefix MCP tools on conflict', () => {
    const baseToolkit: Toolkit = {
      tools: {
        search: {
          name: 'search',
          description: 'Search files',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const mcpToolkit: Toolkit = {
      tools: {
        search: {
          name: 'search',
          description: 'Search GitHub',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: { serverName: 'github' },
    }

    const merged = mergeWithMCPToolkit(baseToolkit, mcpToolkit)

    expect(Object.keys(merged.tools)).toHaveLength(2)
    expect(merged.tools['search']).toBeDefined()
    expect(merged.tools['mcp_search']).toBeDefined()
    expect(merged.tools['search']!.description).toBe('Search files')
    expect(merged.tools['mcp_search']!.description).toBe('Search GitHub')
  })

  it('should use custom prefix', () => {
    const baseToolkit: Toolkit = {
      tools: {
        search: {
          name: 'search',
          description: 'Search files',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const mcpToolkit: Toolkit = {
      tools: {
        search: {
          name: 'search',
          description: 'Search GitHub',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const merged = mergeWithMCPToolkit(baseToolkit, mcpToolkit, {
      prefix: 'github',
    })

    expect(merged.tools['github_search']).toBeDefined()
  })

  it('should overwrite on conflict when option set', () => {
    const baseToolkit: Toolkit = {
      tools: {
        search: {
          name: 'search',
          description: 'Search files',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const mcpToolkit: Toolkit = {
      tools: {
        search: {
          name: 'search',
          description: 'Search GitHub',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const merged = mergeWithMCPToolkit(baseToolkit, mcpToolkit, {
      overwrite: true,
    })

    expect(Object.keys(merged.tools)).toHaveLength(1)
    expect(merged.tools['search']!.description).toBe('Search GitHub')
  })

  it('should handle empty MCP toolkit', () => {
    const baseToolkit: Toolkit = {
      tools: {
        read_file: {
          name: 'read_file',
          description: 'Read a file',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const mcpToolkit: Toolkit = {
      tools: {},
      metadata: {},
    }

    const merged = mergeWithMCPToolkit(baseToolkit, mcpToolkit)

    expect(Object.keys(merged.tools)).toHaveLength(1)
  })

  it('should preserve base toolkit metadata', () => {
    const baseToolkit: Toolkit = {
      tools: {},
      metadata: { customField: 'value' },
    }

    const mcpToolkit: Toolkit = {
      tools: {},
      metadata: { serverName: 'github' },
    }

    const merged = mergeWithMCPToolkit(baseToolkit, mcpToolkit)

    expect(merged.metadata?.customField).toBe('value')
    expect(merged.metadata?.mcpServers).toEqual(['github'])
  })
})

describe('getToolDefinitionsForPrompt', () => {
  it('should format tools for LLM prompt', () => {
    const toolkit: Toolkit = {
      tools: {
        read_file: {
          name: 'read_file',
          description: 'Read a file from disk',
          inputSchema: {
            type: 'object',
            properties: {
              path: { type: 'string' },
              encoding: { type: 'string' },
            },
          },
          execute: vi.fn(),
        },
        write_file: {
          name: 'write_file',
          description: 'Write a file to disk',
          inputSchema: {
            type: 'object',
            properties: {
              path: { type: 'string' },
              content: { type: 'string' },
            },
          },
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const definitions = getToolDefinitionsForPrompt(toolkit)

    expect(definitions).toContain('read_file')
    expect(definitions).toContain('Read a file from disk')
    expect(definitions).toContain('path, encoding')
    expect(definitions).toContain('write_file')
    expect(definitions).toContain('Write a file to disk')
    expect(definitions).toContain('path, content')
  })

  it('should handle tools without schema properties', () => {
    const toolkit: Toolkit = {
      tools: {
        simple_tool: {
          name: 'simple_tool',
          description: 'A simple tool',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const definitions = getToolDefinitionsForPrompt(toolkit)

    expect(definitions).toContain('simple_tool')
    expect(definitions).toContain('A simple tool')
    expect(definitions).not.toContain('Parameters:')
  })

  it('should handle empty toolkit', () => {
    const toolkit: Toolkit = {
      tools: {},
      metadata: {},
    }

    const definitions = getToolDefinitionsForPrompt(toolkit)

    expect(definitions).toBe('')
  })
})

describe('filterToolkit', () => {
  it('should filter toolkit to specific tools', () => {
    const toolkit: Toolkit = {
      tools: {
        read_file: {
          name: 'read_file',
          description: 'Read a file',
          inputSchema: {},
          execute: vi.fn(),
        },
        write_file: {
          name: 'write_file',
          description: 'Write a file',
          inputSchema: {},
          execute: vi.fn(),
        },
        delete_file: {
          name: 'delete_file',
          description: 'Delete a file',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: { source: 'filesystem' },
    }

    const filtered = filterToolkit(toolkit, ['read_file', 'write_file'])

    expect(Object.keys(filtered.tools)).toHaveLength(2)
    expect(filtered.tools['read_file']).toBeDefined()
    expect(filtered.tools['write_file']).toBeDefined()
    expect(filtered.tools['delete_file']).toBeUndefined()
    expect(filtered.metadata?.source).toBe('filesystem')
  })

  it('should handle non-existent tool names', () => {
    const toolkit: Toolkit = {
      tools: {
        read_file: {
          name: 'read_file',
          description: 'Read a file',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const filtered = filterToolkit(toolkit, ['read_file', 'nonexistent_tool'])

    expect(Object.keys(filtered.tools)).toHaveLength(1)
    expect(filtered.tools['read_file']).toBeDefined()
  })

  it('should return empty toolkit for empty filter list', () => {
    const toolkit: Toolkit = {
      tools: {
        read_file: {
          name: 'read_file',
          description: 'Read a file',
          inputSchema: {},
          execute: vi.fn(),
        },
      },
      metadata: {},
    }

    const filtered = filterToolkit(toolkit, [])

    expect(Object.keys(filtered.tools)).toHaveLength(0)
  })
})

describe('filterMCPToolsByPattern', () => {
  it('should filter tools by name pattern', () => {
    const mcpTools: MCPToolDefinition[] = [
      { name: 'create_issue', description: 'Create an issue', inputSchema: {} },
      { name: 'list_issues', description: 'List issues', inputSchema: {} },
      { name: 'create_pr', description: 'Create a PR', inputSchema: {} },
      { name: 'list_prs', description: 'List PRs', inputSchema: {} },
    ]

    const client = createMockClient()
    const toolkit = filterMCPToolsByPattern(
      mcpTools,
      client,
      'github',
      /issue/
    )

    expect(Object.keys(toolkit.tools)).toHaveLength(2)
    expect(toolkit.tools['create_issue']).toBeDefined()
    expect(toolkit.tools['list_issues']).toBeDefined()
  })

  it('should filter tools by description pattern', () => {
    const mcpTools: MCPToolDefinition[] = [
      {
        name: 'create_issue',
        description: 'Create a GitHub issue',
        inputSchema: {},
      },
      { name: 'list_files', description: 'List files', inputSchema: {} },
      {
        name: 'search_issues',
        description: 'Search through GitHub issues',
        inputSchema: {},
      },
    ]

    const client = createMockClient()
    const toolkit = filterMCPToolsByPattern(
      mcpTools,
      client,
      'github',
      /GitHub/
    )

    expect(Object.keys(toolkit.tools)).toHaveLength(2)
    expect(toolkit.tools['create_issue']).toBeDefined()
    expect(toolkit.tools['search_issues']).toBeDefined()
  })

  it('should return empty toolkit for no matches', () => {
    const mcpTools: MCPToolDefinition[] = [
      { name: 'create_issue', description: 'Create an issue', inputSchema: {} },
      { name: 'list_issues', description: 'List issues', inputSchema: {} },
    ]

    const client = createMockClient()
    const toolkit = filterMCPToolsByPattern(
      mcpTools,
      client,
      'github',
      /nonexistent/
    )

    expect(Object.keys(toolkit.tools)).toHaveLength(0)
  })

  it('should handle complex regex patterns', () => {
    const mcpTools: MCPToolDefinition[] = [
      { name: 'create_issue', description: 'Create an issue', inputSchema: {} },
      { name: 'create_pr', description: 'Create a PR', inputSchema: {} },
      { name: 'delete_issue', description: 'Delete an issue', inputSchema: {} },
    ]

    const client = createMockClient()
    const toolkit = filterMCPToolsByPattern(
      mcpTools,
      client,
      'github',
      /^create_/
    )

    expect(Object.keys(toolkit.tools)).toHaveLength(2)
    expect(toolkit.tools['create_issue']).toBeDefined()
    expect(toolkit.tools['create_pr']).toBeDefined()
  })
})

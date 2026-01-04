# MCP Integration Guide

AgentKit integrates with the Model Context Protocol (MCP), allowing agents to use tools from external MCP-compliant servers.

## Quick Start

```typescript
import { createMCPClient } from '@agentkit/core/mcp'
import { defineAgent } from '@agentkit/core/agent'

// Create client from config
const client = await createMCPClient('./mcps.json')
await client.connect()

// Get toolkit from MCP server
const toolkit = await client.getToolkit('filesystem')

// Use with agent
const agent = defineAgent({
  adapter,
  tools: Object.values(toolkit.tools),
})

// Cleanup
await client.close()
```

## Configuration

### mcps.json Format

Create a `mcps.json` file in your project root:

```json
{
  "servers": [
    {
      "name": "filesystem",
      "transport": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "."],
      "timeout": 10000
    },
    {
      "name": "github",
      "transport": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "${GITHUB_TOKEN}"
      }
    },
    {
      "name": "database",
      "transport": "sse",
      "url": "http://localhost:3001/sse",
      "timeout": 30000
    }
  ],
  "defaults": {
    "timeout": 10000,
    "autoReconnect": true
  }
}
```

### Server Configuration

#### stdio Transport

For local command-based servers:

```json
{
  "name": "server-name",
  "transport": "stdio",
  "command": "npx",
  "args": ["-y", "@modelcontextprotocol/server-example"],
  "env": {
    "API_KEY": "${API_KEY}"
  },
  "timeout": 10000,
  "autoReconnect": true
}
```

| Field | Type | Description | Default |
|-------|------|-------------|---------|
| `name` | string | Unique server identifier | required |
| `transport` | `"stdio"` | Transport type | required |
| `command` | string | Command to execute | required |
| `args` | string[] | Command arguments | `[]` |
| `env` | object | Environment variables | `{}` |
| `timeout` | number | Connection timeout (ms) | `10000` |
| `autoReconnect` | boolean | Auto-reconnect on disconnect | `true` |

#### sse Transport

For HTTP-based servers using Server-Sent Events:

```json
{
  "name": "remote-server",
  "transport": "sse",
  "url": "https://mcp.example.com/sse",
  "timeout": 30000
}
```

| Field | Type | Description | Default |
|-------|------|-------------|---------|
| `name` | string | Unique server identifier | required |
| `transport` | `"sse"` | Transport type | required |
| `url` | string | Server SSE endpoint URL | required |
| `timeout` | number | Connection timeout (ms) | `10000` |
| `autoReconnect` | boolean | Auto-reconnect on disconnect | `true` |

### Environment Variables

Use `${VAR_NAME}` syntax for environment variable substitution:

```json
{
  "env": {
    "API_KEY": "${MY_API_KEY}",
    "DEBUG": "true"
  }
}
```

### Initialize with CLI

```bash
# Create default mcps.json
agentkit mcp init

# Custom path
agentkit mcp init -c ./config/mcps.json
```

## Programmatic API

### Creating a Client

```typescript
import { createMCPClient, createMCPClientFromConfig } from '@agentkit/core/mcp'

// From config file path
const client = await createMCPClient('./mcps.json')

// From config object
const client = await createMCPClientFromConfig({
  servers: [
    {
      name: 'filesystem',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem', '.'],
    },
  ],
})
```

### Client Options

```typescript
const client = await createMCPClient('./mcps.json', {
  autoConnect: true,  // Connect immediately
  timeout: 15000,     // Override default timeout

  onConnect: (serverName) => {
    console.log(`Connected to ${serverName}`)
  },
  onDisconnect: (serverName) => {
    console.log(`Disconnected from ${serverName}`)
  },
  onError: (serverName, error) => {
    console.error(`Error on ${serverName}:`, error)
  },
})
```

### Connecting to Servers

```typescript
// Connect to all servers
await client.connect()

// Connect to specific server
await client.connect('filesystem')

// Check connection status
const server = client.getServer('filesystem')
console.log(server?.status) // 'connected' | 'disconnected' | etc.
```

### Listing and Calling Tools

```typescript
// List tools from all servers
const allTools = await client.listTools()

// List tools from specific server
const fsTools = await client.listTools('filesystem')

for (const tool of fsTools) {
  console.log(`${tool.name}: ${tool.description}`)
}

// Call a tool directly
const result = await client.callTool('filesystem', 'read_file', {
  path: './README.md',
})
```

### Getting AgentKit Toolkit

Convert MCP tools to AgentKit format:

```typescript
// Get toolkit from specific server
const toolkit = await client.getToolkit('filesystem')

// Get combined toolkit from all servers
const allToolkit = await client.getToolkit()

// Use with defineAgent
const agent = defineAgent({
  adapter,
  tools: Object.values(toolkit.tools),
})
```

### Server Information

```typescript
const server = client.getServer('filesystem')

if (server?.serverInfo) {
  console.log(`Name: ${server.serverInfo.name}`)
  console.log(`Version: ${server.serverInfo.version}`)
  console.log(`Protocol: ${server.serverInfo.protocolVersion}`)

  const caps = server.serverInfo.capabilities
  console.log(`Tools: ${caps?.tools}`)
  console.log(`Resources: ${caps?.resources}`)
  console.log(`Prompts: ${caps?.prompts}`)
}
```

### Working with Resources

```typescript
const server = client.getServer('filesystem')

// List resources
const resources = await server.listResources()

for (const resource of resources) {
  console.log(`${resource.uri}: ${resource.name}`)
}

// Read a resource
const content = await server.readResource('file:///path/to/file')
```

### Working with Prompts

```typescript
const server = client.getServer('my-server')

// List prompts
const prompts = await server.listPrompts()

// Get a prompt
const prompt = await server.getPrompt('code-review', {
  language: 'typescript',
  style: 'detailed',
})
```

### Cleanup

```typescript
// Disconnect from specific server
await client.disconnect('filesystem')

// Close all connections and cleanup
await client.close()
```

## Tool Adapters

### Converting MCP Tools

```typescript
import {
  mcpToolToAgentKitTool,
  mcpToolsToToolkit,
  mergeWithMCPToolkit,
  filterMCPToolsByPattern,
} from '@agentkit/core/mcp'

// Convert single tool
const agentTool = mcpToolToAgentKitTool(mcpTool, server)

// Convert multiple tools
const toolkit = mcpToolsToToolkit(mcpTools, server)

// Merge with existing toolkit
const merged = mergeWithMCPToolkit(existingToolkit, mcpToolkit)

// Filter tools by pattern
const filtered = filterMCPToolsByPattern(tools, 'file_*')
```

### Tool Definitions for Prompts

Generate tool descriptions for LLM prompts:

```typescript
import { getToolDefinitionsForPrompt } from '@agentkit/core/mcp'

const toolkit = await client.getToolkit()
const promptText = getToolDefinitionsForPrompt(toolkit)

// Returns formatted text like:
// ## Available Tools
// - read_file: Read content from a file
//   Parameters: path (string, required)
// ...
```

## Configuration Utilities

### Loading and Validating Config

```typescript
import {
  loadMCPConfig,
  validateMCPConfig,
  createDefaultConfig,
  mergeConfigs,
} from '@agentkit/core/mcp'

// Load from file
const config = await loadMCPConfig('./mcps.json')

// Validate
const result = validateMCPConfig(config)
if (!result.valid) {
  for (const error of result.errors) {
    console.error(`[${error.code}] ${error.message}`)
  }
}

// Create default config
const defaultConfig = createDefaultConfig()

// Merge configs
const merged = mergeConfigs(baseConfig, overrideConfig)
```

## API Reference

### Types

```typescript
type MCPTransport = 'stdio' | 'sse'

interface MCPServerConfig {
  name: string
  transport: MCPTransport
  command?: string           // For stdio
  args?: string[]            // For stdio
  env?: Record<string, string>  // For stdio
  url?: string               // For sse
  timeout?: number           // Default: 10000
  autoReconnect?: boolean    // Default: true
}

interface MCPConfig {
  servers: MCPServerConfig[]
  defaults?: {
    timeout?: number
    autoReconnect?: boolean
  }
}

type MCPConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'closed'

interface MCPServerInfo {
  name: string
  version?: string
  protocolVersion?: string
  capabilities?: {
    tools?: boolean
    resources?: boolean
    prompts?: boolean
  }
}

interface MCPClient {
  servers: Map<string, MCPServer>
  getServer(name: string): MCPServer | undefined
  listServers(): MCPServerConfig[]
  listTools(serverName?: string): Promise<MCPToolDefinition[]>
  callTool(serverName: string, toolName: string, args: unknown): Promise<unknown>
  getToolkit(serverName?: string): Promise<Toolkit>
  connect(serverName?: string): Promise<void>
  disconnect(serverName?: string): Promise<void>
  close(): Promise<void>
}

interface MCPClientOptions {
  autoConnect?: boolean      // Default: false
  timeout?: number           // Default: 10000
  onConnect?: (serverName: string) => void
  onDisconnect?: (serverName: string) => void
  onError?: (serverName: string, error: Error) => void
}
```

## CLI Commands

```bash
# List configured servers
agentkit mcp list

# Validate configuration
agentkit mcp validate

# List tools from servers
agentkit mcp tools [server-name]
agentkit mcp tools -f json
agentkit mcp tools -f prompt

# Test connection
agentkit mcp connect <server-name>

# Initialize config file
agentkit mcp init
```

## Examples

### Using with Agents

```typescript
import { createMCPClient } from '@agentkit/core/mcp'
import { defineAgent } from '@agentkit/core/agent'
import { anthropicAdapter } from '@agentkit/core/adapters'

async function main() {
  const client = await createMCPClient('./mcps.json')
  await client.connect()

  const toolkit = await client.getToolkit('filesystem')

  const agent = defineAgent({
    name: 'file-agent',
    adapter: anthropicAdapter,
    tools: Object.values(toolkit.tools),
    instructions: 'You are a file management assistant.',
  })

  const result = await agent.run('List all TypeScript files in src/')

  console.log(result.content)

  await client.close()
}
```

### Using in Workflows

```yaml
# workflows/file-review.workflow.yaml
name: file-review
inputs:
  path:
    type: string
    required: true

steps:
  - id: read
    tool: read_file  # MCP tool
    args:
      path: "{{inputs.path}}"

  - id: analyze
    prompt: |
      Analyze this file content:
      {{steps.read.output}}

outputs:
  analysis: "{{steps.analyze.output}}"
```

### Multiple Servers

```typescript
const client = await createMCPClient('./mcps.json')

// Connect to specific servers
await client.connect('filesystem')
await client.connect('github')

// Get combined toolkit
const fsToolkit = await client.getToolkit('filesystem')
const ghToolkit = await client.getToolkit('github')

// Or get all at once
const allToolkit = await client.getToolkit()
```

### Error Handling

```typescript
import { createMCPClient } from '@agentkit/core/mcp'

const client = await createMCPClient('./mcps.json', {
  onError: (serverName, error) => {
    console.error(`MCP Error on ${serverName}:`, error.message)
  },
})

try {
  await client.connect('filesystem')
} catch (error) {
  if (error.message.includes('ENOENT')) {
    console.error('MCP server command not found')
  } else if (error.message.includes('timeout')) {
    console.error('Connection timeout - increase timeout in config')
  }
}
```

## Troubleshooting

### Common Issues

**Server not found**

```bash
# Verify server is in config
agentkit mcp list

# Check config is valid
agentkit mcp validate
```

**Connection timeout**

```json
{
  "servers": [{
    "name": "slow-server",
    "timeout": 60000
  }]
}
```

**Command not found**

```bash
# Ensure the MCP server package is installed
npm install -g @modelcontextprotocol/server-filesystem

# Or use npx (auto-installs)
{
  "command": "npx",
  "args": ["-y", "@modelcontextprotocol/server-filesystem"]
}
```

**Environment variable not set**

```bash
# Set the variable before running
export GITHUB_TOKEN=your-token

# Or use .env file with dotenv
```

## Related Documentation

- [CLI Guide](./cli.md) - MCP CLI commands
- [Workflows Guide](./workflows.md) - Using MCP tools in workflows
- [Error Handling](./error-handling.md) - Handling MCP errors

# AgentKit

A TypeScript-first agent framework built on [TanStack AI](https://tanstack.com/ai) with React hooks, sandboxed execution, and progressive skill loading.

## Features

- **TypeScript-First** - Full type safety with Zod schemas for runtime validation
- **Multi-Provider Support** - Works with Anthropic, OpenAI, Gemini, and Ollama
- **Sandboxed Execution** - Secure filesystem and bash operations with path containment
- **Progressive Skills** - Load skills on-demand to minimize token usage
- **Composable Primitives** - chain(), router(), parallel(), orchestrate() patterns
- **React Integration** - Hooks and components for building chat UIs
- **Workflow Engine** - YAML-based multi-step workflows with conditions and gates
- **Evaluation Framework** - Test agent behavior with assertions and metrics
- **MCP Integration** - Connect to Model Context Protocol servers
- **File-Based Config** - AGENT.md and SKILL.md for declarative configuration
- **Built-in Tools** - glob, grep, read, write, edit, bash, web-search, web-fetch

## Compatibility

| Requirement | Version |
|-------------|---------|
| Node.js | >= 18 |
| React | 18.x or 19.x |
| TypeScript | >= 5.0 |

## Installation

```bash
# Install core package
npm install @agentkit/core

# Install React package (optional)
npm install @agentkit/react

# Install CLI tool (optional)
npm install -g @agentkit/cli

# Install your preferred AI provider adapter
npm install @tanstack/ai-anthropic
# or
npm install @tanstack/ai-openai
# or
npm install @tanstack/ai-gemini
# or
npm install @tanstack/ai-ollama
```

## Quick Start

Create a coding assistant in under 50 lines:

```typescript
import { defineAgent, getFilesystemToolkit } from '@agentkit/core'
import { anthropicText } from '@tanstack/ai-anthropic'

const agent = defineAgent({
  name: 'coding-assistant',
  adapter: anthropicText('claude-sonnet-4-20250514'),
  tools: getFilesystemToolkit(),
  sandbox: {
    root: process.cwd(),
    allowedPaths: ['./src', './tests'],
    deniedPaths: ['./node_modules', './.env'],
  },
})

// Run with a prompt
const result = await agent.run({
  prompt: 'Read the package.json and summarize the dependencies',
})
console.log(result.content)

// Or stream the response
for await (const chunk of agent.stream({ prompt: 'List all TypeScript files' })) {
  if (chunk.type === 'content') {
    process.stdout.write(chunk.content)
  }
}
```

## Using Different Providers

```typescript
// Anthropic
import { anthropicText } from '@tanstack/ai-anthropic'
const agent = defineAgent({
  adapter: anthropicText('claude-sonnet-4-20250514'),
  // ...
})

// OpenAI
import { openaiText } from '@tanstack/ai-openai'
const agent = defineAgent({
  adapter: openaiText('gpt-4o'),
  // ...
})

// Gemini
import { geminiText } from '@tanstack/ai-gemini'
const agent = defineAgent({
  adapter: geminiText('gemini-2.0-flash'),
  // ...
})

// Ollama (local)
import { ollamaText } from '@tanstack/ai-ollama'
const agent = defineAgent({
  adapter: ollamaText('llama3.2'),
  // ...
})
```

## CLI Tool

The CLI provides commands for workflows, evaluations, and MCP servers:

```bash
# Initialize a project
agentkit init

# Run workflows
agentkit workflow run workflows/example.workflow.yaml -i name=World

# Run evaluations
agentkit eval run evals/test.eval.yaml --verbose

# Manage MCP servers
agentkit mcp list
agentkit mcp tools
```

See the [CLI Guide](./docs/cli.md) for full documentation.

## Workflows

Define multi-step agent tasks in YAML:

```yaml
# workflows/research.workflow.yaml
name: research-pipeline
inputs:
  topic:
    type: string
    required: true
steps:
  - id: search
    tool: web_search
    args:
      query: "{{inputs.topic}}"
  - id: analyze
    prompt: |
      Analyze these results about {{inputs.topic}}:
      {{steps.search.output}}
outputs:
  analysis: "{{steps.analyze.output}}"
```

```bash
agentkit workflow run workflows/research.workflow.yaml -i topic="AI Agents"
```

See the [Workflows Guide](./docs/workflows.md) for full documentation.

## Evaluation Framework

Test agent behavior with structured assertions:

```yaml
# evals/greeting.eval.yaml
name: greeting-eval
agent: my-agent
cases:
  - id: basic-greeting
    input: "Say hello"
    assertions:
      - type: contains
        value: "hello"
metrics:
  - accuracy
  - latency
```

```bash
agentkit eval run evals/greeting.eval.yaml -r 3 -v
```

See the [Evaluation Guide](./docs/evaluation.md) for full documentation.

## MCP Integration

Connect to Model Context Protocol servers:

```typescript
import { createMCPClient } from '@agentkit/core/mcp'

const client = await createMCPClient('./mcps.json')
await client.connect()

const toolkit = await client.getToolkit('filesystem')
const agent = defineAgent({
  adapter,
  tools: Object.values(toolkit.tools),
})
```

See the [MCP Guide](./docs/mcp.md) for full documentation.

## AGENT.md Configuration

Create an `AGENT.md` file in your project root to configure agent behavior:

```markdown
---
name: my-assistant
version: 1.0.0
model: claude-sonnet-4-20250514
---

# My Assistant

You are a helpful coding assistant.

## Guidelines

- Always explain your reasoning
- Write clean, documented code
- Follow project conventions

## Capabilities

- Read and modify files
- Search codebases
- Run safe shell commands
```

Load it in your agent:

```typescript
const agent = defineAgent({
  adapter: anthropicText('claude-sonnet-4-20250514'),
  agentMd: './AGENT.md', // Automatically parsed and injected
})
```

## Built-in Tools

### Filesystem Tools

```typescript
import { getFilesystemToolkit } from '@agentkit/core'

// Includes: glob, grep, read, write, edit
const tools = getFilesystemToolkit()
```

### All Default Tools

```typescript
import { getDefaultToolkit } from '@agentkit/core'

// Includes: glob, grep, read, write, edit, bash, web-search, web-fetch
const tools = getDefaultToolkit()
```

### Individual Tools

```typescript
import { globTool, grepTool, readTool, writeTool, editTool, bashTool } from '@agentkit/core'
```

## Subpath Exports

Import only what you need for optimal tree-shaking:

```typescript
// Agent
import { defineAgent } from '@agentkit/core/agent'

// Primitives
import { chain, router, parallel, orchestrate } from '@agentkit/core/primitives'

// Tools
import { globTool, grepTool, readTool } from '@agentkit/core/tools'

// Workflows
import { loadWorkflow, executeWorkflow } from '@agentkit/core/workflow'

// Evaluations
import { runEval, loadEval } from '@agentkit/core/eval'

// MCP
import { createMCPClient } from '@agentkit/core/mcp'

// Skills
import { defineSkill, discoverSkills } from '@agentkit/core/skills'

// Context Management
import { createContextManager } from '@agentkit/core/context'
```

## Sandbox Configuration

Protect your system with sandboxed execution:

```typescript
const agent = defineAgent({
  adapter,
  tools: getDefaultToolkit(),
  sandbox: {
    // Root directory for all operations
    root: process.cwd(),

    // Explicitly allowed paths (relative to root)
    allowedPaths: ['./src', './tests', './docs'],

    // Explicitly denied paths
    deniedPaths: ['./node_modules', './.env', './.git'],

    // Allowed bash commands
    bashAllowlist: ['npm', 'node', 'git', 'ls', 'cat'],

    // Denied bash commands (takes precedence)
    bashDenylist: ['rm -rf', 'sudo', 'chmod'],

    // Maximum file size for write operations
    maxFileSize: 1024 * 1024, // 1MB
  },
})
```

## Composable Primitives

### Chain - Sequential Execution

```typescript
import { chain } from '@agentkit/core'

const result = await chain(agent, [
  { prompt: 'Analyze the codebase structure' },
  { prompt: 'Identify potential improvements', gate: (prev) => prev.content.includes('issues') },
  { prompt: 'Generate a refactoring plan' },
])
```

### Router - Intent Classification

```typescript
import { router } from '@agentkit/core'

const result = await router(agent, {
  prompt: userInput,
  routes: [
    { name: 'code-review', description: 'Review code for issues', handler: reviewAgent },
    { name: 'write-code', description: 'Write new code', handler: writerAgent },
    { name: 'explain', description: 'Explain concepts', handler: explainerAgent },
  ],
})
```

### Parallel - Concurrent Execution

```typescript
import { parallel } from '@agentkit/core'

// Run multiple analyses concurrently
const results = await parallel.section(agent, [
  { prompt: 'Analyze code quality' },
  { prompt: 'Check for security issues' },
  { prompt: 'Review performance' },
])

// Voting for consensus
const consensus = await parallel.vote(agent, {
  prompt: 'Should we refactor this function?',
  voters: 3,
})
```

### Orchestrate - Dynamic Planning

```typescript
import { orchestrate } from '@agentkit/core'

const result = await orchestrate(agent, {
  goal: 'Implement user authentication',
  maxSteps: 10,
})
```

## Skills System

### Creating a Skill

Create a `SKILL.md` file:

```markdown
---
name: react-patterns
description: React best practices and patterns
triggers:
  - react component
  - hooks
  - state management
---

# React Patterns

## Component Guidelines

- Use functional components with hooks
- Keep components small and focused
- Use TypeScript for props

## State Management

- useState for local state
- useReducer for complex state
- Context for shared state
```

### Using Skills

```typescript
import { defineAgent, discoverSkills } from '@agentkit/core'

// Auto-discover skills from .agentkit/skills/
const skills = await discoverSkills()

const agent = defineAgent({
  adapter,
  skills,
})

// Skills are loaded progressively:
// L1: Metadata only (at startup)
// L2: Instructions (when triggered)
// L3: Resources (when needed)
```

### Programmatic Skills

```typescript
import { defineSkill } from '@agentkit/core'

const mySkill = defineSkill({
  name: 'custom-skill',
  description: 'A custom skill',
  triggers: ['keyword1', 'keyword2'],
  instructions: `
    When helping with this topic:
    1. Do this
    2. Then this
  `,
})
```

## React Integration

### Provider Setup

```tsx
import { AgentProvider } from '@agentkit/react'
import { anthropicText } from '@tanstack/ai-anthropic'

function App() {
  return (
    <AgentProvider
      config={{
        adapter: anthropicText('claude-sonnet-4-20250514'),
        tools: ['read', 'write', 'glob'],
      }}
    >
      <Chat />
    </AgentProvider>
  )
}
```

### useAgent Hook

```tsx
import { useAgent } from '@agentkit/react'

function Chat() {
  const { messages, isStreaming, send, stop, reset } = useAgent()

  const handleSubmit = (text: string) => {
    send(text)
  }

  return (
    <div>
      {messages.map((msg) => (
        <div key={msg.id}>{msg.content}</div>
      ))}
      {isStreaming && <button onClick={stop}>Stop</button>}
    </div>
  )
}
```

### Streaming Components

```tsx
import { StreamingMessage, ThinkingIndicator, ToolCallBadge } from '@agentkit/react'

function Message({ content, isStreaming, thinking, toolCalls }) {
  return (
    <div>
      {thinking && (
        <ThinkingIndicator content={thinking} isThinking={isStreaming} />
      )}

      <StreamingMessage content={content} isStreaming={isStreaming} />

      {toolCalls.map((tc) => (
        <ToolCallBadge
          key={tc.id}
          name={tc.name}
          status={tc.status}
          duration={tc.duration}
        />
      ))}
    </div>
  )
}
```

## Context Management

Automatic context window management prevents token overflow:

```typescript
const agent = defineAgent({
  adapter,
  context: {
    strategy: 'sliding-window',
    maxTokens: 100000,
    reservedTokens: 4000, // For response
  },
})
```

## Logging

File-based session logging for debugging and analytics:

```typescript
const agent = defineAgent({
  adapter,
  observability: {
    logDir: './.agentkit/logs',
    logLevel: 'debug', // 'debug' | 'info' | 'warn' | 'error'
  },
})

// Logs are written to:
// .agentkit/logs/sessions/{timestamp}/session.jsonl
// .agentkit/logs/latest -> symlink to most recent
```

## API Reference

### defineAgent(config)

Creates a new agent instance.

```typescript
interface AgentConfig {
  name?: string
  adapter: AdapterInstance
  agentMd?: string
  tools?: Array<string | Tool>
  skills?: Array<string | Skill>
  sandbox?: SandboxConfig
  context?: ContextManagerConfig
  observability?: LoggingConfig
  maxIterations?: number
}
```

### agent.run(options)

Executes the agent and returns the complete result.

```typescript
interface RunOptions {
  prompt: string
  messages?: ChatMessage[]
  signal?: AbortSignal
}

interface AgentResult {
  content: string
  messages: ChatMessage[]
  toolCalls: ToolCallResult[]
  tokenUsage?: { input: number; output: number }
}
```

### agent.stream(options)

Returns an async iterable of stream chunks.

```typescript
type StreamChunk =
  | { type: 'content'; content: string }
  | { type: 'thinking'; content: string }
  | { type: 'tool_call'; id: string; name: string; input: unknown }
  | { type: 'tool_result'; id: string; output: unknown; error?: string }
  | { type: 'done'; result: AgentResult }
  | { type: 'error'; error: Error }
```

## Examples

See the [examples](./examples) directory:

- **basic-agent** - Simple coding assistant demonstrating core features
- **react-chat** - React chat UI with streaming and DevTools
- **primitives** - Composable primitives examples (chain, router, parallel, orchestrate)

## Documentation

- [CLI Guide](./docs/cli.md) - Command-line interface
- [Workflows Guide](./docs/workflows.md) - YAML workflow engine
- [Evaluation Guide](./docs/evaluation.md) - Testing agent behavior
- [MCP Integration](./docs/mcp.md) - Model Context Protocol
- [Error Handling](./docs/error-handling.md) - Error patterns and handling

## Development

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Test with React 19
./scripts/test-react-19.sh

# Type check
pnpm typecheck

# Lint
pnpm lint

# Fix lint issues
pnpm lint:fix
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup and guidelines.

## License

MIT

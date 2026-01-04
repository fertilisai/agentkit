# @agentkit/core

Core runtime for AgentKit - a TypeScript-first agent framework built on TanStack AI.

## Installation

```bash
npm install @agentkit/core

# Install your preferred AI provider adapter
npm install @tanstack/ai-anthropic  # or openai, gemini, ollama
```

## Quick Start

```typescript
import { defineAgent, getFilesystemToolkit } from '@agentkit/core'
import { anthropicText } from '@tanstack/ai-anthropic'

const agent = defineAgent({
  adapter: anthropicText('claude-sonnet-4-20250514'),
  tools: getFilesystemToolkit(),
  sandbox: { root: process.cwd() },
})

const result = await agent.run({ prompt: 'Hello!' })
console.log(result.content)
```

## Features

- **Agent Runtime** - defineAgent(), run(), stream()
- **Built-in Tools** - glob, grep, read, write, edit, bash, web-search, web-fetch
- **Sandbox Security** - Path containment, command allowlists
- **Composable Primitives** - chain(), router(), parallel(), orchestrate()
- **Workflow Engine** - YAML-based multi-step workflows
- **Evaluation Framework** - Test agents with assertions and metrics
- **MCP Integration** - Connect to Model Context Protocol servers
- **Skills System** - Progressive loading, SKILL.md parsing
- **Context Management** - Sliding window, summarization, smart strategies
- **Memory System** - Session, persistent, and checkpoint storage
- **Configuration** - AGENT.md parsing, config resolution
- **Logging** - JSONL session logs

## Subpath Exports

Import only what you need for optimal tree-shaking:

```typescript
// Agent
import { defineAgent, defineSubAgent, simpleAgent, codeAssistant, researchAgent } from '@agentkit/core/agent'

// Primitives
import { chain, router, parallel, orchestrate } from '@agentkit/core/primitives'
import { simpleChain, streamingChain, ruleRouter, keywordRouter, staticOrchestrate } from '@agentkit/core/primitives'

// Tools
import { getDefaultToolkit, getFilesystemToolkit, createToolkit } from '@agentkit/core/tools'
import { globTool, grepTool, readTool, writeTool, editTool, bashTool } from '@agentkit/core/tools'

// Workflow
import { loadWorkflow, executeWorkflow, createWorkflowRunner } from '@agentkit/core/workflow'
import { parseWorkflowYaml, validateWorkflowDefinition } from '@agentkit/core/workflow'

// Evaluation
import { runEval, loadEval, runEvalDefinition } from '@agentkit/core/eval'
import { runAssertions, assertions, collectMetrics } from '@agentkit/core/eval'

// MCP
import { createMCPClient, loadMCPConfig, mcpToolsToToolkit } from '@agentkit/core/mcp'

// Skills
import { defineSkill, discoverSkills, loadSkill } from '@agentkit/core/skills'

// Context
import { createContextManager, createSlidingWindowManager } from '@agentkit/core/context'
import { createSummarizeContextManager, createSmartContextManager } from '@agentkit/core/context'

// Memory
import { createMemoryManager, createSessionMemory } from '@agentkit/core/memory'
import { createPersistentMemory, createCheckpointManager } from '@agentkit/core/memory'

// Streaming
import { processStream, collectStream, mapStream, filterStream } from '@agentkit/core/streaming'

// Sandbox
import { PathValidator, BashValidator } from '@agentkit/core/sandbox'

// Config
import { loadConfig, parseAgentMd } from '@agentkit/core/config'

// Logging
import { createSessionLogger, createFileLogger } from '@agentkit/core/logging'
```

## Main Entry Exports

For convenience, common exports are available from the main entry:

```typescript
import {
  // Agent
  defineAgent,
  defineSubAgent,
  simpleAgent,
  codeAssistant,
  researchAgent,

  // Tools
  getDefaultToolkit,
  getFilesystemToolkit,
  createToolkit,
  globTool,
  grepTool,
  readTool,
  writeTool,
  editTool,
  bashTool,

  // Primitives
  chain,
  router,
  parallel,
  orchestrate,

  // Skills
  defineSkill,
  discoverSkills,

  // Context
  createContextManager,

  // Streaming
  processStream,
  collectStream,
} from '@agentkit/core'
```

## Documentation

- [Main README](../../README.md) - Full documentation
- [CLI Guide](../../docs/cli.md) - Command-line interface
- [Workflows Guide](../../docs/workflows.md) - YAML workflows
- [Evaluation Guide](../../docs/evaluation.md) - Testing agents
- [MCP Guide](../../docs/mcp.md) - MCP integration
- [Memory Guide](../../docs/memory.md) - Memory system
- [Context Guide](../../docs/context-management.md) - Context management
- [Advanced Primitives](../../docs/advanced-primitives.md) - Advanced patterns

## License

MIT

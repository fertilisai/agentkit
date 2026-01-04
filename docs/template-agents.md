# Template Agents Guide

AgentKit provides pre-configured template agents for common use cases.

## Quick Start

```typescript
import { codeAssistant, researchAgent, simpleAgent } from '@agentkit/core/agent'
import { anthropicText } from '@tanstack/ai-anthropic'

const adapter = anthropicText('claude-sonnet-4-20250514')

// Use a template agent
const agent = codeAssistant({ adapter })

const result = await agent.run({ prompt: 'Review this code for issues' })
```

## Available Templates

### simpleAgent

A minimal agent with basic configuration:

```typescript
import { simpleAgent } from '@agentkit/core/agent'

const agent = simpleAgent({
  adapter,
  instructions: 'You are a helpful assistant.',
})
```

**Configuration:**

```typescript
interface SimpleAgentConfig {
  adapter: ModelAdapter
  instructions?: string
  tools?: Tool[]
  maxIterations?: number
}
```

**When to use:**
- Quick prototyping
- Simple Q&A tasks
- Learning AgentKit

### codeAssistant

A coding assistant with filesystem tools and security-focused instructions:

```typescript
import { codeAssistant } from '@agentkit/core/agent'

const agent = codeAssistant({
  adapter,
  sandbox: {
    root: process.cwd(),
    allowedPaths: ['./src', './tests'],
    deniedPaths: ['./node_modules', './.env'],
  },
})
```

**Includes:**
- Filesystem tools (glob, grep, read, write, edit)
- Bash tool with safety restrictions
- Code-focused system prompt
- Security best practices

**Configuration:**

```typescript
interface CodeAssistantConfig {
  adapter: ModelAdapter
  sandbox?: SandboxConfig
  additionalTools?: Tool[]
  additionalInstructions?: string
}
```

**Default Instructions:**

```
You are an expert coding assistant. Follow these guidelines:
- Write clean, well-documented code
- Follow project conventions
- Consider security implications
- Write tests for new functionality
- Use TypeScript strict mode when applicable
```

### researchAgent

A research assistant with web search and content fetching:

```typescript
import { researchAgent } from '@agentkit/core/agent'

const agent = researchAgent({
  adapter,
  maxSearchResults: 10,
})
```

**Includes:**
- Web search tool
- Web fetch tool
- Research-focused system prompt
- Source citation guidelines

**Configuration:**

```typescript
interface ResearchAgentConfig {
  adapter: ModelAdapter
  maxSearchResults?: number
  additionalTools?: Tool[]
  additionalInstructions?: string
}
```

**Default Instructions:**

```
You are a research assistant. Follow these guidelines:
- Search for authoritative sources
- Verify information across multiple sources
- Cite sources for claims
- Distinguish between facts and opinions
- Summarize findings clearly
```

## Sub-Agents

Create specialized sub-agents for complex workflows:

```typescript
import { defineAgent, defineSubAgent } from '@agentkit/core/agent'

const mainAgent = defineAgent({
  adapter,
  name: 'coordinator',
})

const reviewerAgent = defineSubAgent({
  name: 'code-reviewer',
  parent: mainAgent,
  instructions: 'Focus on code quality and security issues.',
})

const writerAgent = defineSubAgent({
  name: 'code-writer',
  parent: mainAgent,
  instructions: 'Write clean, efficient code following best practices.',
})
```

**SubAgent Configuration:**

```typescript
interface SubAgentConfig {
  name: string
  parent: Agent
  instructions?: string
  tools?: Tool[]
  // Inherits adapter and sandbox from parent
}
```

**When to use:**
- Multi-agent workflows
- Specialized tasks within larger systems
- Separation of concerns

## Customizing Templates

### Extending Templates

```typescript
import { codeAssistant } from '@agentkit/core/agent'
import { myCustomTool } from './tools'

const agent = codeAssistant({
  adapter,
  additionalTools: [myCustomTool],
  additionalInstructions: `
    Additional project-specific guidelines:
    - Use React functional components
    - Follow our naming conventions
    - Prefer composition over inheritance
  `,
})
```

### Creating Custom Templates

```typescript
import { defineAgent, getFilesystemToolkit } from '@agentkit/core'
import type { ModelAdapter, SandboxConfig, Tool } from '@agentkit/core'

interface MyAgentConfig {
  adapter: ModelAdapter
  sandbox?: SandboxConfig
  additionalTools?: Tool[]
}

function myCustomAgent(config: MyAgentConfig) {
  return defineAgent({
    name: 'my-custom-agent',
    adapter: config.adapter,
    tools: [
      ...getFilesystemToolkit(),
      ...(config.additionalTools ?? []),
    ],
    sandbox: config.sandbox ?? { root: process.cwd() },
    instructions: `
      You are a specialized assistant for our project.

      Key responsibilities:
      - Help with project-specific tasks
      - Follow our coding standards
      - Use our internal tooling
    `,
  })
}

// Usage
const agent = myCustomAgent({ adapter })
```

## API Reference

### Types

```typescript
interface AgentConfig {
  name?: string
  adapter: ModelAdapter
  instructions?: string
  tools?: Tool[]
  skills?: Skill[]
  sandbox?: SandboxConfig
  context?: ContextConfig
  maxIterations?: number
}

interface SubAgentConfig {
  name: string
  parent: Agent
  instructions?: string
  tools?: Tool[]
}

interface Agent {
  run(options: RunOptions): Promise<AgentResult>
  stream(options: RunOptions): AsyncIterable<StreamChunk>
  getMessages(): ChatMessage[]
  reset(): void
}

interface SubAgent extends Agent {
  parent: Agent
}
```

## Examples

### Multi-Agent Code Review

```typescript
import { codeAssistant, defineSubAgent } from '@agentkit/core/agent'
import { parallel } from '@agentkit/core/primitives'

const coordinator = codeAssistant({ adapter })

const securityReviewer = defineSubAgent({
  name: 'security-reviewer',
  parent: coordinator,
  instructions: 'Focus only on security vulnerabilities and risks.',
})

const performanceReviewer = defineSubAgent({
  name: 'performance-reviewer',
  parent: coordinator,
  instructions: 'Focus only on performance issues and optimizations.',
})

const styleReviewer = defineSubAgent({
  name: 'style-reviewer',
  parent: coordinator,
  instructions: 'Focus only on code style, readability, and maintainability.',
})

// Run parallel reviews
const reviews = await parallel.section(coordinator, [
  { prompt: 'Review for security', agent: securityReviewer },
  { prompt: 'Review for performance', agent: performanceReviewer },
  { prompt: 'Review for style', agent: styleReviewer },
])

// Synthesize results
const summary = await coordinator.run({
  prompt: `Synthesize these reviews: ${reviews.map(r => r.content).join('\n\n')}`,
})
```

### Research with Citations

```typescript
import { researchAgent } from '@agentkit/core/agent'

const agent = researchAgent({
  adapter,
  additionalInstructions: `
    Format all responses with:
    - Executive summary at the top
    - Detailed findings with inline citations
    - References section at the bottom
  `,
})

const result = await agent.run({
  prompt: 'Research the current state of AI agents in software development',
})
```

### Coding Assistant with Project Context

```typescript
import { codeAssistant } from '@agentkit/core/agent'

const agent = codeAssistant({
  adapter,
  sandbox: {
    root: '/path/to/project',
    allowedPaths: ['./src', './tests', './docs'],
    deniedPaths: ['./node_modules', './.env', './secrets'],
  },
  additionalInstructions: `
    Project context:
    - This is a TypeScript React application
    - We use Tailwind CSS for styling
    - Tests use Vitest and Testing Library
    - Follow the existing patterns in the codebase
  `,
})
```

## Related Documentation

- [Agent Configuration](../README.md#defineagentconfig) - Full agent options
- [Composable Primitives](./advanced-primitives.md) - Multi-agent patterns
- [Sandbox Configuration](../README.md#sandbox-configuration) - Security settings
- [Skills System](../README.md#skills-system) - Adding skills to agents

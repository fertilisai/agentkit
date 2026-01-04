# Product Requirements Document: Agent Framework

**Codename:** `@agentkit/core` (working title)  
**Version:** 0.1.0 (Phase 1 MVP)  
**Last Updated:** January 2, 2026  
**Status:** Draft

---

## Executive Summary

A lightweight, TypeScript-first agent framework built on TanStack AI that provides simple, composable patterns for building agentic systems. Designed for React applications with sandboxed execution, progressive skill loading, and built-in observability.

**Core Philosophy:** *"Start simple, add complexity only when demonstrably needed."*

The framework follows Anthropic's guidance that the most successful agent implementations use simple, composable patterns rather than complex frameworks. Every architectural decision prioritizes transparency, debuggability, and progressive enhancement.

---

## Table of Contents

1. [Goals & Non-Goals](#1-goals--non-goals)
2. [Target Users](#2-target-users)
3. [Architecture Overview](#3-architecture-overview)
4. [Core Primitives](#4-core-primitives)
5. [Tool System](#5-tool-system)
6. [Agent Configuration (AGENT.md)](#6-agent-configuration-agentmd)
7. [Skills System](#7-skills-system)
8. [Sub-Agents](#8-sub-agents)
9. [MCP Integration](#9-mcp-integration)
10. [Context Window Management](#10-context-window-management)
11. [Memory System](#11-memory-system)
12. [Workflows & Evals](#12-workflows--evals)
13. [Observability](#13-observability)
14. [File Structure](#14-file-structure)
15. [React Integration](#15-react-integration)
16. [Security Model](#16-security-model)
17. [Phased Rollout](#17-phased-rollout)
18. [API Reference](#18-api-reference)
19. [Open Questions](#19-open-questions)

---

## 1. Goals & Non-Goals

### Goals

| Priority | Goal |
|----------|------|
| P0 | Simple, composable primitives (chaining, routing, parallelism) |
| P0 | Model-agnostic via TanStack AI adapters |
| P0 | Sandboxed execution (limited to working directory) |
| P0 | React-first with hooks API |
| P0 | TypeScript-native with full type safety |
| P1 | Progressive skill loading (metadata → instructions → resources) |
| P1 | AGENT.md configuration for agent behavior |
| P1 | File-based persistence (memory, checkpoints, logs) |
| P1 | Built-in observability (sessions, tokens, tool calls) |
| P2 | YAML workflow definitions |
| P2 | End-to-end evaluation framework |
| P2 | MCP client integration |

### Non-Goals

- **Not a framework that hides complexity** — Users should understand what's happening
- **Not cloud-dependent** — Works fully offline with local models
- **Not prescriptive about model choice** — Any TanStack AI adapter works
- **Not an MCP server** — Client-only MCP support
- **No built-in RAG** — Use external solutions, integrate via tools
- **No multi-tenant orchestration** — Single-user, single-project scope

---

## 2. Target Users

### Primary: Full-Stack TypeScript Developers

- Building AI-powered features in React/Next.js applications
- Want control without boilerplate
- Comfortable with filesystem-based configuration
- Need to integrate AI capabilities into existing codebases

### Secondary: AI/ML Engineers

- Prototyping agent architectures
- Evaluating different models and approaches
- Need observability and reproducibility for experiments

### Personas

**Solo Developer (Prototyping)**
- Wants to go from idea to working agent in < 30 minutes
- Needs sensible defaults, minimal configuration
- Values clear error messages and debugging

**Team Lead (Production)**
- Needs predictable behavior and comprehensive logging
- Requires checkpoint/resume for long-running tasks
- Values workflow definitions for complex processes

---

## 3. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      React Application                          │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                  @agentkit/react                          │  │
│  │  useAgent() · useWorkflow() · useSkill() · AgentProvider  │  │
│  └─────────────────────────┬─────────────────────────────────┘  │
└────────────────────────────┼────────────────────────────────────┘
                             │
┌────────────────────────────┼────────────────────────────────────┐
│                    @agentkit/core                               │
│  ┌─────────────────────────┴─────────────────────────────────┐  │
│  │                    Agent Runtime                          │  │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────────────┐  │  │
│  │  │ Chaining│ │ Routing │ │Parallel │ │ Orchestrator    │  │  │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────────┬────────┘  │  │
│  │       └───────────┴───────────┴───────────────┘           │  │
│  │                         │                                  │  │
│  │  ┌──────────────────────┴──────────────────────────────┐  │  │
│  │  │               Execution Context                      │  │  │
│  │  │  ┌────────┐ ┌────────┐ ┌────────┐ ┌──────────────┐  │  │  │
│  │  │  │ Tools  │ │ Skills │ │ Memory │ │ Context Mgr  │  │  │  │
│  │  │  └────────┘ └────────┘ └────────┘ └──────────────┘  │  │  │
│  │  └─────────────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    TanStack AI Layer                      │  │
│  │  chat() · toolDefinition() · AgentLoopStrategy · SSE      │  │
│  └─────────────────────────┬─────────────────────────────────┘  │
│                            │                                     │
│  ┌─────────────────────────┴─────────────────────────────────┐  │
│  │                      Adapters                             │  │
│  │  OpenAI · Anthropic · Gemini · Ollama · Custom           │  │
│  └───────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
                             │
┌────────────────────────────┼────────────────────────────────────┐
│                    Filesystem Layer                             │
│  ┌────────────┐  ┌────────────┐  ┌────────────────────────────┐ │
│  │ ~/.agentkit│  │ .project/  │  │ Working Directory (sandbox)│ │
│  │  (global)  │  │ (project)  │  │                            │ │
│  └────────────┘  └────────────┘  └────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

### Key Design Decisions

1. **TanStack AI as Foundation**: Leverages existing model adapters, streaming, and tool infrastructure rather than reinventing
2. **Filesystem-Native**: All configuration, memory, and logs live on disk — debuggable with standard tools
3. **Sandbox by Default**: Agents can only access files within the working directory unless explicitly configured
4. **Progressive Loading**: Skills and context load on-demand, not upfront

---

## 4. Core Primitives

The framework provides four composable primitives based on proven patterns:

### 4.1 Prompt Chaining

Sequential execution where each step's output feeds the next.

```typescript
import { chain } from '@agentkit/core';

const result = await chain([
  { prompt: 'Analyze this code for bugs', input: sourceCode },
  { prompt: 'Suggest fixes for each bug found', gate: (prev) => prev.bugs.length > 0 },
  { prompt: 'Generate a summary report' }
], { adapter });
```

**Features:**
- Optional gates between steps (validation/branching)
- Type-safe input/output flow
- Streaming support for intermediate results

### 4.2 Routing

Classification-based dispatch to specialized handlers.

```typescript
import { router } from '@agentkit/core';

const support = router({
  classifier: 'Classify this query: refund, technical, general',
  routes: {
    refund: refundAgent,
    technical: techSupportAgent,
    general: generalAgent
  },
  fallback: generalAgent
});

const response = await support.handle(userQuery);
```

**Features:**
- LLM-based or rule-based classification
- Fallback handling
- Route-specific context injection

### 4.3 Parallelism

Concurrent execution with result aggregation.

```typescript
import { parallel } from '@agentkit/core';

// Sectioning: Different tasks in parallel
const [security, performance, style] = await parallel.section([
  { prompt: 'Review for security issues', input: code },
  { prompt: 'Review for performance', input: code },
  { prompt: 'Review for style', input: code }
]);

// Voting: Same task, multiple attempts
const consensus = await parallel.vote({
  prompt: 'Is this content appropriate?',
  input: content,
  voters: 3,
  threshold: 0.66
});
```

**Features:**
- Sectioning (divide and conquer)
- Voting (consensus/redundancy)
- Configurable aggregation strategies

### 4.4 Orchestrator-Workers

Dynamic task decomposition with worker delegation.

```typescript
import { orchestrate } from '@agentkit/core';

const codeAgent = orchestrate({
  planner: 'Break down this coding task into subtasks',
  workers: {
    edit: fileEditWorker,
    test: testRunnerWorker,
    review: codeReviewWorker
  },
  synthesizer: 'Combine worker results into final output'
});
```

**Features:**
- Dynamic subtask generation
- Worker pool with capabilities
- Result synthesis
- Used for sub-agent coordination (see Section 8)

---

## 5. Tool System

### 5.1 Built-in Tools

Minimal but robust toolset for filesystem and web operations:

| Tool | Description | Sandboxed |
|------|-------------|-----------|
| `glob` | Find files matching patterns | ✅ |
| `grep` | Search file contents | ✅ |
| `read` | Read file contents | ✅ |
| `write` | Write/create files | ✅ |
| `edit` | Apply diff-based edits | ✅ |
| `bash` | Execute shell commands | ✅ (restricted) |
| `webSearch` | Search the web | N/A |
| `webFetch` | Fetch URL contents | N/A |

### 5.2 Tool Definition

Tools follow TanStack AI's `toolDefinition` pattern:

```typescript
import { toolDefinition } from '@agentkit/core';
import { z } from 'zod';

const readFile = toolDefinition({
  name: 'read',
  description: 'Read contents of a file within the working directory',
  inputSchema: z.object({
    path: z.string().describe('Relative path to file'),
    encoding: z.enum(['utf8', 'base64']).default('utf8')
  }),
  outputSchema: z.object({
    content: z.string(),
    size: z.number()
  })
}).server(async ({ path, encoding }) => {
  // Sandbox validation happens here
  const absolutePath = resolveSandboxedPath(path);
  const content = await fs.readFile(absolutePath, encoding);
  return { content, size: content.length };
});
```

### 5.3 Sandbox Enforcement

```typescript
// Configuration
const sandbox = {
  root: process.cwd(),           // Working directory
  allowedPaths: ['.'],           // Relative paths allowed
  deniedPatterns: ['../', '.git', 'node_modules'],
  bashAllowlist: ['ls', 'cat', 'head', 'tail', 'wc', 'grep', 'find']
};
```

All filesystem tools validate paths before execution. Attempts to escape the sandbox throw `SandboxViolationError`.

---

## 6. Agent Configuration (AGENT.md)

Following the [agents.md](https://agents.md) specification, each project can include an `AGENT.md` file at the root:

```markdown
# AGENT.md

## Identity
You are a senior TypeScript developer working on this codebase.

## Constraints
- Always use TypeScript strict mode
- Prefer functional patterns over classes
- Never modify files in `src/generated/`

## Setup Commands
- Install dependencies: `pnpm install`
- Run tests: `pnpm test`
- Type check: `pnpm typecheck`

## Code Style
- Single quotes, no semicolons
- Use `const` by default
- Prefer named exports

## Testing
- Use Vitest for unit tests
- Every function needs a test
- Run `pnpm test` before committing

## Project Structure
```
src/
  agents/      # Agent definitions
  skills/      # Custom skills
  tools/       # Tool implementations
  workflows/   # YAML workflow definitions
```

## Security
- Never commit API keys
- Use environment variables for secrets
```

### Loading Behavior

1. Framework searches for `AGENT.md` starting from cwd, walking up
2. Nearest file takes precedence (like `.gitignore`)
3. Content injected into system prompt on agent initialization
4. Nested `AGENT.md` files in subdirectories override parent for that scope

---

## 7. Skills System

Skills are modular capabilities with progressive loading, inspired by Claude's Agent Skills architecture.

### 7.1 Skill Structure

```
skills/
└── pdf-processor/
    ├── SKILL.md           # Required: metadata + instructions
    ├── FORMS.md           # Optional: additional instructions
    ├── scripts/
    │   └── extract.py     # Optional: executable scripts
    └── templates/
        └── report.html    # Optional: resources
```

### 7.2 SKILL.md Format

```yaml
---
name: pdf-processor
description: >
  Extract text and tables from PDF files, fill forms, merge documents.
  Use when working with PDF files or when the user mentions PDFs,
  forms, or document extraction.
triggers:
  - pdf
  - form
  - extract
---

# PDF Processing Skill

## Quick Start

Use `pdfplumber` for text extraction:

```python
import pdfplumber
with pdfplumber.open("doc.pdf") as pdf:
    text = pdf.pages[0].extract_text()
```

## Advanced Usage

For form filling, see [FORMS.md](./FORMS.md).

## Available Scripts

- `scripts/extract.py <file>` - Extract all text from PDF
- `scripts/merge.py <files...>` - Merge multiple PDFs
```

### 7.3 Progressive Loading

| Level | When Loaded | Token Cost | Content |
|-------|-------------|------------|---------|
| L1: Metadata | Always (startup) | ~100 tokens | `name`, `description`, `triggers` |
| L2: Instructions | On trigger match | < 5k tokens | SKILL.md body |
| L3: Resources | On demand | Unlimited | Scripts, templates, additional docs |

```typescript
// Skill discovery at startup
const skillRegistry = await discoverSkills([
  '~/.agentkit/skills',      // Global skills
  '.project/skills'          // Project skills
]);

// Only metadata loaded initially
console.log(skillRegistry.list());
// [{ name: 'pdf-processor', description: '...', loaded: false }]

// Full load on trigger
const skill = await skillRegistry.load('pdf-processor');
// Now instructions are in context
```

### 7.4 Skill API

```typescript
import { defineSkill, useSkill } from '@agentkit/core';

// Define programmatically (alternative to SKILL.md)
const mySkill = defineSkill({
  name: 'data-viz',
  description: 'Create charts and visualizations from data',
  instructions: `
    Use D3.js for complex visualizations.
    Use Chart.js for simple charts.
    Always include axis labels and legends.
  `,
  scripts: {
    'generate-chart': async (data, type) => { /* ... */ }
  }
});

// Use in React
function ChartBuilder() {
  const { skill, execute } = useSkill('data-viz');
  // ...
}
```

---

## 8. Sub-Agents

Sub-agents follow the orchestrator-workers pattern for complex task decomposition.

### 8.1 Definition

```typescript
import { defineAgent, defineSubAgent } from '@agentkit/core';

const researchAgent = defineSubAgent({
  name: 'researcher',
  description: 'Searches and synthesizes information from multiple sources',
  capabilities: ['webSearch', 'webFetch', 'summarize'],
  maxIterations: 10
});

const writerAgent = defineSubAgent({
  name: 'writer',
  description: 'Writes polished content from research notes',
  capabilities: ['write', 'edit'],
  skills: ['writing-style']
});

const mainAgent = defineAgent({
  name: 'content-creator',
  agentMd: './AGENT.md',
  subAgents: [researchAgent, writerAgent],
  orchestration: 'dynamic'  // or 'static' for predefined workflows
});
```

### 8.2 Coordination Patterns

**Dynamic (Orchestrator decides):**
```typescript
const result = await mainAgent.run({
  task: 'Write a blog post about quantum computing',
  orchestration: {
    maxDelegations: 5,
    parallelWorkers: 2
  }
});
```

**Static (Predefined flow):**
```typescript
const result = await mainAgent.run({
  task: 'Write a blog post about quantum computing',
  workflow: 'research-then-write'  // References YAML workflow
});
```

### 8.3 Communication

Sub-agents communicate through:
1. **Shared memory** — File-based, all agents can read/write
2. **Message passing** — Explicit handoffs via orchestrator
3. **Artifacts** — Output files accessible to parent agent

---

## 9. MCP Integration

Client-only MCP (Model Context Protocol) support for consuming external tool servers.

### 9.1 Configuration

```typescript
// .project/mcps.json
{
  "servers": [
    {
      "name": "github",
      "transport": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"]
    },
    {
      "name": "filesystem",
      "transport": "sse",
      "url": "http://localhost:3001/sse"
    }
  ]
}
```

### 9.2 Usage

```typescript
import { createMCPClient } from '@agentkit/core';

const mcp = await createMCPClient('.project/mcps.json');

// Tools auto-discovered and available to agents
const agent = defineAgent({
  name: 'github-assistant',
  mcpServers: ['github'],
  // MCP tools merged with built-in tools
});
```

### 9.3 Tool Discovery

MCP tools are discovered at runtime and merged with built-in tools:

```typescript
const tools = await mcp.listTools('github');
// [
//   { name: 'github_create_issue', description: '...' },
//   { name: 'github_search_repos', description: '...' }
// ]
```

---

## 10. Context Window Management

Three-tier strategy progressing through phases:

### Phase 1: Sliding Window (MVP)

```typescript
const contextManager = createContextManager({
  strategy: 'sliding',
  maxTokens: 100_000,
  reserveTokens: 10_000,  // For response
  pruneRatio: 0.3         // Remove oldest 30% when full
});
```

**Behavior:**
- Track token count per message
- When approaching limit, remove oldest messages
- Preserve system prompt and recent context

### Phase 2: Summarization

```typescript
const contextManager = createContextManager({
  strategy: 'summarize',
  maxTokens: 100_000,
  summarizeThreshold: 0.8,  // Trigger at 80% capacity
  summarizeRatio: 0.5       // Summarize oldest 50%
});
```

**Behavior:**
- When threshold reached, summarize older messages
- Inject summary as system context
- Preserve recent messages verbatim

### Phase 3: Smart Pruning

```typescript
const contextManager = createContextManager({
  strategy: 'smart',
  maxTokens: 100_000,
  priorities: {
    systemPrompt: 'never',
    toolResults: 'summarize',
    userMessages: 'recent-3',
    assistantMessages: 'recent-5',
    thinkingBlocks: 'drop-first'
  }
});
```

**Behavior:**
- Priority-based retention
- Content-aware summarization
- Importance scoring for pruning decisions

---

## 11. Memory System

File-based persistent memory for cross-session continuity.

### 11.1 Memory Types

```typescript
interface MemoryStore {
  // Short-term: Current session
  session: SessionMemory;
  
  // Long-term: Persists across sessions  
  persistent: PersistentMemory;
  
  // Semantic: Vector-indexed for retrieval
  semantic: SemanticMemory;  // Phase 2+
}
```

### 11.2 File Structure

```
.project/
└── memory/
    ├── sessions/
    │   └── 2026-01-02-abc123.json
    ├── persistent/
    │   ├── facts.json
    │   └── preferences.json
    └── checkpoints/
        └── task-xyz-step-3.json
```

### 11.3 API

```typescript
import { useMemory } from '@agentkit/react';

function AgentChat() {
  const { memory, remember, recall, forget } = useMemory();
  
  // Store a fact
  await remember('user-preference', { 
    theme: 'dark', 
    verbosity: 'concise' 
  });
  
  // Retrieve
  const prefs = await recall('user-preference');
  
  // Checkpoint current state
  await memory.checkpoint('before-refactor');
  
  // Resume from checkpoint
  await memory.restore('before-refactor');
}
```

### 11.4 Checkpoint/Resume

For long-running tasks with failure recovery:

```typescript
const agent = defineAgent({
  checkpointing: {
    enabled: true,
    interval: 'step',        // or 'time:30s'
    location: '.project/checkpoints'
  }
});

// Automatic resume on failure
try {
  await agent.run(task);
} catch (error) {
  const checkpoint = await agent.lastCheckpoint();
  await agent.resume(checkpoint);
}
```

---

## 12. Workflows & Evals

### 12.1 Workflow Definition (YAML)

```yaml
# .project/workflows/content-pipeline.yaml
name: content-pipeline
description: Research, write, and publish content

triggers:
  - command: create-content
  - schedule: "0 9 * * MON"  # Every Monday 9am

inputs:
  topic:
    type: string
    required: true
  style:
    type: enum
    values: [blog, technical, casual]
    default: blog

steps:
  - id: research
    agent: researcher
    prompt: "Research {{topic}} thoroughly"
    outputs: [notes, sources]
    
  - id: outline
    prompt: "Create outline from research"
    inputs: 
      notes: "{{research.notes}}"
    gate:
      condition: "{{notes.length > 100}}"
      onFail: retry
      
  - id: write
    agent: writer
    prompt: "Write {{style}} post from outline"
    parallel: false
    
  - id: review
    parallel:
      - prompt: "Check for factual accuracy"
      - prompt: "Check for grammar and style"
      - prompt: "Check for SEO optimization"
    aggregate: all
    
  - id: publish
    condition: "{{review.all.passed}}"
    tool: write
    args:
      path: "output/{{topic | slugify}}.md"
      content: "{{write.output}}"

outputs:
  file: "{{publish.path}}"
  wordCount: "{{write.output | wordCount}}"
```

### 12.2 Workflow Execution

```typescript
import { loadWorkflow, executeWorkflow } from '@agentkit/core';

const workflow = await loadWorkflow('.project/workflows/content-pipeline.yaml');

const result = await executeWorkflow(workflow, {
  inputs: { topic: 'AI Agents', style: 'technical' },
  onStep: (step) => console.log(`Step ${step.id}: ${step.status}`),
  onCheckpoint: (cp) => saveCheckpoint(cp)
});
```

### 12.3 Evaluation Framework

End-to-end task completion testing:

```yaml
# .project/evals/code-agent.yaml
name: code-agent-eval
agent: code-assistant

cases:
  - id: simple-function
    input: "Write a function to reverse a string"
    assertions:
      - type: contains
        target: output
        value: "function"
      - type: executes
        language: typescript
      - type: test-passes
        testFile: "tests/reverse.test.ts"
        
  - id: refactor-task
    input: "Refactor this code to use async/await"
    fixtures:
      - source: "fixtures/callback-code.ts"
        dest: "src/index.ts"
    assertions:
      - type: no-pattern
        pattern: "callback"
      - type: pattern
        pattern: "async.*await"
      - type: test-passes

metrics:
  - accuracy     # Assertions passed / total
  - latency      # Time to completion
  - tokenUsage   # Total tokens consumed
  - toolCalls    # Number of tool invocations
```

### 12.4 Running Evals

```typescript
import { runEval } from '@agentkit/core';

const results = await runEval('.project/evals/code-agent.yaml', {
  runs: 3,           // Run each case 3 times
  parallel: 2,       // 2 concurrent evaluations
  saveResults: true  // Persist to .project/eval-results/
});

console.log(results.summary);
// {
//   passed: 8,
//   failed: 2,
//   accuracy: 0.8,
//   avgLatency: 4200,
//   avgTokens: 12500
// }
```

---

## 13. Observability

Built-in logging and tracing for debugging and monitoring.

### 13.1 Log Levels

```typescript
const agent = defineAgent({
  observability: {
    level: 'debug',  // 'error' | 'warn' | 'info' | 'debug' | 'trace'
    outputs: ['file', 'console'],
    directory: '.project/logs'
  }
});
```

### 13.2 Log Structure

```
.project/
└── logs/
    ├── sessions/
    │   └── 2026-01-02-abc123/
    │       ├── session.json      # Session metadata
    │       ├── messages.jsonl    # Chat messages
    │       ├── thinking.jsonl    # Extended thinking blocks
    │       ├── tools.jsonl       # Tool calls and results
    │       ├── edits.jsonl       # File modifications
    │       └── tokens.json       # Token usage summary
    └── latest -> sessions/2026-01-02-abc123
```

### 13.3 Log Content

**session.json:**
```json
{
  "id": "abc123",
  "startedAt": "2026-01-02T10:30:00Z",
  "agent": "code-assistant",
  "adapter": "anthropic:claude-sonnet-4-5",
  "config": { /* ... */ }
}
```

**messages.jsonl:**
```json
{"id":"msg_001","role":"user","content":"Fix the bug in auth.ts","timestamp":"..."}
{"id":"msg_002","role":"assistant","content":"I'll analyze...","timestamp":"...","tokens":{"input":150,"output":89}}
```

**tools.jsonl:**
```json
{"id":"tool_001","name":"read","input":{"path":"src/auth.ts"},"output":{"content":"..."},"duration":45,"timestamp":"..."}
{"id":"tool_002","name":"edit","input":{"path":"src/auth.ts","diff":"..."},"output":{"success":true},"duration":12,"timestamp":"..."}
```

### 13.4 React DevTools Integration

```typescript
import { AgentDevTools } from '@agentkit/react';

function App() {
  return (
    <AgentProvider>
      <MyAgent />
      {process.env.NODE_ENV === 'development' && <AgentDevTools />}
    </AgentProvider>
  );
}
```

DevTools panel shows:
- Live message stream
- Tool call timeline
- Token usage graphs
- Context window visualization
- Skill loading status

---

## 14. File Structure

### 14.1 Global Configuration

```
~/.agentkit/
├── config.json           # Global settings
├── adapters/
│   └── custom-adapter.ts # Custom model adapters
├── skills/
│   └── my-skill/
│       └── SKILL.md
├── tools/
│   └── custom-tool.ts
└── templates/
    └── agent-template/
```

**config.json:**
```json
{
  "defaultAdapter": "anthropic:claude-sonnet-4-5",
  "sandbox": {
    "strictMode": true,
    "bashAllowlist": ["ls", "cat", "grep"]
  },
  "observability": {
    "defaultLevel": "info",
    "retentionDays": 30
  }
}
```

### 14.2 Project Configuration

```
my-project/
├── AGENT.md              # Agent behavior definition
├── .project/
│   ├── config.json       # Project-specific overrides
│   ├── agents/
│   │   └── assistant.ts  # Agent definitions
│   ├── skills/
│   │   └── domain-skill/
│   │       └── SKILL.md
│   ├── tools/
│   │   └── project-tool.ts
│   ├── workflows/
│   │   └── pipeline.yaml
│   ├── evals/
│   │   └── tests.yaml
│   ├── mcps.json         # MCP server configs
│   ├── memory/
│   │   ├── sessions/
│   │   ├── persistent/
│   │   └── checkpoints/
│   └── logs/
│       └── sessions/
└── src/
    └── ... (application code)
```

### 14.3 Resolution Order

Configuration merges with project > global priority:

1. Inline options (highest)
2. `.project/config.json`
3. `~/.agentkit/config.json`
4. Built-in defaults (lowest)

Skills and tools resolve with project-first lookup:

1. `.project/skills/` & `.project/tools/`
2. `~/.agentkit/skills/` & `~/.agentkit/tools/`
3. Built-in skills & tools

---

## 15. React Integration

### 15.1 Provider Setup

```typescript
import { AgentProvider } from '@agentkit/react';
import { anthropicText } from '@tanstack/ai-anthropic';

function App() {
  return (
    <AgentProvider
      adapter={anthropicText('claude-sonnet-4-5')}
      projectRoot="."
      config={{
        sandbox: { root: process.cwd() },
        observability: { level: 'debug' }
      }}
    >
      <ChatInterface />
    </AgentProvider>
  );
}
```

### 15.2 Core Hooks

**useAgent:**
```typescript
function ChatInterface() {
  const {
    messages,
    isStreaming,
    send,
    stop,
    reset,
    tools,
    memory
  } = useAgent('code-assistant');

  return (
    <div>
      {messages.map(msg => <Message key={msg.id} {...msg} />)}
      <Input onSubmit={send} disabled={isStreaming} />
    </div>
  );
}
```

**useWorkflow:**
```typescript
function ContentPipeline() {
  const {
    status,        // 'idle' | 'running' | 'paused' | 'completed' | 'failed'
    currentStep,
    progress,
    start,
    pause,
    resume,
    cancel
  } = useWorkflow('content-pipeline');

  return (
    <WorkflowVisualizer 
      status={status} 
      step={currentStep} 
      progress={progress}
    />
  );
}
```

**useSkill:**
```typescript
function PDFProcessor() {
  const { 
    skill, 
    isLoaded, 
    load, 
    execute 
  } = useSkill('pdf-processor');

  const handleProcess = async (file: File) => {
    if (!isLoaded) await load();
    const result = await execute('extract', { file });
    // ...
  };
}
```

### 15.3 Streaming Components

```typescript
import { StreamingMessage, ThinkingIndicator, ToolCallBadge } from '@agentkit/react';

function Message({ message }) {
  return (
    <div>
      {message.thinking && (
        <ThinkingIndicator content={message.thinking} />
      )}
      <StreamingMessage content={message.content} />
      {message.toolCalls?.map(tc => (
        <ToolCallBadge key={tc.id} tool={tc} />
      ))}
    </div>
  );
}
```

---

## 16. Security Model

### 16.1 Sandbox Boundaries

```typescript
interface SandboxConfig {
  root: string;                    // Absolute path to sandbox root
  allowedPaths: string[];          // Globs relative to root
  deniedPaths: string[];           // Explicit denials (override allows)
  bashAllowlist: string[];         // Allowed bash commands
  bashDenylist: string[];          // Denied commands (override allows)
  networkAccess: 'none' | 'restricted' | 'full';
  maxFileSize: number;             // Bytes
  maxTotalSize: number;            // Total bytes writable
}
```

### 16.2 Path Validation

```typescript
function validatePath(path: string, sandbox: SandboxConfig): void {
  const resolved = path.resolve(sandbox.root, path);
  
  // Must be within root
  if (!resolved.startsWith(sandbox.root)) {
    throw new SandboxViolationError(`Path escapes sandbox: ${path}`);
  }
  
  // Check denied patterns
  for (const pattern of sandbox.deniedPaths) {
    if (minimatch(resolved, pattern)) {
      throw new SandboxViolationError(`Path matches denied pattern: ${path}`);
    }
  }
  
  // Check allowed patterns
  const allowed = sandbox.allowedPaths.some(p => 
    minimatch(resolved, path.join(sandbox.root, p))
  );
  
  if (!allowed) {
    throw new SandboxViolationError(`Path not in allowed list: ${path}`);
  }
}
```

### 16.3 Bash Command Filtering

```typescript
function validateBashCommand(command: string, sandbox: SandboxConfig): void {
  const parsed = parseCommand(command);
  const executable = parsed.command;
  
  // Check denylist first
  if (sandbox.bashDenylist.includes(executable)) {
    throw new SandboxViolationError(`Command denied: ${executable}`);
  }
  
  // Must be in allowlist
  if (!sandbox.bashAllowlist.includes(executable)) {
    throw new SandboxViolationError(`Command not allowed: ${executable}`);
  }
  
  // Validate all file path arguments
  for (const arg of parsed.args) {
    if (looksLikePath(arg)) {
      validatePath(arg, sandbox);
    }
  }
}
```

### 16.4 Skill Trust Model

```typescript
interface SkillTrust {
  level: 'builtin' | 'verified' | 'user' | 'untrusted';
  source: string;
  signature?: string;
  permissions: {
    tools: string[];      // Which tools the skill can use
    network: boolean;     // Can make network requests
    subprocess: boolean;  // Can spawn processes
  };
}
```

Skills from unknown sources require explicit user approval and run with restricted permissions.

---

## 17. Phased Rollout

### Phase 1: Foundation (MVP)

**Timeline:** 4-6 weeks

**Deliverables:**
- [ ] TanStack AI integration layer
- [ ] Core primitives: chain, route, parallel
- [ ] Built-in tools: glob, grep, read, write, edit, bash
- [ ] Sandbox enforcement
- [ ] AGENT.md parsing and injection
- [ ] Basic Skills system (L1 + L2 loading)
- [ ] Context management (sliding window)
- [ ] React hooks: useAgent, useSkill
- [ ] Basic file logging

**Success Criteria:**
- Can build a simple coding assistant in < 50 lines
- All filesystem operations sandboxed
- Works with OpenAI, Anthropic, Ollama adapters

### Phase 2: Intelligence

**Timeline:** 4-6 weeks

**Deliverables:**
- [ ] Full observability (sessions, tools, tokens, edits)
- [ ] Memory system (session + persistent)
- [ ] Checkpoint/resume
- [ ] Sub-agents (orchestrator-workers)
- [ ] Context management (summarization)
- [ ] Skills L3 loading (scripts, resources)
- [ ] React DevTools panel

**Success Criteria:**
- Can resume interrupted tasks from checkpoint
- Sub-agent coordination working
- DevTools show full execution trace

### Phase 3: Orchestration

**Timeline:** 4-6 weeks

**Deliverables:**
- [ ] YAML workflow definitions
- [ ] Workflow execution engine
- [ ] Evaluation framework
- [ ] MCP client integration
- [ ] Context management (smart pruning)
- [ ] Semantic memory (vector-indexed)
- [ ] CLI tool for workflows and evals

**Success Criteria:**
- Can define and run complex multi-step workflows
- Evals report accuracy, latency, token usage
- MCP tools discoverable and usable

---

## 18. API Reference

### Core Exports

```typescript
// @agentkit/core
export {
  // Agent definition
  defineAgent,
  defineSubAgent,
  
  // Primitives
  chain,
  router,
  parallel,
  orchestrate,
  
  // Tools
  toolDefinition,
  createToolkit,
  
  // Skills
  defineSkill,
  discoverSkills,
  loadSkill,
  
  // Memory
  createMemory,
  
  // Context
  createContextManager,
  
  // Workflows
  loadWorkflow,
  executeWorkflow,
  
  // Evals
  runEval,
  
  // MCP
  createMCPClient,
  
  // Config
  loadConfig,
  
  // Types
  type Agent,
  type SubAgent,
  type Skill,
  type Tool,
  type Workflow,
  type ContextStrategy,
  type SandboxConfig
};
```

### React Exports

```typescript
// @agentkit/react
export {
  // Provider
  AgentProvider,
  
  // Hooks
  useAgent,
  useWorkflow,
  useSkill,
  useMemory,
  useObservability,
  
  // Components
  StreamingMessage,
  ThinkingIndicator,
  ToolCallBadge,
  WorkflowVisualizer,
  AgentDevTools,
  
  // Context
  AgentContext
};
```

---

## 19. Open Questions

### Architecture

1. **Streaming granularity** — Should tools stream results, or only final output?
2. **Worker isolation** — Should sub-agents run in separate contexts, or share parent?
3. **Skill conflicts** — How to handle multiple skills with same tool names?

### Developer Experience

4. **Migration path** — How to migrate from other frameworks (LangChain, etc.)?
5. **Testing utilities** — What testing helpers should be built-in?
6. **Error messages** — How verbose should sandbox violations be?

### Production Concerns

7. **Rate limiting** — Should the framework handle adapter rate limits?
8. **Cost tracking** — Built-in token cost estimation?
9. **Audit logs** — Compliance-ready logging format?

### Naming

10. **Package name** — `@agentkit/*`? `@tanstack/agents`? Something else?
11. **Terminology** — "Skill" vs "Capability" vs "Module"?

---

## Appendix A: Comparison with Alternatives

| Feature | This Framework | LangChain | Vercel AI SDK | Claude Agent SDK |
|---------|---------------|-----------|---------------|------------------|
| Model agnostic | ✅ (TanStack) | ✅ | ✅ | ❌ (Anthropic only) |
| TypeScript-first | ✅ | ⚠️ (Python-first) | ✅ | ✅ |
| React hooks | ✅ | ❌ | ✅ | ❌ |
| Sandbox | ✅ | ❌ | ❌ | ✅ |
| AGENT.md | ✅ | ❌ | ❌ | ❌ |
| Skills (progressive) | ✅ | ❌ | ❌ | ✅ |
| YAML workflows | ✅ | ⚠️ (LCEL) | ❌ | ❌ |
| Built-in evals | ✅ | ⚠️ (LangSmith) | ❌ | ❌ |
| MCP support | ✅ (client) | ❌ | ❌ | ✅ |
| File-based config | ✅ | ❌ | ❌ | ✅ |

---

## Appendix B: Example Usage

### Minimal Agent (10 lines)

```typescript
import { defineAgent } from '@agentkit/core';
import { anthropicText } from '@tanstack/ai-anthropic';

const agent = defineAgent({
  adapter: anthropicText('claude-sonnet-4-5'),
  tools: ['read', 'write', 'edit']
});

const result = await agent.run('Fix any TypeScript errors in src/');
console.log(result);
```

### Full-Featured Agent

```typescript
import { defineAgent, chain, router, parallel } from '@agentkit/core';
import { anthropicText } from '@tanstack/ai-anthropic';

const codeAssistant = defineAgent({
  name: 'code-assistant',
  adapter: anthropicText('claude-sonnet-4-5'),
  agentMd: './AGENT.md',
  
  tools: ['glob', 'grep', 'read', 'write', 'edit', 'bash'],
  skills: ['typescript', 'testing', 'git'],
  
  sandbox: {
    root: process.cwd(),
    deniedPaths: ['node_modules', '.git', '.env*']
  },
  
  context: {
    strategy: 'summarize',
    maxTokens: 100_000
  },
  
  memory: {
    persistent: true,
    checkpointing: { interval: 'step' }
  },
  
  observability: {
    level: 'debug',
    outputs: ['file']
  }
});

// Custom workflow
const codeReview = router({
  classifier: 'Classify: security, performance, style, or general',
  routes: {
    security: chain([
      { prompt: 'Identify security vulnerabilities' },
      { prompt: 'Suggest fixes with code examples' }
    ]),
    performance: parallel.section([
      { prompt: 'Check algorithmic complexity' },
      { prompt: 'Check memory usage patterns' },
      { prompt: 'Check I/O efficiency' }
    ]),
    style: codeAssistant.withSkill('style-guide'),
    general: codeAssistant
  }
});

export { codeAssistant, codeReview };
```

---

*Document version: 0.1.0-draft*  
*Feedback: [your-contact]*

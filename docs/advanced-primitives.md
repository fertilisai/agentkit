# Advanced Primitives Guide

AgentKit provides composable primitives for building complex agent workflows. This guide covers advanced variants beyond the basic `chain`, `router`, `parallel`, and `orchestrate`.

## Chain Variants

### simpleChain

A simplified chain that takes string prompts instead of step objects:

```typescript
import { simpleChain } from '@agentkit/core/primitives'

const result = await simpleChain(agent, [
  'Analyze the codebase structure',
  'Identify potential improvements',
  'Create a refactoring plan',
])

console.log(result.content) // Final step output
console.log(result.steps)   // All step results
```

**When to use:**
- Simple sequential prompts
- No conditional logic needed
- Quick prototyping

### streamingChain

A chain that streams each step's output as an async iterator:

```typescript
import { streamingChain } from '@agentkit/core/primitives'

const stream = streamingChain(agent, [
  { prompt: 'Analyze the code' },
  { prompt: 'Suggest improvements based on: {{previous}}' },
])

for await (const chunk of stream) {
  if (chunk.type === 'step_start') {
    console.log(`Starting step ${chunk.stepIndex}`)
  } else if (chunk.type === 'content') {
    process.stdout.write(chunk.content)
  } else if (chunk.type === 'step_complete') {
    console.log(`\nStep ${chunk.stepIndex} complete`)
  }
}
```

**Stream chunk types:**

```typescript
type ChainStreamChunk =
  | { type: 'step_start'; stepIndex: number }
  | { type: 'content'; content: string; stepIndex: number }
  | { type: 'step_complete'; stepIndex: number; result: StepResult }
  | { type: 'done'; result: ChainResult }
  | { type: 'error'; error: Error }
```

**When to use:**
- Real-time UI updates
- Long-running chains
- Progress indication

### chain (with gates)

The standard chain with conditional execution:

```typescript
import { chain } from '@agentkit/core/primitives'

const result = await chain(agent, [
  { prompt: 'Check if the code has issues' },
  {
    prompt: 'List all issues found',
    gate: (prev) => prev.content.toLowerCase().includes('issues found'),
  },
  {
    prompt: 'Suggest fixes for the issues',
    gate: (prev) => prev.content.length > 100,
  },
])
```

**Gate function:**

```typescript
type GateFunction = (
  previousResult: StepResult,
  allResults: StepResult[]
) => boolean | Promise<boolean>
```

## Router Variants

### ruleRouter

Route based on explicit rules instead of LLM classification:

```typescript
import { ruleRouter } from '@agentkit/core/primitives'

const result = await ruleRouter(agent, {
  input: userMessage,
  rules: [
    {
      name: 'code-review',
      condition: (input) => input.includes('review'),
      handler: async (input) => reviewAgent.run({ prompt: input }),
    },
    {
      name: 'write-code',
      condition: (input) => input.includes('write') || input.includes('create'),
      handler: async (input) => writerAgent.run({ prompt: input }),
    },
    {
      name: 'default',
      condition: () => true,
      handler: async (input) => generalAgent.run({ prompt: input }),
    },
  ],
})
```

**When to use:**
- Deterministic routing
- Performance-critical paths
- Known input patterns

### keywordRouter

Route based on keyword matching:

```typescript
import { keywordRouter } from '@agentkit/core/primitives'

const result = await keywordRouter(agent, {
  input: userMessage,
  routes: [
    {
      name: 'code-review',
      keywords: ['review', 'check', 'analyze', 'audit'],
      handler: reviewAgent,
    },
    {
      name: 'write-code',
      keywords: ['write', 'create', 'implement', 'build'],
      handler: writerAgent,
    },
    {
      name: 'explain',
      keywords: ['explain', 'what is', 'how does', 'why'],
      handler: explainerAgent,
    },
  ],
  fallback: generalAgent,
})
```

**Options:**

```typescript
interface KeywordRouterConfig {
  input: string
  routes: Array<{
    name: string
    keywords: string[]
    handler: Agent | ((input: string) => Promise<AgentResult>)
  }>
  fallback?: Agent
  caseSensitive?: boolean  // default: false
  matchAll?: boolean       // default: false (match any keyword)
}
```

**When to use:**
- Simple intent classification
- Fast routing without LLM calls
- Keyword-based triggers

### router (LLM-based)

Standard router using LLM for intent classification:

```typescript
import { router } from '@agentkit/core/primitives'

const result = await router(agent, {
  prompt: userMessage,
  routes: [
    {
      name: 'code-review',
      description: 'Review code for issues, bugs, or improvements',
      handler: reviewAgent,
    },
    {
      name: 'write-code',
      description: 'Write new code or implement features',
      handler: writerAgent,
    },
  ],
  fallback: generalAgent,
})

console.log(result.route)   // Selected route name
console.log(result.content) // Handler result
```

## Orchestrate Variants

### staticOrchestrate

Orchestrate with a predefined task list instead of dynamic planning:

```typescript
import { staticOrchestrate } from '@agentkit/core/primitives'

const result = await staticOrchestrate(agent, {
  goal: 'Implement user authentication',
  tasks: [
    { id: 'design', prompt: 'Design the authentication flow' },
    { id: 'models', prompt: 'Create user model and database schema' },
    { id: 'api', prompt: 'Implement authentication API endpoints' },
    { id: 'tests', prompt: 'Write tests for authentication' },
  ],
  parallel: false,  // Execute sequentially
})
```

**Options:**

```typescript
interface StaticOrchestrateConfig {
  goal: string
  tasks: Array<{
    id: string
    prompt: string
    dependsOn?: string[]  // Task IDs this depends on
  }>
  parallel?: boolean      // Run independent tasks in parallel
  maxConcurrency?: number // Max concurrent tasks (if parallel)
  onTaskComplete?: (task: TaskResult) => void
}
```

**When to use:**
- Known task breakdown
- Reproducible execution
- Testing and debugging

### orchestrate (dynamic)

Dynamic orchestration with LLM-based planning:

```typescript
import { orchestrate } from '@agentkit/core/primitives'

const result = await orchestrate(agent, {
  goal: 'Refactor the authentication module for better security',
  maxSteps: 10,
  onPlan: (plan) => console.log('Plan:', plan.tasks),
  onStep: (step) => console.log(`Step ${step.id}: ${step.status}`),
})
```

## Parallel Patterns

### parallel.section

Run multiple prompts concurrently and collect all results:

```typescript
import { parallel } from '@agentkit/core/primitives'

const results = await parallel.section(agent, [
  { prompt: 'Analyze security vulnerabilities' },
  { prompt: 'Check performance bottlenecks' },
  { prompt: 'Review code style and patterns' },
], {
  maxConcurrency: 3,
  failFast: false,  // Continue even if one fails
})

results.forEach((r, i) => {
  console.log(`Analysis ${i + 1}:`, r.content)
})
```

### parallel.vote

Get multiple responses and determine consensus:

```typescript
import { parallel } from '@agentkit/core/primitives'

const result = await parallel.vote(agent, {
  prompt: 'Should we refactor this function? Answer YES or NO.',
  voters: 5,
  threshold: 0.6,  // 60% agreement needed
})

console.log(result.decision)    // 'YES' or 'NO'
console.log(result.votes)       // Individual votes
console.log(result.confidence)  // Agreement ratio
```

### parallel.map

Apply a prompt to multiple inputs:

```typescript
import { parallel } from '@agentkit/core/primitives'

const files = ['auth.ts', 'api.ts', 'utils.ts']

const results = await parallel.map(agent, files, {
  prompt: (file) => `Review the file ${file} for security issues`,
  maxConcurrency: 3,
})
```

### parallel.race

Return first successful result:

```typescript
import { parallel } from '@agentkit/core/primitives'

const result = await parallel.race(agent, [
  { prompt: 'Find the answer using approach A' },
  { prompt: 'Find the answer using approach B' },
  { prompt: 'Find the answer using approach C' },
])

console.log(result.winnerIndex) // Which completed first
console.log(result.content)     // First result
```

## Combining Primitives

### Router with Chain

```typescript
import { router, chain } from '@agentkit/core/primitives'

const result = await router(agent, {
  prompt: userInput,
  routes: [
    {
      name: 'code-review',
      description: 'Multi-step code review',
      handler: async (input) => chain(reviewAgent, [
        { prompt: `Analyze: ${input}` },
        { prompt: 'List issues found' },
        { prompt: 'Suggest improvements' },
      ]),
    },
    {
      name: 'quick-answer',
      description: 'Simple question',
      handler: generalAgent,
    },
  ],
})
```

### Orchestrate with Parallel

```typescript
import { staticOrchestrate, parallel } from '@agentkit/core/primitives'

const result = await staticOrchestrate(agent, {
  goal: 'Comprehensive code review',
  tasks: [
    { id: 'read', prompt: 'Read and understand the codebase' },
    {
      id: 'analyze',
      prompt: 'Run parallel analysis',
      handler: async () => parallel.section(agent, [
        { prompt: 'Check security' },
        { prompt: 'Check performance' },
        { prompt: 'Check maintainability' },
      ]),
      dependsOn: ['read'],
    },
    { id: 'report', prompt: 'Generate final report', dependsOn: ['analyze'] },
  ],
})
```

### Nested Chains

```typescript
import { chain } from '@agentkit/core/primitives'

const result = await chain(agent, [
  { prompt: 'Analyze the problem' },
  {
    prompt: 'Generate solutions',
    handler: async (prev) => chain(agent, [
      { prompt: `Solution 1 for: ${prev.content}` },
      { prompt: `Solution 2 for: ${prev.content}` },
    ]),
  },
  { prompt: 'Compare solutions and recommend' },
])
```

## API Reference

### Types

```typescript
// Chain
interface ChainStep {
  prompt: string
  gate?: (prev: StepResult, all: StepResult[]) => boolean
  handler?: (prev: StepResult) => Promise<AgentResult>
}

interface ChainResult {
  content: string
  steps: StepResult[]
  success: boolean
}

// Router
interface RouterConfig {
  prompt: string
  routes: Array<{
    name: string
    description: string
    handler: Agent | ((input: string) => Promise<AgentResult>)
  }>
  fallback?: Agent
}

interface RouterResult {
  route: string
  content: string
  confidence: number
}

// Parallel
interface ParallelSectionOptions {
  maxConcurrency?: number
  failFast?: boolean
  timeout?: number
}

interface VoteResult {
  decision: string
  votes: string[]
  confidence: number
  unanimity: boolean
}

// Orchestrate
interface OrchestrateConfig {
  goal: string
  maxSteps?: number
  onPlan?: (plan: Plan) => void
  onStep?: (step: TaskResult) => void
}

interface OrchestrateResult {
  goal: string
  tasks: TaskResult[]
  success: boolean
  summary: string
}
```

## Best Practices

1. **Choose the right primitive**
   - Use `simpleChain` for basic sequences
   - Use `ruleRouter`/`keywordRouter` when patterns are known
   - Use `staticOrchestrate` for reproducible workflows

2. **Handle failures gracefully**
   - Set `failFast: false` for parallel operations
   - Use gates to skip optional steps
   - Provide fallback handlers for routers

3. **Optimize for performance**
   - Use parallel execution when tasks are independent
   - Set appropriate `maxConcurrency`
   - Use streaming chains for real-time feedback

4. **Test thoroughly**
   - Use `staticOrchestrate` for deterministic tests
   - Mock handlers for unit testing
   - Test gate conditions independently

## Related Documentation

- [Workflows Guide](./workflows.md) - YAML-based workflows
- [Streaming Guide](./streaming.md) - Streaming with chains
- [Error Handling](./error-handling.md) - Handling primitive errors

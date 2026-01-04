# Memory System Guide

AgentKit provides a comprehensive memory system with session memory, persistent storage, and checkpoint/resume functionality.

## Quick Start

```typescript
import { createMemoryManager } from '@agentkit/core/memory'

const memory = createMemoryManager({
  session: { maxItems: 1000 },
  persistent: { directory: './.agentkit/memory' },
  checkpoint: { directory: './.agentkit/checkpoints', enabled: true },
})

// Remember facts during session
memory.remember({ type: 'fact', content: 'User prefers TypeScript', source: 'extracted' })

// Recall memories
const memories = memory.recall('typescript')

// Save to persistent storage
await memory.saveFact('User is working on a React project')

// Create a checkpoint
await memory.checkpoint({
  sessionId: 'session-123',
  agentName: 'my-agent',
  messages: [],
  contextStats: { messageCount: 0, tokenCount: 0, utilization: 0 },
  toolCalls: [],
  tokens: { input: 0, output: 0 },
  iteration: 1,
})
```

## Session Memory

Session memory stores short-term information during an agent session.

### Configuration

```typescript
import { createSessionMemory } from '@agentkit/core/memory'

const session = createSessionMemory({
  maxItems: 1000,    // Maximum items to keep
  ttlSeconds: 3600,  // Time-to-live (0 = no expiry)
})
```

### Usage

```typescript
// Remember something
const item = session.remember({
  type: 'fact',           // 'fact' | 'preference' | 'context' | 'custom'
  content: 'User likes dark mode',
  source: 'extracted',    // 'extracted' | 'user' | 'system'
  relevance: 0.8,         // Optional relevance score (0-1)
  metadata: { key: 'value' },
})

// Recall memories (with optional query and limit)
const allMemories = session.recall()
const relevant = session.recall('dark mode', 5)

// Forget a specific item
session.forget(item.id)

// Get all items
const items = session.getAll()

// Clear all
session.clear()

// Get count
const count = session.size()
```

### Memory Item Types

| Type | Description |
|------|-------------|
| `fact` | Factual information extracted from conversation |
| `preference` | User preferences and settings |
| `context` | Contextual information about the task |
| `custom` | Custom memory type for specific use cases |

### Memory Sources

| Source | Description |
|--------|-------------|
| `extracted` | Automatically extracted by the agent |
| `user` | Explicitly provided by the user |
| `system` | System-generated memory |

## Persistent Memory

Persistent memory stores facts across sessions using file-based storage.

### Configuration

```typescript
import { createPersistentMemory } from '@agentkit/core/memory'

const persistent = createPersistentMemory({
  directory: './.agentkit/memory',
  maxFacts: 10000,   // Maximum facts to store
  maxAgeDays: 0,     // Maximum age (0 = no limit)
})
```

### Usage

```typescript
// Save a fact
const fact = await persistent.saveFact(
  'User is building an AI agent',
  { project: 'agentkit' }
)

// Load facts (with optional query and limit)
const allFacts = await persistent.loadFacts()
const relevant = await persistent.loadFacts('AI agent', 10)

// Delete a fact
await persistent.deleteFact(fact.id)

// Get count
const count = await persistent.getFactCount()

// Prune old facts
const pruned = await persistent.prune()
```

## Checkpoints

Checkpoints enable saving and restoring agent session state.

### Configuration

```typescript
import { createCheckpointManager } from '@agentkit/core/memory'

const checkpoints = createCheckpointManager({
  directory: './.agentkit/checkpoints',
  enabled: true,
  autoSaveInterval: 30000,  // Auto-save every 30s (0 = disabled)
  maxCheckpoints: 10,       // Per session
})
```

### Usage

```typescript
// Save a checkpoint
const checkpoint = await checkpoints.save({
  sessionId: 'session-123',
  agentName: 'coding-assistant',
  messages: conversationHistory,
  memory: memoryItems,
  contextStats: { messageCount: 10, tokenCount: 5000, utilization: 0.05 },
  toolCalls: toolCallRecords,
  tokens: { input: 4000, output: 1000 },
  iteration: 5,
  metadata: { task: 'code review' },
})

// Load a specific checkpoint
const loaded = await checkpoints.load(checkpoint.id)

// Get latest checkpoint for a session
const latest = await checkpoints.getLatest('session-123')

// List all checkpoints
const all = await checkpoints.list()
const forSession = await checkpoints.list('session-123')

// Delete a checkpoint
await checkpoints.delete(checkpoint.id)

// Prune old checkpoints
const pruned = await checkpoints.prune('session-123')
```

### Checkpoint Contents

A checkpoint contains:

```typescript
interface Checkpoint {
  id: string
  sessionId: string
  timestamp: Date
  agentName: string
  messages: ChatMessage[]      // Conversation history
  memory: MemoryItem[]         // Session memory items
  contextStats: ContextStats   // Context window state
  toolCalls: ToolCallRecord[]  // Tool execution history
  tokens: TokenUsage           // Token usage totals
  iteration: number            // Agent iteration count
  metadata?: Record<string, unknown>
}
```

## Memory Manager

The MemoryManager provides unified access to all memory types.

### Configuration

```typescript
import { createMemoryManager } from '@agentkit/core/memory'

const memory = createMemoryManager({
  session: {
    maxItems: 1000,
    ttlSeconds: 0,
  },
  persistent: {
    directory: './.agentkit/memory',
    maxFacts: 10000,
    maxAgeDays: 30,
  },
  checkpoint: {
    directory: './.agentkit/checkpoints',
    enabled: true,
    autoSaveInterval: 60000,
    maxCheckpoints: 10,
  },
})
```

### Usage

```typescript
// Session memory shortcuts
memory.remember({ type: 'fact', content: 'User uses vim', source: 'extracted' })
const memories = memory.recall('vim', 5)
memory.forget(itemId)

// Persistent memory shortcuts
await memory.saveFact('User prefers functional programming')
const facts = await memory.loadFacts('functional', 10)

// Checkpoint shortcuts
await memory.checkpoint({
  sessionId: 'session-123',
  agentName: 'my-agent',
  messages: [],
  contextStats: { messageCount: 0, tokenCount: 0, utilization: 0 },
  toolCalls: [],
  tokens: { input: 0, output: 0 },
  iteration: 1,
})
const restored = await memory.restore(checkpointId)
const checkpointList = await memory.listCheckpoints('session-123')

// Access underlying components
memory.session           // SessionMemory instance
memory.persistent        // PersistentMemory | null
memory.checkpoints       // CheckpointManager | null

// Cleanup
await memory.close()
```

## API Reference

### Types

```typescript
type MemoryItemType = 'fact' | 'preference' | 'context' | 'custom'
type MemoryItemSource = 'extracted' | 'user' | 'system'

interface MemoryItem {
  id: string
  type: MemoryItemType
  content: string
  source: MemoryItemSource
  timestamp: Date
  relevance?: number
  metadata?: Record<string, unknown>
}

interface SessionMemoryConfig {
  maxItems?: number     // default: 1000
  ttlSeconds?: number   // default: 0 (no expiry)
}

interface PersistentMemoryConfig {
  directory: string
  maxFacts?: number     // default: 10000
  maxAgeDays?: number   // default: 0 (no limit)
}

interface CheckpointConfig {
  enabled?: boolean           // default: false
  directory: string
  autoSaveInterval?: number   // default: 0 (disabled)
  maxCheckpoints?: number     // default: 10
}
```

## Examples

### Agent with Memory

```typescript
import { defineAgent } from '@agentkit/core/agent'
import { createMemoryManager } from '@agentkit/core/memory'

const memory = createMemoryManager({
  session: { maxItems: 500 },
  persistent: { directory: './.agentkit/memory' },
})

const agent = defineAgent({
  adapter,
  memory,
  instructions: `
    You have access to memory. Use it to remember important facts about the user
    and their preferences to provide more personalized assistance.
  `,
})

// Memory is automatically available during agent execution
```

### Resumable Sessions

```typescript
import { createMemoryManager } from '@agentkit/core/memory'

const memory = createMemoryManager({
  checkpoint: {
    directory: './.agentkit/checkpoints',
    enabled: true,
    autoSaveInterval: 30000,
  },
})

// Save checkpoint periodically
setInterval(async () => {
  await memory.checkpoint({
    sessionId: currentSessionId,
    agentName: 'my-agent',
    messages: agent.getMessages(),
    contextStats: agent.getContextStats(),
    toolCalls: agent.getToolCalls(),
    tokens: agent.getTokenUsage(),
    iteration: agent.getIteration(),
  })
}, 30000)

// Resume from checkpoint on restart
const latest = await memory.checkpoints?.getLatest(sessionId)
if (latest) {
  agent.restore(latest)
}
```

### Memory-Enhanced Responses

```typescript
// During agent execution
const facts = memory.recall('user preferences', 5)

const contextWithMemory = `
Previous context about this user:
${facts.map(f => `- ${f.content}`).join('\n')}

User's current request: ${userPrompt}
`

const result = await agent.run({ prompt: contextWithMemory })

// Extract and remember new facts from response
if (result.content.includes('preference')) {
  memory.remember({
    type: 'preference',
    content: extractPreference(result.content),
    source: 'extracted',
  })
}
```

## Related Documentation

- [Context Management](./context-management.md) - Managing conversation context
- [Workflows Guide](./workflows.md) - Using checkpoints in workflows
- [Error Handling](./error-handling.md) - Handling memory errors

# Context Management Guide

AgentKit provides automatic context window management to prevent token overflow and optimize context usage.

## Quick Start

```typescript
import { defineAgent } from '@agentkit/core/agent'

const agent = defineAgent({
  adapter,
  context: {
    strategy: 'sliding',      // 'sliding' | 'summarize' | 'smart'
    maxTokens: 100000,
    reserveTokens: 4096,
  },
})
```

## Strategies

### Sliding Window

Removes oldest messages when the context limit is reached.

```typescript
import { createSlidingWindowManager } from '@agentkit/core/context'

const context = createSlidingWindowManager({
  maxTokens: 100000,
  reserveTokens: 4096,
  pruneRatio: 0.3,           // Remove 30% of messages when pruning
  keepRecentMessages: 10,    // Always keep last 10 messages
})
```

**Best for:**
- Simple conversations
- When older context isn't critical
- Low-latency requirements

### Summarization

Summarizes older messages instead of removing them.

```typescript
import { createSummarizeContextManager } from '@agentkit/core/context'

const context = createSummarizeContextManager({
  maxTokens: 100000,
  reserveTokens: 4096,
  summarizeThreshold: 0.8,   // Trigger at 80% capacity
  summaryMaxTokens: 2000,    // Max tokens for summary
  summaryAdapter: adapter,   // Model for summarization
  summaryPrompt: `Summarize the conversation, preserving key decisions and context.`,
})
```

**Best for:**
- Long conversations
- When context preservation is important
- Research and analysis tasks

### Smart (Priority-Based)

Retains messages based on importance scores.

```typescript
import { createSmartContextManager } from '@agentkit/core/context'

const context = createSmartContextManager({
  maxTokens: 100000,
  reserveTokens: 4096,
  keepRecentMessages: 10,
})
```

**Best for:**
- Complex multi-step tasks
- When some messages are more important than others
- Agentic workflows with tool usage

## Configuration

### Full Configuration Options

```typescript
interface ContextManagerConfig {
  // Strategy: 'sliding' | 'summarize' | 'smart'
  strategy: ContextStrategy

  // Maximum tokens in context window
  maxTokens: number           // default: 100000

  // Tokens reserved for model response
  reserveTokens?: number      // default: 4096

  // Ratio of messages to prune (sliding strategy)
  pruneRatio?: number         // default: 0.3

  // Capacity threshold for summarization
  summarizeThreshold?: number // default: 0.8

  // Recent messages to always keep
  keepRecentMessages?: number // default: 10

  // Model for summarization (required for 'summarize')
  summaryAdapter?: ModelAdapter

  // Custom summarization prompt
  summaryPrompt?: string

  // Maximum tokens for summary
  summaryMaxTokens?: number   // default: 2000
}
```

## Usage

### Creating a Context Manager

```typescript
import { createContextManager, createDefaultContextManager } from '@agentkit/core/context'

// Create with config
const context = createContextManager({
  strategy: 'sliding',
  maxTokens: 100000,
})

// Create with defaults
const defaultContext = createDefaultContextManager()
```

### Managing Messages

```typescript
// Add messages
context.addMessage({ role: 'user', content: 'Hello' })
context.addMessages([
  { role: 'assistant', content: 'Hi!' },
  { role: 'user', content: 'How are you?' },
])

// Get all messages
const messages = context.getMessages()

// Get messages for API call (respects limits)
const apiMessages = context.getMessagesForApi()

// Clear messages
context.clear()
```

### System Prompts

System prompts are always kept and never pruned:

```typescript
// Set system prompts
context.setSystemPrompts([
  'You are a helpful assistant.',
  'Always be concise.',
])

// Get system prompts
const prompts = context.getSystemPrompts()
```

### Checking Context Status

```typescript
// Get token count
const tokens = context.getTokenCount()

// Get detailed statistics
const stats = context.getStats()
console.log(`
  Messages: ${stats.messageCount}
  Tokens: ${stats.tokenCount}
  Available: ${stats.availableTokens}
  Utilization: ${(stats.utilization * 100).toFixed(1)}%
  At Capacity: ${stats.atCapacity}
`)
```

### Manual Pruning

```typescript
// Trigger manual prune
const result = context.prune()
console.log(`
  Pruned: ${result.prunedMessages.length} messages
  Freed: ${result.tokensFreed} tokens
`)
```

### Summarization

For summarize strategy only:

```typescript
if (context.summarize) {
  const result = await context.summarize()
  console.log(`
    Summarized: ${result.summarizedMessages.length} messages
    Original: ${result.originalTokens} tokens
    Summary: ${result.summaryTokens} tokens
    Saved: ${result.tokensSaved} tokens
  `)
}
```

## Token Counting

### Approximate Token Counting

```typescript
import { approximateTokenCount, countMessagesTokens } from '@agentkit/core/context'

// Count tokens in text
const count = approximateTokenCount('Hello, how are you?')

// Count tokens in messages
const total = countMessagesTokens([
  { role: 'user', content: 'Hello' },
  { role: 'assistant', content: 'Hi there!' },
])
```

### Token Counter

```typescript
import { createTokenCounter } from '@agentkit/core/context'

const counter = createTokenCounter()

// Count various content
const textTokens = counter.countText('Hello world')
const messageTokens = counter.countMessage({ role: 'user', content: 'Hi' })
const totalTokens = counter.countMessages(messages)
```

### Checking Limits

```typescript
import { wouldExceedLimit } from '@agentkit/core/context'

const wouldExceed = wouldExceedLimit(
  messages,
  100000,  // maxTokens
  4096     // reserveTokens
)

if (wouldExceed) {
  console.log('Need to prune before adding more messages')
}
```

## API Reference

### Types

```typescript
type ContextStrategy = 'sliding' | 'summarize' | 'smart'

interface ContextStats {
  messageCount: number
  tokenCount: number
  availableTokens: number
  utilization: number       // 0-1
  atCapacity: boolean
}

interface PruneResult {
  prunedMessages: ChatMessage[]
  tokensFreed: number
  newStats: ContextStats
}

interface SummarizeResult {
  summary: string
  summarizedMessages: ChatMessage[]
  originalTokens: number
  summaryTokens: number
  tokensSaved: number
  newStats: ContextStats
}

interface ContextManager {
  config: ResolvedContextManagerConfig
  addMessage(message: ChatMessage): void
  addMessages(messages: ChatMessage[]): void
  getMessages(): ChatMessage[]
  getMessagesForApi(): ChatMessage[]
  getTokenCount(): number
  getStats(): ContextStats
  prune(): PruneResult
  clear(): void
  setSystemPrompts(prompts: string[]): void
  getSystemPrompts(): string[]
  summarize?(): Promise<SummarizeResult>
}
```

## Examples

### Agent with Summarization

```typescript
import { defineAgent } from '@agentkit/core/agent'
import { anthropicText } from '@tanstack/ai-anthropic'

const adapter = anthropicText('claude-sonnet-4-20250514')

const agent = defineAgent({
  adapter,
  context: {
    strategy: 'summarize',
    maxTokens: 100000,
    reserveTokens: 4096,
    summarizeThreshold: 0.75,
    summaryAdapter: adapter,
    summaryPrompt: `
      Create a concise summary of this conversation.
      Preserve:
      - Key decisions made
      - Important facts mentioned
      - Current task status
      - Pending questions
    `,
  },
})
```

### Monitoring Context Usage

```typescript
import { createContextManager } from '@agentkit/core/context'

const context = createContextManager({
  strategy: 'smart',
  maxTokens: 100000,
})

// Monitor usage after each message
function logContextStatus() {
  const stats = context.getStats()

  if (stats.utilization > 0.9) {
    console.warn('Context nearly full!')
  }

  console.log(`Context: ${(stats.utilization * 100).toFixed(0)}% used`)
}

// Add message and monitor
context.addMessage({ role: 'user', content: 'Hello' })
logContextStatus()
```

### Custom Summarization

```typescript
import { createSummarizer } from '@agentkit/core/context'

const summarizer = createSummarizer({
  adapter,
  maxTokens: 2000,
  prompt: `
    Summarize this conversation for a code review context.
    Focus on:
    - Files discussed
    - Issues identified
    - Decisions made
    - Action items
  `,
})

const result = await summarizer.summarize(messages)
console.log(result.summary)
```

### Merging Configurations

```typescript
import { mergeContextConfigs, DEFAULT_CONTEXT_CONFIG } from '@agentkit/core/context'

const customConfig = mergeContextConfigs(DEFAULT_CONTEXT_CONFIG, {
  maxTokens: 50000,
  keepRecentMessages: 20,
})
```

## Best Practices

1. **Choose the right strategy**
   - Use `sliding` for simple chatbots
   - Use `summarize` for long research sessions
   - Use `smart` for complex agentic workflows

2. **Set appropriate limits**
   - Leave headroom for responses (reserveTokens)
   - Consider model context limits
   - Account for system prompts

3. **Monitor utilization**
   - Check stats periodically
   - Alert on high utilization
   - Log pruning/summarization events

4. **Preserve important context**
   - Use system prompts for persistent instructions
   - Set keepRecentMessages appropriately
   - Consider memory for long-term facts

## Related Documentation

- [Memory System](./memory.md) - Long-term memory storage
- [Streaming Guide](./streaming.md) - Handling streaming responses
- [Error Handling](./error-handling.md) - Handling context errors

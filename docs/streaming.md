# Streaming Utilities Guide

AgentKit provides utilities for processing, transforming, and accumulating streaming responses from LLM providers.

## Quick Start

```typescript
import { processStream, collectStream, contentOnly } from '@agentkit/core/streaming'

// Process stream with callbacks
await processStream(agent.stream({ prompt: 'Hello' }), {
  onContent: (chunk) => process.stdout.write(chunk.content),
  onToolCall: (chunk) => console.log(`Tool: ${chunk.name}`),
  onDone: (chunk) => console.log('Complete!'),
})

// Collect stream to final result
const result = await collectStream(agent.stream({ prompt: 'Hello' }))

// Get content only
const content = await contentOnly(agent.stream({ prompt: 'Hello' }))
```

## Stream Chunks

Streams emit chunks of different types:

```typescript
type StreamChunk =
  | { type: 'content'; content: string }
  | { type: 'thinking'; content: string }
  | { type: 'tool_call'; id: string; name: string; input: unknown }
  | { type: 'tool_result'; id: string; output: unknown; error?: string }
  | { type: 'done'; result: AgentResult }
  | { type: 'error'; error: Error }
```

### Chunk Types

| Type | Description |
|------|-------------|
| `content` | Text content from the model |
| `thinking` | Model's internal reasoning (if enabled) |
| `tool_call` | Tool invocation request |
| `tool_result` | Result from tool execution |
| `done` | Stream completion with final result |
| `error` | Error during streaming |

## Stream Processing

### processStream

Process a stream with callbacks:

```typescript
import { processStream } from '@agentkit/core/streaming'

await processStream(stream, {
  onContent: (chunk) => {
    // Handle text content
    process.stdout.write(chunk.content)
  },
  onThinking: (chunk) => {
    // Handle thinking/reasoning
    console.log('Thinking:', chunk.content)
  },
  onToolCall: (chunk) => {
    // Handle tool invocation
    console.log(`Calling ${chunk.name}`)
  },
  onToolResult: (chunk) => {
    // Handle tool result
    console.log(`Result: ${chunk.output}`)
  },
  onDone: (chunk) => {
    // Handle completion
    console.log('Done:', chunk.result)
  },
  onError: (chunk) => {
    // Handle errors
    console.error('Error:', chunk.error)
  },
})
```

### collectStream

Collect all chunks and return the final result:

```typescript
import { collectStream } from '@agentkit/core/streaming'

const result = await collectStream(agent.stream({ prompt: 'Hello' }))
console.log(result.content)
console.log(result.toolCalls)
```

### contentOnly

Extract only the content from a stream:

```typescript
import { contentOnly } from '@agentkit/core/streaming'

const content = await contentOnly(agent.stream({ prompt: 'Hello' }))
console.log(content) // Just the text content
```

## Stream Transformation

### mapStream

Transform chunks as they flow through:

```typescript
import { mapStream } from '@agentkit/core/streaming'

const uppercased = mapStream(stream, (chunk) => {
  if (chunk.type === 'content') {
    return { ...chunk, content: chunk.content.toUpperCase() }
  }
  return chunk
})

for await (const chunk of uppercased) {
  if (chunk.type === 'content') {
    console.log(chunk.content) // UPPERCASE TEXT
  }
}
```

### filterStream

Filter out unwanted chunks:

```typescript
import { filterStream } from '@agentkit/core/streaming'

// Only keep content chunks
const contentStream = filterStream(stream, (chunk) => chunk.type === 'content')

// Exclude thinking chunks
const noThinking = filterStream(stream, (chunk) => chunk.type !== 'thinking')
```

## StreamProcessor Class

For more control, use the StreamProcessor class:

```typescript
import { StreamProcessor, createStreamProcessor } from '@agentkit/core/streaming'

// Create processor
const processor = createStreamProcessor()

// Process with full control
const result = await processor.process(stream, {
  onChunk: (chunk) => {
    // Called for every chunk
    console.log(chunk.type, chunk)
  },
  onContent: (content) => {
    process.stdout.write(content)
  },
  signal: abortController.signal, // For cancellation
})
```

### StreamProcessor Methods

```typescript
class StreamProcessor {
  // Process stream with callbacks
  process(stream: AsyncIterable<StreamChunk>, options?: ProcessOptions): Promise<AgentResult>

  // Collect all chunks
  collect(stream: AsyncIterable<StreamChunk>): Promise<AgentResult>

  // Get content only
  contentOnly(stream: AsyncIterable<StreamChunk>): Promise<string>
}
```

## Token Accumulator

Track token usage during streaming:

```typescript
import { createTokenAccumulator, TokenAccumulator } from '@agentkit/core/streaming'

const accumulator = createTokenAccumulator()

for await (const chunk of stream) {
  if (chunk.type === 'content') {
    accumulator.addContent(chunk.content)
  }
}

const usage = accumulator.getUsage()
console.log(`Tokens: ${usage.total}`)
```

### TokenAccumulator Methods

```typescript
interface TokenAccumulator {
  // Add content and count tokens
  addContent(content: string): void

  // Add input tokens (from API response)
  addInputTokens(count: number): void

  // Add output tokens (from API response)
  addOutputTokens(count: number): void

  // Get current usage
  getUsage(): TokenUsage

  // Reset counters
  reset(): void
}

interface TokenUsage {
  input: number
  output: number
  total: number
}
```

## Creating Chunks

Helper functions to create properly typed chunks:

```typescript
import {
  createContentChunk,
  createToolCallChunk,
  createToolResultChunk,
} from '@agentkit/core/streaming'

// Create content chunk
const content = createContentChunk('Hello, world!')

// Create tool call chunk
const toolCall = createToolCallChunk({
  id: 'call-123',
  name: 'read_file',
  input: { path: './README.md' },
})

// Create tool result chunk
const toolResult = createToolResultChunk({
  id: 'call-123',
  output: 'File contents...',
})
```

## API Reference

### Types

```typescript
interface ContentChunk {
  type: 'content'
  content: string
}

interface ThinkingChunk {
  type: 'thinking'
  content: string
}

interface ToolCallChunk {
  type: 'tool_call'
  id: string
  name: string
  input: unknown
}

interface ToolResultChunk {
  type: 'tool_result'
  id: string
  output: unknown
  error?: string
}

interface DoneChunk {
  type: 'done'
  result: AgentResult
}

interface ErrorChunk {
  type: 'error'
  error: Error
}

type StreamChunk =
  | ContentChunk
  | ThinkingChunk
  | ToolCallChunk
  | ToolResultChunk
  | DoneChunk
  | ErrorChunk

interface StreamCallbacks {
  onContent?: (chunk: ContentChunk) => void
  onThinking?: (chunk: ThinkingChunk) => void
  onToolCall?: (chunk: ToolCallChunk) => void
  onToolResult?: (chunk: ToolResultChunk) => void
  onDone?: (chunk: DoneChunk) => void
  onError?: (chunk: ErrorChunk) => void
}

interface TokenUsage {
  input: number
  output: number
  total: number
}
```

## Examples

### Real-time CLI Output

```typescript
import { processStream } from '@agentkit/core/streaming'

async function chat(prompt: string) {
  const stream = agent.stream({ prompt })

  process.stdout.write('Assistant: ')

  await processStream(stream, {
    onContent: (chunk) => {
      process.stdout.write(chunk.content)
    },
    onToolCall: (chunk) => {
      console.log(`\n[Using ${chunk.name}...]`)
    },
    onDone: () => {
      console.log('\n')
    },
  })
}
```

### React Streaming UI

```typescript
import { useState } from 'react'
import { processStream } from '@agentkit/core/streaming'

function Chat() {
  const [content, setContent] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)

  const send = async (prompt: string) => {
    setIsStreaming(true)
    setContent('')

    await processStream(agent.stream({ prompt }), {
      onContent: (chunk) => {
        setContent(prev => prev + chunk.content)
      },
      onDone: () => {
        setIsStreaming(false)
      },
    })
  }

  return (
    <div>
      <div className={isStreaming ? 'streaming' : ''}>{content}</div>
      <button onClick={() => send('Hello')}>Send</button>
    </div>
  )
}
```

### Stream with Cancellation

```typescript
import { processStream } from '@agentkit/core/streaming'

const controller = new AbortController()

// Cancel after 10 seconds
setTimeout(() => controller.abort(), 10000)

try {
  await processStream(stream, {
    onContent: (chunk) => console.log(chunk.content),
  }, { signal: controller.signal })
} catch (error) {
  if (error.name === 'AbortError') {
    console.log('Stream cancelled')
  }
}
```

### Custom Stream Pipeline

```typescript
import { mapStream, filterStream, collectStream } from '@agentkit/core/streaming'

// Create a processing pipeline
const pipeline = filterStream(
  mapStream(stream, (chunk) => {
    if (chunk.type === 'content') {
      return { ...chunk, content: chunk.content.trim() }
    }
    return chunk
  }),
  (chunk) => chunk.type !== 'thinking'
)

const result = await collectStream(pipeline)
```

## Related Documentation

- [Context Management](./context-management.md) - Managing conversation context
- [React DevTools](./devtools.md) - Debugging streams in React
- [Error Handling](./error-handling.md) - Handling stream errors

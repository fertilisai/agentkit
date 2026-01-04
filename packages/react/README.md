# @agentkit/react

React hooks and components for AgentKit - build chat UIs with streaming support.

## Compatibility

- **React 18** and **React 19** supported
- TypeScript 5.0+

## Installation

```bash
npm install @agentkit/react @agentkit/core

# Install your preferred AI provider adapter
npm install @tanstack/ai-anthropic  # or openai, gemini, ollama
```

## Quick Start

```tsx
import { AgentProvider, useAgent, StreamingMessage } from '@agentkit/react'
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

function Chat() {
  const { messages, isStreaming, send } = useAgent()

  return (
    <div>
      {messages.map((msg) => (
        <StreamingMessage
          key={msg.id}
          content={msg.content}
          isStreaming={msg.isStreaming}
        />
      ))}
      <input
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            send(e.currentTarget.value)
            e.currentTarget.value = ''
          }
        }}
      />
    </div>
  )
}
```

## Hooks

### useAgent

Main hook for interacting with the agent.

```typescript
const {
  messages,      // ChatMessage[] - conversation history
  isStreaming,   // boolean - whether response is streaming
  error,         // Error | undefined
  send,          // (content: string) => Promise<void>
  stop,          // () => void - abort current stream
  reset,         // () => void - clear conversation
  tools,         // ToolCallResult[] - tool call history
} = useAgent(options?)
```

### useSkill

Load and use a specific skill.

```typescript
const { skill, isLoaded, load } = useSkill('react-patterns')
```

### useSkills

Access all available skills.

```typescript
const { skills, loadSkill, findByTrigger } = useSkills()
```

### useStreaming

Low-level streaming hook.

```typescript
const { isStreaming, content, start, stop } = useStreaming()
```

### useDevTools

Access DevTools state and actions.

```typescript
const { isOpen, toggle, state, actions } = useDevTools()
```

## Components

### StreamingMessage

Display streaming text content with cursor.

```tsx
<StreamingMessage
  content={text}
  isStreaming={true}
  cursor="▊"
  showCursor={true}
/>
```

### StreamingMarkdown

Render streaming markdown content.

```tsx
<StreamingMarkdown
  content={markdown}
  isStreaming={true}
/>
```

### ThinkingIndicator

Show thinking/reasoning process.

```tsx
<ThinkingIndicator
  content={thinkingText}
  isThinking={true}
  label="Thinking..."
  expanded={false}
/>
```

### CollapsibleThinking

Collapsible thinking indicator.

```tsx
<CollapsibleThinking
  content={thinkingText}
  isThinking={true}
  defaultExpanded={false}
/>
```

### ToolCallBadge

Display tool call status.

```tsx
<ToolCallBadge
  name="read"
  status="success"  // 'pending' | 'running' | 'success' | 'error'
  duration={150}
  error={errorMessage}
/>
```

### ToolCallList

List of tool call badges.

```tsx
<ToolCallList
  toolCalls={[
    { id: '1', name: 'glob', output: ['file.ts'] },
    { id: '2', name: 'read', input: { path: 'file.ts' } },
  ]}
/>
```

## DevTools

Built-in debugging panel for development:

```tsx
import { DevToolsProvider, DevToolsPanel } from '@agentkit/react/devtools'

function App() {
  return (
    <AgentProvider config={agentConfig}>
      <DevToolsProvider>
        <Chat />
        <DevToolsPanel />
      </DevToolsProvider>
    </AgentProvider>
  )
}
```

### DevTools Components

```typescript
// Individual components for custom layouts
import {
  SessionTimeline,    // Conversation history
  TokenUsage,         // Token statistics
  ToolCallInspector,  // Tool call details
  MemoryViewer,       // Session memory
  ContextStats,       // Context window stats
} from '@agentkit/react/devtools'
```

See the [DevTools Guide](../../docs/devtools.md) for full documentation.

## Provider Configuration

```tsx
<AgentProvider
  config={{
    // Required
    adapter: anthropicText('claude-sonnet-4-20250514'),

    // Optional
    name: 'my-agent',
    tools: ['read', 'write', 'glob', 'grep'],
    skills: [myCustomSkill],
    agentMd: './AGENT.md',
    sandbox: {
      root: '/project',
      allowedPaths: ['./src'],
    },
    context: {
      strategy: 'sliding-window',
      maxTokens: 100000,
    },
  }}
>
  {children}
</AgentProvider>
```

## TypeScript

Full TypeScript support with exported types:

```typescript
import type {
  UseAgentOptions,
  UseAgentReturn,
  UseSkillOptions,
  UseSkillReturn,
  UseStreamingReturn,
  StreamingMessageProps,
  ThinkingIndicatorProps,
  ToolCallStatus,
  ToolCallBadgeProps,
  AgentProviderConfig,
  AgentContextValue,
} from '@agentkit/react'

// DevTools types
import type {
  DevToolsConfig,
  DevToolsState,
  DevToolsActions,
  SessionData,
  TurnData,
  ToolCallData,
} from '@agentkit/react/devtools'
```

## Documentation

- [Main README](../../README.md) - Full documentation
- [DevTools Guide](../../docs/devtools.md) - Debugging panel
- [Streaming Guide](../../docs/streaming.md) - Stream handling
- [Error Handling](../../docs/error-handling.md) - React error patterns

## License

MIT

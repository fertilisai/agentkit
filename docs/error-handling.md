# Error Handling Patterns

This guide covers error handling patterns in AgentKit for both the core runtime and React integration.

## Core Runtime Errors

### SandboxViolationError

Thrown when a tool attempts to access a path outside the allowed sandbox.

```typescript
import { defineAgent, SandboxViolationError } from '@agentkit/core'

const agent = defineAgent({
  adapter,
  sandbox: {
    root: './project',
    allowedPaths: ['./src', './tests'],
    deniedPaths: ['./node_modules', './.env'],
  },
})

try {
  const result = await agent.run({
    prompt: 'Read /etc/passwd', // Tries to access outside sandbox
  })
} catch (error) {
  if (error instanceof SandboxViolationError) {
    console.error('Sandbox violation:', error.path)
    console.error('Allowed paths:', error.allowedPaths)
    // Handle gracefully - log, notify, or provide fallback
  }
}
```

### Tool Execution Errors

Tools can fail for various reasons. Use the `onToolError` callback or check results.

```typescript
const agent = defineAgent({
  adapter,
  tools: ['read', 'write', 'bash'],
  onToolError: (toolName, error) => {
    console.error(`Tool ${toolName} failed:`, error.message)
    // Return custom error message to the model
    return `Error executing ${toolName}: ${error.message}`
  },
})

// Or handle in run options
const result = await agent.run({
  prompt: 'Run the build',
  onToolCall: (name, input) => {
    console.log(`Calling tool: ${name}`)
  },
})

// Check tool results
for (const toolCall of result.toolCalls) {
  if (!toolCall.success) {
    console.error(`Tool ${toolCall.name} failed:`, toolCall.error)
  }
}
```

### Stream Error Handling

When streaming, errors can occur mid-stream.

```typescript
try {
  for await (const chunk of agent.stream({ prompt: 'Analyze code' })) {
    if (chunk.type === 'content') {
      process.stdout.write(chunk.delta)
    } else if (chunk.type === 'error') {
      console.error('Stream error:', chunk.error)
      break
    }
  }
} catch (error) {
  // Handle stream-level errors
  if (error.name === 'AbortError') {
    console.log('Stream was aborted')
  } else {
    console.error('Stream failed:', error)
  }
}
```

### Abort Handling

Use AbortController to cancel long-running operations.

```typescript
const controller = new AbortController()

// Cancel after 30 seconds
setTimeout(() => controller.abort(), 30000)

try {
  const result = await agent.run({
    prompt: 'Complex analysis task',
    abortSignal: controller.signal,
  })
} catch (error) {
  if (error.name === 'AbortError') {
    console.log('Operation cancelled')
  }
}
```

## React Error Handling

### useAgent Hook Errors

The `useAgent` hook provides error state.

```tsx
import { useAgent } from '@agentkit/react'

function Chat() {
  const {
    messages,
    send,
    error,      // Current error state
    isLoading,
    reset       // Clears error and messages
  } = useAgent({
    onError: (err) => {
      // Called when any error occurs
      console.error('Agent error:', err)
      // Show toast notification, log to analytics, etc.
    },
  })

  if (error) {
    return (
      <div className="error">
        <p>Something went wrong: {error.message}</p>
        <button onClick={reset}>Try Again</button>
      </div>
    )
  }

  return <ChatUI messages={messages} onSend={send} />
}
```

### Skill Discovery Errors

Handle errors when loading skills.

```tsx
import { AgentProvider, useAgentContext } from '@agentkit/react'

function App() {
  return (
    <AgentProvider
      config={{
        adapter,
        projectRoot: '.',
        onSkillDiscoveryError: (error) => {
          // Log but don't crash - skills are optional
          console.warn('Skill discovery failed:', error)
        },
      }}
    >
      <SkillAwareComponent />
    </AgentProvider>
  )
}

function SkillAwareComponent() {
  const { skillDiscoveryError, isDiscoveringSkills } = useAgentContext()

  if (isDiscoveringSkills) {
    return <LoadingSpinner />
  }

  if (skillDiscoveryError) {
    return <SkillsUnavailableWarning error={skillDiscoveryError} />
  }

  return <MainApp />
}
```

### Error Boundaries

Wrap agent components in error boundaries for graceful degradation.

```tsx
import { Component, ReactNode } from 'react'

class AgentErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean; error?: Error }
> {
  state = { hasError: false, error: undefined }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Agent error boundary caught:', error, info)
    // Log to error tracking service
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

// Usage
function App() {
  return (
    <AgentErrorBoundary fallback={<FallbackUI />}>
      <AgentProvider config={config}>
        <Chat />
      </AgentProvider>
    </AgentErrorBoundary>
  )
}
```

## Primitives Error Handling

### Chain Errors

Chains can fail at any step. Use gates to handle conditional execution.

```typescript
import { chain } from '@agentkit/core/primitives'

const result = await chain(
  [
    {
      prompt: 'Validate input',
      transform: (result) => {
        const isValid = result.includes('valid')
        return { isValid, message: result }
      },
    },
    {
      prompt: 'Process if valid',
      // Gate prevents execution if validation failed
      gate: (prev) => prev?.isValid === true,
    },
  ],
  { adapter }
)

if (!result.completed) {
  console.log('Chain stopped early due to gate')
}
```

### Router Errors

Handle missing routes with fallbacks.

```typescript
import { router } from '@agentkit/core/primitives'

const support = router({
  adapter,
  classifier: 'Classify the query',
  routes: {
    billing: billingHandler,
    technical: techHandler,
  },
  // Always provide a fallback
  fallback: async (input) => ({
    response: "I'll route you to general support.",
    escalated: true,
  }),
})

const result = await support.handle(userQuery)
if (result.usedFallback) {
  console.log('Used fallback route')
}
```

### Parallel Execution Errors

Handle partial failures in parallel execution.

```typescript
import { parallel } from '@agentkit/core/primitives'

// Use withFallback for resilience
const result = await parallel.withFallback(
  { prompt: 'Complex analysis that might fail' },
  { prompt: 'Simpler fallback analysis' },
  { adapter }
)

// Or catch individual failures in section
try {
  const results = await parallel.section(
    [
      { prompt: 'Task 1' },
      { prompt: 'Task 2' },
      { prompt: 'Task 3' },
    ],
    { adapter, maxConcurrency: 3 }
  )
} catch (error) {
  // One or more tasks failed
  console.error('Parallel execution failed:', error)
}
```

## Best Practices

1. **Always provide fallbacks** - Use `fallback` options in routers and `withFallback` in parallel execution.

2. **Use gates for validation** - In chains, use gates to stop early rather than failing.

3. **Handle abort gracefully** - Check for `AbortError` and clean up resources.

4. **Log structured errors** - Use the logger utility for consistent error logging.

```typescript
import { logger, LogCategory } from '@agentkit/core'

try {
  await agent.run({ prompt })
} catch (error) {
  logger.error(LogCategory.Runtime, 'Agent execution failed', {
    error: error.message,
    stack: error.stack,
  })
}
```

5. **Don't swallow errors** - Log errors even if you handle them gracefully.

6. **Provide user feedback** - In React, always show error states to users.

7. **Use TypeScript** - Error types help catch issues at compile time.

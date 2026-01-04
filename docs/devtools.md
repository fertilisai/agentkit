# React DevTools Guide

AgentKit provides a debugging panel for React applications with session timeline, token usage, tool inspection, memory viewing, and context statistics.

## Quick Start

```tsx
import { AgentProvider, DevToolsProvider, DevToolsPanel } from '@agentkit/react'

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

## Setup

### DevToolsProvider

Wrap your app with DevToolsProvider to enable debugging features:

```tsx
import { DevToolsProvider } from '@agentkit/react/devtools'

function App() {
  return (
    <DevToolsProvider
      config={{
        enabled: true,
        position: 'right',
        defaultTab: 'timeline',
        defaultOpen: false,
        width: 400,
        height: 300,
      }}
    >
      <YourApp />
    </DevToolsProvider>
  )
}
```

### Configuration Options

```typescript
interface DevToolsConfig {
  // Enable/disable DevTools
  enabled?: boolean           // default: true

  // Panel position
  position?: 'right' | 'bottom' | 'left' | 'top'  // default: 'right'

  // Default active tab
  defaultTab?: DevToolsTab    // default: 'timeline'

  // Start with panel open
  defaultOpen?: boolean       // default: false

  // Panel dimensions
  width?: number              // default: 400
  height?: number             // default: 300
}

type DevToolsTab = 'timeline' | 'tokens' | 'tools' | 'memory' | 'context'
```

## DevToolsPanel

The main panel component that displays all debugging information:

```tsx
import { DevToolsPanel } from '@agentkit/react/devtools'

function App() {
  return (
    <div>
      <Chat />
      <DevToolsPanel />
    </div>
  )
}
```

### Panel Tabs

| Tab | Component | Description |
|-----|-----------|-------------|
| Timeline | SessionTimeline | Conversation history and turns |
| Tokens | TokenUsage | Token usage statistics |
| Tools | ToolCallInspector | Tool call details |
| Memory | MemoryViewer | Session memory items |
| Context | ContextStats | Context window statistics |

## Individual Components

Use individual components for custom layouts:

### SessionTimeline

Displays conversation history with turns:

```tsx
import { SessionTimeline } from '@agentkit/react/devtools'

function CustomDevTools() {
  return (
    <div className="devtools">
      <SessionTimeline
        maxHeight={400}
        showToolCalls={true}
        showTimestamps={true}
      />
    </div>
  )
}
```

**Props:**

```typescript
interface SessionTimelineProps {
  maxHeight?: number
  showToolCalls?: boolean
  showTimestamps?: boolean
  className?: string
}
```

### TokenUsage

Shows token consumption statistics:

```tsx
import { TokenUsage } from '@agentkit/react/devtools'

function CustomDevTools() {
  return (
    <TokenUsage
      showChart={true}
      showBreakdown={true}
    />
  )
}
```

**Props:**

```typescript
interface TokenUsageProps {
  showChart?: boolean
  showBreakdown?: boolean
  className?: string
}
```

### ToolCallInspector

Inspect tool calls with input/output details:

```tsx
import { ToolCallInspector } from '@agentkit/react/devtools'

function CustomDevTools() {
  return (
    <ToolCallInspector
      expandByDefault={false}
      showDuration={true}
    />
  )
}
```

**Props:**

```typescript
interface ToolCallInspectorProps {
  expandByDefault?: boolean
  showDuration?: boolean
  showInput?: boolean
  showOutput?: boolean
  className?: string
}
```

### MemoryViewer

View session memory items:

```tsx
import { MemoryViewer } from '@agentkit/react/devtools'

function CustomDevTools() {
  return (
    <MemoryViewer
      showMetadata={true}
      groupByType={true}
    />
  )
}
```

**Props:**

```typescript
interface MemoryViewerProps {
  showMetadata?: boolean
  groupByType?: boolean
  className?: string
}
```

### ContextStats

Display context window statistics:

```tsx
import { ContextStats } from '@agentkit/react/devtools'

function CustomDevTools() {
  return (
    <ContextStats
      showUtilizationBar={true}
      showWarnings={true}
    />
  )
}
```

**Props:**

```typescript
interface ContextStatsProps {
  showUtilizationBar?: boolean
  showWarnings?: boolean
  className?: string
}
```

## Using DevTools Context

Access DevTools state and actions programmatically:

```tsx
import { useDevToolsContext } from '@agentkit/react/devtools'

function DebugInfo() {
  const { state, actions } = useDevToolsContext()

  return (
    <div>
      <p>Session ID: {state.session?.id}</p>
      <p>Turns: {state.turns.length}</p>
      <p>Total Tokens: {state.tokenUsage.total}</p>

      <button onClick={actions.clearSession}>Clear</button>
      <button onClick={() => actions.setTab('tools')}>Show Tools</button>
    </div>
  )
}
```

### State

```typescript
interface DevToolsState {
  isOpen: boolean
  activeTab: DevToolsTab
  session: SessionData | null
  turns: TurnData[]
  toolCalls: ToolCallData[]
  tokenUsage: TokenUsageData
  contextStats: ContextStatsData | null
}

interface SessionData {
  id: string
  agentName: string
  startedAt: Date
  status: 'active' | 'completed' | 'error'
}

interface TurnData {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  toolCalls?: ToolCallData[]
  tokens?: { input: number; output: number }
}

interface ToolCallData {
  id: string
  name: string
  input: unknown
  output: unknown
  status: 'pending' | 'success' | 'error'
  duration: number
  timestamp: Date
  error?: string
}

interface TokenUsageData {
  input: number
  output: number
  total: number
  byTurn: Array<{ turnId: string; tokens: number }>
}

interface ContextStatsData {
  messageCount: number
  tokenCount: number
  availableTokens: number
  utilization: number
  atCapacity: boolean
}
```

### Actions

```typescript
interface DevToolsActions {
  setOpen(open: boolean): void
  toggle(): void
  setTab(tab: DevToolsTab): void
  clearSession(): void
  exportSession(): void
}
```

## Optional Context Hook

Use when DevTools may not be available:

```tsx
import { useOptionalDevToolsContext } from '@agentkit/react/devtools'

function MaybeDebug() {
  const devtools = useOptionalDevToolsContext()

  if (!devtools) {
    return null
  }

  return <div>Tokens: {devtools.state.tokenUsage.total}</div>
}
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + Shift + D` | Toggle panel |
| `1-5` | Switch tabs (when panel focused) |

## Styling

DevTools components accept className for custom styling:

```tsx
<DevToolsPanel className="my-devtools" />

<style>
.my-devtools {
  --devtools-bg: #1a1a1a;
  --devtools-text: #ffffff;
  --devtools-border: #333;
}
</style>
```

### CSS Variables

```css
:root {
  --devtools-bg: #ffffff;
  --devtools-text: #000000;
  --devtools-border: #e0e0e0;
  --devtools-primary: #0066cc;
  --devtools-success: #22c55e;
  --devtools-error: #ef4444;
  --devtools-warning: #f59e0b;
}
```

## Examples

### Floating DevTools Button

```tsx
import { useState } from 'react'
import { DevToolsProvider, DevToolsPanel } from '@agentkit/react/devtools'

function App() {
  const [showDevTools, setShowDevTools] = useState(false)

  return (
    <DevToolsProvider config={{ enabled: true }}>
      <Chat />

      <button
        onClick={() => setShowDevTools(!showDevTools)}
        className="fixed bottom-4 right-4"
      >
        Debug
      </button>

      {showDevTools && (
        <div className="fixed bottom-16 right-4 w-96 h-80">
          <DevToolsPanel />
        </div>
      )}
    </DevToolsProvider>
  )
}
```

### Custom Debug Panel

```tsx
import {
  DevToolsProvider,
  SessionTimeline,
  TokenUsage,
  ToolCallInspector,
  useDevToolsContext,
} from '@agentkit/react/devtools'

function CustomDebugPanel() {
  const { state } = useDevToolsContext()
  const [tab, setTab] = useState('timeline')

  return (
    <div className="debug-panel">
      <div className="tabs">
        <button onClick={() => setTab('timeline')}>Timeline</button>
        <button onClick={() => setTab('tokens')}>Tokens</button>
        <button onClick={() => setTab('tools')}>Tools</button>
      </div>

      <div className="content">
        {tab === 'timeline' && <SessionTimeline />}
        {tab === 'tokens' && <TokenUsage showChart />}
        {tab === 'tools' && <ToolCallInspector expandByDefault />}
      </div>

      <div className="status">
        Status: {state.session?.status ?? 'No session'}
      </div>
    </div>
  )
}
```

### Production Toggle

```tsx
import { DevToolsProvider } from '@agentkit/react/devtools'

function App() {
  const isDev = process.env.NODE_ENV === 'development'

  return (
    <DevToolsProvider config={{ enabled: isDev }}>
      <YourApp />
    </DevToolsProvider>
  )
}
```

## API Reference

### Exports

```typescript
// Context and Provider
export { DevToolsContext, DevToolsProvider, useDevToolsContext, useOptionalDevToolsContext }

// Components
export { DevToolsPanel }
export { SessionTimeline }
export { TokenUsage }
export { ToolCallInspector }
export { MemoryViewer }
export { ContextStats }

// Types
export type {
  DevToolsPosition,
  DevToolsTab,
  DevToolsConfig,
  DevToolsState,
  DevToolsActions,
  // ... data types
}

// Defaults
export { DEFAULT_DEVTOOLS_CONFIG }
```

## Related Documentation

- [React Integration](../README.md#react-integration) - React hooks and components
- [Streaming Guide](./streaming.md) - Handling streaming responses
- [Memory System](./memory.md) - Session memory details
- [Context Management](./context-management.md) - Context statistics

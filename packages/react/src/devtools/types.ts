import type { ObservabilityEvent, MetricsSummary, MemoryItem, Checkpoint } from '@agentkit/core'

/**
 * DevTools panel position
 */
export type DevToolsPosition = 'bottom' | 'right' | 'floating'

/**
 * DevTools tab options
 */
export type DevToolsTab = 'timeline' | 'tokens' | 'tools' | 'memory' | 'context'

/**
 * Configuration for DevTools
 */
export interface DevToolsConfig {
  /**
   * Enable DevTools
   * @default true in development
   */
  enabled?: boolean

  /**
   * Default position of the panel
   * @default 'bottom'
   */
  defaultPosition?: DevToolsPosition

  /**
   * Initial collapsed state
   * @default false
   */
  collapsed?: boolean

  /**
   * Default tab to show
   * @default 'timeline'
   */
  defaultTab?: DevToolsTab

  /**
   * Maximum events to keep in memory
   * @default 1000
   */
  maxEvents?: number

  /**
   * Panel height (for bottom position)
   * @default 300
   */
  panelHeight?: number

  /**
   * Panel width (for right position)
   * @default 400
   */
  panelWidth?: number

  /**
   * Callback when checkpoint restore is requested
   * Connect this to your memory manager to enable checkpoint restoration
   */
  onRestoreCheckpoint?: (checkpointId: string) => Promise<void>
}

/**
 * Resolved DevTools configuration with defaults
 */
export interface ResolvedDevToolsConfig {
  enabled: boolean
  defaultPosition: DevToolsPosition
  collapsed: boolean
  defaultTab: DevToolsTab
  maxEvents: number
  panelHeight: number
  panelWidth: number
}

/**
 * Default DevTools configuration
 */
export const DEFAULT_DEVTOOLS_CONFIG: ResolvedDevToolsConfig = {
  enabled: typeof process !== 'undefined' && process.env?.['NODE_ENV'] !== 'production',
  defaultPosition: 'bottom',
  collapsed: false,
  defaultTab: 'timeline',
  maxEvents: 1000,
  panelHeight: 300,
  panelWidth: 400,
}

/**
 * Tool call data for inspector
 */
export interface ToolCallData {
  id: string
  traceId: string
  name: string
  input: unknown
  output?: unknown | undefined
  error?: string | undefined
  startTime: Date
  endTime?: Date | undefined
  duration?: number | undefined
  status: 'pending' | 'success' | 'error'
}

/**
 * Session data for timeline
 */
export interface SessionData {
  id: string
  startTime: Date
  endTime?: Date
  turns: TurnData[]
  tokenUsage: TokenUsageData
  status: 'active' | 'completed' | 'error'
}

/**
 * Turn data for timeline
 */
export interface TurnData {
  id: string
  traceId: string
  startTime: Date
  endTime?: Date
  toolCalls: ToolCallData[]
  tokenUsage: TokenUsageData
  status: 'pending' | 'completed' | 'error'
}

/**
 * Token usage data
 */
export interface TokenUsageData {
  inputTokens: number
  outputTokens: number
  totalTokens: number
  cacheReadTokens?: number
  cacheWriteTokens?: number
}

/**
 * Context statistics for display
 */
export interface ContextStatsData {
  messageCount: number
  tokenCount: number
  maxTokens: number
  utilization: number
  summaries: number
  prunes: number
  strategy: string
}

/**
 * DevTools state
 */
export interface DevToolsState {
  /**
   * Current position
   */
  position: DevToolsPosition

  /**
   * Whether panel is collapsed
   */
  collapsed: boolean

  /**
   * Current active tab
   */
  activeTab: DevToolsTab

  /**
   * Current session data
   */
  session: SessionData | null

  /**
   * Event buffer
   */
  events: ObservabilityEvent[]

  /**
   * Metrics summary
   */
  metrics: MetricsSummary | null

  /**
   * Memory items
   */
  memoryItems: MemoryItem[]

  /**
   * Available checkpoints
   */
  checkpoints: Checkpoint[]

  /**
   * Context stats
   */
  contextStats: ContextStatsData | null

  /**
   * Selected tool call for inspection
   */
  selectedToolCall: ToolCallData | null
}

/**
 * DevTools actions
 */
export interface DevToolsActions {
  /**
   * Toggle panel collapsed state
   */
  toggleCollapsed(): void

  /**
   * Set active tab
   */
  setActiveTab(tab: DevToolsTab): void

  /**
   * Set panel position
   */
  setPosition(position: DevToolsPosition): void

  /**
   * Clear all events
   */
  clearEvents(): void

  /**
   * Select a tool call for inspection
   */
  selectToolCall(toolCall: ToolCallData | null): void

  /**
   * Export events as JSON
   */
  exportEvents(): string

  /**
   * Restore from checkpoint
   */
  restoreCheckpoint(checkpointId: string): Promise<void>
}

/**
 * Internal methods for updating DevTools state
 * These are used by the integration layer (useDevTools hook) to push data to DevTools
 */
export interface DevToolsInternalMethods {
  /**
   * Add an observability event
   */
  _addEvent(event: import('@agentkit/core').ObservabilityEvent): void

  /**
   * Update memory items
   */
  _updateMemory(items: import('@agentkit/core').MemoryItem[]): void

  /**
   * Update checkpoints
   */
  _updateCheckpoints(checkpoints: import('@agentkit/core').Checkpoint[]): void

  /**
   * Update context statistics
   */
  _updateContextStats(stats: ContextStats | null): void

  /**
   * Update metrics summary
   */
  _updateMetrics(metrics: import('@agentkit/core').MetricsSummary | null): void
}

/**
 * DevTools context value
 */
export interface DevToolsContextValue extends DevToolsState, DevToolsActions, DevToolsInternalMethods {
  /**
   * Configuration
   */
  config: ResolvedDevToolsConfig
}

/**
 * Props for DevToolsPanel
 */
export interface DevToolsPanelProps {
  /**
   * Configuration override
   */
  config?: Partial<DevToolsConfig>

  /**
   * Custom class name
   */
  className?: string

  /**
   * Custom styles
   */
  style?: React.CSSProperties
}

/**
 * Props for SessionTimeline
 */
export interface SessionTimelineProps {
  /**
   * Session data
   */
  session: SessionData | null

  /**
   * Events to display
   */
  events: ObservabilityEvent[]

  /**
   * Callback when tool call is selected
   */
  onSelectToolCall?: (toolCall: ToolCallData) => void
}

/**
 * Props for TokenUsage
 */
export interface TokenUsageProps {
  /**
   * Token usage data
   */
  usage: TokenUsageData

  /**
   * Metrics summary
   */
  metrics?: MetricsSummary | null

  /**
   * Whether to show detailed breakdown
   */
  detailed?: boolean
}

/**
 * Props for ToolCallInspector
 */
export interface ToolCallInspectorProps {
  /**
   * Tool call to inspect
   */
  toolCall: ToolCallData | null

  /**
   * Callback to close inspector
   */
  onClose?: () => void
}

/**
 * Props for MemoryViewer
 */
export interface MemoryViewerProps {
  /**
   * Memory items
   */
  items: MemoryItem[]

  /**
   * Available checkpoints
   */
  checkpoints: Checkpoint[]

  /**
   * Callback to restore checkpoint
   */
  onRestoreCheckpoint?: (checkpointId: string) => Promise<void>
}

/**
 * Props for ContextStats
 */
export interface ContextStatsProps {
  /**
   * Context statistics
   */
  stats: ContextStatsData | null
}

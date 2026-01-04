'use client'

import { useState, useMemo } from 'react'
import { useOptionalDevToolsContext } from './DevToolsContext.js'
import { SessionTimeline } from './SessionTimeline.js'
import { TokenUsage } from './TokenUsage.js'
import { ToolCallInspector } from './ToolCallInspector.js'
import { MemoryViewer } from './MemoryViewer.js'
import { ContextStats } from './ContextStats.js'
import type { DevToolsPanelProps, DevToolsTab, TokenUsageData } from './types.js'

const tabs: { id: DevToolsTab; label: string; icon: string }[] = [
  { id: 'timeline', label: 'Timeline', icon: '📊' },
  { id: 'tokens', label: 'Tokens', icon: '🔢' },
  { id: 'tools', label: 'Tools', icon: '🔧' },
  { id: 'memory', label: 'Memory', icon: '💾' },
  { id: 'context', label: 'Context', icon: '📝' },
]

const styles = {
  container: {
    backgroundColor: '#111827',
    color: '#e5e7eb',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: '12px',
    display: 'flex',
    flexDirection: 'column',
    borderTop: '1px solid #374151',
  } as const,
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    borderBottom: '1px solid #374151',
    backgroundColor: '#1f2937',
  } as const,
  title: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontWeight: 600,
    fontSize: '13px',
  } as const,
  logo: {
    fontSize: '16px',
  } as const,
  controls: {
    display: 'flex',
    gap: '8px',
  } as const,
  button: {
    background: 'none',
    border: 'none',
    color: '#9ca3af',
    cursor: 'pointer',
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '12px',
  } as const,
  buttonHover: {
    backgroundColor: '#374151',
    color: '#e5e7eb',
  } as const,
  tabBar: {
    display: 'flex',
    borderBottom: '1px solid #374151',
    backgroundColor: '#1f2937',
  } as const,
  tab: {
    padding: '8px 16px',
    cursor: 'pointer',
    borderBottom: '2px solid transparent',
    color: '#9ca3af',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12px',
  } as const,
  tabActive: {
    color: '#e5e7eb',
    borderBottomColor: '#3b82f6',
  } as const,
  content: {
    flex: 1,
    overflow: 'hidden',
    display: 'flex',
  } as const,
  mainPanel: {
    flex: 1,
    overflow: 'auto',
  } as const,
  sidePanel: {
    width: '350px',
    borderLeft: '1px solid #374151',
    overflow: 'hidden',
  } as const,
  collapsed: {
    height: '40px',
    overflow: 'hidden',
  } as const,
  badge: {
    backgroundColor: '#3b82f6',
    color: 'white',
    fontSize: '10px',
    padding: '1px 6px',
    borderRadius: '10px',
    marginLeft: '4px',
  } as const,
}

/**
 * DevTools panel component
 */
export function DevToolsPanel({ config, className, style }: DevToolsPanelProps) {
  const devtools = useOptionalDevToolsContext()
  const [hoveredButton, setHoveredButton] = useState<string | null>(null)

  // Calculate token usage from events
  const tokenUsage: TokenUsageData = useMemo(() => {
    if (!devtools) {
      return { inputTokens: 0, outputTokens: 0, totalTokens: 0 }
    }

    const usage = { inputTokens: 0, outputTokens: 0, totalTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }

    for (const event of devtools.events) {
      if (event.type === 'token.usage') {
        const data = event.data as Record<string, number>
        usage.inputTokens += data['inputTokens'] || 0
        usage.outputTokens += data['outputTokens'] || 0
        usage.cacheReadTokens += data['cacheReadTokens'] || 0
        usage.cacheWriteTokens += data['cacheWriteTokens'] || 0
      }
    }

    usage.totalTokens = usage.inputTokens + usage.outputTokens

    return usage
  }, [devtools?.events])

  // If no context, show placeholder
  if (!devtools) {
    return (
      <div
        style={{
          ...styles.container,
          height: config?.panelHeight ?? 300,
          ...style,
        }}
        className={className}
      >
        <div style={styles.header}>
          <div style={styles.title}>
            <span style={styles.logo}>🔍</span>
            <span>AgentKit DevTools</span>
          </div>
        </div>
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#6b7280',
          }}
        >
          Wrap your app with DevToolsProvider to enable DevTools
        </div>
      </div>
    )
  }

  const { activeTab, setActiveTab, collapsed, toggleCollapsed, events, selectedToolCall, selectToolCall } = devtools

  const panelHeight = collapsed ? 40 : (config?.panelHeight ?? devtools.config.panelHeight)

  return (
    <div
      style={{
        ...styles.container,
        height: panelHeight,
        ...style,
      }}
      className={className}
    >
      <div style={styles.header}>
        <div style={styles.title}>
          <span style={styles.logo}>🔍</span>
          <span>AgentKit DevTools</span>
          {events.length > 0 && <span style={styles.badge}>{events.length}</span>}
        </div>
        <div style={styles.controls}>
          <button
            style={{
              ...styles.button,
              ...(hoveredButton === 'clear' ? styles.buttonHover : {}),
            }}
            onClick={() => devtools.clearEvents()}
            onMouseEnter={() => setHoveredButton('clear')}
            onMouseLeave={() => setHoveredButton(null)}
          >
            🗑️ Clear
          </button>
          <button
            style={{
              ...styles.button,
              ...(hoveredButton === 'export' ? styles.buttonHover : {}),
            }}
            onClick={() => {
              const json = devtools.exportEvents()
              const blob = new Blob([json], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `devtools-events-${Date.now()}.json`
              a.click()
              URL.revokeObjectURL(url)
            }}
            onMouseEnter={() => setHoveredButton('export')}
            onMouseLeave={() => setHoveredButton(null)}
          >
            📤 Export
          </button>
          <button
            style={{
              ...styles.button,
              ...(hoveredButton === 'toggle' ? styles.buttonHover : {}),
            }}
            onClick={toggleCollapsed}
            onMouseEnter={() => setHoveredButton('toggle')}
            onMouseLeave={() => setHoveredButton(null)}
          >
            {collapsed ? '▲' : '▼'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          <div style={styles.tabBar}>
            {tabs.map((tab) => (
              <div
                key={tab.id}
                style={{
                  ...styles.tab,
                  ...(activeTab === tab.id ? styles.tabActive : {}),
                }}
                onClick={() => setActiveTab(tab.id)}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </div>
            ))}
          </div>

          <div style={styles.content}>
            <div style={styles.mainPanel}>
              {activeTab === 'timeline' && (
                <SessionTimeline
                  session={devtools.session}
                  events={events}
                  onSelectToolCall={selectToolCall}
                />
              )}
              {activeTab === 'tokens' && (
                <TokenUsage usage={tokenUsage} metrics={devtools.metrics} detailed />
              )}
              {activeTab === 'tools' && (
                <ToolCallInspector toolCall={selectedToolCall} onClose={() => selectToolCall(null)} />
              )}
              {activeTab === 'memory' && (
                <MemoryViewer
                  items={devtools.memoryItems}
                  checkpoints={devtools.checkpoints}
                  onRestoreCheckpoint={devtools.restoreCheckpoint}
                />
              )}
              {activeTab === 'context' && <ContextStats stats={devtools.contextStats} />}
            </div>

            {activeTab === 'timeline' && selectedToolCall && (
              <div style={styles.sidePanel}>
                <ToolCallInspector toolCall={selectedToolCall} onClose={() => selectToolCall(null)} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

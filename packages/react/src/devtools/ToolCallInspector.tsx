'use client'

import { useState } from 'react'
import type { ToolCallInspectorProps } from './types.js'

/**
 * Format duration
 */
function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(2)}s`
}

/**
 * Format JSON for display
 */
function formatJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

const styles = {
  container: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: '12px',
    color: '#e5e7eb',
    height: '100%',
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
  } as const,
  header: {
    padding: '12px',
    borderBottom: '1px solid #374151',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  } as const,
  title: {
    fontWeight: 600,
    fontSize: '13px',
  } as const,
  closeButton: {
    background: 'none',
    border: 'none',
    color: '#9ca3af',
    cursor: 'pointer',
    padding: '4px 8px',
    fontSize: '14px',
  } as const,
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '12px',
  } as const,
  empty: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: '#6b7280',
  } as const,
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '8px',
    marginBottom: '16px',
  } as const,
  infoItem: {
    backgroundColor: '#1f2937',
    borderRadius: '6px',
    padding: '8px 12px',
  } as const,
  infoLabel: {
    color: '#9ca3af',
    fontSize: '10px',
    textTransform: 'uppercase',
    marginBottom: '2px',
  } as const,
  infoValue: {
    fontWeight: 500,
  } as const,
  statusSuccess: {
    color: '#22c55e',
  } as const,
  statusError: {
    color: '#ef4444',
  } as const,
  statusPending: {
    color: '#3b82f6',
  } as const,
  section: {
    marginBottom: '16px',
  } as const,
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
    cursor: 'pointer',
  } as const,
  sectionTitle: {
    fontWeight: 600,
    fontSize: '12px',
  } as const,
  sectionToggle: {
    color: '#9ca3af',
    fontSize: '10px',
  } as const,
  codeBlock: {
    backgroundColor: '#1f2937',
    borderRadius: '6px',
    padding: '12px',
    overflow: 'auto',
    maxHeight: '200px',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
    fontSize: '11px',
    lineHeight: 1.5,
  } as const,
  errorBlock: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: '6px',
    padding: '12px',
    color: '#ef4444',
  } as const,
}

/**
 * Tool call inspector component
 */
export function ToolCallInspector({ toolCall, onClose }: ToolCallInspectorProps) {
  const [inputExpanded, setInputExpanded] = useState(true)
  const [outputExpanded, setOutputExpanded] = useState(true)

  if (!toolCall) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <span style={styles.title}>Tool Call Inspector</span>
        </div>
        <div style={styles.empty}>Select a tool call from the timeline to inspect</div>
      </div>
    )
  }

  const statusStyle =
    toolCall.status === 'success'
      ? styles.statusSuccess
      : toolCall.status === 'error'
      ? styles.statusError
      : styles.statusPending

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.title}>{toolCall.name}</span>
        {onClose && (
          <button style={styles.closeButton} onClick={onClose}>
            ✕
          </button>
        )}
      </div>

      <div style={styles.content}>
        <div style={styles.infoGrid}>
          <div style={styles.infoItem}>
            <div style={styles.infoLabel as React.CSSProperties}>Status</div>
            <div style={{ ...styles.infoValue, ...statusStyle }}>{toolCall.status}</div>
          </div>
          <div style={styles.infoItem}>
            <div style={styles.infoLabel as React.CSSProperties}>Duration</div>
            <div style={styles.infoValue}>
              {toolCall.duration ? formatDuration(toolCall.duration) : 'N/A'}
            </div>
          </div>
          <div style={styles.infoItem}>
            <div style={styles.infoLabel as React.CSSProperties}>Start Time</div>
            <div style={styles.infoValue}>{toolCall.startTime.toLocaleTimeString()}</div>
          </div>
          <div style={styles.infoItem}>
            <div style={styles.infoLabel as React.CSSProperties}>Trace ID</div>
            <div style={{ ...styles.infoValue, fontSize: '10px' }}>
              {toolCall.traceId.slice(0, 16)}...
            </div>
          </div>
        </div>

        <div style={styles.section}>
          <div style={styles.sectionHeader} onClick={() => setInputExpanded(!inputExpanded)}>
            <span style={styles.sectionTitle}>Input</span>
            <span style={styles.sectionToggle}>{inputExpanded ? '▼' : '▶'}</span>
          </div>
          {inputExpanded && (
            <pre style={styles.codeBlock as React.CSSProperties}>{formatJson(toolCall.input)}</pre>
          )}
        </div>

        {toolCall.output !== undefined && (
          <div style={styles.section}>
            <div style={styles.sectionHeader} onClick={() => setOutputExpanded(!outputExpanded)}>
              <span style={styles.sectionTitle}>Output</span>
              <span style={styles.sectionToggle}>{outputExpanded ? '▼' : '▶'}</span>
            </div>
            {outputExpanded && (
              <pre style={styles.codeBlock as React.CSSProperties}>{formatJson(toolCall.output)}</pre>
            )}
          </div>
        )}

        {toolCall.error && (
          <div style={styles.section}>
            <div style={styles.sectionTitle}>Error</div>
            <div style={styles.errorBlock}>{toolCall.error}</div>
          </div>
        )}
      </div>
    </div>
  )
}

'use client'

import { useMemo } from 'react'
import type { SessionTimelineProps, ToolCallData, TurnData } from './types.js'
import type { ObservabilityEvent } from '@agentkit/core'

/**
 * Format duration in human-readable format
 */
function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`
  return `${(ms / 60000).toFixed(1)}m`
}

/**
 * Format timestamp
 */
function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

/**
 * Get event icon based on type
 */
function getEventIcon(type: string): string {
  switch (type) {
    case 'session.start':
      return '🚀'
    case 'session.end':
      return '🏁'
    case 'turn.start':
      return '💬'
    case 'turn.end':
      return '✅'
    case 'tool.start':
      return '🔧'
    case 'tool.end':
      return '✔️'
    case 'tool.error':
      return '❌'
    case 'token.usage':
      return '📊'
    case 'context.prune':
      return '✂️'
    case 'context.summarize':
      return '📝'
    case 'memory.checkpoint':
      return '💾'
    case 'memory.restore':
      return '📂'
    case 'error':
      return '⚠️'
    default:
      return '📌'
  }
}

/**
 * Get status color
 */
function getStatusColor(status: string): string {
  switch (status) {
    case 'success':
    case 'completed':
      return '#22c55e'
    case 'error':
      return '#ef4444'
    case 'pending':
    case 'active':
      return '#3b82f6'
    default:
      return '#6b7280'
  }
}

/**
 * Timeline event row styles
 */
const styles = {
  container: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: '12px',
    color: '#e5e7eb',
    height: '100%',
    overflow: 'auto',
  } as const,
  header: {
    padding: '8px 12px',
    borderBottom: '1px solid #374151',
    fontWeight: 600,
    fontSize: '13px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  } as const,
  eventList: {
    padding: '4px 0',
  } as const,
  eventRow: {
    display: 'flex',
    alignItems: 'flex-start',
    padding: '4px 12px',
    cursor: 'pointer',
    borderLeft: '2px solid transparent',
  } as const,
  eventRowHover: {
    backgroundColor: '#1f2937',
  } as const,
  eventIcon: {
    marginRight: '8px',
    fontSize: '14px',
  } as const,
  eventTime: {
    color: '#9ca3af',
    marginRight: '12px',
    minWidth: '70px',
  } as const,
  eventType: {
    fontWeight: 500,
    marginRight: '8px',
    minWidth: '120px',
  } as const,
  eventDetails: {
    color: '#9ca3af',
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  } as const,
  eventDuration: {
    color: '#6b7280',
    marginLeft: '8px',
    minWidth: '60px',
    textAlign: 'right',
  } as const,
  empty: {
    padding: '24px',
    textAlign: 'center',
    color: '#6b7280',
  } as const,
}

/**
 * Parse event data for display
 */
function getEventDetails(event: ObservabilityEvent): string {
  const data = event.data as Record<string, unknown>

  switch (event.type) {
    case 'tool.start':
    case 'tool.end':
    case 'tool.error':
      return `${data['name'] || 'unknown tool'}`
    case 'token.usage':
      return `in: ${data['inputTokens'] || 0}, out: ${data['outputTokens'] || 0}`
    case 'context.prune':
      return `removed ${data['removedMessages'] || 0} messages`
    case 'context.summarize':
      return `summarized ${data['summarizedMessages'] || 0} messages`
    case 'error':
      return `${data['message'] || 'Unknown error'}`
    default:
      return ''
  }
}

/**
 * Convert event to tool call data
 */
function eventToToolCall(event: ObservabilityEvent): ToolCallData | null {
  if (!event.type.startsWith('tool.')) return null

  const data = event.data as Record<string, unknown>
  return {
    id: event.id,
    traceId: event.traceId,
    name: (data['name'] as string) || 'unknown',
    input: data['input'],
    output: data['output'],
    error: data['error'] as string | undefined,
    startTime: event.timestamp,
    endTime: event.type === 'tool.end' || event.type === 'tool.error' ? event.timestamp : undefined,
    duration: data['duration'] as number | undefined,
    status: event.type === 'tool.end' ? 'success' : event.type === 'tool.error' ? 'error' : 'pending',
  }
}

/**
 * Session timeline component
 */
export function SessionTimeline({ session, events, onSelectToolCall }: SessionTimelineProps) {
  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
  }, [events])

  const handleEventClick = (event: ObservabilityEvent) => {
    if (onSelectToolCall) {
      const toolCall = eventToToolCall(event)
      if (toolCall) {
        onSelectToolCall(toolCall)
      }
    }
  }

  if (events.length === 0) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <span>Session Timeline</span>
        </div>
        <div style={styles.empty as React.CSSProperties}>
          No events yet. Start an agent run to see the timeline.
        </div>
      </div>
    )
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span>Session Timeline</span>
        <span style={{ color: '#6b7280' }}>{events.length} events</span>
      </div>
      <div style={styles.eventList}>
        {sortedEvents.map((event) => (
          <div
            key={event.id}
            style={{
              ...styles.eventRow,
              borderLeftColor: event.type.startsWith('tool.')
                ? getStatusColor(event.type === 'tool.end' ? 'success' : event.type === 'tool.error' ? 'error' : 'pending')
                : 'transparent',
            }}
            onClick={() => handleEventClick(event)}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#1f2937'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent'
            }}
          >
            <span style={styles.eventIcon}>{getEventIcon(event.type)}</span>
            <span style={styles.eventTime}>{formatTime(event.timestamp)}</span>
            <span style={styles.eventType}>{event.type}</span>
            <span style={styles.eventDetails as React.CSSProperties}>{getEventDetails(event)}</span>
            {(event.data as Record<string, unknown>)['duration'] != null && (
              <span style={styles.eventDuration as React.CSSProperties}>
                {formatDuration((event.data as Record<string, unknown>)['duration'] as number)}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

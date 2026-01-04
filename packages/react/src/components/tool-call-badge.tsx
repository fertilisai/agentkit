import type { ReactNode } from 'react'

/**
 * Status of a tool call
 */
export type ToolCallStatus = 'pending' | 'running' | 'success' | 'error'

/**
 * Props for ToolCallBadge component
 */
export interface ToolCallBadgeProps {
  /**
   * Tool name
   */
  name: string

  /**
   * Tool call status
   */
  status?: ToolCallStatus | undefined

  /**
   * Tool input (for display)
   */
  input?: unknown | undefined

  /**
   * Tool output (for display)
   */
  output?: unknown | undefined

  /**
   * Error message if failed
   */
  error?: string | undefined

  /**
   * Duration in milliseconds
   */
  duration?: number | undefined

  /**
   * Custom className
   */
  className?: string | undefined

  /**
   * Whether to show details
   */
  showDetails?: boolean | undefined

  /**
   * Click handler
   */
  onClick?: () => void
}

/**
 * Status colors
 */
const statusColors: Record<ToolCallStatus, string> = {
  pending: '#9ca3af', // gray
  running: '#3b82f6', // blue
  success: '#22c55e', // green
  error: '#ef4444', // red
}

/**
 * Status icons (Unicode)
 */
const statusIcons: Record<ToolCallStatus, string> = {
  pending: '\u23F3', // hourglass
  running: '\u21BB', // cycle
  success: '\u2713', // checkmark
  error: '\u2717', // x mark
}

/**
 * Component for displaying tool call status
 *
 * @example
 * ```tsx
 * function ToolCalls({ toolCalls }) {
 *   return (
 *     <div>
 *       {toolCalls.map(tc => (
 *         <ToolCallBadge
 *           key={tc.id}
 *           name={tc.name}
 *           status={tc.result ? 'success' : 'running'}
 *           duration={tc.duration}
 *         />
 *       ))}
 *     </div>
 *   )
 * }
 * ```
 */
export function ToolCallBadge({
  name,
  status = 'pending',
  input,
  output,
  error,
  duration,
  className = '',
  showDetails = false,
  onClick,
}: ToolCallBadgeProps) {
  const color = statusColors[status]
  const icon = statusIcons[status]

  return (
    <div
      className={`tool-call-badge ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.375rem',
        padding: '0.25rem 0.5rem',
        borderRadius: '9999px',
        fontSize: '0.75rem',
        fontFamily: 'monospace',
        backgroundColor: `${color}20`,
        color,
        border: `1px solid ${color}40`,
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <span
        style={{
          animation: status === 'running' ? 'spin 1s linear infinite' : 'none',
        }}
      >
        {icon}
      </span>

      <span style={{ fontWeight: 500 }}>{name}</span>

      {duration !== undefined && (
        <span style={{ opacity: 0.7 }}>{duration}ms</span>
      )}

      {showDetails && (input !== undefined || output !== undefined || error) && (
        <div
          style={{
            marginTop: '0.25rem',
            fontSize: '0.625rem',
            maxWidth: '200px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {error ? (
            <span style={{ color: statusColors.error }}>{error}</span>
          ) : output !== undefined ? (
            <span>
              {typeof output === 'string'
                ? output.slice(0, 50)
                : JSON.stringify(output).slice(0, 50)}
              ...
            </span>
          ) : null}
        </div>
      )}
    </div>
  )
}

/**
 * List of tool call badges
 */
export function ToolCallList({
  toolCalls,
  className = '',
}: {
  toolCalls: Array<{
    id: string
    name: string
    input?: unknown
    output?: unknown
    error?: string
    duration?: number
  }>
  className?: string
}) {
  const getStatus = (tc: (typeof toolCalls)[0]): ToolCallStatus => {
    if (tc.error) return 'error'
    if (tc.output !== undefined) return 'success'
    if (tc.input !== undefined) return 'running'
    return 'pending'
  }

  return (
    <div
      className={`tool-call-list ${className}`}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.5rem',
      }}
    >
      {toolCalls.map((tc) => (
        <ToolCallBadge
          key={tc.id}
          name={tc.name}
          status={getStatus(tc)}
          input={tc.input}
          output={tc.output}
          error={tc.error}
          duration={tc.duration}
        />
      ))}
    </div>
  )
}

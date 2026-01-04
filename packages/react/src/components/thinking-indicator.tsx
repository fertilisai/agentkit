import type { ReactNode } from 'react'

/**
 * Props for ThinkingIndicator component
 */
export interface ThinkingIndicatorProps {
  /**
   * Thinking content to display
   */
  content?: string

  /**
   * Whether thinking is in progress
   */
  isThinking?: boolean

  /**
   * Custom className
   */
  className?: string

  /**
   * Whether to show the content (collapsed by default)
   */
  expanded?: boolean

  /**
   * Label text
   * @default 'Thinking...'
   */
  label?: string

  /**
   * Custom icon
   */
  icon?: ReactNode
}

/**
 * Component for displaying thinking/reasoning indicator
 *
 * @example
 * ```tsx
 * function Chat() {
 *   const { thinking, isStreaming } = useAgent()
 *
 *   return (
 *     <div>
 *       {thinking && (
 *         <ThinkingIndicator
 *           content={thinking}
 *           isThinking={isStreaming}
 *         />
 *       )}
 *     </div>
 *   )
 * }
 * ```
 */
export function ThinkingIndicator({
  content,
  isThinking = false,
  className = '',
  expanded = false,
  label = 'Thinking...',
  icon,
}: ThinkingIndicatorProps) {
  const defaultIcon = (
    <svg
      className={`w-4 h-4 ${isThinking ? 'animate-spin' : ''}`}
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  )

  return (
    <div
      className={`thinking-indicator ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        padding: '0.5rem',
        borderRadius: '0.375rem',
        backgroundColor: 'rgba(0, 0, 0, 0.05)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.875rem',
          color: 'rgba(0, 0, 0, 0.6)',
        }}
      >
        {icon ?? defaultIcon}
        <span>{isThinking ? label : 'Thought process'}</span>
      </div>

      {(expanded || content) && (
        <div
          style={{
            fontSize: '0.75rem',
            fontFamily: 'monospace',
            whiteSpace: 'pre-wrap',
            maxHeight: expanded ? 'none' : '100px',
            overflow: 'auto',
            opacity: 0.7,
          }}
        >
          {content}
          {isThinking && <span className="animate-pulse">{'\u2588'}</span>}
        </div>
      )}
    </div>
  )
}

/**
 * Collapsible thinking indicator
 */
export function CollapsibleThinking({
  content,
  isThinking = false,
  className = '',
  defaultExpanded = false,
}: ThinkingIndicatorProps & { defaultExpanded?: boolean }) {
  return (
    <details
      className={`thinking-collapsible ${className}`}
      open={defaultExpanded}
      style={{
        padding: '0.5rem',
        borderRadius: '0.375rem',
        backgroundColor: 'rgba(0, 0, 0, 0.05)',
      }}
    >
      <summary
        style={{
          cursor: 'pointer',
          fontSize: '0.875rem',
          color: 'rgba(0, 0, 0, 0.6)',
        }}
      >
        {isThinking ? 'Thinking...' : 'View thought process'}
      </summary>

      <div
        style={{
          marginTop: '0.5rem',
          fontSize: '0.75rem',
          fontFamily: 'monospace',
          whiteSpace: 'pre-wrap',
          opacity: 0.7,
        }}
      >
        {content}
        {isThinking && <span className="animate-pulse">{'\u2588'}</span>}
      </div>
    </details>
  )
}

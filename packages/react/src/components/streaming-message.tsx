import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { marked } from 'marked'
import DOMPurify from 'isomorphic-dompurify'

/**
 * Props for StreamingMessage component
 */
export interface StreamingMessageProps {
  /**
   * Content to display (may be partial during streaming)
   */
  content: string

  /**
   * Whether the message is currently streaming
   */
  isStreaming?: boolean

  /**
   * Custom className
   */
  className?: string

  /**
   * Render function for custom content rendering
   */
  renderContent?: (content: string) => ReactNode

  /**
   * Cursor character to show when streaming
   * @default '▊'
   */
  cursor?: string

  /**
   * Whether to show cursor when streaming
   * @default true
   */
  showCursor?: boolean
}

/**
 * Component for displaying streaming message content
 *
 * @example
 * ```tsx
 * function MessageList({ messages, streamingContent, isStreaming }) {
 *   return (
 *     <div>
 *       {messages.map(m => <StreamingMessage key={m.id} content={m.content} />)}
 *       {isStreaming && (
 *         <StreamingMessage content={streamingContent} isStreaming />
 *       )}
 *     </div>
 *   )
 * }
 * ```
 */
export function StreamingMessage({
  content,
  isStreaming = false,
  className = '',
  renderContent,
  cursor = '\u2588',
  showCursor = true,
}: StreamingMessageProps) {
  // Custom renderer
  if (renderContent) {
    return (
      <div className={className}>
        {renderContent(content)}
        {isStreaming && showCursor && (
          <span className="streaming-cursor animate-pulse">{cursor}</span>
        )}
      </div>
    )
  }

  // Default rendering with newlines
  const lines = content.split('\n')

  return (
    <div className={className}>
      {lines.map((line, index) => (
        <span key={index}>
          {line}
          {index < lines.length - 1 && <br />}
        </span>
      ))}
      {isStreaming && showCursor && (
        <span className="streaming-cursor animate-pulse">{cursor}</span>
      )}
    </div>
  )
}

/**
 * DOMPurify configuration for sanitizing markdown HTML.
 * Only allows safe HTML tags and attributes.
 */
const PURIFY_CONFIG = {
  ALLOWED_TAGS: [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'p', 'br', 'hr',
    'strong', 'em', 'b', 'i', 'code', 'pre',
    'ul', 'ol', 'li',
    'blockquote',
    'a', 'span', 'div',
  ],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
  ALLOW_DATA_ATTR: false,
  // Force links to open in new tab safely
  ADD_ATTR: ['target', 'rel'],
}

/**
 * Parse markdown to sanitized HTML.
 * Uses marked for parsing and DOMPurify for sanitization.
 *
 * @param content - Markdown content to parse
 * @returns Sanitized HTML string
 */
function parseMarkdownSafe(content: string): string {
  // Configure marked for streaming-friendly output
  const rawHtml = marked.parse(content, {
    gfm: true,
    breaks: true,
    async: false,
  }) as string

  // Sanitize HTML to prevent XSS
  return DOMPurify.sanitize(rawHtml, PURIFY_CONFIG)
}

/**
 * Secure markdown rendering for streaming content.
 * Uses marked for markdown parsing and DOMPurify for HTML sanitization
 * to prevent XSS attacks.
 *
 * @example
 * ```tsx
 * <StreamingMarkdown
 *   content="# Hello **World**"
 *   isStreaming={false}
 * />
 * ```
 */
export function StreamingMarkdown({
  content,
  isStreaming = false,
  className = '',
}: Omit<StreamingMessageProps, 'renderContent'>) {
  // Memoize parsing to avoid re-parsing on every render
  const sanitizedHtml = useMemo(() => {
    return parseMarkdownSafe(content)
  }, [content])

  return (
    <div className={className}>
      <div
        className="streaming-markdown-content"
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />
      {isStreaming && <span className="animate-pulse">{'\u2588'}</span>}
    </div>
  )
}

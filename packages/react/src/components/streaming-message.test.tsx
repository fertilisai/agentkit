import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StreamingMessage, StreamingMarkdown } from './streaming-message.js'

describe('StreamingMessage', () => {
  describe('default rendering', () => {
    it('should render content', () => {
      render(<StreamingMessage content="Hello world" />)
      expect(screen.getByText('Hello world')).toBeInTheDocument()
    })

    it('should render empty content', () => {
      const { container } = render(<StreamingMessage content="" />)
      expect(container.firstChild).toBeInTheDocument()
    })

    it('should apply custom className', () => {
      const { container } = render(
        <StreamingMessage content="Test" className="custom-class" />
      )
      expect(container.firstChild).toHaveClass('custom-class')
    })
  })

  describe('newline handling', () => {
    it('should render content with line breaks', () => {
      const { container } = render(
        <StreamingMessage content={'Line 1\nLine 2\nLine 3'} />
      )
      const breaks = container.querySelectorAll('br')
      expect(breaks).toHaveLength(2)
    })

    it('should render each line as a span', () => {
      render(<StreamingMessage content={'Line 1\nLine 2'} />)
      expect(screen.getByText('Line 1')).toBeInTheDocument()
      expect(screen.getByText('Line 2')).toBeInTheDocument()
    })
  })

  describe('cursor behavior', () => {
    it('should show cursor when streaming', () => {
      render(<StreamingMessage content="Streaming..." isStreaming={true} />)
      expect(screen.getByText('\u2588')).toBeInTheDocument()
    })

    it('should not show cursor when not streaming', () => {
      render(<StreamingMessage content="Done" isStreaming={false} />)
      expect(screen.queryByText('\u2588')).not.toBeInTheDocument()
    })

    it('should use custom cursor character', () => {
      render(
        <StreamingMessage content="Test" isStreaming={true} cursor="|" />
      )
      expect(screen.getByText('|')).toBeInTheDocument()
    })

    it('should hide cursor when showCursor is false', () => {
      render(
        <StreamingMessage
          content="Test"
          isStreaming={true}
          showCursor={false}
        />
      )
      expect(screen.queryByText('\u2588')).not.toBeInTheDocument()
    })

    it('should have animate-pulse class on cursor', () => {
      render(<StreamingMessage content="Test" isStreaming={true} />)
      const cursor = screen.getByText('\u2588')
      expect(cursor).toHaveClass('animate-pulse')
    })
  })

  describe('custom render function', () => {
    it('should use renderContent prop when provided', () => {
      const customRender = (content: string) => (
        <strong data-testid="custom">{content.toUpperCase()}</strong>
      )
      render(
        <StreamingMessage content="hello" renderContent={customRender} />
      )
      expect(screen.getByTestId('custom')).toHaveTextContent('HELLO')
    })

    it('should still show cursor with custom render when streaming', () => {
      const customRender = (content: string) => <span>{content}</span>
      render(
        <StreamingMessage
          content="test"
          renderContent={customRender}
          isStreaming={true}
        />
      )
      expect(screen.getByText('\u2588')).toBeInTheDocument()
    })
  })
})

describe('StreamingMarkdown', () => {
  describe('headers', () => {
    it('should render h1 headers', () => {
      render(<StreamingMarkdown content="# Main Title" />)
      const heading = screen.getByRole('heading', { level: 1 })
      expect(heading).toHaveTextContent('Main Title')
    })

    it('should render h2 headers', () => {
      render(<StreamingMarkdown content="## Section" />)
      const heading = screen.getByRole('heading', { level: 2 })
      expect(heading).toHaveTextContent('Section')
    })

    it('should render h3 headers', () => {
      render(<StreamingMarkdown content="### Subsection" />)
      const heading = screen.getByRole('heading', { level: 3 })
      expect(heading).toHaveTextContent('Subsection')
    })
  })

  describe('code blocks', () => {
    it('should render code blocks', () => {
      const { container } = render(
        <StreamingMarkdown content={'```javascript\nconst x = 1;\n```'} />
      )
      const codeBlock = container.querySelector('pre code')
      expect(codeBlock).toBeInTheDocument()
    })
  })

  describe('inline formatting', () => {
    it('should render bold text', () => {
      render(<StreamingMarkdown content="This is **bold** text" />)
      const bold = screen.getByText('bold')
      expect(bold.tagName).toBe('STRONG')
    })

    it('should render inline code', () => {
      render(<StreamingMarkdown content="Use `code` here" />)
      // Check that the HTML contains a code element
      const paragraph = screen.getByText(/Use/i).closest('p')
      expect(paragraph?.innerHTML).toContain('<code')
    })
  })

  describe('paragraphs', () => {
    it('should render paragraphs for text blocks', () => {
      const { container } = render(
        <StreamingMarkdown content={'Line 1\n\nLine 2'} />
      )
      const paragraphs = container.querySelectorAll('p')
      expect(paragraphs.length).toBe(2)
    })
  })

  describe('streaming cursor', () => {
    it('should show cursor when streaming', () => {
      render(<StreamingMarkdown content="Loading" isStreaming={true} />)
      expect(screen.getByText('\u2588')).toBeInTheDocument()
    })

    it('should not show cursor when not streaming', () => {
      render(<StreamingMarkdown content="Done" isStreaming={false} />)
      expect(screen.queryByText('\u2588')).not.toBeInTheDocument()
    })
  })

  describe('className', () => {
    it('should apply custom className', () => {
      const { container } = render(
        <StreamingMarkdown content="Test" className="my-class" />
      )
      expect(container.firstChild).toHaveClass('my-class')
    })
  })

  describe('XSS security', () => {
    it('should sanitize script tags', () => {
      const malicious = '<script>alert("XSS")</script>'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      expect(container.innerHTML).not.toContain('<script>')
      expect(container.innerHTML).not.toContain('alert')
    })

    it('should sanitize script tags in bold text', () => {
      const malicious = '**bold<script>alert("XSS")</script>**'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      expect(container.innerHTML).not.toContain('<script>')
      expect(container.innerHTML).not.toContain('alert')
    })

    it('should sanitize script tags in inline code', () => {
      const malicious = '`code<script>alert("XSS")</script>`'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      // Script tag should be escaped or removed, not executable
      expect(container.innerHTML).not.toContain('<script>')
      // Inside code tags, the script is properly escaped as text (safe)
      const codeElement = container.querySelector('code')
      expect(codeElement).toBeInTheDocument()
    })

    it('should sanitize onerror handlers', () => {
      const malicious = '<img src=x onerror="alert(\'XSS\')">'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      expect(container.innerHTML).not.toContain('onerror')
      expect(container.innerHTML).not.toContain('alert')
    })

    it('should sanitize onclick handlers', () => {
      const malicious = '<button onclick="alert(\'XSS\')">Click</button>'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      expect(container.innerHTML).not.toContain('onclick')
      expect(container.innerHTML).not.toContain('<button')
    })

    it('should sanitize javascript: URLs in links', () => {
      const malicious = '[Click me](javascript:alert("XSS"))'
      const { container } = render(<StreamingMarkdown content={malicious} />)
      const link = container.querySelector('a')

      // Link should either not exist or have safe href
      if (link) {
        const href = link.getAttribute('href')
        // href should be null/empty or not contain javascript:
        expect(href === null || !href.includes('javascript:')).toBe(true)
      }
    })

    it('should sanitize data attributes', () => {
      const malicious = '<div data-evil="payload">Content</div>'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      expect(container.innerHTML).not.toContain('data-evil')
    })

    it('should sanitize iframe tags', () => {
      const malicious = '<iframe src="https://evil.com"></iframe>'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      expect(container.innerHTML).not.toContain('<iframe')
    })

    it('should sanitize style attributes', () => {
      const malicious = '<div style="background: url(javascript:alert(1))">Text</div>'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      expect(container.innerHTML).not.toContain('style=')
    })

    it('should sanitize form elements', () => {
      const malicious = '<form action="https://evil.com"><input type="text"/></form>'
      const { container } = render(<StreamingMarkdown content={malicious} />)

      expect(container.innerHTML).not.toContain('<form')
      expect(container.innerHTML).not.toContain('<input')
    })

    it('should preserve safe markdown content', () => {
      const safe = '# Title\n\n**Bold** and *italic* text\n\n`code block`'
      const { container } = render(<StreamingMarkdown content={safe} />)

      expect(container.querySelector('h1')).toHaveTextContent('Title')
      expect(container.querySelector('strong')).toHaveTextContent('Bold')
      expect(container.querySelector('em')).toHaveTextContent('italic')
      expect(container.querySelector('code')).toHaveTextContent('code block')
    })
  })
})

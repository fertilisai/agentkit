import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ThinkingIndicator, CollapsibleThinking } from './thinking-indicator.js'

describe('ThinkingIndicator', () => {
  describe('basic rendering', () => {
    it('should render with default label when thinking', () => {
      render(<ThinkingIndicator isThinking={true} />)
      expect(screen.getByText('Thinking...')).toBeInTheDocument()
    })

    it('should render "Thought process" when not thinking', () => {
      render(<ThinkingIndicator isThinking={false} />)
      expect(screen.getByText('Thought process')).toBeInTheDocument()
    })

    it('should apply custom className', () => {
      const { container } = render(
        <ThinkingIndicator className="custom-class" />
      )
      expect(container.firstChild).toHaveClass('thinking-indicator')
      expect(container.firstChild).toHaveClass('custom-class')
    })
  })

  describe('content display', () => {
    it('should display content when provided', () => {
      render(<ThinkingIndicator content="I am thinking about this..." />)
      expect(
        screen.getByText('I am thinking about this...')
      ).toBeInTheDocument()
    })

    it('should show cursor after content when thinking', () => {
      render(
        <ThinkingIndicator content="Processing" isThinking={true} />
      )
      expect(screen.getByText('\u2588')).toBeInTheDocument()
    })

    it('should not show cursor when not thinking', () => {
      render(
        <ThinkingIndicator content="Done thinking" isThinking={false} />
      )
      expect(screen.queryByText('\u2588')).not.toBeInTheDocument()
    })
  })

  describe('custom label', () => {
    it('should use custom label when thinking', () => {
      render(<ThinkingIndicator isThinking={true} label="Processing..." />)
      expect(screen.getByText('Processing...')).toBeInTheDocument()
    })

    it('should ignore custom label when not thinking', () => {
      render(<ThinkingIndicator isThinking={false} label="Processing..." />)
      expect(screen.queryByText('Processing...')).not.toBeInTheDocument()
      expect(screen.getByText('Thought process')).toBeInTheDocument()
    })
  })

  describe('custom icon', () => {
    it('should use custom icon when provided', () => {
      const customIcon = <span data-testid="custom-icon">🧠</span>
      render(<ThinkingIndicator icon={customIcon} />)
      expect(screen.getByTestId('custom-icon')).toBeInTheDocument()
    })

    it('should show default icon when no custom icon', () => {
      const { container } = render(<ThinkingIndicator />)
      const svg = container.querySelector('svg')
      expect(svg).toBeInTheDocument()
    })
  })

  describe('spinner animation', () => {
    it('should have animate-spin class when thinking', () => {
      const { container } = render(<ThinkingIndicator isThinking={true} />)
      const svg = container.querySelector('svg')
      expect(svg).toHaveClass('animate-spin')
    })

    it('should not have animate-spin class when not thinking', () => {
      const { container } = render(<ThinkingIndicator isThinking={false} />)
      const svg = container.querySelector('svg')
      expect(svg).not.toHaveClass('animate-spin')
    })
  })

  describe('expanded state', () => {
    it('should show content when expanded', () => {
      render(<ThinkingIndicator expanded={true} content="Expanded content" />)
      expect(screen.getByText('Expanded content')).toBeInTheDocument()
    })

    it('should apply max-height style when not expanded', () => {
      const { container } = render(
        <ThinkingIndicator content="Some content" expanded={false} />
      )
      const contentDiv = container.querySelector('[style*="max-height"]')
      expect(contentDiv).toBeInTheDocument()
    })
  })
})

describe('CollapsibleThinking', () => {
  describe('basic rendering', () => {
    it('should render as a details element', () => {
      const { container } = render(<CollapsibleThinking content="Test" />)
      const details = container.querySelector('details')
      expect(details).toBeInTheDocument()
    })

    it('should have summary element', () => {
      render(<CollapsibleThinking content="Test" />)
      expect(screen.getByText('View thought process')).toBeInTheDocument()
    })

    it('should apply custom className', () => {
      const { container } = render(
        <CollapsibleThinking content="Test" className="my-class" />
      )
      const details = container.querySelector('details')
      expect(details).toHaveClass('thinking-collapsible')
      expect(details).toHaveClass('my-class')
    })
  })

  describe('collapsed/expanded state', () => {
    it('should be collapsed by default', () => {
      const { container } = render(<CollapsibleThinking content="Hidden" />)
      const details = container.querySelector('details')
      expect(details).not.toHaveAttribute('open')
    })

    it('should be expanded when defaultExpanded is true', () => {
      const { container } = render(
        <CollapsibleThinking content="Visible" defaultExpanded={true} />
      )
      const details = container.querySelector('details')
      expect(details).toHaveAttribute('open')
    })
  })

  describe('summary text', () => {
    it('should show "Thinking..." when isThinking', () => {
      render(<CollapsibleThinking isThinking={true} content="Test" />)
      expect(screen.getByText('Thinking...')).toBeInTheDocument()
    })

    it('should show "View thought process" when not thinking', () => {
      render(<CollapsibleThinking isThinking={false} content="Test" />)
      expect(screen.getByText('View thought process')).toBeInTheDocument()
    })
  })

  describe('content display', () => {
    it('should display content', () => {
      render(<CollapsibleThinking content="My thoughts" />)
      expect(screen.getByText('My thoughts')).toBeInTheDocument()
    })

    it('should show cursor when thinking', () => {
      render(<CollapsibleThinking content="Thinking" isThinking={true} />)
      expect(screen.getByText('\u2588')).toBeInTheDocument()
    })

    it('should not show cursor when not thinking', () => {
      render(<CollapsibleThinking content="Done" isThinking={false} />)
      expect(screen.queryByText('\u2588')).not.toBeInTheDocument()
    })
  })
})

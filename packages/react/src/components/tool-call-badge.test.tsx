import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ToolCallBadge, ToolCallList } from './tool-call-badge.js'

describe('ToolCallBadge', () => {
  describe('basic rendering', () => {
    it('should render tool name', () => {
      render(<ToolCallBadge name="read" />)
      expect(screen.getByText('read')).toBeInTheDocument()
    })

    it('should apply custom className', () => {
      const { container } = render(
        <ToolCallBadge name="test" className="custom-class" />
      )
      expect(container.firstChild).toHaveClass('tool-call-badge')
      expect(container.firstChild).toHaveClass('custom-class')
    })
  })

  describe('status display', () => {
    it('should show pending status icon by default', () => {
      render(<ToolCallBadge name="test" />)
      expect(screen.getByText('\u23F3')).toBeInTheDocument() // hourglass
    })

    it('should show running status icon', () => {
      render(<ToolCallBadge name="test" status="running" />)
      expect(screen.getByText('\u21BB')).toBeInTheDocument() // cycle
    })

    it('should show success status icon', () => {
      render(<ToolCallBadge name="test" status="success" />)
      expect(screen.getByText('\u2713')).toBeInTheDocument() // checkmark
    })

    it('should show error status icon', () => {
      render(<ToolCallBadge name="test" status="error" />)
      expect(screen.getByText('\u2717')).toBeInTheDocument() // x mark
    })
  })

  describe('duration display', () => {
    it('should show duration when provided', () => {
      render(<ToolCallBadge name="test" duration={150} />)
      expect(screen.getByText('150ms')).toBeInTheDocument()
    })

    it('should not show duration when not provided', () => {
      render(<ToolCallBadge name="test" />)
      expect(screen.queryByText(/ms$/)).not.toBeInTheDocument()
    })

    it('should show 0ms duration', () => {
      render(<ToolCallBadge name="test" duration={0} />)
      expect(screen.getByText('0ms')).toBeInTheDocument()
    })
  })

  describe('click handler', () => {
    it('should call onClick when clicked', () => {
      const onClick = vi.fn()
      render(<ToolCallBadge name="test" onClick={onClick} />)

      fireEvent.click(screen.getByText('test'))
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('should have button role when onClick is provided', () => {
      render(<ToolCallBadge name="test" onClick={() => {}} />)
      const badge = screen.getByRole('button')
      expect(badge).toBeInTheDocument()
    })

    it('should not have button role when onClick is not provided', () => {
      render(<ToolCallBadge name="test" />)
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('should have pointer cursor when onClick is provided', () => {
      const { container } = render(
        <ToolCallBadge name="test" onClick={() => {}} />
      )
      expect(container.firstChild).toHaveStyle({ cursor: 'pointer' })
    })
  })

  describe('showDetails', () => {
    it('should not show details by default', () => {
      render(
        <ToolCallBadge
          name="mytool"
          output={{ result: 'hidden-output' }}
        />
      )
      // Output should not be visible when showDetails is false
      expect(screen.queryByText(/hidden-output/)).not.toBeInTheDocument()
    })

    it('should show output when showDetails is true', () => {
      render(
        <ToolCallBadge
          name="test"
          output="file contents"
          showDetails={true}
        />
      )
      expect(screen.getByText(/file contents/)).toBeInTheDocument()
    })

    it('should show error when showDetails is true', () => {
      render(
        <ToolCallBadge
          name="test"
          error="File not found"
          showDetails={true}
        />
      )
      expect(screen.getByText('File not found')).toBeInTheDocument()
    })

    it('should truncate long output', () => {
      const longOutput = 'a'.repeat(100)
      render(
        <ToolCallBadge name="test" output={longOutput} showDetails={true} />
      )
      // Should show truncated version with ...
      expect(screen.getByText(/\.\.\.$/)).toBeInTheDocument()
    })

    it('should stringify object output', () => {
      render(
        <ToolCallBadge
          name="test"
          output={{ key: 'value' }}
          showDetails={true}
        />
      )
      expect(screen.getByText(/key/)).toBeInTheDocument()
    })
  })
})

describe('ToolCallList', () => {
  describe('basic rendering', () => {
    it('should render empty list', () => {
      const { container } = render(<ToolCallList toolCalls={[]} />)
      expect(container.firstChild).toHaveClass('tool-call-list')
    })

    it('should render multiple tool calls', () => {
      const toolCalls = [
        { id: '1', name: 'read' },
        { id: '2', name: 'write' },
        { id: '3', name: 'edit' },
      ]
      render(<ToolCallList toolCalls={toolCalls} />)

      expect(screen.getByText('read')).toBeInTheDocument()
      expect(screen.getByText('write')).toBeInTheDocument()
      expect(screen.getByText('edit')).toBeInTheDocument()
    })

    it('should apply custom className', () => {
      const { container } = render(
        <ToolCallList toolCalls={[]} className="my-list" />
      )
      expect(container.firstChild).toHaveClass('my-list')
    })
  })

  describe('status inference', () => {
    it('should infer pending status when no input/output/error', () => {
      const toolCalls = [{ id: '1', name: 'test' }]
      render(<ToolCallList toolCalls={toolCalls} />)
      expect(screen.getByText('\u23F3')).toBeInTheDocument() // hourglass
    })

    it('should infer running status when only input present', () => {
      const toolCalls = [{ id: '1', name: 'test', input: { path: 'test.txt' } }]
      render(<ToolCallList toolCalls={toolCalls} />)
      expect(screen.getByText('\u21BB')).toBeInTheDocument() // cycle
    })

    it('should infer success status when output present', () => {
      const toolCalls = [
        { id: '1', name: 'test', input: {}, output: 'result' },
      ]
      render(<ToolCallList toolCalls={toolCalls} />)
      expect(screen.getByText('\u2713')).toBeInTheDocument() // checkmark
    })

    it('should infer error status when error present', () => {
      const toolCalls = [{ id: '1', name: 'test', error: 'Failed' }]
      render(<ToolCallList toolCalls={toolCalls} />)
      expect(screen.getByText('\u2717')).toBeInTheDocument() // x mark
    })

    it('should prioritize error over output', () => {
      const toolCalls = [
        { id: '1', name: 'test', output: 'result', error: 'But failed' },
      ]
      render(<ToolCallList toolCalls={toolCalls} />)
      expect(screen.getByText('\u2717')).toBeInTheDocument() // x mark
    })
  })

  describe('duration display', () => {
    it('should pass duration to badges', () => {
      const toolCalls = [{ id: '1', name: 'test', duration: 250 }]
      render(<ToolCallList toolCalls={toolCalls} />)
      expect(screen.getByText('250ms')).toBeInTheDocument()
    })
  })
})

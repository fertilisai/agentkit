import { describe, it, expect, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { DevToolsProvider, useDevToolsContext, useOptionalDevToolsContext } from './DevToolsContext.js'
import type { ObservabilityEvent, MemoryItem, Checkpoint } from '@agentkit/core'

// Test component that uses DevTools context
function TestConsumer() {
  const devtools = useDevToolsContext()
  return (
    <div>
      <span data-testid="collapsed">{devtools.collapsed.toString()}</span>
      <span data-testid="activeTab">{devtools.activeTab}</span>
      <span data-testid="eventCount">{devtools.events.length}</span>
      <span data-testid="position">{devtools.position}</span>
      <button onClick={devtools.toggleCollapsed}>Toggle</button>
      <button onClick={() => devtools.setActiveTab('tokens')}>Set Tab</button>
      <button onClick={devtools.clearEvents}>Clear</button>
    </div>
  )
}

// Test component that uses optional context
function OptionalConsumer() {
  const devtools = useOptionalDevToolsContext()
  return <div data-testid="optional">{devtools ? 'has-context' : 'no-context'}</div>
}

describe('DevToolsContext', () => {
  describe('DevToolsProvider', () => {
    it('should render children', () => {
      render(
        <DevToolsProvider>
          <div data-testid="child">Child content</div>
        </DevToolsProvider>
      )
      expect(screen.getByTestId('child')).toHaveTextContent('Child content')
    })

    it('should provide default config values', () => {
      render(
        <DevToolsProvider>
          <TestConsumer />
        </DevToolsProvider>
      )
      expect(screen.getByTestId('collapsed')).toHaveTextContent('false')
      expect(screen.getByTestId('activeTab')).toHaveTextContent('timeline')
      expect(screen.getByTestId('position')).toHaveTextContent('bottom')
    })

    it('should accept custom config', () => {
      render(
        <DevToolsProvider config={{ collapsed: true, defaultTab: 'tokens', defaultPosition: 'right' }}>
          <TestConsumer />
        </DevToolsProvider>
      )
      expect(screen.getByTestId('collapsed')).toHaveTextContent('true')
      expect(screen.getByTestId('activeTab')).toHaveTextContent('tokens')
      expect(screen.getByTestId('position')).toHaveTextContent('right')
    })

    it('should not render provider when disabled', () => {
      render(
        <DevToolsProvider config={{ enabled: false }}>
          <OptionalConsumer />
        </DevToolsProvider>
      )
      expect(screen.getByTestId('optional')).toHaveTextContent('no-context')
    })
  })

  describe('useDevToolsContext', () => {
    it('should throw when used outside provider', () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

      expect(() => {
        render(<TestConsumer />)
      }).toThrow('useDevToolsContext must be used within a DevToolsProvider')

      consoleError.mockRestore()
    })
  })

  describe('useOptionalDevToolsContext', () => {
    it('should return null when used outside provider', () => {
      render(<OptionalConsumer />)
      expect(screen.getByTestId('optional')).toHaveTextContent('no-context')
    })

    it('should return context when inside provider', () => {
      render(
        <DevToolsProvider>
          <OptionalConsumer />
        </DevToolsProvider>
      )
      expect(screen.getByTestId('optional')).toHaveTextContent('has-context')
    })
  })

  describe('actions', () => {
    it('should toggle collapsed state', async () => {
      render(
        <DevToolsProvider>
          <TestConsumer />
        </DevToolsProvider>
      )

      expect(screen.getByTestId('collapsed')).toHaveTextContent('false')

      await act(async () => {
        screen.getByText('Toggle').click()
      })

      expect(screen.getByTestId('collapsed')).toHaveTextContent('true')
    })

    it('should set active tab', async () => {
      render(
        <DevToolsProvider>
          <TestConsumer />
        </DevToolsProvider>
      )

      expect(screen.getByTestId('activeTab')).toHaveTextContent('timeline')

      await act(async () => {
        screen.getByText('Set Tab').click()
      })

      expect(screen.getByTestId('activeTab')).toHaveTextContent('tokens')
    })

    it('should add and clear events', async () => {
      function EventTestConsumer() {
        const devtools = useDevToolsContext()
        const addEvent = () => {
          devtools._addEvent({
            id: '1',
            traceId: 'trace-1',
            spanId: 'span-1',
            type: 'tool.start',
            timestamp: new Date(),
            data: { toolName: 'test' }
          } as ObservabilityEvent)
        }
        return (
          <div>
            <span data-testid="eventCount">{devtools.events.length}</span>
            <button onClick={addEvent}>Add Event</button>
            <button onClick={devtools.clearEvents}>Clear</button>
          </div>
        )
      }

      render(
        <DevToolsProvider>
          <EventTestConsumer />
        </DevToolsProvider>
      )

      expect(screen.getByTestId('eventCount')).toHaveTextContent('0')

      await act(async () => {
        screen.getByText('Add Event').click()
      })

      expect(screen.getByTestId('eventCount')).toHaveTextContent('1')

      await act(async () => {
        screen.getByText('Clear').click()
      })

      expect(screen.getByTestId('eventCount')).toHaveTextContent('0')
    })

    it('should export events as JSON', () => {
      function ExportTestConsumer() {
        const devtools = useDevToolsContext()
        return <span data-testid="export">{devtools.exportEvents()}</span>
      }

      render(
        <DevToolsProvider>
          <ExportTestConsumer />
        </DevToolsProvider>
      )

      expect(screen.getByTestId('export')).toHaveTextContent('[]')
    })

    it('should call onRestoreCheckpoint callback', async () => {
      const onRestoreCheckpoint = vi.fn().mockResolvedValue(undefined)

      function RestoreTestConsumer() {
        const devtools = useDevToolsContext()
        return (
          <button onClick={() => devtools.restoreCheckpoint('cp-1')}>
            Restore
          </button>
        )
      }

      render(
        <DevToolsProvider config={{ onRestoreCheckpoint }}>
          <RestoreTestConsumer />
        </DevToolsProvider>
      )

      await act(async () => {
        screen.getByText('Restore').click()
      })

      expect(onRestoreCheckpoint).toHaveBeenCalledWith('cp-1')
    })

    it('should update memory items', async () => {
      function MemoryTestConsumer() {
        const devtools = useDevToolsContext()
        const updateMemory = () => {
          devtools._updateMemory([
            { id: '1', type: 'fact', content: 'test', createdAt: Date.now() }
          ] as MemoryItem[])
        }
        return (
          <div>
            <span data-testid="memoryCount">{devtools.memoryItems.length}</span>
            <button onClick={updateMemory}>Update Memory</button>
          </div>
        )
      }

      render(
        <DevToolsProvider>
          <MemoryTestConsumer />
        </DevToolsProvider>
      )

      expect(screen.getByTestId('memoryCount')).toHaveTextContent('0')

      await act(async () => {
        screen.getByText('Update Memory').click()
      })

      expect(screen.getByTestId('memoryCount')).toHaveTextContent('1')
    })

    it('should update checkpoints', async () => {
      function CheckpointTestConsumer() {
        const devtools = useDevToolsContext()
        const updateCheckpoints = () => {
          devtools._updateCheckpoints([
            { id: 'cp-1', sessionId: 's-1', messages: [], memory: [], createdAt: Date.now() }
          ] as Checkpoint[])
        }
        return (
          <div>
            <span data-testid="checkpointCount">{devtools.checkpoints.length}</span>
            <button onClick={updateCheckpoints}>Update Checkpoints</button>
          </div>
        )
      }

      render(
        <DevToolsProvider>
          <CheckpointTestConsumer />
        </DevToolsProvider>
      )

      expect(screen.getByTestId('checkpointCount')).toHaveTextContent('0')

      await act(async () => {
        screen.getByText('Update Checkpoints').click()
      })

      expect(screen.getByTestId('checkpointCount')).toHaveTextContent('1')
    })
  })

  describe('maxEvents config', () => {
    it('should respect maxEvents limit', async () => {
      function MaxEventsTestConsumer() {
        const devtools = useDevToolsContext()
        const addManyEvents = () => {
          for (let i = 0; i < 15; i++) {
            devtools._addEvent({
              id: `event-${i}`,
              traceId: 'trace-1',
              spanId: `span-${i}`,
              type: 'tool.start',
              timestamp: new Date(),
              data: { toolName: `test-${i}` }
            } as ObservabilityEvent)
          }
        }
        return (
          <div>
            <span data-testid="eventCount">{devtools.events.length}</span>
            <button onClick={addManyEvents}>Add Many</button>
          </div>
        )
      }

      render(
        <DevToolsProvider config={{ maxEvents: 10 }}>
          <MaxEventsTestConsumer />
        </DevToolsProvider>
      )

      await act(async () => {
        screen.getByText('Add Many').click()
      })

      // Should be capped at 10
      expect(screen.getByTestId('eventCount')).toHaveTextContent('10')
    })
  })
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, waitFor } from '@testing-library/react'
import { AgentProvider } from '../provider/agent-provider.js'
import { useAgent } from '../hooks/use-agent.js'
import { useAgentContext } from '../provider/agent-context.js'
import { useSkill } from '../hooks/use-skill.js'
import type { AgentProviderConfig } from '../provider/types.js'

// Mock the core module
vi.mock('@agentkit/core', async () => {
  const actual = await vi.importActual('@agentkit/core')
  return {
    ...actual,
    discoverDefaultSkills: vi.fn(),
  }
})

// Helper to create mock skill registry
const createMockSkillRegistry = () => ({
  has: () => false,
  get: () => undefined,
  list: () => [],
  register: vi.fn(),
  load: vi.fn().mockResolvedValue(undefined),
})

// Test component that uses multiple hooks together
function MultiHookConsumer() {
  const context = useAgentContext()
  const { messages, isLoading, error } = useAgent()
  const { skill: testSkill } = useSkill('test-skill')

  return (
    <div>
      <span data-testid="has-adapter">{context.adapter ? 'yes' : 'no'}</span>
      <span data-testid="project-root">{context.projectRoot}</span>
      <span data-testid="message-count">{messages.length}</span>
      <span data-testid="is-loading">{isLoading.toString()}</span>
      <span data-testid="has-error">{error ? 'yes' : 'no'}</span>
      <span data-testid="skill-loaded">{testSkill ? 'yes' : 'no'}</span>
    </div>
  )
}

// Test component that uses useAgent with send
function AgentSendConsumer({ onSend }: { onSend?: () => void }) {
  const { messages, send, isLoading } = useAgent()

  const handleSend = async () => {
    onSend?.()
    await send('Hello')
  }

  return (
    <div>
      <span data-testid="message-count">{messages.length}</span>
      <span data-testid="is-loading">{isLoading.toString()}</span>
      <button onClick={handleSend}>Send</button>
    </div>
  )
}

// Test component for context values
function ContextValueConsumer() {
  const context = useAgentContext()

  return (
    <div>
      <span data-testid="has-adapter">{context.adapter ? 'yes' : 'no'}</span>
      <span data-testid="project-root">{context.projectRoot}</span>
      <span data-testid="is-discovering">{context.isDiscoveringSkills.toString()}</span>
      <span data-testid="has-discovery-error">{context.skillDiscoveryError ? 'yes' : 'no'}</span>
      <span data-testid="has-skill-registry">{context.skillRegistry ? 'yes' : 'no'}</span>
    </div>
  )
}

describe('Integration: AgentProvider + Hooks', () => {
  const mockAdapter = {
    generateText: vi.fn().mockResolvedValue({ text: 'response', usage: { input: 10, output: 5 } }),
    streamText: vi.fn(),
  }

  const mockConfig: AgentProviderConfig = {
    adapter: mockAdapter,
    projectRoot: '/test/project',
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    // Reset the mock to return a valid skill registry
    const { discoverDefaultSkills } = await import('@agentkit/core')
    vi.mocked(discoverDefaultSkills).mockResolvedValue(createMockSkillRegistry())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('AgentProvider + useAgentContext', () => {
    it('should provide adapter to context', async () => {
      render(
        <AgentProvider config={mockConfig}>
          <ContextValueConsumer />
        </AgentProvider>
      )

      expect(screen.getByTestId('has-adapter')).toHaveTextContent('yes')
    })

    it('should provide projectRoot to context', async () => {
      render(
        <AgentProvider config={mockConfig}>
          <ContextValueConsumer />
        </AgentProvider>
      )

      expect(screen.getByTestId('project-root')).toHaveTextContent('/test/project')
    })

    it('should track skill discovery state', async () => {
      render(
        <AgentProvider config={mockConfig}>
          <ContextValueConsumer />
        </AgentProvider>
      )

      // After discovery completes, should be false and have registry
      await waitFor(() => {
        expect(screen.getByTestId('is-discovering')).toHaveTextContent('false')
        expect(screen.getByTestId('has-skill-registry')).toHaveTextContent('yes')
      })
    })
  })

  describe('AgentProvider + useAgent', () => {
    it('should initialize with empty messages', async () => {
      render(
        <AgentProvider config={mockConfig}>
          <AgentSendConsumer />
        </AgentProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('is-discovering')).toBeUndefined
      }).catch(() => {
        // Context consumer not present, that's ok
      })

      expect(screen.getByTestId('message-count')).toHaveTextContent('0')
      expect(screen.getByTestId('is-loading')).toHaveTextContent('false')
    })

    it('should handle send action callback', async () => {
      const onSend = vi.fn()

      render(
        <AgentProvider config={mockConfig}>
          <AgentSendConsumer onSend={onSend} />
        </AgentProvider>
      )

      await act(async () => {
        screen.getByText('Send').click()
      })

      expect(onSend).toHaveBeenCalled()
    })
  })

  describe('Multi-hook scenarios', () => {
    it('should support multiple hooks in same component', async () => {
      render(
        <AgentProvider config={mockConfig}>
          <MultiHookConsumer />
        </AgentProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('has-adapter')).toHaveTextContent('yes')
      })

      expect(screen.getByTestId('project-root')).toHaveTextContent('/test/project')
      expect(screen.getByTestId('message-count')).toHaveTextContent('0')
      expect(screen.getByTestId('is-loading')).toHaveTextContent('false')
      expect(screen.getByTestId('has-error')).toHaveTextContent('no')
    })

    it('should handle useSkill returning undefined for unknown skill', async () => {
      render(
        <AgentProvider config={mockConfig}>
          <MultiHookConsumer />
        </AgentProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('skill-loaded')).toHaveTextContent('no')
      })
    })
  })

  describe('Multiple consumers', () => {
    it('should share state between multiple useAgent consumers', async () => {
      function Consumer1() {
        const { messages } = useAgent()
        return <span data-testid="consumer1-count">{messages.length}</span>
      }

      function Consumer2() {
        const { messages } = useAgent()
        return <span data-testid="consumer2-count">{messages.length}</span>
      }

      render(
        <AgentProvider config={mockConfig}>
          <Consumer1 />
          <Consumer2 />
        </AgentProvider>
      )

      expect(screen.getByTestId('consumer1-count')).toHaveTextContent('0')
      expect(screen.getByTestId('consumer2-count')).toHaveTextContent('0')
    })

    it('should share context between nested components', async () => {
      function Parent() {
        const context = useAgentContext()
        return (
          <div>
            <span data-testid="parent-root">{context.projectRoot}</span>
            <Child />
          </div>
        )
      }

      function Child() {
        const context = useAgentContext()
        return <span data-testid="child-root">{context.projectRoot}</span>
      }

      render(
        <AgentProvider config={mockConfig}>
          <Parent />
        </AgentProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('parent-root')).toHaveTextContent('/test/project')
        expect(screen.getByTestId('child-root')).toHaveTextContent('/test/project')
      })
    })
  })

  describe('Configuration options', () => {
    it('should respect discoverSkills=false', async () => {
      const { discoverDefaultSkills } = await import('@agentkit/core')

      render(
        <AgentProvider config={{ ...mockConfig, discoverSkills: false }}>
          <ContextValueConsumer />
        </AgentProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('is-discovering')).toHaveTextContent('false')
      })

      // discoverDefaultSkills should not have been called for this render
      // Note: It might have been called by previous tests, so we check the call count
      const callCount = vi.mocked(discoverDefaultSkills).mock.calls.length

      // Re-render without discovery
      const { unmount } = render(
        <AgentProvider config={{ ...mockConfig, discoverSkills: false }}>
          <ContextValueConsumer />
        </AgentProvider>
      )

      // Call count should not have increased
      expect(vi.mocked(discoverDefaultSkills).mock.calls.length).toBe(callCount)

      unmount()
    })

    it('should call onSkillDiscoveryError on failure', async () => {
      const onError = vi.fn()
      const { discoverDefaultSkills } = await import('@agentkit/core')
      vi.mocked(discoverDefaultSkills).mockRejectedValueOnce(new Error('Discovery failed'))

      render(
        <AgentProvider config={{ ...mockConfig, onSkillDiscoveryError: onError }}>
          <ContextValueConsumer />
        </AgentProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('has-discovery-error')).toHaveTextContent('yes')
      })

      expect(onError).toHaveBeenCalledWith(expect.any(Error))
    })
  })
})

describe('Error Boundary Behavior', () => {
  // Test that errors in hooks don't crash the entire app
  it('should handle missing provider gracefully with error', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    function BadConsumer() {
      const context = useAgentContext()
      return <div>{context.projectRoot}</div>
    }

    expect(() => {
      render(<BadConsumer />)
    }).toThrow('useAgentContext must be used within an AgentProvider')

    consoleError.mockRestore()
  })
})

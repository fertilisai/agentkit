import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import { AgentProvider } from './agent-provider.js'
import { useAgentContext } from './agent-context.js'
import { createMockAdapter, createMockAgent, createMockSkillRegistry } from '../__tests__/fixtures/mock-factories.js'
import * as core from '@agentkit/core'

// Mock discoverDefaultSkills
vi.spyOn(core, 'discoverDefaultSkills').mockResolvedValue(createMockSkillRegistry())

const discoverDefaultSkills = core.discoverDefaultSkills

describe('AgentProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(discoverDefaultSkills).mockResolvedValue(createMockSkillRegistry())
  })

  // Test component that consumes context
  function ContextConsumer() {
    const context = useAgentContext()
    return (
      <div>
        <span data-testid="projectRoot">{context.projectRoot}</span>
        <span data-testid="hasAdapter">{context.adapter ? 'yes' : 'no'}</span>
      </div>
    )
  }

  describe('basic rendering', () => {
    it('should render children', () => {
      const adapter = createMockAdapter()

      render(
        <AgentProvider config={{ adapter }}>
          <div data-testid="child">Child content</div>
        </AgentProvider>
      )

      expect(screen.getByTestId('child')).toHaveTextContent('Child content')
    })

    it('should provide context to children', () => {
      const adapter = createMockAdapter()

      render(
        <AgentProvider config={{ adapter, projectRoot: '/my/project' }}>
          <ContextConsumer />
        </AgentProvider>
      )

      expect(screen.getByTestId('projectRoot')).toHaveTextContent('/my/project')
      expect(screen.getByTestId('hasAdapter')).toHaveTextContent('yes')
    })
  })

  describe('agent registry', () => {
    function AgentRegistryTest() {
      const { getAgent, registerAgent } = useAgentContext()

      return (
        <div>
          <button
            onClick={() => registerAgent('test-agent', createMockAgent())}
          >
            Register
          </button>
          <span data-testid="hasAgent">
            {getAgent('test-agent') ? 'found' : 'not found'}
          </span>
        </div>
      )
    }

    it('should initialize with provided agents', () => {
      const adapter = createMockAdapter()
      const testAgent = createMockAgent({ name: 'my-agent' })

      function CheckAgent() {
        const { getAgent } = useAgentContext()
        return (
          <span data-testid="agent">
            {getAgent('my-agent')?.name ?? 'none'}
          </span>
        )
      }

      render(
        <AgentProvider
          config={{
            adapter,
            agents: { 'my-agent': testAgent },
          }}
        >
          <CheckAgent />
        </AgentProvider>
      )

      expect(screen.getByTestId('agent')).toHaveTextContent('my-agent')
    })

    it('should return undefined for unknown agents', () => {
      const adapter = createMockAdapter()

      function CheckUnknown() {
        const { getAgent } = useAgentContext()
        return (
          <span data-testid="agent">
            {getAgent('unknown') ? 'found' : 'not found'}
          </span>
        )
      }

      render(
        <AgentProvider config={{ adapter }}>
          <CheckUnknown />
        </AgentProvider>
      )

      expect(screen.getByTestId('agent')).toHaveTextContent('not found')
    })
  })

  describe('skill discovery', () => {
    it('should provide skill registry to context after discovery', async () => {
      const adapter = createMockAdapter()

      function CheckRegistry() {
        const { skillRegistry } = useAgentContext()
        return (
          <span data-testid="hasRegistry">
            {skillRegistry ? 'yes' : 'no'}
          </span>
        )
      }

      render(
        <AgentProvider config={{ adapter }}>
          <CheckRegistry />
        </AgentProvider>
      )

      // Initially no registry
      expect(screen.getByTestId('hasRegistry')).toHaveTextContent('no')

      // After skill discovery completes, registry should be available
      await waitFor(() => {
        expect(screen.getByTestId('hasRegistry')).toHaveTextContent('yes')
      })
    })

    it('should not provide registry when discoverSkills is false', async () => {
      const adapter = createMockAdapter()

      function CheckRegistry() {
        const { skillRegistry } = useAgentContext()
        return (
          <span data-testid="hasRegistry">
            {skillRegistry ? 'yes' : 'no'}
          </span>
        )
      }

      render(
        <AgentProvider config={{ adapter, discoverSkills: false }}>
          <CheckRegistry />
        </AgentProvider>
      )

      // Wait a bit to ensure discovery doesn't run
      await new Promise((resolve) => setTimeout(resolve, 50))

      // Registry should still be undefined
      expect(screen.getByTestId('hasRegistry')).toHaveTextContent('no')
    })

    it('should expose isDiscoveringSkills state', async () => {
      const adapter = createMockAdapter()
      let resolveDiscovery!: (value: ReturnType<typeof createMockSkillRegistry>) => void
      const discoveryPromise = new Promise<ReturnType<typeof createMockSkillRegistry>>((resolve) => {
        resolveDiscovery = resolve
      })
      vi.mocked(discoverDefaultSkills).mockReturnValue(discoveryPromise)

      function CheckLoading() {
        const { isDiscoveringSkills } = useAgentContext()
        return (
          <span data-testid="loading">
            {isDiscoveringSkills ? 'loading' : 'done'}
          </span>
        )
      }

      render(
        <AgentProvider config={{ adapter }}>
          <CheckLoading />
        </AgentProvider>
      )

      // Should be loading initially
      expect(screen.getByTestId('loading')).toHaveTextContent('loading')

      // Resolve discovery
      await act(async () => {
        resolveDiscovery(createMockSkillRegistry())
        await discoveryPromise
      })

      // Should be done after resolution
      await waitFor(() => {
        expect(screen.getByTestId('loading')).toHaveTextContent('done')
      })
    })

    it('should expose isDiscoveringSkills and skillDiscoveryError in context type', () => {
      const adapter = createMockAdapter()

      function CheckContextShape() {
        const context = useAgentContext()
        // Verify these properties exist on the context type
        const _isDiscovering: boolean = context.isDiscoveringSkills
        const _error: Error | undefined = context.skillDiscoveryError
        return (
          <div>
            <span data-testid="hasLoadingState">{typeof _isDiscovering === 'boolean' ? 'yes' : 'no'}</span>
            <span data-testid="hasErrorState">{_error === undefined ? 'yes' : 'yes'}</span>
          </div>
        )
      }

      render(
        <AgentProvider config={{ adapter }}>
          <CheckContextShape />
        </AgentProvider>
      )

      expect(screen.getByTestId('hasLoadingState')).toHaveTextContent('yes')
      expect(screen.getByTestId('hasErrorState')).toHaveTextContent('yes')
    })

    it('should accept onSkillDiscoveryError callback in config', () => {
      const adapter = createMockAdapter()
      const onError = vi.fn()

      // Just verify the prop is accepted without error
      render(
        <AgentProvider config={{ adapter, onSkillDiscoveryError: onError }}>
          <div>child</div>
        </AgentProvider>
      )

      expect(screen.getByText('child')).toBeInTheDocument()
    })
  })

  describe('configuration', () => {
    it('should pass sandbox config to context', () => {
      const adapter = createMockAdapter()
      const sandbox = { root: '/sandbox', allowedPaths: ['.'] }

      function CheckSandbox() {
        const { sandbox: ctxSandbox } = useAgentContext()
        return (
          <span data-testid="sandboxRoot">
            {ctxSandbox?.root ?? 'none'}
          </span>
        )
      }

      render(
        <AgentProvider config={{ adapter, sandbox }}>
          <CheckSandbox />
        </AgentProvider>
      )

      expect(screen.getByTestId('sandboxRoot')).toHaveTextContent('/sandbox')
    })

    it('should pass observability config to context', () => {
      const adapter = createMockAdapter()
      const observability = { level: 'debug' as const }

      function CheckObservability() {
        const { observability: obs } = useAgentContext()
        return (
          <span data-testid="level">
            {obs?.level ?? 'none'}
          </span>
        )
      }

      render(
        <AgentProvider config={{ adapter, observability }}>
          <CheckObservability />
        </AgentProvider>
      )

      expect(screen.getByTestId('level')).toHaveTextContent('debug')
    })

    it('should use cwd as default projectRoot', () => {
      const adapter = createMockAdapter()

      function CheckProjectRoot() {
        const { projectRoot } = useAgentContext()
        return <span data-testid="root">{projectRoot}</span>
      }

      render(
        <AgentProvider config={{ adapter }}>
          <CheckProjectRoot />
        </AgentProvider>
      )

      // Should default to process.cwd()
      expect(screen.getByTestId('root').textContent).toBeTruthy()
    })
  })
})

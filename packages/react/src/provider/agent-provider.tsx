import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import type { Agent, SkillRegistry } from '@agentkit/core'
import { discoverDefaultSkills } from '@agentkit/core'
import { AgentContext } from './agent-context.js'
import type { AgentProviderProps, AgentContextValue } from './types.js'

/**
 * Provider component that supplies agent configuration to child components
 *
 * @example
 * ```tsx
 * import { AgentProvider } from '@agentkit/react'
 * import { createMockAdapter } from '@agentkit/core'
 *
 * function App() {
 *   return (
 *     <AgentProvider
 *       config={{
 *         adapter: createMockAdapter(['Hello!']),
 *         projectRoot: '.',
 *       }}
 *     >
 *       <MyAgentChat />
 *     </AgentProvider>
 *   )
 * }
 * ```
 */
export function AgentProvider({ config, children }: AgentProviderProps) {
  const [agents, setAgents] = useState<Map<string, Agent>>(
    () => new Map(Object.entries(config.agents ?? {}))
  )
  const [skillRegistry, setSkillRegistry] = useState<SkillRegistry | undefined>()
  const [skillDiscoveryError, setSkillDiscoveryError] = useState<Error | undefined>()
  const [isDiscoveringSkills, setIsDiscoveringSkills] = useState(false)

  // Discover skills on mount
  useEffect(() => {
    // Track if this effect instance is still active (handles strict mode and re-renders)
    let isActive = true

    if (config.discoverSkills !== false) {
      setIsDiscoveringSkills(true)
      setSkillDiscoveryError(undefined)

      discoverDefaultSkills(config.projectRoot)
        .then((registry) => {
          if (isActive) {
            setSkillRegistry(registry)
            setIsDiscoveringSkills(false)
          }
        })
        .catch((err) => {
          if (isActive) {
            const error = err instanceof Error ? err : new Error(String(err))
            setSkillDiscoveryError(error)
            setIsDiscoveringSkills(false)
            config.onSkillDiscoveryError?.(error)
          }
        })
    }

    return () => {
      isActive = false
    }
  }, [config.projectRoot, config.discoverSkills, config.onSkillDiscoveryError])

  // Get agent by name
  const getAgent = useCallback(
    (name: string): Agent | undefined => {
      return agents.get(name)
    },
    [agents]
  )

  // Register a new agent
  const registerAgent = useCallback((name: string, agent: Agent): void => {
    setAgents((prev) => {
      const next = new Map(prev)
      next.set(name, agent)
      return next
    })
  }, [])

  // Build context value
  const contextValue = useMemo<AgentContextValue>(
    () => ({
      adapter: config.adapter,
      projectRoot: config.projectRoot ?? process.cwd(),
      sandbox: config.sandbox,
      observability: config.observability,
      getAgent,
      registerAgent,
      skillRegistry,
      skillDiscoveryError,
      isDiscoveringSkills,
    }),
    [
      config.adapter,
      config.projectRoot,
      config.sandbox,
      config.observability,
      getAgent,
      registerAgent,
      skillRegistry,
      skillDiscoveryError,
      isDiscoveringSkills,
    ]
  )

  return (
    <AgentContext.Provider value={contextValue}>
      {children}
    </AgentContext.Provider>
  )
}

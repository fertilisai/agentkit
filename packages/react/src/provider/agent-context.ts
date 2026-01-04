import { createContext, useContext } from 'react'
import type { AgentContextValue } from './types.js'

/**
 * React context for agent configuration
 */
export const AgentContext = createContext<AgentContextValue | null>(null)

/**
 * Hook to access the agent context
 * Throws if used outside AgentProvider
 */
export function useAgentContext(): AgentContextValue {
  const context = useContext(AgentContext)

  if (!context) {
    throw new Error(
      'useAgentContext must be used within an AgentProvider. ' +
        'Wrap your application with <AgentProvider config={...}>.'
    )
  }

  return context
}

/**
 * Hook to optionally access agent context
 * Returns null if used outside AgentProvider
 */
export function useOptionalAgentContext(): AgentContextValue | null {
  return useContext(AgentContext)
}

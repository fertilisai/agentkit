import type { ReactNode } from 'react'
import { AgentContext } from '../../provider/agent-context.js'
import type { AgentContextValue } from '../../provider/types.js'
import { createMockAdapter, createMockSkillRegistry } from './mock-factories.js'

/**
 * Create a mock context value for testing
 */
export function createMockContextValue(
  overrides: Partial<AgentContextValue> = {}
): AgentContextValue {
  const agents = new Map()

  return {
    adapter: createMockAdapter(),
    projectRoot: '/test/project',
    sandbox: undefined,
    observability: undefined,
    getAgent: (name: string) => agents.get(name),
    registerAgent: (name: string, agent) => agents.set(name, agent),
    skillRegistry: createMockSkillRegistry(),
    ...overrides,
  }
}

/**
 * Wrapper component for testing hooks that need AgentContext
 */
export function createTestWrapper(
  contextValue?: Partial<AgentContextValue>
): ({ children }: { children: ReactNode }) => ReactNode {
  const value = createMockContextValue(contextValue)

  return function TestWrapper({ children }: { children: ReactNode }) {
    return (
      <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
    )
  }
}

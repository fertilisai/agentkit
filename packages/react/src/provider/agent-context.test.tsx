import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { AgentContext, useAgentContext, useOptionalAgentContext } from './agent-context.js'
import { createMockContextValue } from '../__tests__/fixtures/test-wrapper.js'
import type { ReactNode } from 'react'

describe('AgentContext', () => {
  describe('useAgentContext', () => {
    it('should return context value when inside provider', () => {
      const contextValue = createMockContextValue({
        projectRoot: '/test/path',
      })

      const wrapper = ({ children }: { children: ReactNode }) => (
        <AgentContext.Provider value={contextValue}>
          {children}
        </AgentContext.Provider>
      )

      const { result } = renderHook(() => useAgentContext(), { wrapper })

      expect(result.current.projectRoot).toBe('/test/path')
      expect(result.current.adapter).toBeDefined()
    })

    it('should throw error when used outside provider', () => {
      // Suppress console.error for this test
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      expect(() => {
        renderHook(() => useAgentContext())
      }).toThrow('useAgentContext must be used within an AgentProvider')

      consoleSpy.mockRestore()
    })

    it('should include helpful error message', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      try {
        renderHook(() => useAgentContext())
      } catch (error) {
        expect((error as Error).message).toContain('AgentProvider')
        expect((error as Error).message).toContain('Wrap your application')
      }

      consoleSpy.mockRestore()
    })
  })

  describe('useOptionalAgentContext', () => {
    it('should return context value when inside provider', () => {
      const contextValue = createMockContextValue({
        projectRoot: '/optional/path',
      })

      const wrapper = ({ children }: { children: ReactNode }) => (
        <AgentContext.Provider value={contextValue}>
          {children}
        </AgentContext.Provider>
      )

      const { result } = renderHook(() => useOptionalAgentContext(), { wrapper })

      expect(result.current).not.toBeNull()
      expect(result.current?.projectRoot).toBe('/optional/path')
    })

    it('should return null when outside provider', () => {
      const { result } = renderHook(() => useOptionalAgentContext())

      expect(result.current).toBeNull()
    })

    it('should not throw when outside provider', () => {
      expect(() => {
        renderHook(() => useOptionalAgentContext())
      }).not.toThrow()
    })
  })

  describe('context value structure', () => {
    it('should provide getAgent function', () => {
      const contextValue = createMockContextValue()

      const wrapper = ({ children }: { children: ReactNode }) => (
        <AgentContext.Provider value={contextValue}>
          {children}
        </AgentContext.Provider>
      )

      const { result } = renderHook(() => useAgentContext(), { wrapper })

      expect(typeof result.current.getAgent).toBe('function')
    })

    it('should provide registerAgent function', () => {
      const contextValue = createMockContextValue()

      const wrapper = ({ children }: { children: ReactNode }) => (
        <AgentContext.Provider value={contextValue}>
          {children}
        </AgentContext.Provider>
      )

      const { result } = renderHook(() => useAgentContext(), { wrapper })

      expect(typeof result.current.registerAgent).toBe('function')
    })

    it('should provide adapter', () => {
      const contextValue = createMockContextValue()

      const wrapper = ({ children }: { children: ReactNode }) => (
        <AgentContext.Provider value={contextValue}>
          {children}
        </AgentContext.Provider>
      )

      const { result } = renderHook(() => useAgentContext(), { wrapper })

      expect(result.current.adapter).toBeDefined()
    })
  })
})

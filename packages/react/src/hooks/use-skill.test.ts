import { describe, it, expect, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useSkill, useSkills } from './use-skill.js'
import { createTestWrapper } from '../__tests__/fixtures/test-wrapper.js'
import { createMockSkill } from '../__tests__/fixtures/mock-factories.js'
import type { Skill, SkillRegistry } from '@agentkit/core'

// Mock @agentkit/core loadSkill function
vi.mock('@agentkit/core', async (importOriginal) => {
  const original = await importOriginal<typeof import('@agentkit/core')>()
  return {
    ...original,
    loadSkill: vi.fn(),
  }
})

import { loadSkill } from '@agentkit/core'

describe('useSkill', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('initial state', () => {
    it('should have default initial values', () => {
      const { result } = renderHook(() => useSkill('test-skill'), {
        wrapper: createTestWrapper(),
      })

      expect(result.current.skill).toBeUndefined()
      expect(result.current.isLoaded).toBe(false)
      expect(result.current.isLoading).toBe(false)
      expect(result.current.error).toBeUndefined()
    })
  })

  describe('load', () => {
    it('should load a skill successfully', async () => {
      const mockSkill = createMockSkill({ name: 'test-skill' })
      vi.mocked(loadSkill).mockResolvedValue(mockSkill)

      const { result } = renderHook(() => useSkill('test-skill'), {
        wrapper: createTestWrapper(),
      })

      await act(async () => {
        await result.current.load()
      })

      expect(result.current.skill).toEqual(mockSkill)
      expect(result.current.isLoaded).toBe(true)
      expect(result.current.isLoading).toBe(false)
      expect(result.current.error).toBeUndefined()
    })

    it('should set error when skill not found', async () => {
      vi.mocked(loadSkill).mockResolvedValue(null)

      const { result } = renderHook(() => useSkill('missing-skill'), {
        wrapper: createTestWrapper(),
      })

      await act(async () => {
        await result.current.load()
      })

      expect(result.current.skill).toBeUndefined()
      expect(result.current.isLoaded).toBe(false)
      expect(result.current.error?.message).toBe('Skill not found: missing-skill')
    })

    it('should handle load errors', async () => {
      vi.mocked(loadSkill).mockRejectedValue(new Error('Failed to load'))

      const { result } = renderHook(() => useSkill('error-skill'), {
        wrapper: createTestWrapper(),
      })

      await act(async () => {
        await result.current.load()
      })

      expect(result.current.error?.message).toBe('Failed to load')
      expect(result.current.isLoading).toBe(false)
    })

    it('should not reload if already loaded', async () => {
      const mockSkill = createMockSkill()
      vi.mocked(loadSkill).mockResolvedValue(mockSkill)

      const { result } = renderHook(() => useSkill('test-skill'), {
        wrapper: createTestWrapper(),
      })

      // Load first time
      await act(async () => {
        await result.current.load()
      })

      // Try to load again
      await act(async () => {
        await result.current.load()
      })

      // Should only have been called once
      expect(loadSkill).toHaveBeenCalledTimes(1)
    })

    it('should not load if already loading', async () => {
      let resolveLoad: (skill: Skill) => void
      vi.mocked(loadSkill).mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveLoad = resolve
          })
      )

      const { result } = renderHook(() => useSkill('test-skill'), {
        wrapper: createTestWrapper(),
      })

      // Start first load
      act(() => {
        void result.current.load()
      })

      // Try second load while first is in progress
      act(() => {
        void result.current.load()
      })

      // Should only have been called once
      expect(loadSkill).toHaveBeenCalledTimes(1)

      // Cleanup: resolve the promise
      await act(async () => {
        resolveLoad!(createMockSkill())
      })
    })
  })

  describe('autoLoad', () => {
    it('should auto-load when autoLoad is true', async () => {
      const mockSkill = createMockSkill()
      vi.mocked(loadSkill).mockResolvedValue(mockSkill)

      const { result } = renderHook(
        () => useSkill('auto-skill', { autoLoad: true }),
        { wrapper: createTestWrapper() }
      )

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true)
      })

      expect(loadSkill).toHaveBeenCalledWith(
        'auto-skill',
        expect.anything(),
        { level: 'instructions' }
      )
    })

    it('should not auto-load when autoLoad is false', async () => {
      const { result } = renderHook(
        () => useSkill('no-auto-skill', { autoLoad: false }),
        { wrapper: createTestWrapper() }
      )

      // Wait a bit to ensure no auto-load
      await new Promise((resolve) => setTimeout(resolve, 50))

      expect(loadSkill).not.toHaveBeenCalled()
      expect(result.current.isLoaded).toBe(false)
    })
  })

  describe('getInstructions', () => {
    it('should return instructions when skill is loaded', async () => {
      const mockSkill = createMockSkill({ instructions: '# My Skill\n\nDo this...' })
      vi.mocked(loadSkill).mockResolvedValue(mockSkill)

      const { result } = renderHook(() => useSkill('test-skill'), {
        wrapper: createTestWrapper(),
      })

      await act(async () => {
        await result.current.load()
      })

      expect(result.current.getInstructions()).toBe('# My Skill\n\nDo this...')
    })

    it('should return undefined when skill not loaded', () => {
      const { result } = renderHook(() => useSkill('test-skill'), {
        wrapper: createTestWrapper(),
      })

      expect(result.current.getInstructions()).toBeUndefined()
    })
  })

  describe('context requirement', () => {
    it('should throw when used outside AgentProvider', () => {
      // Suppress console.error for this test
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      expect(() => {
        renderHook(() => useSkill('test-skill'))
      }).toThrow('useAgentContext must be used within an AgentProvider')

      consoleSpy.mockRestore()
    })
  })
})

describe('useSkills', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('initial state', () => {
    it('should have empty initial values', () => {
      const { result } = renderHook(
        () => useSkills(['skill1', 'skill2']),
        { wrapper: createTestWrapper() }
      )

      expect(result.current.skills.size).toBe(0)
      expect(result.current.isLoading).toBe(false)
      expect(result.current.errors.size).toBe(0)
    })
  })

  describe('loadAll', () => {
    it('should load multiple skills', async () => {
      const skill1 = createMockSkill({ name: 'skill1' })
      const skill2 = createMockSkill({ name: 'skill2' })

      vi.mocked(loadSkill)
        .mockResolvedValueOnce(skill1)
        .mockResolvedValueOnce(skill2)

      const { result } = renderHook(
        () => useSkills(['skill1', 'skill2']),
        { wrapper: createTestWrapper() }
      )

      await act(async () => {
        await result.current.loadAll()
      })

      expect(result.current.skills.size).toBe(2)
      expect(result.current.skills.get('skill1')).toEqual(skill1)
      expect(result.current.skills.get('skill2')).toEqual(skill2)
    })

    it('should handle partial failures', async () => {
      const skill1 = createMockSkill({ name: 'skill1' })

      vi.mocked(loadSkill)
        .mockResolvedValueOnce(skill1)
        .mockRejectedValueOnce(new Error('Failed to load skill2'))

      const { result } = renderHook(
        () => useSkills(['skill1', 'skill2']),
        { wrapper: createTestWrapper() }
      )

      await act(async () => {
        await result.current.loadAll()
      })

      expect(result.current.skills.size).toBe(1)
      expect(result.current.skills.get('skill1')).toEqual(skill1)
      expect(result.current.errors.size).toBe(1)
      expect(result.current.errors.get('skill2')?.message).toBe('Failed to load skill2')
    })

    it('should handle skill not found', async () => {
      vi.mocked(loadSkill).mockResolvedValue(null)

      const { result } = renderHook(
        () => useSkills(['missing-skill']),
        { wrapper: createTestWrapper() }
      )

      await act(async () => {
        await result.current.loadAll()
      })

      expect(result.current.skills.size).toBe(0)
      expect(result.current.errors.size).toBe(1)
      expect(result.current.errors.get('missing-skill')?.message).toBe(
        'Skill not found: missing-skill'
      )
    })

    it('should not load if already loading', async () => {
      let resolveLoad: () => void
      vi.mocked(loadSkill).mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveLoad = () => resolve(createMockSkill())
          })
      )

      const { result } = renderHook(
        () => useSkills(['skill1']),
        { wrapper: createTestWrapper() }
      )

      // Start first load
      act(() => {
        void result.current.loadAll()
      })

      // Try second load
      act(() => {
        void result.current.loadAll()
      })

      // Should only call once per skill
      expect(loadSkill).toHaveBeenCalledTimes(1)

      // Cleanup
      await act(async () => {
        resolveLoad!()
      })
    })
  })

  describe('autoLoad', () => {
    it('should auto-load when autoLoad is true', async () => {
      const skill1 = createMockSkill({ name: 'skill1' })
      vi.mocked(loadSkill).mockResolvedValue(skill1)

      const { result } = renderHook(
        () => useSkills(['skill1'], { autoLoad: true }),
        { wrapper: createTestWrapper() }
      )

      await waitFor(() => {
        expect(result.current.skills.size).toBe(1)
      })
    })
  })
})

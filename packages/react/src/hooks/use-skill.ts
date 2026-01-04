import { useState, useCallback, useEffect } from 'react'
import type { Skill } from '@agentkit/core'
import { loadSkill } from '@agentkit/core'
import { useAgentContext } from '../provider/agent-context.js'
import type { UseSkillOptions, UseSkillReturn } from './types.js'

/**
 * Hook for loading and using skills
 *
 * @example
 * ```tsx
 * function PDFProcessor() {
 *   const { skill, isLoaded, load } = useSkill('pdf-processor')
 *
 *   useEffect(() => {
 *     if (!isLoaded) load()
 *   }, [])
 *
 *   if (!isLoaded) return <Loading />
 *
 *   return <div>Using: {skill.metadata.name}</div>
 * }
 * ```
 */
export function useSkill(
  skillName: string,
  options: UseSkillOptions = {}
): UseSkillReturn {
  const { autoLoad = false } = options
  const context = useAgentContext()

  const [skill, setSkill] = useState<Skill | undefined>()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<Error | undefined>()

  /**
   * Load the skill
   */
  const load = useCallback(async (): Promise<void> => {
    if (isLoading || skill) return

    setIsLoading(true)
    setError(undefined)

    try {
      const loaded = await loadSkill(skillName, context.skillRegistry, {
        level: 'instructions',
      })

      if (loaded) {
        setSkill(loaded)
      } else {
        throw new Error(`Skill not found: ${skillName}`)
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      setError(error)
    } finally {
      setIsLoading(false)
    }
  }, [skillName, context.skillRegistry, isLoading, skill])

  /**
   * Get skill instructions
   */
  const getInstructions = useCallback((): string | undefined => {
    return skill?.instructions
  }, [skill])

  // Auto-load on mount if requested
  useEffect(() => {
    if (autoLoad && !skill && !isLoading) {
      void load()
    }
  }, [autoLoad, skill, isLoading, load])

  return {
    skill,
    isLoaded: !!skill,
    isLoading,
    error,
    load,
    getInstructions,
  }
}

/**
 * Hook for loading multiple skills
 */
export function useSkills(
  skillNames: string[],
  options: UseSkillOptions = {}
): {
  skills: Map<string, Skill>
  isLoading: boolean
  errors: Map<string, Error>
  loadAll: () => Promise<void>
} {
  const { autoLoad = false } = options
  const context = useAgentContext()

  const [skills, setSkills] = useState<Map<string, Skill>>(new Map())
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<Map<string, Error>>(new Map())

  const loadAll = useCallback(async (): Promise<void> => {
    if (isLoading) return

    setIsLoading(true)
    const newSkills = new Map<string, Skill>()
    const newErrors = new Map<string, Error>()

    await Promise.all(
      skillNames.map(async (name) => {
        try {
          const loaded = await loadSkill(name, context.skillRegistry, {
            level: 'instructions',
          })
          if (loaded) {
            newSkills.set(name, loaded)
          } else {
            newErrors.set(name, new Error(`Skill not found: ${name}`))
          }
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err))
          newErrors.set(name, error)
        }
      })
    )

    setSkills(newSkills)
    setErrors(newErrors)
    setIsLoading(false)
  }, [skillNames, context.skillRegistry, isLoading])

  // Auto-load on mount
  useEffect(() => {
    if (autoLoad && skills.size === 0 && !isLoading) {
      void loadAll()
    }
  }, [autoLoad, skills.size, isLoading, loadAll])

  return {
    skills,
    isLoading,
    errors,
    loadAll,
  }
}

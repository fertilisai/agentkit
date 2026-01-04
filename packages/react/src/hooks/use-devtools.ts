'use client'

import { useCallback, useEffect } from 'react'
import { useOptionalDevToolsContext } from '../devtools/DevToolsContext.js'
import type { ObservabilityEvent, MemoryItem, Checkpoint } from '@agentkit/core'
import type { ContextStatsData, DevToolsState } from '../devtools/types.js'

/**
 * Options for useDevTools hook
 */
export interface UseDevToolsOptions {
  /**
   * Whether to automatically subscribe to events
   * @default true
   */
  autoSubscribe?: boolean
}

/**
 * Return type for useDevTools hook
 */
export interface UseDevToolsReturn {
  /**
   * Whether DevTools is available
   */
  isAvailable: boolean

  /**
   * Whether DevTools is enabled
   */
  isEnabled: boolean

  /**
   * Add an event to DevTools
   */
  addEvent: (event: ObservabilityEvent) => void

  /**
   * Update memory items
   */
  updateMemory: (items: MemoryItem[]) => void

  /**
   * Update checkpoints
   */
  updateCheckpoints: (checkpoints: Checkpoint[]) => void

  /**
   * Update context stats
   */
  updateContextStats: (stats: ContextStatsData) => void

  /**
   * Update metrics
   */
  updateMetrics: (metrics: DevToolsState['metrics']) => void

  /**
   * Clear all events
   */
  clearEvents: () => void

  /**
   * Export events as JSON
   */
  exportEvents: () => string
}

/**
 * Hook to interact with DevTools from anywhere in the app
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const { addEvent, isAvailable } = useDevTools()
 *
 *   const handleAction = () => {
 *     if (isAvailable) {
 *       addEvent({
 *         id: crypto.randomUUID(),
 *         traceId: 'trace-1',
 *         spanId: 'span-1',
 *         type: 'tool.start',
 *         timestamp: new Date(),
 *         data: { name: 'myTool' }
 *       })
 *     }
 *   }
 *
 *   return <button onClick={handleAction}>Do Action</button>
 * }
 * ```
 */
export function useDevTools(options: UseDevToolsOptions = {}): UseDevToolsReturn {
  const devtools = useOptionalDevToolsContext()
  const isAvailable = devtools !== null
  const isEnabled = isAvailable && devtools.config.enabled

  const addEvent = useCallback(
    (event: ObservabilityEvent) => {
      devtools?._addEvent(event)
    },
    [devtools]
  )

  const updateMemory = useCallback(
    (items: MemoryItem[]) => {
      devtools?._updateMemory(items)
    },
    [devtools]
  )

  const updateCheckpoints = useCallback(
    (checkpoints: Checkpoint[]) => {
      devtools?._updateCheckpoints(checkpoints)
    },
    [devtools]
  )

  const updateContextStats = useCallback(
    (stats: ContextStatsData) => {
      devtools?._updateContextStats(stats)
    },
    [devtools]
  )

  const updateMetrics = useCallback(
    (metrics: DevToolsState['metrics']) => {
      devtools?._updateMetrics(metrics)
    },
    [devtools]
  )

  const clearEvents = useCallback(() => {
    devtools?.clearEvents()
  }, [devtools])

  const exportEvents = useCallback(() => {
    return devtools?.exportEvents() ?? '[]'
  }, [devtools])

  return {
    isAvailable,
    isEnabled,
    addEvent,
    updateMemory,
    updateCheckpoints,
    updateContextStats,
    updateMetrics,
    clearEvents,
    exportEvents,
  }
}

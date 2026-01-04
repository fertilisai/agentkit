'use client'

import { createContext, useContext, useReducer, useCallback, useMemo, type ReactNode } from 'react'
import type {
  DevToolsConfig,
  DevToolsContextValue,
  DevToolsState,
  DevToolsTab,
  DevToolsPosition,
  ToolCallData,
  ResolvedDevToolsConfig,
} from './types.js'
import type { ObservabilityEvent, MemoryItem, Checkpoint } from '@agentkit/core'

/**
 * Default DevTools configuration
 */
const defaultConfig: ResolvedDevToolsConfig = {
  enabled: typeof process !== 'undefined' && process.env?.['NODE_ENV'] !== 'production',
  defaultPosition: 'bottom',
  collapsed: false,
  defaultTab: 'timeline',
  maxEvents: 1000,
  panelHeight: 300,
  panelWidth: 400,
}

/**
 * Initial DevTools state
 */
const initialState: DevToolsState = {
  position: 'bottom',
  collapsed: false,
  activeTab: 'timeline',
  session: null,
  events: [],
  metrics: null,
  memoryItems: [],
  checkpoints: [],
  contextStats: null,
  selectedToolCall: null,
}

/**
 * DevTools actions
 */
type DevToolsAction =
  | { type: 'TOGGLE_COLLAPSED' }
  | { type: 'SET_ACTIVE_TAB'; tab: DevToolsTab }
  | { type: 'SET_POSITION'; position: DevToolsPosition }
  | { type: 'ADD_EVENT'; event: ObservabilityEvent; maxEvents: number }
  | { type: 'CLEAR_EVENTS' }
  | { type: 'SELECT_TOOL_CALL'; toolCall: ToolCallData | null }
  | { type: 'UPDATE_MEMORY'; items: MemoryItem[] }
  | { type: 'UPDATE_CHECKPOINTS'; checkpoints: Checkpoint[] }
  | { type: 'UPDATE_CONTEXT_STATS'; stats: DevToolsState['contextStats'] }
  | { type: 'UPDATE_METRICS'; metrics: DevToolsState['metrics'] }

/**
 * DevTools reducer
 */
function devToolsReducer(state: DevToolsState, action: DevToolsAction): DevToolsState {
  switch (action.type) {
    case 'TOGGLE_COLLAPSED':
      return { ...state, collapsed: !state.collapsed }

    case 'SET_ACTIVE_TAB':
      return { ...state, activeTab: action.tab }

    case 'SET_POSITION':
      return { ...state, position: action.position }

    case 'ADD_EVENT':
      const newEvents = [...state.events, action.event]
      // Keep only the most recent events
      if (newEvents.length > action.maxEvents) {
        newEvents.splice(0, newEvents.length - action.maxEvents)
      }
      return { ...state, events: newEvents }

    case 'CLEAR_EVENTS':
      return { ...state, events: [], session: null }

    case 'SELECT_TOOL_CALL':
      return { ...state, selectedToolCall: action.toolCall }

    case 'UPDATE_MEMORY':
      return { ...state, memoryItems: action.items }

    case 'UPDATE_CHECKPOINTS':
      return { ...state, checkpoints: action.checkpoints }

    case 'UPDATE_CONTEXT_STATS':
      return { ...state, contextStats: action.stats }

    case 'UPDATE_METRICS':
      return { ...state, metrics: action.metrics }

    default:
      return state
  }
}

/**
 * DevTools context
 */
export const DevToolsContext = createContext<DevToolsContextValue | null>(null)

/**
 * DevTools provider props
 */
export interface DevToolsProviderProps {
  /**
   * Configuration
   */
  config?: Partial<DevToolsConfig>

  /**
   * Child components
   */
  children: ReactNode
}

/**
 * DevTools provider component
 */
export function DevToolsProvider({ config: configProp, children }: DevToolsProviderProps) {
  const config: ResolvedDevToolsConfig = useMemo(
    () => ({
      ...defaultConfig,
      ...configProp,
    }),
    [configProp]
  )

  const [state, dispatch] = useReducer(devToolsReducer, {
    ...initialState,
    position: config.defaultPosition,
    collapsed: config.collapsed,
    activeTab: config.defaultTab,
  })

  const toggleCollapsed = useCallback(() => {
    dispatch({ type: 'TOGGLE_COLLAPSED' })
  }, [])

  const setActiveTab = useCallback((tab: DevToolsTab) => {
    dispatch({ type: 'SET_ACTIVE_TAB', tab })
  }, [])

  const setPosition = useCallback((position: DevToolsPosition) => {
    dispatch({ type: 'SET_POSITION', position })
  }, [])

  const clearEvents = useCallback(() => {
    dispatch({ type: 'CLEAR_EVENTS' })
  }, [])

  const selectToolCall = useCallback((toolCall: ToolCallData | null) => {
    dispatch({ type: 'SELECT_TOOL_CALL', toolCall })
  }, [])

  const exportEvents = useCallback(() => {
    return JSON.stringify(state.events, null, 2)
  }, [state.events])

  const restoreCheckpoint = useCallback(async (checkpointId: string) => {
    if (configProp?.onRestoreCheckpoint) {
      await configProp.onRestoreCheckpoint(checkpointId)
    }
  }, [configProp?.onRestoreCheckpoint])

  const addEvent = useCallback(
    (event: ObservabilityEvent) => {
      dispatch({ type: 'ADD_EVENT', event, maxEvents: config.maxEvents })
    },
    [config.maxEvents]
  )

  const updateMemory = useCallback((items: MemoryItem[]) => {
    dispatch({ type: 'UPDATE_MEMORY', items })
  }, [])

  const updateCheckpoints = useCallback((checkpoints: Checkpoint[]) => {
    dispatch({ type: 'UPDATE_CHECKPOINTS', checkpoints })
  }, [])

  const updateContextStats = useCallback((stats: DevToolsState['contextStats']) => {
    dispatch({ type: 'UPDATE_CONTEXT_STATS', stats })
  }, [])

  const updateMetrics = useCallback((metrics: DevToolsState['metrics']) => {
    dispatch({ type: 'UPDATE_METRICS', metrics })
  }, [])

  const value: DevToolsContextValue = useMemo(
    () => ({
      ...state,
      config,
      toggleCollapsed,
      setActiveTab,
      setPosition,
      clearEvents,
      selectToolCall,
      exportEvents,
      restoreCheckpoint,
      // Internal methods for updating state
      _addEvent: addEvent,
      _updateMemory: updateMemory,
      _updateCheckpoints: updateCheckpoints,
      _updateContextStats: updateContextStats,
      _updateMetrics: updateMetrics,
    }),
    [
      state,
      config,
      toggleCollapsed,
      setActiveTab,
      setPosition,
      clearEvents,
      selectToolCall,
      exportEvents,
      restoreCheckpoint,
      addEvent,
      updateMemory,
      updateCheckpoints,
      updateContextStats,
      updateMetrics,
    ]
  )

  // Don't render if disabled
  if (!config.enabled) {
    return <>{children}</>
  }

  return <DevToolsContext.Provider value={value}>{children}</DevToolsContext.Provider>
}

/**
 * Hook to access DevTools context
 */
export function useDevToolsContext(): DevToolsContextValue {
  const context = useContext(DevToolsContext)
  if (!context) {
    throw new Error('useDevToolsContext must be used within a DevToolsProvider')
  }
  return context
}

/**
 * Hook to optionally access DevTools context (doesn't throw if outside provider)
 */
export function useOptionalDevToolsContext(): DevToolsContextValue | null {
  return useContext(DevToolsContext)
}

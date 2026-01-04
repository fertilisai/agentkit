/**
 * Dependency injection support for AgentRuntime
 * Allows injecting mock dependencies for testing
 */

import type { ContextManager } from '../context/index.js'
import type { SandboxContext } from '../sandbox/index.js'
import type { ObservabilityEmitter } from '../observability/index.js'
import type { MemoryManager } from '../memory/types.js'
import type { Toolkit } from '../tools/types.js'

/**
 * Optional dependencies for AgentRuntime.
 * When provided, these override the default implementations.
 * Useful for testing and custom integrations.
 */
export interface RuntimeDependencies {
  /**
   * Context manager for managing conversation context window.
   * If not provided, created from config.context.
   */
  contextManager?: ContextManager

  /**
   * Sandbox for path and command validation.
   * If not provided, created from config.sandbox.
   */
  sandbox?: SandboxContext

  /**
   * Observability emitter for event tracking.
   * If not provided, created from config.observability.
   */
  observability?: ObservabilityEmitter

  /**
   * Memory manager for persistence.
   * If not provided, created from config.memory if configured.
   */
  memory?: MemoryManager | null

  /**
   * Toolkit containing available tools.
   * If not provided, created from config.tools.
   */
  toolkit?: Toolkit
}

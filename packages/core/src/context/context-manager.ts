import type { ContextManager, ContextManagerConfig, ResolvedContextManagerConfig } from './types.js'
import { DEFAULT_CONTEXT_CONFIG } from './types.js'
import {
  SlidingWindowContextManager,
  createSlidingWindowManager,
} from './sliding-window.js'
import {
  SummarizeContextManager,
  createSummarizeContextManager,
} from './summarize-context-manager.js'
import {
  SmartContextManager,
  createSmartContextManager,
} from './smart-context-manager.js'
import { logger, LogCategory } from '../utils/logger.js'

/**
 * Create a context manager with the specified strategy
 *
 * @example
 * ```typescript
 * const contextManager = createContextManager({
 *   strategy: 'sliding',
 *   maxTokens: 100000,
 *   reserveTokens: 4096
 * })
 *
 * contextManager.addMessage(userMessage)
 * const messages = contextManager.getMessagesForApi()
 * ```
 */
export function createContextManager(
  config: Partial<ContextManagerConfig> = {}
): ContextManager {
  const resolvedConfig = {
    ...DEFAULT_CONTEXT_CONFIG,
    ...config,
  }

  switch (resolvedConfig.strategy) {
    case 'sliding':
      return createSlidingWindowManager(resolvedConfig)

    case 'summarize':
      if (!resolvedConfig.summaryAdapter) {
        logger.warn(
          LogCategory.Context,
          'Summarize strategy requires summaryAdapter, falling back to sliding window'
        )
        return createSlidingWindowManager(resolvedConfig)
      }
      return createSummarizeContextManager(resolvedConfig)

    case 'smart':
      return createSmartContextManager(resolvedConfig)

    default:
      return createSlidingWindowManager(resolvedConfig)
  }
}

/**
 * Create a context manager with default settings
 */
export function createDefaultContextManager(): ContextManager {
  return createContextManager()
}

/**
 * Merge context configs, with later configs taking precedence
 */
export function mergeContextConfigs(
  ...configs: Array<Partial<ContextManagerConfig>>
): ResolvedContextManagerConfig {
  const result = { ...DEFAULT_CONTEXT_CONFIG } as ResolvedContextManagerConfig

  for (const config of configs) {
    if (config.strategy !== undefined) result.strategy = config.strategy
    if (config.maxTokens !== undefined) result.maxTokens = config.maxTokens
    if (config.reserveTokens !== undefined) result.reserveTokens = config.reserveTokens
    if (config.pruneRatio !== undefined) result.pruneRatio = config.pruneRatio
    if (config.summarizeThreshold !== undefined) result.summarizeThreshold = config.summarizeThreshold
    if (config.keepRecentMessages !== undefined) result.keepRecentMessages = config.keepRecentMessages
    if (config.summaryMaxTokens !== undefined) result.summaryMaxTokens = config.summaryMaxTokens
    if (config.summaryAdapter !== undefined) result.summaryAdapter = config.summaryAdapter
    if (config.summaryPrompt !== undefined) result.summaryPrompt = config.summaryPrompt
  }

  return result
}

// Types
export type {
  ContextStrategy,
  ContextManagerConfig,
  ResolvedContextManagerConfig,
  ContextStats,
  PruneResult,
  SummarizeResult,
  ContextManager,
} from './types.js'

export { DEFAULT_CONTEXT_CONFIG, DEFAULT_SUMMARY_PROMPT } from './types.js'

// Token counting
export type { TokenCounter } from './token-counter.js'
export {
  approximateTokenCount,
  countMessageTokens,
  countMessagesTokens,
  countSystemPromptTokens,
  countSystemPromptsTokens,
  createTokenCounter,
  wouldExceedLimit,
} from './token-counter.js'

// Sliding window strategy
export {
  SlidingWindowContextManager,
  createSlidingWindowManager,
} from './sliding-window.js'

// Summarization strategy
export {
  SummarizeContextManager,
  createSummarizeContextManager,
} from './summarize-context-manager.js'

export type { SummarizeOptions, SummarizerResult } from './summarizer.js'
export { Summarizer, createSummarizer } from './summarizer.js'

// Smart context strategy (priority-based retention)
export {
  SmartContextManager,
  createSmartContextManager,
} from './smart-context-manager.js'

// Context manager factory
export {
  createContextManager,
  createDefaultContextManager,
  mergeContextConfigs,
} from './context-manager.js'

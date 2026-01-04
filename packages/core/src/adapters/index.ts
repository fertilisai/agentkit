// Types
export type {
  ChatMessage,
  ChatOptions,
  ChatResult,
  ModelAdapter,
  AdapterConfig,
  AdapterFactory,
} from './types.js'

// Adapter utilities
export {
  generateMessageId,
  createUserMessage,
  createAssistantMessage,
  createToolMessage,
  createSystemMessage,
  formatToolsForApi,
  approximateTokens,
  calculateMessageTokens,
  BaseAdapter,
  createMockAdapter,
} from './adapter-wrapper.js'

import type {
  ModelAdapter,
  ChatOptions,
  ChatResult,
  ChatMessage,
  AdapterConfig,
} from './types.js'
import type { StreamChunk, TokenUsage } from '../streaming/types.js'
import type { Tool } from '../tools/types.js'

/**
 * Default adapter configuration
 */
const DEFAULT_CONFIG: Required<Omit<AdapterConfig, 'apiKey' | 'baseUrl' | 'headers'>> = {
  maxTokens: 4096,
  temperature: 0.7,
  timeout: 60000,
}

/**
 * Generate a unique message ID
 */
export function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
}

/**
 * Create a user message
 */
export function createUserMessage(content: string): ChatMessage {
  return {
    id: generateMessageId(),
    role: 'user',
    content,
    timestamp: new Date(),
  }
}

/**
 * Create an assistant message
 */
export function createAssistantMessage(
  content: string,
  toolCalls?: Array<{ id: string; name: string; arguments: string }>
): ChatMessage {
  const message: ChatMessage = {
    id: generateMessageId(),
    role: 'assistant',
    content,
    timestamp: new Date(),
  }
  if (toolCalls) {
    message.toolCalls = toolCalls
  }
  return message
}

/**
 * Create a tool result message
 */
export function createToolMessage(
  toolCallId: string,
  content: string
): ChatMessage {
  return {
    id: generateMessageId(),
    role: 'tool',
    content,
    toolCallId,
    timestamp: new Date(),
  }
}

/**
 * Create a system message
 */
export function createSystemMessage(content: string): ChatMessage {
  return {
    id: generateMessageId(),
    role: 'system',
    content,
    timestamp: new Date(),
  }
}

/**
 * Convert tools to the format expected by most LLM APIs
 */
export function formatToolsForApi(tools: Tool[]): Array<{
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}> {
  return tools.map((tool) => ({
    type: 'function' as const,
    function: {
      name: tool.name,
      description: tool.description,
      // Convert Zod schema to JSON Schema
      parameters: zodToJsonSchema(tool.inputSchema),
    },
  }))
}

/**
 * Basic Zod to JSON Schema conversion
 * This is a simplified version - for production, use zod-to-json-schema
 */
function zodToJsonSchema(schema: unknown): Record<string, unknown> {
  // If schema has a _def property, it's a Zod schema
  const zodSchema = schema as { _def?: { typeName?: string; shape?: () => Record<string, unknown> } }

  if (!zodSchema._def) {
    return { type: 'object', properties: {} }
  }

  const typeName = zodSchema._def.typeName

  if (typeName === 'ZodObject' && zodSchema._def.shape) {
    const shape = zodSchema._def.shape()
    const properties: Record<string, unknown> = {}
    const required: string[] = []

    for (const [key, value] of Object.entries(shape)) {
      properties[key] = zodToJsonSchema(value)
      // Check if property is required (not optional)
      const valueSchema = value as { _def?: { typeName?: string } }
      if (valueSchema._def?.typeName !== 'ZodOptional') {
        required.push(key)
      }
    }

    return {
      type: 'object',
      properties,
      required: required.length > 0 ? required : undefined,
    }
  }

  if (typeName === 'ZodString') {
    return { type: 'string' }
  }

  if (typeName === 'ZodNumber') {
    return { type: 'number' }
  }

  if (typeName === 'ZodBoolean') {
    return { type: 'boolean' }
  }

  if (typeName === 'ZodArray') {
    return { type: 'array' }
  }

  if (typeName === 'ZodOptional') {
    const innerSchema = zodSchema._def as { innerType?: unknown }
    return zodToJsonSchema(innerSchema.innerType)
  }

  if (typeName === 'ZodDefault') {
    const innerSchema = zodSchema._def as { innerType?: unknown }
    return zodToJsonSchema(innerSchema.innerType)
  }

  return { type: 'string' }
}

/**
 * Approximate token count for text
 * Uses a simple heuristic: ~4 characters per token for English
 */
export function approximateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

/**
 * Calculate token usage for messages
 */
export function calculateMessageTokens(messages: ChatMessage[]): number {
  let tokens = 0
  for (const message of messages) {
    tokens += approximateTokens(message.content)
    if (message.toolCalls) {
      for (const tc of message.toolCalls) {
        tokens += approximateTokens(tc.name + tc.arguments)
      }
    }
  }
  return tokens
}

/**
 * Abstract base class for adapters
 * Provides common functionality that can be extended
 */
export abstract class BaseAdapter implements ModelAdapter {
  abstract name: string
  abstract model: string

  protected config: AdapterConfig

  constructor(config: AdapterConfig = {}) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
    }
  }

  abstract stream(options: ChatOptions): AsyncIterable<StreamChunk>
  abstract complete(options: ChatOptions): Promise<ChatResult>

  countTokens(text: string): number {
    return approximateTokens(text)
  }

  protected getMaxTokens(options: ChatOptions): number {
    return options.maxTokens ?? this.config.maxTokens ?? DEFAULT_CONFIG.maxTokens
  }

  protected getTemperature(options: ChatOptions): number {
    return options.temperature ?? this.config.temperature ?? DEFAULT_CONFIG.temperature
  }
}

/**
 * Create a mock adapter for testing
 */
export function createMockAdapter(responses: string[]): ModelAdapter {
  let responseIndex = 0

  return {
    name: 'mock',
    model: 'mock-model',

    async *stream(options: ChatOptions): AsyncIterable<StreamChunk> {
      const response = responses[responseIndex % responses.length] ?? 'Mock response'
      responseIndex++

      // Simulate streaming by yielding characters
      let accumulated = ''
      for (const char of response) {
        accumulated += char
        yield {
          type: 'content',
          delta: char,
          content: accumulated,
        }
        // Small delay to simulate network latency
        await new Promise((resolve) => setTimeout(resolve, 10))
      }

      yield {
        type: 'done',
        usage: {
          input: calculateMessageTokens(options.messages),
          output: approximateTokens(response),
          total:
            calculateMessageTokens(options.messages) +
            approximateTokens(response),
        },
        stopReason: 'end_turn',
      }
    },

    async complete(options: ChatOptions): Promise<ChatResult> {
      const response = responses[responseIndex % responses.length] ?? 'Mock response'
      responseIndex++

      return {
        content: response,
        stopReason: 'end_turn',
        usage: {
          input: calculateMessageTokens(options.messages),
          output: approximateTokens(response),
          total:
            calculateMessageTokens(options.messages) +
            approximateTokens(response),
        },
      }
    },

    countTokens: approximateTokens,
  }
}

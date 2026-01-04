import type {
  ModelAdapter,
  ChatOptions,
  ChatResult,
  ChatMessage,
} from '../../adapters/types.js'
import type { StreamChunk, TokenUsage } from '../../streaming/types.js'

export interface MockAdapterOptions {
  /** Array of responses to return in sequence */
  responses?: string[]
  /** Tool calls to include in responses */
  toolCalls?: Array<{ id: string; name: string; arguments: string }>
  /** Error to throw */
  throwError?: Error
  /** Delay in milliseconds before responding */
  delay?: number
  /** Stop reason to use */
  stopReason?: 'end_turn' | 'tool_use' | 'max_tokens' | 'stop_sequence'
}

/**
 * Create a configurable test adapter with full control over responses
 */
export function createTestAdapter(options: MockAdapterOptions = {}): ModelAdapter {
  const {
    responses = ['Mock response'],
    toolCalls,
    throwError,
    delay = 0,
    stopReason = toolCalls ? 'tool_use' : 'end_turn',
  } = options
  let responseIndex = 0

  const countTokens = (text: string): number => Math.ceil(text.length / 4)

  const calculateUsage = (messages: ChatMessage[], response: string): TokenUsage => {
    let inputTokens = 0
    for (const msg of messages) {
      inputTokens += countTokens(msg.content)
    }
    const outputTokens = countTokens(response)
    return {
      input: inputTokens,
      output: outputTokens,
      total: inputTokens + outputTokens,
    }
  }

  return {
    name: 'test-mock',
    model: 'test-model',

    async *stream(opts: ChatOptions): AsyncIterable<StreamChunk> {
      if (throwError) throw throwError
      if (delay) await new Promise((r) => setTimeout(r, delay))

      // Yield tool calls first if any
      if (toolCalls) {
        for (const tc of toolCalls) {
          yield { type: 'tool_call', toolCall: tc }
        }
      }

      const response = responses[responseIndex++ % responses.length] ?? ''
      let accumulated = ''
      for (const char of response) {
        accumulated += char
        yield { type: 'content', delta: char, content: accumulated }
      }

      yield {
        type: 'done',
        usage: calculateUsage(opts.messages, response),
        stopReason,
      }
    },

    async complete(opts: ChatOptions): Promise<ChatResult> {
      if (throwError) throw throwError
      if (delay) await new Promise((r) => setTimeout(r, delay))

      const response = responses[responseIndex++ % responses.length] ?? ''
      const result: ChatResult = {
        content: response,
        stopReason,
        usage: calculateUsage(opts.messages, response),
      }
      if (toolCalls) {
        result.toolCalls = toolCalls
      }
      return result
    },

    countTokens,
  }
}

/**
 * Adapter that captures all calls for assertions
 */
export interface CapturingAdapter {
  adapter: ModelAdapter
  calls: Array<{ method: 'stream' | 'complete'; options: ChatOptions }>
  getCalls: () => Array<{ method: 'stream' | 'complete'; options: ChatOptions }>
  reset: () => void
}

export function createCapturingAdapter(
  options: MockAdapterOptions = {}
): CapturingAdapter {
  const calls: Array<{ method: 'stream' | 'complete'; options: ChatOptions }> = []
  const baseAdapter = createTestAdapter(options)

  const adapter: ModelAdapter = {
    name: baseAdapter.name,
    model: baseAdapter.model,

    async *stream(opts: ChatOptions): AsyncIterable<StreamChunk> {
      calls.push({ method: 'stream', options: opts })
      yield* baseAdapter.stream(opts)
    },

    async complete(opts: ChatOptions): Promise<ChatResult> {
      calls.push({ method: 'complete', options: opts })
      return baseAdapter.complete(opts)
    },
  }

  if (baseAdapter.countTokens) {
    adapter.countTokens = baseAdapter.countTokens
  }

  return {
    adapter,
    calls,
    getCalls: () => [...calls],
    reset: () => {
      calls.length = 0
    },
  }
}

/**
 * Create an adapter that simulates errors at specific points
 */
export function createFailingAdapter(
  failAfter: number = 0,
  error: Error = new Error('Simulated failure')
): ModelAdapter {
  let callCount = 0

  return {
    name: 'failing-mock',
    model: 'failing-model',

    async *stream(): AsyncIterable<StreamChunk> {
      if (callCount++ >= failAfter) {
        throw error
      }
      yield { type: 'content', delta: 'ok', content: 'ok' }
      yield { type: 'done', usage: { input: 1, output: 1, total: 2 }, stopReason: 'end_turn' }
    },

    async complete(): Promise<ChatResult> {
      if (callCount++ >= failAfter) {
        throw error
      }
      return {
        content: 'ok',
        stopReason: 'end_turn',
        usage: { input: 1, output: 1, total: 2 },
      }
    },

    countTokens: (text: string) => Math.ceil(text.length / 4),
  }
}

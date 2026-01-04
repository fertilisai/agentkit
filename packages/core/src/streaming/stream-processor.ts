import type {
  StreamChunk,
  StreamCallbacks,
  StreamState,
  ContentChunk,
  ToolCallChunk,
  ToolResultChunk,
} from './types.js'

/**
 * Process a stream of chunks and accumulate state
 */
export class StreamProcessor {
  private state: StreamState = {
    content: '',
    thinking: '',
    toolCalls: [],
    done: false,
  }

  private callbacks: StreamCallbacks

  constructor(callbacks: StreamCallbacks = {}) {
    this.callbacks = callbacks
  }

  /**
   * Process a single chunk
   */
  processChunk(chunk: StreamChunk): void {
    switch (chunk.type) {
      case 'content':
        this.state.content = chunk.content
        this.callbacks.onContent?.(chunk)
        break

      case 'tool_call':
        this.state.toolCalls.push({
          id: chunk.toolCall.id,
          name: chunk.toolCall.name,
          arguments: chunk.toolCall.arguments,
        })
        this.callbacks.onToolCall?.(chunk)
        break

      case 'tool_result':
        // Find and update the corresponding tool call
        const toolCall = this.state.toolCalls.find(
          (tc) => tc.id === chunk.toolCallId
        )
        if (toolCall) {
          toolCall.result = chunk.result
          if (chunk.error) {
            toolCall.error = chunk.error
          }
        }
        this.callbacks.onToolResult?.(chunk)
        break

      case 'thinking':
        this.state.thinking += chunk.content
        this.callbacks.onThinking?.(chunk)
        break

      case 'error':
        this.state.error = chunk.error
        this.callbacks.onError?.(chunk)
        break

      case 'done':
        this.state.done = true
        this.state.usage = chunk.usage
        this.callbacks.onDone?.(chunk)
        break
    }
  }

  /**
   * Get the current state
   */
  getState(): StreamState {
    return { ...this.state }
  }

  /**
   * Reset the processor state
   */
  reset(): void {
    this.state = {
      content: '',
      thinking: '',
      toolCalls: [],
      done: false,
    }
  }
}

/**
 * Create a stream processor with callbacks
 */
export function createStreamProcessor(
  callbacks: StreamCallbacks = {}
): StreamProcessor {
  return new StreamProcessor(callbacks)
}

/**
 * Process an async iterable stream
 */
export async function processStream(
  stream: AsyncIterable<StreamChunk>,
  callbacks: StreamCallbacks = {}
): Promise<StreamState> {
  const processor = new StreamProcessor(callbacks)

  for await (const chunk of stream) {
    processor.processChunk(chunk)
  }

  return processor.getState()
}

/**
 * Collect all chunks from a stream into an array
 */
export async function collectStream(
  stream: AsyncIterable<StreamChunk>
): Promise<StreamChunk[]> {
  const chunks: StreamChunk[] = []

  for await (const chunk of stream) {
    chunks.push(chunk)
  }

  return chunks
}

/**
 * Create a content chunk
 */
export function createContentChunk(delta: string, accumulated: string): ContentChunk {
  return {
    type: 'content',
    delta,
    content: accumulated,
  }
}

/**
 * Create a tool call chunk
 */
export function createToolCallChunk(
  id: string,
  name: string,
  args: string
): ToolCallChunk {
  return {
    type: 'tool_call',
    toolCall: {
      id,
      name,
      arguments: args,
    },
  }
}

/**
 * Create a tool result chunk
 */
export function createToolResultChunk(
  toolCallId: string,
  result: unknown,
  error?: { message: string; code?: string }
): ToolResultChunk {
  return {
    type: 'tool_result',
    toolCallId,
    result,
    error,
  }
}

/**
 * Transform a stream with a mapping function
 */
export async function* mapStream<T>(
  stream: AsyncIterable<StreamChunk>,
  fn: (chunk: StreamChunk) => T
): AsyncIterable<T> {
  for await (const chunk of stream) {
    yield fn(chunk)
  }
}

/**
 * Filter a stream
 */
export async function* filterStream(
  stream: AsyncIterable<StreamChunk>,
  predicate: (chunk: StreamChunk) => boolean
): AsyncIterable<StreamChunk> {
  for await (const chunk of stream) {
    if (predicate(chunk)) {
      yield chunk
    }
  }
}

/**
 * Take only content from a stream
 */
export async function* contentOnly(
  stream: AsyncIterable<StreamChunk>
): AsyncIterable<string> {
  for await (const chunk of stream) {
    if (chunk.type === 'content') {
      yield chunk.delta
    }
  }
}

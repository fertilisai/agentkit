import { describe, it, expect, vi } from 'vitest'
import {
  StreamProcessor,
  createStreamProcessor,
  processStream,
  collectStream,
  createContentChunk,
  createToolCallChunk,
  createToolResultChunk,
  mapStream,
  filterStream,
  contentOnly,
} from './stream-processor.js'
import type { StreamChunk } from './types.js'

describe('StreamProcessor', () => {
  describe('constructor', () => {
    it('should create with empty callbacks', () => {
      const processor = new StreamProcessor()
      expect(processor).toBeDefined()
    })

    it('should create with callbacks', () => {
      const onContent = vi.fn()
      const processor = new StreamProcessor({ onContent })
      expect(processor).toBeDefined()
    })
  })

  describe('processChunk', () => {
    it('should process content chunk', () => {
      const onContent = vi.fn()
      const processor = new StreamProcessor({ onContent })

      processor.processChunk({
        type: 'content',
        delta: 'Hello',
        content: 'Hello',
      })

      expect(onContent).toHaveBeenCalled()
      expect(processor.getState().content).toBe('Hello')
    })

    it('should process tool_call chunk', () => {
      const onToolCall = vi.fn()
      const processor = new StreamProcessor({ onToolCall })

      processor.processChunk({
        type: 'tool_call',
        toolCall: { id: 'tc1', name: 'read', arguments: '{}' },
      })

      expect(onToolCall).toHaveBeenCalled()
      expect(processor.getState().toolCalls).toHaveLength(1)
      expect(processor.getState().toolCalls[0]?.name).toBe('read')
    })

    it('should process tool_result chunk', () => {
      const onToolResult = vi.fn()
      const processor = new StreamProcessor({ onToolResult })

      // First add a tool call
      processor.processChunk({
        type: 'tool_call',
        toolCall: { id: 'tc1', name: 'read', arguments: '{}' },
      })

      // Then add the result
      processor.processChunk({
        type: 'tool_result',
        toolCallId: 'tc1',
        result: { content: 'file content' },
      })

      expect(onToolResult).toHaveBeenCalled()
      expect(processor.getState().toolCalls[0]?.result).toEqual({
        content: 'file content',
      })
    })

    it('should process tool_result with error', () => {
      const processor = new StreamProcessor()

      processor.processChunk({
        type: 'tool_call',
        toolCall: { id: 'tc1', name: 'read', arguments: '{}' },
      })

      processor.processChunk({
        type: 'tool_result',
        toolCallId: 'tc1',
        result: null,
        error: { message: 'File not found' },
      })

      expect(processor.getState().toolCalls[0]?.error).toEqual({
        message: 'File not found',
      })
    })

    it('should process thinking chunk', () => {
      const onThinking = vi.fn()
      const processor = new StreamProcessor({ onThinking })

      processor.processChunk({
        type: 'thinking',
        content: 'Let me think...',
      })

      expect(onThinking).toHaveBeenCalled()
      expect(processor.getState().thinking).toBe('Let me think...')
    })

    it('should accumulate thinking content', () => {
      const processor = new StreamProcessor()

      processor.processChunk({ type: 'thinking', content: 'First ' })
      processor.processChunk({ type: 'thinking', content: 'Second' })

      expect(processor.getState().thinking).toBe('First Second')
    })

    it('should process error chunk', () => {
      const onError = vi.fn()
      const processor = new StreamProcessor({ onError })

      const error = new Error('Something went wrong')
      processor.processChunk({ type: 'error', error })

      expect(onError).toHaveBeenCalled()
      expect(processor.getState().error).toBe(error)
    })

    it('should process done chunk', () => {
      const onDone = vi.fn()
      const processor = new StreamProcessor({ onDone })

      processor.processChunk({
        type: 'done',
        usage: { input: 10, output: 20, total: 30 },
        stopReason: 'end_turn',
      })

      expect(onDone).toHaveBeenCalled()
      expect(processor.getState().done).toBe(true)
      expect(processor.getState().usage).toEqual({
        input: 10,
        output: 20,
        total: 30,
      })
    })
  })

  describe('getState', () => {
    it('should return initial state', () => {
      const processor = new StreamProcessor()
      const state = processor.getState()

      expect(state.content).toBe('')
      expect(state.thinking).toBe('')
      expect(state.toolCalls).toEqual([])
      expect(state.done).toBe(false)
    })

    it('should return copy of state', () => {
      const processor = new StreamProcessor()
      const state1 = processor.getState()
      state1.content = 'modified'

      expect(processor.getState().content).toBe('')
    })
  })

  describe('reset', () => {
    it('should reset state to initial', () => {
      const processor = new StreamProcessor()

      processor.processChunk({ type: 'content', delta: 'Hi', content: 'Hi' })
      processor.processChunk({
        type: 'done',
        usage: { input: 1, output: 1, total: 2 },
        stopReason: 'end_turn',
      })

      processor.reset()

      expect(processor.getState().content).toBe('')
      expect(processor.getState().done).toBe(false)
    })
  })
})

describe('createStreamProcessor', () => {
  it('should create processor instance', () => {
    const processor = createStreamProcessor()
    expect(processor).toBeInstanceOf(StreamProcessor)
  })

  it('should pass callbacks', () => {
    const onContent = vi.fn()
    const processor = createStreamProcessor({ onContent })

    processor.processChunk({ type: 'content', delta: 'x', content: 'x' })
    expect(onContent).toHaveBeenCalled()
  })
})

describe('processStream', () => {
  async function* createTestStream(): AsyncIterable<StreamChunk> {
    yield { type: 'content', delta: 'H', content: 'H' }
    yield { type: 'content', delta: 'i', content: 'Hi' }
    yield { type: 'done', usage: { input: 1, output: 1, total: 2 }, stopReason: 'end_turn' }
  }

  it('should process entire stream', async () => {
    const state = await processStream(createTestStream())

    expect(state.content).toBe('Hi')
    expect(state.done).toBe(true)
  })

  it('should call callbacks', async () => {
    const onContent = vi.fn()
    await processStream(createTestStream(), { onContent })

    expect(onContent).toHaveBeenCalledTimes(2)
  })
})

describe('collectStream', () => {
  async function* createTestStream(): AsyncIterable<StreamChunk> {
    yield { type: 'content', delta: 'a', content: 'a' }
    yield { type: 'content', delta: 'b', content: 'ab' }
  }

  it('should collect all chunks', async () => {
    const chunks = await collectStream(createTestStream())

    expect(chunks).toHaveLength(2)
    expect(chunks[0]?.type).toBe('content')
    expect(chunks[1]?.type).toBe('content')
  })
})

describe('createContentChunk', () => {
  it('should create content chunk', () => {
    const chunk = createContentChunk('lo', 'Hello')

    expect(chunk.type).toBe('content')
    expect(chunk.delta).toBe('lo')
    expect(chunk.content).toBe('Hello')
  })
})

describe('createToolCallChunk', () => {
  it('should create tool call chunk', () => {
    const chunk = createToolCallChunk('tc1', 'read', '{"path": "file.txt"}')

    expect(chunk.type).toBe('tool_call')
    expect(chunk.toolCall.id).toBe('tc1')
    expect(chunk.toolCall.name).toBe('read')
    expect(chunk.toolCall.arguments).toBe('{"path": "file.txt"}')
  })
})

describe('createToolResultChunk', () => {
  it('should create tool result chunk', () => {
    const chunk = createToolResultChunk('tc1', { data: 'result' })

    expect(chunk.type).toBe('tool_result')
    expect(chunk.toolCallId).toBe('tc1')
    expect(chunk.result).toEqual({ data: 'result' })
    expect(chunk.error).toBeUndefined()
  })

  it('should include error', () => {
    const chunk = createToolResultChunk('tc1', null, { message: 'Error' })

    expect(chunk.error).toEqual({ message: 'Error' })
  })
})

describe('mapStream', () => {
  async function* createTestStream(): AsyncIterable<StreamChunk> {
    yield { type: 'content', delta: 'a', content: 'a' }
    yield { type: 'content', delta: 'b', content: 'ab' }
  }

  it('should map stream chunks', async () => {
    const mapped = mapStream(createTestStream(), (chunk) => chunk.type)
    const results = []

    for await (const item of mapped) {
      results.push(item)
    }

    expect(results).toEqual(['content', 'content'])
  })
})

describe('filterStream', () => {
  async function* createTestStream(): AsyncIterable<StreamChunk> {
    yield { type: 'content', delta: 'a', content: 'a' }
    yield { type: 'thinking', content: 'thinking...' }
    yield { type: 'content', delta: 'b', content: 'ab' }
  }

  it('should filter stream chunks', async () => {
    const filtered = filterStream(createTestStream(), (c) => c.type === 'content')
    const results = []

    for await (const chunk of filtered) {
      results.push(chunk)
    }

    expect(results).toHaveLength(2)
    expect(results.every((c) => c.type === 'content')).toBe(true)
  })
})

describe('contentOnly', () => {
  async function* createTestStream(): AsyncIterable<StreamChunk> {
    yield { type: 'content', delta: 'H', content: 'H' }
    yield { type: 'thinking', content: 'thinking' }
    yield { type: 'content', delta: 'i', content: 'Hi' }
  }

  it('should yield only content deltas', async () => {
    const results: string[] = []

    for await (const delta of contentOnly(createTestStream())) {
      results.push(delta)
    }

    expect(results).toEqual(['H', 'i'])
  })
})

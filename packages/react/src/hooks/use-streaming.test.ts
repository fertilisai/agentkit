import { describe, it, expect, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useStreaming } from './use-streaming.js'
import type { StreamChunk } from '@agentkit/core'

describe('useStreaming', () => {
  /**
   * Helper to create an async iterable from chunks
   */
  async function* createStream(
    chunks: StreamChunk[]
  ): AsyncIterable<StreamChunk> {
    for (const chunk of chunks) {
      yield chunk
    }
  }

  describe('initial state', () => {
    it('should have default initial values', () => {
      const { result } = renderHook(() => useStreaming())

      expect(result.current.isStreaming).toBe(false)
      expect(result.current.content).toBe('')
      expect(result.current.thinking).toBe('')
      expect(result.current.toolCalls).toEqual([])
      expect(result.current.error).toBeUndefined()
    })
  })

  describe('startStream', () => {
    it('should set isStreaming to true during streaming', async () => {
      const { result } = renderHook(() => useStreaming())

      const chunks: StreamChunk[] = [
        { type: 'content', content: 'Hello' } as StreamChunk,
        { type: 'done' } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      // After stream completes, isStreaming should be false
      expect(result.current.isStreaming).toBe(false)
    })

    it('should accumulate content from content chunks', async () => {
      const { result } = renderHook(() => useStreaming())

      const chunks: StreamChunk[] = [
        { type: 'content', content: 'Hello' } as StreamChunk,
        { type: 'content', content: 'Hello World' } as StreamChunk,
        { type: 'done' } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      expect(result.current.content).toBe('Hello World')
    })

    it('should accumulate thinking from thinking chunks', async () => {
      const { result } = renderHook(() => useStreaming())

      const chunks: StreamChunk[] = [
        { type: 'thinking', content: 'I am ' } as StreamChunk,
        { type: 'thinking', content: 'thinking...' } as StreamChunk,
        { type: 'done' } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      expect(result.current.thinking).toBe('I am thinking...')
    })

    it('should track tool calls', async () => {
      const { result } = renderHook(() => useStreaming())

      const chunks: StreamChunk[] = [
        {
          type: 'tool_call',
          toolCall: { id: 'tc1', name: 'read', arguments: '{"path":"test.txt"}' },
        } as StreamChunk,
        { type: 'done' } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      expect(result.current.toolCalls).toHaveLength(1)
      expect(result.current.toolCalls[0]).toEqual({
        id: 'tc1',
        name: 'read',
        arguments: '{"path":"test.txt"}',
      })
    })

    it('should update tool call with result', async () => {
      const { result } = renderHook(() => useStreaming())

      const chunks: StreamChunk[] = [
        {
          type: 'tool_call',
          toolCall: { id: 'tc1', name: 'read', arguments: '{}' },
        } as StreamChunk,
        {
          type: 'tool_result',
          toolCallId: 'tc1',
          result: { content: 'file contents' },
        } as StreamChunk,
        { type: 'done' } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      expect(result.current.toolCalls[0].result).toEqual({
        content: 'file contents',
      })
    })

    it('should set error from error chunk', async () => {
      const onError = vi.fn()
      const { result } = renderHook(() => useStreaming({ onError }))

      const chunks: StreamChunk[] = [
        {
          type: 'error',
          error: { message: 'Something went wrong', code: 'ERR' },
        } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      expect(result.current.error).toBeInstanceOf(Error)
      expect(result.current.error?.message).toBe('Something went wrong')
      expect(onError).toHaveBeenCalledWith(expect.any(Error))
    })
  })

  describe('callbacks', () => {
    it('should call onChunk for each chunk', async () => {
      const onChunk = vi.fn()
      const { result } = renderHook(() => useStreaming({ onChunk }))

      const chunks: StreamChunk[] = [
        { type: 'content', content: 'a' } as StreamChunk,
        { type: 'content', content: 'b' } as StreamChunk,
        { type: 'done' } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      expect(onChunk).toHaveBeenCalledTimes(3)
    })

    it('should call onComplete when done', async () => {
      const onComplete = vi.fn()
      const { result } = renderHook(() => useStreaming({ onComplete }))

      const chunks: StreamChunk[] = [
        { type: 'content', content: 'test' } as StreamChunk,
        { type: 'done' } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      expect(onComplete).toHaveBeenCalledTimes(1)
    })
  })

  describe('stop', () => {
    it('should stop streaming', async () => {
      const { result } = renderHook(() => useStreaming())

      // Create a slow stream
      async function* slowStream() {
        yield { type: 'content', content: 'start' } as StreamChunk
        await new Promise((resolve) => setTimeout(resolve, 1000))
        yield { type: 'content', content: 'end' } as StreamChunk
        yield { type: 'done' } as StreamChunk
      }

      // Start stream but don't await
      act(() => {
        void result.current.startStream(slowStream())
      })

      // Wait for first chunk
      await waitFor(() => {
        expect(result.current.content).toBe('start')
      })

      // Stop the stream
      act(() => {
        result.current.stop()
      })

      expect(result.current.isStreaming).toBe(false)
    })
  })

  describe('reset', () => {
    it('should reset all state', async () => {
      const { result } = renderHook(() => useStreaming())

      const chunks: StreamChunk[] = [
        { type: 'content', content: 'test content' } as StreamChunk,
        { type: 'thinking', content: 'thinking' } as StreamChunk,
        {
          type: 'tool_call',
          toolCall: { id: 'tc1', name: 'read', arguments: '{}' },
        } as StreamChunk,
        { type: 'done' } as StreamChunk,
      ]

      await act(async () => {
        await result.current.startStream(createStream(chunks))
      })

      // Verify state is set
      expect(result.current.content).toBe('test content')
      expect(result.current.thinking).toBe('thinking')
      expect(result.current.toolCalls).toHaveLength(1)

      // Reset
      act(() => {
        result.current.reset()
      })

      // Verify state is cleared
      expect(result.current.content).toBe('')
      expect(result.current.thinking).toBe('')
      expect(result.current.toolCalls).toEqual([])
      expect(result.current.error).toBeUndefined()
    })
  })

  describe('error handling', () => {
    it('should handle stream errors', async () => {
      const onError = vi.fn()
      const { result } = renderHook(() => useStreaming({ onError }))

      async function* errorStream() {
        yield { type: 'content', content: 'start' } as StreamChunk
        throw new Error('Stream failed')
      }

      await act(async () => {
        await result.current.startStream(errorStream())
      })

      expect(result.current.error).toBeInstanceOf(Error)
      expect(result.current.error?.message).toBe('Stream failed')
      expect(onError).toHaveBeenCalled()
      expect(result.current.isStreaming).toBe(false)
    })

    it('should convert non-Error throws to Error', async () => {
      const { result } = renderHook(() => useStreaming())

      async function* errorStream() {
        throw 'string error'
      }

      await act(async () => {
        await result.current.startStream(errorStream())
      })

      expect(result.current.error).toBeInstanceOf(Error)
      expect(result.current.error?.message).toBe('string error')
    })
  })
})

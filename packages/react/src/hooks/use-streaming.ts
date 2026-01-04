import { useState, useCallback, useRef } from 'react'
import type { StreamChunk } from '@agentkit/core'
import type { UseStreamingOptions, UseStreamingReturn } from './types.js'

/**
 * Internal hook for handling streaming state
 */
export function useStreaming(
  options: UseStreamingOptions = {}
): UseStreamingReturn {
  const { onChunk, onComplete, onError } = options

  const [isStreaming, setIsStreaming] = useState(false)
  const [content, setContent] = useState('')
  const [thinking, setThinking] = useState('')
  const [toolCalls, setToolCalls] = useState<
    Array<{
      id: string
      name: string
      arguments: string
      result?: unknown
    }>
  >([])
  const [error, setError] = useState<Error | undefined>()

  const abortControllerRef = useRef<AbortController | null>(null)

  /**
   * Start streaming from an async iterable
   */
  const startStream = useCallback(
    async (stream: AsyncIterable<StreamChunk>): Promise<void> => {
      setIsStreaming(true)
      setError(undefined)

      abortControllerRef.current = new AbortController()

      try {
        for await (const chunk of stream) {
          // Check if aborted
          if (abortControllerRef.current?.signal.aborted) {
            break
          }

          onChunk?.(chunk)

          switch (chunk.type) {
            case 'content':
              setContent(chunk.content)
              break

            case 'thinking':
              setThinking((prev) => prev + chunk.content)
              break

            case 'tool_call':
              setToolCalls((prev) => [
                ...prev,
                {
                  id: chunk.toolCall.id,
                  name: chunk.toolCall.name,
                  arguments: chunk.toolCall.arguments,
                },
              ])
              break

            case 'tool_result':
              setToolCalls((prev) =>
                prev.map((tc) =>
                  tc.id === chunk.toolCallId
                    ? { ...tc, result: chunk.result }
                    : tc
                )
              )
              break

            case 'error':
              setError(new Error(chunk.error.message))
              onError?.(new Error(chunk.error.message))
              break

            case 'done':
              onComplete?.()
              break
          }
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err))
        setError(error)
        onError?.(error)
      } finally {
        setIsStreaming(false)
        abortControllerRef.current = null
      }
    },
    [onChunk, onComplete, onError]
  )

  /**
   * Stop streaming
   */
  const stop = useCallback(() => {
    abortControllerRef.current?.abort()
    setIsStreaming(false)
  }, [])

  /**
   * Reset state
   */
  const reset = useCallback(() => {
    stop()
    setContent('')
    setThinking('')
    setToolCalls([])
    setError(undefined)
  }, [stop])

  return {
    isStreaming,
    content,
    thinking,
    toolCalls,
    startStream,
    stop,
    reset,
    error,
  }
}

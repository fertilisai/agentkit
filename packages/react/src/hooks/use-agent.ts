import { useState, useCallback, useRef, useMemo } from 'react'
import type {
  ChatMessage,
  ToolCallResult,
  TokenUsage,
  Agent,
} from '@agentkit/core'
import {
  createUserMessage,
  createAssistantMessage,
  defineAgent,
} from '@agentkit/core'
import { useAgentContext } from '../provider/agent-context.js'
import { useStreaming } from './use-streaming.js'
import type { UseAgentOptions, UseAgentReturn } from './types.js'

/**
 * Hook for interacting with an agent
 *
 * @example
 * ```tsx
 * function Chat() {
 *   const { messages, send, isStreaming } = useAgent({
 *     agent: 'code-assistant'
 *   })
 *
 *   return (
 *     <div>
 *       {messages.map(m => <Message key={m.id} {...m} />)}
 *       <input onSubmit={e => send(e.target.value)} disabled={isStreaming} />
 *     </div>
 *   )
 * }
 * ```
 */
export function useAgent(options: UseAgentOptions = {}): UseAgentReturn {
  const context = useAgentContext()
  const {
    agent: agentOption,
    initialMessages = [],
    onMessage,
    onToolCall,
    onError,
    onFinish,
  } = options

  // State
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [toolCalls, setToolCalls] = useState<ToolCallResult[]>([])
  const [tokens, setTokens] = useState<TokenUsage>({
    input: 0,
    output: 0,
    total: 0,
  })
  const [error, setError] = useState<Error | undefined>()
  const [isLoading, setIsLoading] = useState(false)

  // Streaming state
  const {
    isStreaming,
    content: streamingContent,
    startStream,
    stop: stopStreaming,
    reset: resetStreaming,
  } = useStreaming({
    onError: (err) => {
      setError(err)
      onError?.(err)
    },
  })

  // Abort controller
  const abortRef = useRef<AbortController | null>(null)

  // Use ref for messages to avoid recreating send callback on every message change
  const messagesRef = useRef(messages)
  messagesRef.current = messages

  // Resolve agent
  const resolvedAgent = useMemo((): Agent | undefined => {
    if (!agentOption) {
      // Create default agent with context adapter
      const config: Parameters<typeof defineAgent>[0] = {
        name: 'default',
        adapter: context.adapter,
        tools: ['read', 'write', 'edit', 'glob', 'grep'],
      }
      if (context.sandbox) {
        config.sandbox = context.sandbox
      }
      return defineAgent(config)
    }

    if (typeof agentOption === 'string') {
      return context.getAgent(agentOption)
    }

    return agentOption
  }, [agentOption, context])

  /**
   * Send a message to the agent
   */
  const send = useCallback(
    async (content: string): Promise<void> => {
      if (!resolvedAgent) {
        const err = new Error('No agent available')
        setError(err)
        onError?.(err)
        return
      }

      setIsLoading(true)
      setError(undefined)

      // Add user message
      const userMessage = createUserMessage(content)
      setMessages((prev) => [...prev, userMessage])
      onMessage?.(userMessage)

      // Cancel any previous request and create new abort controller
      abortRef.current?.abort()
      abortRef.current = new AbortController()

      try {
        // Stream the response (use ref to get latest messages without dependency)
        const stream = resolvedAgent.stream({
          task: content,
          messages: messagesRef.current,
          abortSignal: abortRef.current.signal,
          onToolCall: (name, input) => {
            const toolResult: ToolCallResult = {
              id: `tc_${Date.now()}`,
              name,
              input,
              output: undefined,
              success: false,
              duration: 0,
              timestamp: new Date(),
            }
            setToolCalls((prev) => [...prev, toolResult])
            onToolCall?.(toolResult)
          },
        })

        // Process stream
        let finalContent = ''
        let finalTokens: TokenUsage = { input: 0, output: 0, total: 0 }

        await startStream(
          (async function* () {
            for await (const chunk of stream) {
              yield chunk

              if (chunk.type === 'content') {
                finalContent = chunk.content
              } else if (chunk.type === 'done') {
                finalTokens = chunk.usage
              }
            }
          })()
        )

        // Add assistant message
        if (finalContent) {
          const assistantMessage = createAssistantMessage(finalContent)
          setMessages((prev) => [...prev, assistantMessage])
          onMessage?.(assistantMessage)
        }

        // Update tokens
        setTokens((prev) => ({
          input: prev.input + finalTokens.input,
          output: prev.output + finalTokens.output,
          total: prev.total + finalTokens.total,
        }))

        onFinish?.({ content: finalContent, tokens: finalTokens })
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          setError(err)
          onError?.(err)
        }
      } finally {
        setIsLoading(false)
        abortRef.current = null
      }
    },
    [
      resolvedAgent,
      onMessage,
      onToolCall,
      onError,
      onFinish,
      startStream,
    ]
  )

  /**
   * Stop the current stream
   */
  const stop = useCallback(() => {
    abortRef.current?.abort()
    stopStreaming()
    setIsLoading(false)
  }, [stopStreaming])

  /**
   * Reset everything
   */
  const reset = useCallback(() => {
    stop()
    setMessages(initialMessages)
    setToolCalls([])
    setTokens({ input: 0, output: 0, total: 0 })
    setError(undefined)
    resetStreaming()
  }, [stop, initialMessages, resetStreaming])

  return {
    messages,
    isStreaming,
    isLoading,
    error,
    send,
    stop,
    reset,
    setMessages,
    toolCalls,
    tokens,
    streamingContent,
  }
}

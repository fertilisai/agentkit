import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useAgent } from './use-agent.js'
import { createTestWrapper } from '../__tests__/fixtures/test-wrapper.js'
import {
  createMockAgent,
  createMockAdapter,
  createMockMessage,
} from '../__tests__/fixtures/mock-factories.js'
import type { StreamChunk, Agent } from '@agentkit/core'

// Mock @agentkit/core functions
vi.mock('@agentkit/core', async (importOriginal) => {
  const original = await importOriginal<typeof import('@agentkit/core')>()
  return {
    ...original,
    defineAgent: vi.fn(() => ({
      name: 'default',
      run: vi.fn(),
      stream: vi.fn(),
    })),
    createUserMessage: vi.fn((content: string) => ({
      id: `user_${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date(),
    })),
    createAssistantMessage: vi.fn((content: string) => ({
      id: `asst_${Date.now()}`,
      role: 'assistant',
      content,
      timestamp: new Date(),
    })),
  }
})

import { defineAgent, createUserMessage, createAssistantMessage } from '@agentkit/core'

describe('useAgent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('initial state', () => {
    it('should have default initial values', () => {
      const { result } = renderHook(() => useAgent(), {
        wrapper: createTestWrapper(),
      })

      expect(result.current.messages).toEqual([])
      expect(result.current.isStreaming).toBe(false)
      expect(result.current.isLoading).toBe(false)
      expect(result.current.error).toBeUndefined()
      expect(result.current.toolCalls).toEqual([])
      expect(result.current.tokens).toEqual({ input: 0, output: 0, total: 0 })
      expect(result.current.streamingContent).toBe('')
    })

    it('should initialize with provided messages', () => {
      const initialMessages = [
        createMockMessage({ role: 'user', content: 'Hello' }),
        createMockMessage({ role: 'assistant', content: 'Hi there!' }),
      ]

      const { result } = renderHook(
        () => useAgent({ initialMessages }),
        { wrapper: createTestWrapper() }
      )

      expect(result.current.messages).toEqual(initialMessages)
    })
  })

  describe('send', () => {
    it('should add user message when sending', async () => {
      // Create a mock stream that completes immediately
      async function* mockStream(): AsyncIterable<StreamChunk> {
        yield { type: 'content', content: 'Response' } as StreamChunk
        yield { type: 'done', usage: { input: 10, output: 5, total: 15 } } as StreamChunk
      }

      const mockAgent = {
        name: 'test-agent',
        run: vi.fn(),
        stream: vi.fn().mockReturnValue(mockStream()),
      }

      vi.mocked(defineAgent).mockReturnValue(mockAgent as unknown as Agent)

      const { result } = renderHook(() => useAgent(), {
        wrapper: createTestWrapper(),
      })

      await act(async () => {
        await result.current.send('Hello agent')
      })

      // Should have called createUserMessage
      expect(createUserMessage).toHaveBeenCalledWith('Hello agent')
    })

    it('should call onMessage callback for user message', async () => {
      const onMessage = vi.fn()

      async function* mockStream(): AsyncIterable<StreamChunk> {
        yield { type: 'done', usage: { input: 0, output: 0, total: 0 } } as StreamChunk
      }

      const mockAgent = {
        name: 'test',
        run: vi.fn(),
        stream: vi.fn().mockReturnValue(mockStream()),
      }
      vi.mocked(defineAgent).mockReturnValue(mockAgent as unknown as Agent)

      const { result } = renderHook(
        () => useAgent({ onMessage }),
        { wrapper: createTestWrapper() }
      )

      await act(async () => {
        await result.current.send('Test')
      })

      expect(onMessage).toHaveBeenCalled()
    })

    it('should set error when no agent available', async () => {
      const onError = vi.fn()

      // Mock getAgent to return undefined for a string agent name
      const { result } = renderHook(
        () => useAgent({ agent: 'nonexistent', onError }),
        {
          wrapper: createTestWrapper({
            getAgent: () => undefined,
          }),
        }
      )

      await act(async () => {
        await result.current.send('Hello')
      })

      expect(result.current.error?.message).toBe('No agent available')
      expect(onError).toHaveBeenCalled()
    })

    it('should call onFinish when complete', async () => {
      const onFinish = vi.fn()

      async function* mockStream(): AsyncIterable<StreamChunk> {
        yield { type: 'content', content: 'Done' } as StreamChunk
        yield { type: 'done', usage: { input: 10, output: 5, total: 15 } } as StreamChunk
      }

      const mockAgent = {
        name: 'test',
        run: vi.fn(),
        stream: vi.fn().mockReturnValue(mockStream()),
      }
      vi.mocked(defineAgent).mockReturnValue(mockAgent as unknown as Agent)

      const { result } = renderHook(
        () => useAgent({ onFinish }),
        { wrapper: createTestWrapper() }
      )

      await act(async () => {
        await result.current.send('Test')
      })

      expect(onFinish).toHaveBeenCalledWith({
        content: 'Done',
        tokens: { input: 10, output: 5, total: 15 },
      })
    })
  })

  describe('stop', () => {
    it('should stop streaming and set isLoading to false', async () => {
      // Create a slow stream
      async function* slowStream(): AsyncIterable<StreamChunk> {
        yield { type: 'content', content: 'start' } as StreamChunk
        await new Promise((resolve) => setTimeout(resolve, 5000))
        yield { type: 'done', usage: { input: 0, output: 0, total: 0 } } as StreamChunk
      }

      const mockAgent = {
        name: 'test',
        run: vi.fn(),
        stream: vi.fn().mockReturnValue(slowStream()),
      }
      vi.mocked(defineAgent).mockReturnValue(mockAgent as unknown as Agent)

      const { result } = renderHook(() => useAgent(), {
        wrapper: createTestWrapper(),
      })

      // Start sending (don't await)
      act(() => {
        void result.current.send('Test')
      })

      // Wait for loading to start
      await waitFor(() => {
        expect(result.current.isLoading).toBe(true)
      })

      // Stop
      act(() => {
        result.current.stop()
      })

      expect(result.current.isLoading).toBe(false)
    })
  })

  describe('reset', () => {
    it('should reset all state to initial values', async () => {
      async function* mockStream(): AsyncIterable<StreamChunk> {
        yield { type: 'content', content: 'Response' } as StreamChunk
        yield { type: 'done', usage: { input: 10, output: 5, total: 15 } } as StreamChunk
      }

      const mockAgent = {
        name: 'test',
        run: vi.fn(),
        stream: vi.fn().mockReturnValue(mockStream()),
      }
      vi.mocked(defineAgent).mockReturnValue(mockAgent as unknown as Agent)

      const { result } = renderHook(() => useAgent(), {
        wrapper: createTestWrapper(),
      })

      // Send a message
      await act(async () => {
        await result.current.send('Test')
      })

      // Verify state changed
      expect(result.current.messages.length).toBeGreaterThan(0)

      // Reset
      act(() => {
        result.current.reset()
      })

      // Verify state reset
      expect(result.current.messages).toEqual([])
      expect(result.current.toolCalls).toEqual([])
      expect(result.current.tokens).toEqual({ input: 0, output: 0, total: 0 })
      expect(result.current.error).toBeUndefined()
    })

    it('should reset to initial messages if provided', async () => {
      const initialMessages = [
        createMockMessage({ content: 'Initial' }),
      ]

      async function* mockStream(): AsyncIterable<StreamChunk> {
        yield { type: 'done', usage: { input: 0, output: 0, total: 0 } } as StreamChunk
      }

      const mockAgent = {
        name: 'test',
        run: vi.fn(),
        stream: vi.fn().mockReturnValue(mockStream()),
      }
      vi.mocked(defineAgent).mockReturnValue(mockAgent as unknown as Agent)

      const { result } = renderHook(
        () => useAgent({ initialMessages }),
        { wrapper: createTestWrapper() }
      )

      // Send a message
      await act(async () => {
        await result.current.send('New message')
      })

      // Reset
      act(() => {
        result.current.reset()
      })

      expect(result.current.messages).toEqual(initialMessages)
    })
  })

  describe('setMessages', () => {
    it('should allow directly setting messages', () => {
      const { result } = renderHook(() => useAgent(), {
        wrapper: createTestWrapper(),
      })

      const newMessages = [
        createMockMessage({ content: 'Custom 1' }),
        createMockMessage({ content: 'Custom 2' }),
      ]

      act(() => {
        result.current.setMessages(newMessages)
      })

      expect(result.current.messages).toEqual(newMessages)
    })
  })

  describe('agent resolution', () => {
    it('should create default agent when no agent specified', () => {
      renderHook(() => useAgent(), {
        wrapper: createTestWrapper(),
      })

      expect(defineAgent).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'default',
          tools: ['read', 'write', 'edit', 'glob', 'grep'],
        })
      )
    })

    it('should lookup agent by name from context', () => {
      const mockAgent = createMockAgent({ name: 'my-agent' })
      const getAgent = vi.fn().mockReturnValue(mockAgent)

      renderHook(
        () => useAgent({ agent: 'my-agent' }),
        {
          wrapper: createTestWrapper({ getAgent }),
        }
      )

      expect(getAgent).toHaveBeenCalledWith('my-agent')
    })

    it('should use provided agent instance directly', async () => {
      async function* mockStream(): AsyncIterable<StreamChunk> {
        yield { type: 'done', usage: { input: 0, output: 0, total: 0 } } as StreamChunk
      }

      const customAgent = {
        name: 'custom',
        run: vi.fn(),
        stream: vi.fn().mockReturnValue(mockStream()),
      } as unknown as Agent

      const { result } = renderHook(
        () => useAgent({ agent: customAgent }),
        { wrapper: createTestWrapper() }
      )

      await act(async () => {
        await result.current.send('Test')
      })

      expect(customAgent.stream).toHaveBeenCalled()
    })
  })

  describe('context requirement', () => {
    it('should throw when used outside AgentProvider', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      expect(() => {
        renderHook(() => useAgent())
      }).toThrow('useAgentContext must be used within an AgentProvider')

      consoleSpy.mockRestore()
    })
  })
})

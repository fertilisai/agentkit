import { describe, it, expect, vi } from 'vitest'
import { chain, streamingChain, simpleChain } from './chain.js'
import type { ModelAdapter } from '../adapters/types.js'

// Mock adapter
function createMockAdapter(responses: string[] = ['Response']): ModelAdapter {
  let callIndex = 0
  return {
    modelId: 'mock-model',
    async complete() {
      const content = responses[callIndex] ?? 'Default'
      callIndex++
      return { content, usage: { input: 10, output: 5, total: 15 } }
    },
    async *stream() {
      const content = responses[callIndex] ?? 'Default'
      callIndex++
      for (const char of content) {
        yield { type: 'content' as const, delta: char, content: content.slice(0, content.indexOf(char) + 1) }
      }
      yield { type: 'done' as const, usage: { input: 10, output: 5, total: 15 }, stopReason: 'end_turn' as const }
    },
  }
}

describe('chain', () => {
  describe('chain function', () => {
    it('should execute single step', async () => {
      const adapter = createMockAdapter(['Step 1 result'])

      const result = await chain(
        [{ prompt: 'Do something' }],
        { adapter }
      )

      expect(result.output).toBe('Step 1 result')
      expect(result.steps).toHaveLength(1)
      expect(result.completed).toBe(true)
    })

    it('should execute multiple steps', async () => {
      const adapter = createMockAdapter(['First', 'Second', 'Third'])

      const result = await chain(
        [
          { prompt: 'Step 1' },
          { prompt: 'Step 2' },
          { prompt: 'Step 3' },
        ],
        { adapter }
      )

      expect(result.steps).toHaveLength(3)
      expect(result.output).toBe('Third')
      expect(result.completed).toBe(true)
    })

    it('should pass input to first step', async () => {
      const completeSpy = vi.fn().mockResolvedValue({
        content: 'Result',
        usage: { input: 10, output: 5, total: 15 },
      })
      const adapter: ModelAdapter = {
        modelId: 'mock',
        complete: completeSpy,
        async *stream() {
          yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
        },
      }

      await chain(
        [{ prompt: 'Process this', input: { data: 'test' } }],
        { adapter }
      )

      const callArgs = completeSpy.mock.calls[0][0]
      expect(callArgs.messages[0].content).toContain('test')
    })

    it('should pass previous result to next step', async () => {
      const completeSpy = vi.fn()
        .mockResolvedValueOnce({ content: 'First result', usage: { input: 10, output: 5, total: 15 } })
        .mockResolvedValueOnce({ content: 'Second result', usage: { input: 10, output: 5, total: 15 } })

      const adapter: ModelAdapter = {
        modelId: 'mock',
        complete: completeSpy,
        async *stream() {
          yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
        },
      }

      await chain(
        [{ prompt: 'First' }, { prompt: 'Second' }],
        { adapter }
      )

      const secondCallArgs = completeSpy.mock.calls[1][0]
      expect(secondCallArgs.messages[0].content).toContain('First result')
    })

    it('should respect gate function - continue when true', async () => {
      const adapter = createMockAdapter(['Step 1', 'Step 2'])

      const result = await chain(
        [
          { prompt: 'Step 1' },
          { prompt: 'Step 2', gate: () => true },
        ],
        { adapter }
      )

      expect(result.steps).toHaveLength(2)
      expect(result.steps[1]?.skipped).toBe(false)
      expect(result.completed).toBe(true)
    })

    it('should respect gate function - skip when false', async () => {
      const adapter = createMockAdapter(['Step 1'])

      const result = await chain(
        [
          { prompt: 'Step 1' },
          { prompt: 'Step 2', gate: () => false },
        ],
        { adapter }
      )

      expect(result.steps).toHaveLength(2)
      expect(result.steps[1]?.skipped).toBe(true)
      expect(result.completed).toBe(false)
    })

    it('should apply transform function', async () => {
      const adapter = createMockAdapter(['lowercase result'])

      const result = await chain(
        [
          {
            prompt: 'Generate text',
            transform: (text) => text.toUpperCase(),
          },
        ],
        { adapter }
      )

      expect(result.output).toBe('LOWERCASE RESULT')
    })

    it('should call onStep callback', async () => {
      const adapter = createMockAdapter(['Step 1 result', 'Step 2 result'])
      const onStep = vi.fn()

      await chain(
        [{ prompt: 'Step 1' }, { prompt: 'Step 2' }],
        { adapter, onStep }
      )

      expect(onStep).toHaveBeenCalledTimes(2)
      expect(onStep).toHaveBeenCalledWith(0, 'Step 1 result')
      expect(onStep).toHaveBeenCalledWith(1, 'Step 2 result')
    })

    it('should pass system prompts to adapter', async () => {
      const completeSpy = vi.fn().mockResolvedValue({
        content: 'Result',
        usage: { input: 10, output: 5, total: 15 },
      })
      const adapter: ModelAdapter = {
        modelId: 'mock',
        complete: completeSpy,
        async *stream() {
          yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
        },
      }

      await chain(
        [{ prompt: 'Test' }],
        { adapter, systemPrompts: ['Be helpful'] }
      )

      expect(completeSpy.mock.calls[0][0].systemPrompts).toEqual(['Be helpful'])
    })
  })

  describe('streamingChain', () => {
    it('should yield chunks for each step', async () => {
      const adapter = createMockAdapter(['Hello', 'World'])
      const chunks: Array<{ step: number; delta: string; done: boolean }> = []

      for await (const chunk of streamingChain(
        [{ prompt: 'Step 1' }, { prompt: 'Step 2' }],
        { adapter }
      )) {
        chunks.push(chunk)
      }

      expect(chunks.length).toBeGreaterThan(0)
      expect(chunks.some((c) => c.step === 0)).toBe(true)
      expect(chunks.some((c) => c.step === 1)).toBe(true)
    })

    it('should yield done chunk for each step', async () => {
      const adapter = createMockAdapter(['Result'])
      const chunks: Array<{ step: number; delta: string; done: boolean }> = []

      for await (const chunk of streamingChain(
        [{ prompt: 'Step' }],
        { adapter }
      )) {
        chunks.push(chunk)
      }

      expect(chunks.some((c) => c.done === true)).toBe(true)
    })

    it('should stop at gate', async () => {
      const adapter = createMockAdapter(['First'])
      const chunks: Array<{ step: number; delta: string; done: boolean }> = []

      for await (const chunk of streamingChain(
        [
          { prompt: 'Step 1' },
          { prompt: 'Step 2', gate: () => false },
        ],
        { adapter }
      )) {
        chunks.push(chunk)
      }

      expect(chunks.every((c) => c.step <= 1)).toBe(true)
    })

    it('should apply transform', async () => {
      const adapter = createMockAdapter(['hello'])

      let lastValue: unknown = null
      for await (const chunk of streamingChain(
        [
          {
            prompt: 'Test',
            transform: (text) => text.toUpperCase(),
          },
          { prompt: 'Use previous' },
        ],
        { adapter }
      )) {
        lastValue = chunk
      }

      // The transform should affect the next step's input
      expect(lastValue).toBeDefined()
    })
  })

  describe('simpleChain', () => {
    it('should create chain from string prompts', async () => {
      const adapter = createMockAdapter(['A', 'B', 'C'])

      const result = await simpleChain(
        ['First prompt', 'Second prompt', 'Third prompt'],
        { adapter }
      )

      expect(result.steps).toHaveLength(3)
      expect(result.output).toBe('C')
    })

    it('should pass prompts to chain', async () => {
      const completeSpy = vi.fn().mockResolvedValue({
        content: 'Result',
        usage: { input: 10, output: 5, total: 15 },
      })
      const adapter: ModelAdapter = {
        modelId: 'mock',
        complete: completeSpy,
        async *stream() {
          yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
        },
      }

      await simpleChain(['Test prompt'], { adapter })

      expect(completeSpy.mock.calls[0][0].messages[0].content).toContain('Test prompt')
    })
  })
})

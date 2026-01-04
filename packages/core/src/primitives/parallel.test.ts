import { describe, it, expect, vi } from 'vitest'
import { parallel } from './parallel.js'
import type { ModelAdapter } from '../adapters/types.js'

// Mock adapter
function createMockAdapter(responses: string[] = ['Response']): ModelAdapter {
  let callIndex = 0
  return {
    modelId: 'mock-model',
    async complete() {
      const content = responses[callIndex % responses.length] ?? 'Default'
      callIndex++
      return { content, usage: { input: 10, output: 5, total: 15 } }
    },
    async *stream() {
      yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
    },
  }
}

describe('parallel', () => {
  describe('section', () => {
    it('should execute tasks in parallel', async () => {
      const adapter = createMockAdapter(['Result 1', 'Result 2', 'Result 3'])

      const results = await parallel.section(
        [
          { prompt: 'Task 1' },
          { prompt: 'Task 2' },
          { prompt: 'Task 3' },
        ],
        { adapter }
      )

      expect(results).toHaveLength(3)
    })

    it('should include input in prompt', async () => {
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

      await parallel.section(
        [{ prompt: 'Process this', input: { data: 'test' } }],
        { adapter }
      )

      expect(completeSpy.mock.calls[0][0].messages[0].content).toContain('test')
    })

    it('should respect maxConcurrency', async () => {
      let concurrentCalls = 0
      let maxConcurrent = 0

      const adapter: ModelAdapter = {
        modelId: 'mock',
        async complete() {
          concurrentCalls++
          maxConcurrent = Math.max(maxConcurrent, concurrentCalls)
          await new Promise((resolve) => setTimeout(resolve, 10))
          concurrentCalls--
          return { content: 'Result', usage: { input: 10, output: 5, total: 15 } }
        },
        async *stream() {
          yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
        },
      }

      await parallel.section(
        Array.from({ length: 10 }, (_, i) => ({ prompt: `Task ${i}` })),
        { adapter, maxConcurrency: 2 }
      )

      expect(maxConcurrent).toBeLessThanOrEqual(2)
    })

    it('should pass system prompts', async () => {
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

      await parallel.section(
        [{ prompt: 'Task' }],
        { adapter, systemPrompts: ['Be helpful'] }
      )

      expect(completeSpy.mock.calls[0][0].systemPrompts).toEqual(['Be helpful'])
    })
  })

  describe('vote', () => {
    it('should reach consensus when all agree', async () => {
      const adapter = createMockAdapter(['yes', 'yes', 'yes'])

      const result = await parallel.vote({
        prompt: 'Is this good?',
        input: 'test',
        voters: 3,
        threshold: 0.66,
        adapter,
      })

      expect(result.consensus).toBe(true)
      expect(result.decision).toBe(true)
      expect(result.ratio).toBe(1)
    })

    it('should reach negative consensus', async () => {
      const adapter = createMockAdapter(['no', 'no', 'no'])

      const result = await parallel.vote({
        prompt: 'Is this good?',
        input: 'test',
        voters: 3,
        threshold: 0.66,
        adapter,
      })

      expect(result.consensus).toBe(true)
      expect(result.decision).toBe(false)
      expect(result.ratio).toBe(0)
    })

    it('should handle mixed votes above threshold', async () => {
      const adapter = createMockAdapter(['yes', 'yes', 'no'])

      const result = await parallel.vote({
        prompt: 'Is this good?',
        input: 'test',
        voters: 3,
        threshold: 0.5,
        adapter,
      })

      expect(result.decision).toBe(true)
      expect(result.ratio).toBeCloseTo(0.66, 1)
    })

    it('should handle mixed votes below threshold', async () => {
      const adapter = createMockAdapter(['yes', 'no', 'no'])

      const result = await parallel.vote({
        prompt: 'Is this good?',
        input: 'test',
        voters: 3,
        threshold: 0.66,
        adapter,
      })

      expect(result.decision).toBe(false)
    })

    it('should return vote array', async () => {
      const adapter = createMockAdapter(['yes', 'no', 'yes'])

      const result = await parallel.vote({
        prompt: 'Vote',
        input: 'test',
        voters: 3,
        threshold: 0.5,
        adapter,
      })

      expect(result.votes).toHaveLength(3)
      expect(result.votes.filter((v) => v)).toHaveLength(2)
    })

    it('should accept true as yes', async () => {
      const adapter = createMockAdapter(['true'])

      const result = await parallel.vote({
        prompt: 'Vote',
        input: 'test',
        voters: 1,
        threshold: 0.5,
        adapter,
      })

      expect(result.votes[0]).toBe(true)
    })

    it('should accept 1 as yes', async () => {
      const adapter = createMockAdapter(['1'])

      const result = await parallel.vote({
        prompt: 'Vote',
        input: 'test',
        voters: 1,
        threshold: 0.5,
        adapter,
      })

      expect(result.votes[0]).toBe(true)
    })
  })

  describe('ensemble', () => {
    it('should run task multiple times', async () => {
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

      await parallel.ensemble(
        { prompt: 'Generate' },
        { adapter, variations: 3 }
      )

      expect(completeSpy).toHaveBeenCalledTimes(3)
    })

    it('should use custom aggregator', async () => {
      const adapter = createMockAdapter(['short', 'medium length', 'longest response here'])

      const result = await parallel.ensemble(
        { prompt: 'Generate' },
        {
          adapter,
          variations: 3,
          aggregator: (results) => results.join(' | '),
        }
      )

      expect(result).toContain(' | ')
    })

    it('should default to longest response', async () => {
      const adapter = createMockAdapter(['short', 'medium', 'this is the longest response'])

      const result = await parallel.ensemble(
        { prompt: 'Generate' },
        { adapter, variations: 3 }
      )

      expect(result).toBe('this is the longest response')
    })
  })

  describe('withFallback', () => {
    it('should return primary result on success', async () => {
      const adapter = createMockAdapter(['Primary result'])

      const result = await parallel.withFallback(
        { prompt: 'Primary' },
        { prompt: 'Fallback' },
        { adapter }
      )

      expect(result).toBe('Primary result')
    })

    it('should use fallback on error', async () => {
      let calls = 0
      const adapter: ModelAdapter = {
        modelId: 'mock',
        async complete() {
          calls++
          if (calls === 1) {
            throw new Error('Primary failed')
          }
          return { content: 'Fallback result', usage: { input: 10, output: 5, total: 15 } }
        },
        async *stream() {
          yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
        },
      }

      const result = await parallel.withFallback(
        { prompt: 'Primary' },
        { prompt: 'Fallback' },
        { adapter }
      )

      expect(result).toBe('Fallback result')
    })
  })

  describe('race', () => {
    it('should return first completed result', async () => {
      const adapter: ModelAdapter = {
        modelId: 'mock',
        async complete({ messages }) {
          const content = messages[0]?.content as string
          if (content.includes('slow')) {
            await new Promise((resolve) => setTimeout(resolve, 100))
            return { content: 'Slow result', usage: { input: 10, output: 5, total: 15 } }
          }
          return { content: 'Fast result', usage: { input: 10, output: 5, total: 15 } }
        },
        async *stream() {
          yield { type: 'done' as const, usage: { input: 0, output: 0, total: 0 }, stopReason: 'end_turn' as const }
        },
      }

      const result = await parallel.race(
        [
          { prompt: 'slow task' },
          { prompt: 'fast task' },
        ],
        { adapter }
      )

      expect(result.result).toBe('Fast result')
      expect(result.taskIndex).toBe(1)
    })

    it('should return correct task index', async () => {
      const adapter = createMockAdapter(['Result'])

      const result = await parallel.race(
        [
          { prompt: 'Task 0' },
          { prompt: 'Task 1' },
          { prompt: 'Task 2' },
        ],
        { adapter }
      )

      expect(result.taskIndex).toBeGreaterThanOrEqual(0)
      expect(result.taskIndex).toBeLessThan(3)
    })

    it('should include input in prompt', async () => {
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

      await parallel.race(
        [{ prompt: 'Process', input: { data: 'test' } }],
        { adapter }
      )

      expect(completeSpy.mock.calls[0][0].messages[0].content).toContain('test')
    })
  })
})

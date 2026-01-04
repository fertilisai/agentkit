import { describe, it, expect, vi } from 'vitest'
import { orchestrate, staticOrchestrate } from './orchestrate.js'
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

describe('orchestrate', () => {
  describe('orchestrate function', () => {
    it('should plan and execute tasks', async () => {
      const editWorker = vi.fn().mockResolvedValue('Edit done')
      const testWorker = vi.fn().mockResolvedValue('Tests passed')

      // Mock adapter returns planned subtasks and synthesized result
      const adapter = createMockAdapter([
        JSON.stringify([
          { id: '1', worker: 'edit', task: 'Create file', dependencies: [] },
        ]),
        'Synthesized result',
      ])

      const o = orchestrate({
        planner: 'Plan tasks',
        workers: {
          edit: editWorker,
          test: testWorker,
        },
        synthesizer: 'Combine results',
        adapter,
      })

      const result = await o.run('Add feature')

      expect(editWorker).toHaveBeenCalled()
      expect(result.output).toBe('Synthesized result')
      expect(result.subtasks).toHaveLength(1)
    })

    it('should execute tasks in dependency order', async () => {
      const order: string[] = []
      const worker1 = vi.fn().mockImplementation(async () => {
        order.push('worker1')
        return 'Result 1'
      })
      const worker2 = vi.fn().mockImplementation(async () => {
        order.push('worker2')
        return 'Result 2'
      })

      const adapter = createMockAdapter([
        JSON.stringify([
          { id: '1', worker: 'first', task: 'First task', dependencies: [] },
          { id: '2', worker: 'second', task: 'Second task', dependencies: ['1'] },
        ]),
        'Done',
      ])

      const o = orchestrate({
        planner: 'Plan',
        workers: {
          first: worker1,
          second: worker2,
        },
        synthesizer: 'Synthesize',
        adapter,
      })

      await o.run('Task')

      expect(order).toEqual(['worker1', 'worker2'])
    })

    it('should pass dependency results to workers', async () => {
      const firstWorker = vi.fn().mockResolvedValue('First result')
      const secondWorker = vi.fn().mockResolvedValue('Second result')

      const adapter = createMockAdapter([
        JSON.stringify([
          { id: '1', worker: 'first', task: 'First', dependencies: [] },
          { id: '2', worker: 'second', task: 'Second', dependencies: ['1'] },
        ]),
        'Done',
      ])

      const o = orchestrate({
        planner: 'Plan',
        workers: {
          first: firstWorker,
          second: secondWorker,
        },
        synthesizer: 'Synthesize',
        adapter,
      })

      await o.run('Task')

      const secondWorkerCall = secondWorker.mock.calls[0][0]
      expect(secondWorkerCall.context['1']).toBe('First result')
    })

    it('should throw on circular dependencies', async () => {
      const adapter = createMockAdapter([
        JSON.stringify([
          { id: '1', worker: 'worker', task: 'Task 1', dependencies: ['2'] },
          { id: '2', worker: 'worker', task: 'Task 2', dependencies: ['1'] },
        ]),
      ])

      const o = orchestrate({
        planner: 'Plan',
        workers: {
          worker: vi.fn(),
        },
        synthesizer: 'Synthesize',
        adapter,
      })

      await expect(o.run('Task')).rejects.toThrow('Circular dependency')
    })

    it('should filter out subtasks with unknown worker', async () => {
      // Implementation filters invalid subtasks rather than throwing
      const adapter = createMockAdapter([
        JSON.stringify([
          { id: '1', worker: 'unknown', task: 'Task', dependencies: [] },
        ]),
        'Synthesized',
      ])

      const o = orchestrate({
        planner: 'Plan',
        workers: {
          known: vi.fn(),
        },
        synthesizer: 'Synthesize',
        adapter,
      })

      const result = await o.run('Task')
      // Unknown worker subtask is filtered out
      expect(result.subtasks).toHaveLength(0)
    })

    it('should throw if no adapter provided', async () => {
      const o = orchestrate({
        planner: 'Plan',
        workers: {},
        synthesizer: 'Synthesize',
      })

      await expect(o.run('Task')).rejects.toThrow('No adapter provided')
    })

    it('should use adapter from run if provided', async () => {
      const configAdapter = createMockAdapter(['config'])
      const runAdapter = createMockAdapter([
        JSON.stringify([]),
        'Result from run adapter',
      ])

      const o = orchestrate({
        planner: 'Plan',
        workers: {},
        synthesizer: 'Synthesize',
        adapter: configAdapter,
      })

      const result = await o.run('Task', runAdapter)

      expect(result.output).toBe('Result from run adapter')
    })

    it('should handle JSON parse errors gracefully', async () => {
      const worker = vi.fn().mockResolvedValue('Done')
      const adapter = createMockAdapter([
        'invalid json',
        'Synthesized',
      ])

      const o = orchestrate({
        planner: 'Plan',
        workers: { worker },
        synthesizer: 'Synthesize',
        adapter,
      })

      const result = await o.run('Task')

      // Should fall back to single task
      expect(worker).toHaveBeenCalled()
    })

    it('should filter invalid subtasks', async () => {
      const worker = vi.fn().mockResolvedValue('Done')
      const adapter = createMockAdapter([
        JSON.stringify([
          { id: '1', worker: 'worker', task: 'Valid' },
          { id: '2', worker: 'unknown', task: 'Invalid worker' },
          { id: null, worker: 'worker', task: 'No id' },
        ]),
        'Done',
      ])

      const o = orchestrate({
        planner: 'Plan',
        workers: { worker },
        synthesizer: 'Synthesize',
        adapter,
      })

      const result = await o.run('Task')

      // Only valid subtask should be executed
      expect(worker).toHaveBeenCalledTimes(1)
    })

    it('should return plan from plan method', async () => {
      const adapter = createMockAdapter([
        JSON.stringify([
          { id: '1', worker: 'edit', task: 'Create file', dependencies: [] },
          { id: '2', worker: 'test', task: 'Run tests', dependencies: ['1'] },
        ]),
      ])

      const o = orchestrate({
        planner: 'Plan tasks',
        workers: {
          edit: vi.fn(),
          test: vi.fn(),
        },
        synthesizer: 'Synthesize',
        adapter,
      })

      const plan = await o.plan('Add feature', adapter)

      expect(plan).toHaveLength(2)
      expect(plan[0]?.id).toBe('1')
      expect(plan[1]?.dependencies).toContain('1')
    })

    it('should handle object handlers with handle method', async () => {
      const handler = {
        handle: vi.fn().mockResolvedValue('Handler result'),
      }

      const adapter = createMockAdapter([
        JSON.stringify([{ id: '1', worker: 'worker', task: 'Task', dependencies: [] }]),
        'Done',
      ])

      const o = orchestrate({
        planner: 'Plan',
        workers: { worker: handler },
        synthesizer: 'Synthesize',
        adapter,
      })

      await o.run('Task')

      expect(handler.handle).toHaveBeenCalled()
    })
  })

  describe('staticOrchestrate', () => {
    it('should execute steps in order', async () => {
      const order: string[] = []
      const worker1 = vi.fn().mockImplementation(async () => {
        order.push('step1')
        return 'Result 1'
      })
      const worker2 = vi.fn().mockImplementation(async () => {
        order.push('step2')
        return 'Result 2'
      })

      const o = staticOrchestrate({
        steps: [
          { worker: 'first', task: 'First task' },
          { worker: 'second', task: 'Second task' },
        ],
        workers: {
          first: worker1,
          second: worker2,
        },
      })

      const results = await o.run()

      expect(order).toEqual(['step1', 'step2'])
      expect(results).toHaveLength(2)
    })

    it('should pass initial input to first step', async () => {
      const worker = vi.fn().mockResolvedValue('Done')

      const o = staticOrchestrate({
        steps: [{ worker: 'worker', task: 'Process' }],
        workers: { worker },
      })

      await o.run({ data: 'initial' })

      expect(worker.mock.calls[0][0].input).toEqual({ data: 'initial' })
    })

    it('should pass previous result to next step', async () => {
      const worker1 = vi.fn().mockResolvedValue('First result')
      const worker2 = vi.fn().mockResolvedValue('Second result')

      const o = staticOrchestrate({
        steps: [
          { worker: 'first', task: 'First' },
          { worker: 'second', task: 'Second' },
        ],
        workers: {
          first: worker1,
          second: worker2,
        },
      })

      await o.run()

      expect(worker2.mock.calls[0][0].input).toBe('First result')
    })

    it('should include previous results array', async () => {
      const callArgs: unknown[] = []
      const worker = vi.fn().mockImplementation(async (args) => {
        callArgs.push(JSON.parse(JSON.stringify(args)))
        return `Result ${callArgs.length}`
      })

      const o = staticOrchestrate({
        steps: [
          { worker: 'w', task: 'Step 1' },
          { worker: 'w', task: 'Step 2' },
          { worker: 'w', task: 'Step 3' },
        ],
        workers: {
          w: worker,
        },
      })

      await o.run()

      // First call has empty previousResults
      expect((callArgs[0] as any).previousResults).toEqual([])

      // Second call has first result
      expect((callArgs[1] as any).previousResults).toEqual(['Result 1'])

      // Third call has first two results
      expect((callArgs[2] as any).previousResults).toEqual(['Result 1', 'Result 2'])
    })

    it('should throw on unknown worker', async () => {
      const o = staticOrchestrate({
        steps: [{ worker: 'unknown', task: 'Task' }],
        workers: {},
      })

      await expect(o.run()).rejects.toThrow('Unknown worker: unknown')
    })

    it('should handle object handlers', async () => {
      const handler = {
        handle: vi.fn().mockResolvedValue('Result'),
      }

      const o = staticOrchestrate({
        steps: [{ worker: 'worker', task: 'Task' }],
        workers: { worker: handler },
      })

      await o.run()

      expect(handler.handle).toHaveBeenCalled()
    })

    it('should return all results', async () => {
      const o = staticOrchestrate({
        steps: [
          { worker: 'w', task: 'Step 1' },
          { worker: 'w', task: 'Step 2' },
          { worker: 'w', task: 'Step 3' },
        ],
        workers: {
          w: vi.fn()
            .mockResolvedValueOnce('A')
            .mockResolvedValueOnce('B')
            .mockResolvedValueOnce('C'),
        },
      })

      const results = await o.run()

      expect(results).toEqual(['A', 'B', 'C'])
    })
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

// Define mock types locally to avoid import resolution issues
interface WorkflowDefinition {
  name: string
  steps: Array<{ id: string; prompt?: string }>
}

interface StepResult {
  stepId: string
  status: string
  output?: unknown
  startTime: number
  duration: number
}

// Mock executeWorkflow function
const mockExecuteWorkflow = vi.fn()

// Mock the workflow module before importing the hook
vi.mock('@agentkit/core/workflow', () => ({
  executeWorkflow: (...args: unknown[]) => mockExecuteWorkflow(...args),
  createWorkflowRunner: vi.fn(),
}))

// Import hook after mock is set up
import { useWorkflow } from './use-workflow.js'

describe('useWorkflow', () => {
  const mockWorkflow: WorkflowDefinition = {
    name: 'test-workflow',
    steps: [
      { id: 'step1', prompt: 'First step' },
      { id: 'step2', prompt: 'Second step' },
    ],
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('initial state', () => {
    it('should start with idle status', () => {
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      expect(result.current.status).toBe('idle')
      expect(result.current.progress).toBe(0)
      expect(result.current.currentStep).toBeNull()
      expect(result.current.steps).toEqual([])
      expect(result.current.outputs).toBeUndefined()
      expect(result.current.error).toBeUndefined()
      expect(result.current.duration).toBe(0)
    })

    it('should provide control functions', () => {
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      expect(typeof result.current.start).toBe('function')
      expect(typeof result.current.pause).toBe('function')
      expect(typeof result.current.resume).toBe('function')
      expect(typeof result.current.cancel).toBe('function')
      expect(typeof result.current.reset).toBe('function')
    })
  })

  describe('workflow execution', () => {
    it('should execute workflow on start', async () => {
      mockExecuteWorkflow.mockResolvedValue({
        status: 'completed',
        steps: [],
        duration: 100,
        outputs: { result: 'success' },
      })

      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(mockExecuteWorkflow).toHaveBeenCalledWith(
        mockWorkflow,
        expect.objectContaining({
          inputs: {},
        })
      )
    })

    it('should pass inputs to workflow', async () => {
      mockExecuteWorkflow.mockResolvedValue({
        status: 'completed',
        steps: [],
        duration: 100,
      })

      const { result } = renderHook(() =>
        useWorkflow({
          workflow: mockWorkflow,
          defaultInputs: { name: 'World' },
        })
      )

      await act(async () => {
        await result.current.start({ greeting: 'Hello' })
      })

      expect(mockExecuteWorkflow).toHaveBeenCalledWith(
        mockWorkflow,
        expect.objectContaining({
          inputs: { name: 'World', greeting: 'Hello' },
        })
      )
    })

    it('should update status during execution', async () => {
      let resolveExecution: (value: unknown) => void
      mockExecuteWorkflow.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveExecution = resolve
          })
      )

      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      expect(result.current.status).toBe('idle')

      // Start workflow
      let startPromise: Promise<void>
      act(() => {
        startPromise = result.current.start()
      })

      // Should be running
      expect(result.current.status).toBe('running')

      // Complete the workflow
      await act(async () => {
        resolveExecution!({
          status: 'completed',
          steps: [],
          duration: 100,
        })
        await startPromise
      })

      expect(result.current.status).toBe('completed')
    })

    it('should set outputs on completion', async () => {
      mockExecuteWorkflow.mockResolvedValue({
        status: 'completed',
        steps: [],
        duration: 100,
        outputs: { result: 'success', count: 42 },
      })

      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(result.current.outputs).toEqual({ result: 'success', count: 42 })
    })

    it('should set error on failure', async () => {
      mockExecuteWorkflow.mockResolvedValue({
        status: 'failed',
        steps: [],
        duration: 50,
        error: 'Something went wrong',
      })

      const onError = vi.fn()
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow, onError })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(result.current.status).toBe('failed')
      expect(result.current.error?.message).toBe('Something went wrong')
      expect(onError).toHaveBeenCalled()
    })

    it('should handle thrown errors', async () => {
      mockExecuteWorkflow.mockRejectedValue(new Error('Execution error'))

      const onError = vi.fn()
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow, onError })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(result.current.status).toBe('failed')
      expect(result.current.error?.message).toBe('Execution error')
      expect(onError).toHaveBeenCalledWith(expect.any(Error))
    })
  })

  describe('step callbacks', () => {
    it('should call onStepStart callback', async () => {
      mockExecuteWorkflow.mockImplementation(async (workflow, options) => {
        options?.onStepStart?.(mockWorkflow.steps[0]!)
        return { status: 'completed', steps: [], duration: 100 }
      })

      const onStepStart = vi.fn()
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow, onStepStart })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(onStepStart).toHaveBeenCalledWith(mockWorkflow.steps[0])
    })

    it('should call onStepComplete callback', async () => {
      const stepResult: StepResult = {
        stepId: 'step1',
        status: 'completed',
        output: 'Step output',
        startTime: Date.now(),
        duration: 50,
      }

      mockExecuteWorkflow.mockImplementation(async (workflow, options) => {
        await options?.onStepComplete?.(mockWorkflow.steps[0]!, stepResult)
        return { status: 'completed', steps: [stepResult], duration: 100 }
      })

      const onStepComplete = vi.fn()
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow, onStepComplete })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(onStepComplete).toHaveBeenCalledWith(
        mockWorkflow.steps[0],
        stepResult
      )
    })

    it('should call onComplete callback', async () => {
      const workflowResult = {
        status: 'completed' as const,
        steps: [],
        duration: 100,
        outputs: { done: true },
      }

      mockExecuteWorkflow.mockResolvedValue(workflowResult)

      const onComplete = vi.fn()
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow, onComplete })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(onComplete).toHaveBeenCalledWith(workflowResult)
    })
  })

  describe('progress tracking', () => {
    it('should track progress as steps complete', async () => {
      const stepResults: StepResult[] = [
        { stepId: 'step1', status: 'completed', startTime: Date.now(), duration: 50 },
        { stepId: 'step2', status: 'completed', startTime: Date.now(), duration: 50 },
      ]

      mockExecuteWorkflow.mockImplementation(async (workflow, options) => {
        await options?.onStepComplete?.(mockWorkflow.steps[0]!, stepResults[0]!)
        await options?.onStepComplete?.(mockWorkflow.steps[1]!, stepResults[1]!)
        return { status: 'completed', steps: stepResults, duration: 100 }
      })

      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      await act(async () => {
        await result.current.start()
      })

      // Progress should be 100% (2/2 steps)
      expect(result.current.progress).toBe(100)
      expect(result.current.steps).toHaveLength(2)
    })

    it('should handle workflow with no steps', () => {
      const emptyWorkflow: WorkflowDefinition = {
        name: 'empty',
        steps: [],
      }

      const { result } = renderHook(() =>
        useWorkflow({ workflow: emptyWorkflow })
      )

      expect(result.current.progress).toBe(0)
    })
  })

  describe('cancel', () => {
    it('should cancel running workflow', async () => {
      let resolveExecution: (value: unknown) => void
      mockExecuteWorkflow.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveExecution = resolve
          })
      )

      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      // Start workflow
      act(() => {
        result.current.start()
      })

      expect(result.current.status).toBe('running')

      // Cancel it
      act(() => {
        result.current.cancel()
      })

      expect(result.current.status).toBe('cancelled')
    })
  })

  describe('reset', () => {
    it('should reset to initial state', async () => {
      mockExecuteWorkflow.mockResolvedValue({
        status: 'completed',
        steps: [{ stepId: 'step1', status: 'completed', startTime: Date.now(), duration: 50 }],
        duration: 100,
        outputs: { result: 'test' },
      })

      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(result.current.status).toBe('completed')
      expect(result.current.steps.length).toBeGreaterThan(0)

      act(() => {
        result.current.reset()
      })

      expect(result.current.status).toBe('idle')
      expect(result.current.steps).toEqual([])
      expect(result.current.outputs).toBeUndefined()
      expect(result.current.progress).toBe(0)
      expect(result.current.duration).toBe(0)
    })
  })

  describe('pause and resume', () => {
    it('should pause only when running', () => {
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      // Pause should do nothing when idle
      act(() => {
        result.current.pause()
      })

      expect(result.current.status).toBe('idle')
    })

    it('should resume only when paused', () => {
      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      // Resume should do nothing when not paused
      act(() => {
        result.current.resume()
      })

      expect(result.current.status).toBe('idle')
    })
  })

  describe('duration tracking', () => {
    it('should track duration on completion', async () => {
      mockExecuteWorkflow.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve({
                status: 'completed',
                steps: [],
                duration: 100,
              })
            }, 50)
          })
      )

      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(result.current.duration).toBeGreaterThan(0)
    })

    it('should track duration on failure', async () => {
      mockExecuteWorkflow.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve({
                status: 'failed',
                steps: [],
                duration: 50,
                error: 'Failed',
              })
            }, 30)
          })
      )

      const { result } = renderHook(() =>
        useWorkflow({ workflow: mockWorkflow })
      )

      await act(async () => {
        await result.current.start()
      })

      expect(result.current.duration).toBeGreaterThan(0)
    })
  })
})

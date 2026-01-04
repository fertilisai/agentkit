import { describe, it, expect, vi } from 'vitest'
import { z } from 'zod'
import { toolDefinition, createTool, wrapTool } from './tool-definition.js'

describe('toolDefinition', () => {
  const inputSchema = z.object({
    path: z.string(),
  })

  const outputSchema = z.object({
    content: z.string(),
    size: z.number(),
  })

  it('should create tool builder', () => {
    const builder = toolDefinition({
      name: 'read',
      description: 'Read a file',
      inputSchema,
    })

    expect(builder.name).toBe('read')
    expect(builder.description).toBe('Read a file')
    expect(builder.inputSchema).toBe(inputSchema)
  })

  it('should set default needsApproval to false', () => {
    const builder = toolDefinition({
      name: 'read',
      description: 'Read a file',
      inputSchema,
    })

    expect(builder.needsApproval).toBe(false)
  })

  it('should allow custom needsApproval', () => {
    const builder = toolDefinition({
      name: 'write',
      description: 'Write a file',
      inputSchema,
      needsApproval: true,
    })

    expect(builder.needsApproval).toBe(true)
  })

  it('should set default tags to empty array', () => {
    const builder = toolDefinition({
      name: 'read',
      description: 'Read a file',
      inputSchema,
    })

    expect(builder.tags).toEqual([])
  })

  it('should allow custom tags', () => {
    const builder = toolDefinition({
      name: 'read',
      description: 'Read a file',
      inputSchema,
      tags: ['filesystem', 'readonly'],
    })

    expect(builder.tags).toEqual(['filesystem', 'readonly'])
  })

  describe('server', () => {
    it('should create executable tool', async () => {
      const tool = toolDefinition({
        name: 'read',
        description: 'Read a file',
        inputSchema,
        outputSchema,
      }).server(async ({ path }) => ({
        content: `Content of ${path}`,
        size: 100,
      }))

      const result = await tool.execute({ path: 'test.txt' })

      expect(result.content).toBe('Content of test.txt')
      expect(result.size).toBe(100)
    })

    it('should validate input', async () => {
      const tool = toolDefinition({
        name: 'read',
        description: 'Read a file',
        inputSchema,
      }).server(async ({ path }) => ({ path }))

      // Invalid input should throw
      await expect(tool.execute({ invalid: 'input' } as any)).rejects.toThrow()
    })

    it('should validate output when schema provided', async () => {
      const tool = toolDefinition({
        name: 'read',
        description: 'Read a file',
        inputSchema,
        outputSchema: z.object({
          content: z.string(),
          size: z.number(),
        }),
      }).server(async () => ({
        content: 'hello',
        size: 'not a number', // Invalid
      } as any))

      await expect(tool.execute({ path: 'test.txt' })).rejects.toThrow()
    })

    it('should work without output schema', async () => {
      const tool = toolDefinition({
        name: 'read',
        description: 'Read a file',
        inputSchema,
      }).server(async ({ path }) => ({ anything: 'goes', path }))

      const result = await tool.execute({ path: 'test.txt' })
      expect(result.anything).toBe('goes')
    })
  })
})

describe('createTool', () => {
  const inputSchema = z.object({
    value: z.number(),
  })

  const outputSchema = z.object({
    doubled: z.number(),
  })

  it('should create tool directly', async () => {
    const tool = createTool({
      name: 'double',
      description: 'Double a number',
      inputSchema,
      outputSchema,
      execute: async ({ value }) => ({ doubled: value * 2 }),
    })

    const result = await tool.execute({ value: 5 })
    expect(result.doubled).toBe(10)
  })

  it('should validate input', async () => {
    const tool = createTool({
      name: 'double',
      description: 'Double a number',
      inputSchema,
      execute: async ({ value }) => ({ doubled: value * 2 }),
    })

    await expect(tool.execute({ value: 'not a number' } as any)).rejects.toThrow()
  })

  it('should validate output', async () => {
    const tool = createTool({
      name: 'double',
      description: 'Double a number',
      inputSchema,
      outputSchema,
      execute: async () => ({ doubled: 'invalid' } as any),
    })

    await expect(tool.execute({ value: 5 })).rejects.toThrow()
  })

  it('should set properties correctly', () => {
    const tool = createTool({
      name: 'test',
      description: 'Test tool',
      inputSchema,
      needsApproval: true,
      tags: ['test'],
      execute: async () => ({}),
    })

    expect(tool.name).toBe('test')
    expect(tool.description).toBe('Test tool')
    expect(tool.needsApproval).toBe(true)
    expect(tool.tags).toEqual(['test'])
  })
})

describe('wrapTool', () => {
  const inputSchema = z.object({
    value: z.number(),
  })

  const outputSchema = z.object({
    result: z.number(),
  })

  const baseTool = createTool({
    name: 'add',
    description: 'Add 10',
    inputSchema,
    outputSchema,
    execute: async ({ value }) => ({ result: value + 10 }),
  })

  it('should execute tool without modifying', async () => {
    const wrapped = wrapTool(baseTool, {})

    const result = await wrapped.execute({ value: 5 })
    expect(result.result).toBe(15)
  })

  it('should call before hook', async () => {
    const before = vi.fn().mockResolvedValue(undefined)
    const wrapped = wrapTool(baseTool, { before })

    await wrapped.execute({ value: 5 })

    expect(before).toHaveBeenCalledWith({ value: 5 })
  })

  it('should transform input in before hook', async () => {
    const wrapped = wrapTool(baseTool, {
      before: async (input) => ({ ...input, value: input.value * 2 }),
    })

    const result = await wrapped.execute({ value: 5 })
    expect(result.result).toBe(20) // (5 * 2) + 10
  })

  it('should call after hook', async () => {
    const after = vi.fn().mockResolvedValue({ result: 100 })
    const wrapped = wrapTool(baseTool, { after })

    const result = await wrapped.execute({ value: 5 })

    expect(after).toHaveBeenCalled()
    expect(result.result).toBe(100)
  })

  it('should transform output in after hook', async () => {
    const wrapped = wrapTool(baseTool, {
      after: async (output) => ({ result: output.result * 2 }),
    })

    const result = await wrapped.execute({ value: 5 })
    expect(result.result).toBe(30) // (5 + 10) * 2
  })

  it('should handle errors with onError hook', async () => {
    const errorTool = createTool({
      name: 'error',
      description: 'Throws error',
      inputSchema,
      execute: async () => {
        throw new Error('Original error')
      },
    })

    const wrapped = wrapTool(errorTool, {
      onError: async (error) => {
        throw new Error(`Wrapped: ${error.message}`)
      },
    })

    await expect(wrapped.execute({ value: 5 })).rejects.toThrow('Wrapped: Original error')
  })

  it('should propagate errors without onError hook', async () => {
    const errorTool = createTool({
      name: 'error',
      description: 'Throws error',
      inputSchema,
      execute: async () => {
        throw new Error('Original error')
      },
    })

    const wrapped = wrapTool(errorTool, {})

    await expect(wrapped.execute({ value: 5 })).rejects.toThrow('Original error')
  })

  it('should preserve tool properties', () => {
    const wrapped = wrapTool(baseTool, {})

    expect(wrapped.name).toBe(baseTool.name)
    expect(wrapped.description).toBe(baseTool.description)
    expect(wrapped.inputSchema).toBe(baseTool.inputSchema)
  })
})

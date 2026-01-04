import { describe, it, expect, vi } from 'vitest'
import { z } from 'zod'
import {
  createBuiltinTool,
  validatePath,
  validateWriteSize,
  getRoot,
  validateCommand,
} from './factory.js'
import type { SandboxContext } from '../../sandbox/index.js'

// Mock sandbox context
function createMockSandbox(overrides: Partial<SandboxContext> = {}): SandboxContext {
  return {
    root: '/sandbox/root',
    validatePath: vi.fn((path: string) => `/sandbox/root/${path}`),
    validateWriteSize: vi.fn(),
    validateCommand: vi.fn(() => true),
    ...overrides,
  } as SandboxContext
}

describe('createBuiltinTool', () => {
  const inputSchema = z.object({
    name: z.string(),
  })

  const outputSchema = z.object({
    greeting: z.string(),
  })

  it('creates a factory function', () => {
    const factory = createBuiltinTool({
      name: 'greet',
      description: 'Say hello',
      inputSchema,
      outputSchema,
      tags: ['test'],
      execute: async (input) => ({ greeting: `Hello, ${input.name}!` }),
    })

    expect(typeof factory).toBe('function')
  })

  it('factory creates a valid tool', () => {
    const factory = createBuiltinTool({
      name: 'greet',
      description: 'Say hello',
      inputSchema,
      outputSchema,
      tags: ['test'],
      execute: async (input) => ({ greeting: `Hello, ${input.name}!` }),
    })

    const tool = factory()

    expect(tool.name).toBe('greet')
    expect(tool.description).toBe('Say hello')
    expect(tool.tags).toEqual(['test'])
    expect(tool.needsApproval).toBe(false)
    expect(typeof tool.execute).toBe('function')
  })

  it('tool executes correctly without sandbox', async () => {
    const factory = createBuiltinTool({
      name: 'greet',
      description: 'Say hello',
      inputSchema,
      outputSchema,
      tags: ['test'],
      execute: async (input) => ({ greeting: `Hello, ${input.name}!` }),
    })

    const tool = factory()
    const result = await tool.execute({ name: 'World' })

    expect(result).toEqual({ greeting: 'Hello, World!' })
  })

  it('tool receives sandbox context', async () => {
    const executeFn = vi.fn().mockResolvedValue({ greeting: 'test' })

    const factory = createBuiltinTool({
      name: 'greet',
      description: 'Say hello',
      inputSchema,
      outputSchema,
      tags: ['test'],
      execute: executeFn,
    })

    const sandbox = createMockSandbox()
    const tool = factory(sandbox)
    await tool.execute({ name: 'test' })

    expect(executeFn).toHaveBeenCalledWith({ name: 'test' }, sandbox)
  })

  it('respects needsApproval option', () => {
    const factory = createBuiltinTool({
      name: 'dangerous',
      description: 'Dangerous tool',
      inputSchema,
      outputSchema,
      tags: ['danger'],
      needsApproval: true,
      execute: async (input) => ({ greeting: input.name }),
    })

    const tool = factory()
    expect(tool.needsApproval).toBe(true)
  })

  it('validates input against schema', async () => {
    const factory = createBuiltinTool({
      name: 'greet',
      description: 'Say hello',
      inputSchema,
      outputSchema,
      tags: ['test'],
      execute: async (input) => ({ greeting: `Hello, ${input.name}!` }),
    })

    const tool = factory()

    await expect(tool.execute({ invalid: 'field' } as never)).rejects.toThrow()
  })
})

describe('validatePath', () => {
  it('returns path as-is when no sandbox', () => {
    const result = validatePath('/some/path')
    expect(result).toBe('/some/path')
  })

  it('calls sandbox.validatePath when sandbox provided', () => {
    const sandbox = createMockSandbox()
    const result = validatePath('relative/path', sandbox)

    expect(sandbox.validatePath).toHaveBeenCalledWith('relative/path')
    expect(result).toBe('/sandbox/root/relative/path')
  })

  it('throws when sandbox rejects path', () => {
    const sandbox = createMockSandbox({
      validatePath: vi.fn(() => {
        throw new Error('Path outside sandbox')
      }),
    })

    expect(() => validatePath('../escape', sandbox)).toThrow('Path outside sandbox')
  })
})

describe('validateWriteSize', () => {
  it('does nothing when no sandbox', () => {
    expect(() => validateWriteSize(1000, '/path')).not.toThrow()
  })

  it('calls sandbox.validateWriteSize when sandbox provided', () => {
    const sandbox = createMockSandbox()
    validateWriteSize(1000, '/path', sandbox)

    expect(sandbox.validateWriteSize).toHaveBeenCalledWith(1000, '/path')
  })

  it('throws when sandbox rejects size', () => {
    const sandbox = createMockSandbox({
      validateWriteSize: vi.fn(() => {
        throw new Error('File too large')
      }),
    })

    expect(() => validateWriteSize(999999999, '/path', sandbox)).toThrow('File too large')
  })
})

describe('getRoot', () => {
  it('returns process.cwd() when no sandbox', () => {
    const result = getRoot()
    expect(result).toBe(process.cwd())
  })

  it('returns sandbox.root when sandbox provided', () => {
    const sandbox = createMockSandbox({ root: '/custom/root' })
    const result = getRoot(sandbox)

    expect(result).toBe('/custom/root')
  })
})

describe('validateCommand', () => {
  it('returns true when no sandbox', () => {
    const result = validateCommand('any command')
    expect(result).toBe(true)
  })

  it('calls sandbox.validateCommand when sandbox provided', () => {
    const sandbox = createMockSandbox()
    const result = validateCommand('ls -la', sandbox)

    expect(sandbox.validateCommand).toHaveBeenCalledWith('ls -la')
    expect(result).toBe(true)
  })

  it('throws when sandbox rejects command', () => {
    const sandbox = createMockSandbox({
      validateCommand: vi.fn(() => {
        throw new Error('Command not allowed')
      }),
    })

    expect(() => validateCommand('rm -rf /', sandbox)).toThrow('Command not allowed')
  })
})

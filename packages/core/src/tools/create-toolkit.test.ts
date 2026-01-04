import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { z } from 'zod'
import {
  createToolkit,
  mergeToolkits,
  getDefaultToolkit,
  getFilesystemToolkit,
} from './create-toolkit.js'
import { toolDefinition } from './tool-definition.js'
import type { Tool, BuiltinToolName } from './types.js'
import type { SandboxContext } from '../sandbox/index.js'

/**
 * Create a mock custom tool for testing
 */
function createMockTool(name: string, description = 'A mock tool'): Tool {
  const inputSchema = z.object({
    input: z.string(),
  })
  const outputSchema = z.object({
    output: z.string(),
  })

  return toolDefinition({
    name,
    description,
    inputSchema,
    outputSchema,
  }).server(async (input) => ({ output: `processed: ${input.input}` })) as unknown as Tool
}

/**
 * Create a mock sandbox context
 */
function createMockSandbox(): SandboxContext {
  return {
    root: '/test/root',
    allowed: ['/test/root'],
    blocked: ['/test/root/secret'],
    validatePath: vi.fn().mockResolvedValue(true),
    resolvePath: vi.fn((p: string) => `/test/root/${p}`),
  } as unknown as SandboxContext
}

describe('createToolkit', () => {
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    consoleWarnSpy.mockRestore()
  })

  describe('default options', () => {
    it('should create toolkit with default name', () => {
      const toolkit = createToolkit()

      expect(toolkit.name).toBe('default')
    })

    it('should create toolkit with default description', () => {
      const toolkit = createToolkit()

      expect(toolkit.description).toBe('Default toolkit')
    })

    it('should create empty toolkit by default', () => {
      const toolkit = createToolkit()

      expect(toolkit.tools).toHaveLength(0)
      expect(toolkit.getToolNames()).toHaveLength(0)
    })
  })

  describe('custom name and description', () => {
    it('should use custom name', () => {
      const toolkit = createToolkit({
        name: 'my-toolkit',
      })

      expect(toolkit.name).toBe('my-toolkit')
    })

    it('should use custom description', () => {
      const toolkit = createToolkit({
        description: 'My custom toolkit',
      })

      expect(toolkit.description).toBe('My custom toolkit')
    })
  })

  describe('builtinTools option', () => {
    it('should include specified built-in tools', () => {
      const toolkit = createToolkit({
        builtinTools: ['read', 'write'],
      })

      expect(toolkit.tools).toHaveLength(2)
      expect(toolkit.hasTool('read')).toBe(true)
      expect(toolkit.hasTool('write')).toBe(true)
    })

    it('should include all built-in tools when set to "all"', () => {
      const toolkit = createToolkit({
        builtinTools: 'all',
      })

      // All 8 built-in tools: glob, grep, read, write, edit, bash, webSearch, webFetch
      expect(toolkit.tools.length).toBe(8)
      expect(toolkit.hasTool('glob')).toBe(true)
      expect(toolkit.hasTool('grep')).toBe(true)
      expect(toolkit.hasTool('read')).toBe(true)
      expect(toolkit.hasTool('write')).toBe(true)
      expect(toolkit.hasTool('edit')).toBe(true)
      expect(toolkit.hasTool('bash')).toBe(true)
      expect(toolkit.hasTool('webSearch')).toBe(true)
      expect(toolkit.hasTool('webFetch')).toBe(true)
    })

    it('should handle empty builtinTools array', () => {
      const toolkit = createToolkit({
        builtinTools: [],
      })

      expect(toolkit.tools).toHaveLength(0)
    })

    it('should create each built-in tool type', () => {
      const allTools: BuiltinToolName[] = [
        'glob',
        'grep',
        'read',
        'write',
        'edit',
        'bash',
        'webSearch',
        'webFetch',
      ]

      for (const toolName of allTools) {
        const toolkit = createToolkit({
          builtinTools: [toolName],
        })

        expect(toolkit.hasTool(toolName)).toBe(true)
        expect(toolkit.getTool(toolName)?.name).toBe(toolName)
      }
    })
  })

  describe('customTools option', () => {
    it('should include custom tools', () => {
      const myTool = createMockTool('myTool')
      const toolkit = createToolkit({
        customTools: [myTool],
      })

      expect(toolkit.hasTool('myTool')).toBe(true)
      expect(toolkit.getTool('myTool')).toBe(myTool)
    })

    it('should combine built-in and custom tools', () => {
      const myTool = createMockTool('myTool')
      const toolkit = createToolkit({
        builtinTools: ['read'],
        customTools: [myTool],
      })

      expect(toolkit.tools).toHaveLength(2)
      expect(toolkit.hasTool('read')).toBe(true)
      expect(toolkit.hasTool('myTool')).toBe(true)
    })

    it('should handle multiple custom tools', () => {
      const tool1 = createMockTool('tool1')
      const tool2 = createMockTool('tool2')
      const tool3 = createMockTool('tool3')

      const toolkit = createToolkit({
        customTools: [tool1, tool2, tool3],
      })

      expect(toolkit.tools).toHaveLength(3)
      expect(toolkit.getToolNames()).toEqual(['tool1', 'tool2', 'tool3'])
    })
  })

  describe('tool deduplication', () => {
    it('should warn on duplicate tool names', () => {
      const tool1 = createMockTool('duplicate')
      const tool2 = createMockTool('duplicate')

      createToolkit({
        customTools: [tool1, tool2],
      })

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        '[AgentKit:Tools]',
        'Duplicate tool name: duplicate. Later definition wins.'
      )
    })

    it('should use later definition on duplicate', () => {
      const tool1 = createMockTool('duplicate', 'First')
      const tool2 = createMockTool('duplicate', 'Second')

      const toolkit = createToolkit({
        customTools: [tool1, tool2],
      })

      expect(toolkit.getTool('duplicate')?.description).toBe('Second')
    })

    it('should warn when custom tool overrides built-in', () => {
      const customRead = createMockTool('read', 'Custom read')

      createToolkit({
        builtinTools: ['read'],
        customTools: [customRead],
      })

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        '[AgentKit:Tools]',
        'Duplicate tool name: read. Later definition wins.'
      )
    })
  })

  describe('sandbox parameter', () => {
    it('should pass sandbox to built-in tools', () => {
      const sandbox = createMockSandbox()
      const toolkit = createToolkit({
        builtinTools: ['read', 'write'],
        sandbox,
      })

      // Tools should be created (we can't easily verify sandbox was passed
      // but we can verify the tools work)
      expect(toolkit.hasTool('read')).toBe(true)
      expect(toolkit.hasTool('write')).toBe(true)
    })
  })

  describe('toolkit methods', () => {
    let toolkit: ReturnType<typeof createToolkit>

    beforeEach(() => {
      toolkit = createToolkit({
        builtinTools: ['read', 'write', 'glob'],
      })
    })

    describe('getTool()', () => {
      it('should return tool by name', () => {
        const tool = toolkit.getTool('read')

        expect(tool).toBeDefined()
        expect(tool?.name).toBe('read')
      })

      it('should return undefined for non-existent tool', () => {
        expect(toolkit.getTool('nonexistent')).toBeUndefined()
      })
    })

    describe('hasTool()', () => {
      it('should return true for existing tool', () => {
        expect(toolkit.hasTool('read')).toBe(true)
      })

      it('should return false for non-existent tool', () => {
        expect(toolkit.hasTool('nonexistent')).toBe(false)
      })
    })

    describe('getToolNames()', () => {
      it('should return all tool names', () => {
        const names = toolkit.getToolNames()

        expect(names).toContain('read')
        expect(names).toContain('write')
        expect(names).toContain('glob')
        expect(names).toHaveLength(3)
      })

      it('should return empty array for empty toolkit', () => {
        const emptyToolkit = createToolkit()
        expect(emptyToolkit.getToolNames()).toEqual([])
      })
    })
  })
})

describe('mergeToolkits', () => {
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    consoleWarnSpy.mockRestore()
  })

  it('should merge multiple toolkits', () => {
    const toolkit1 = createToolkit({
      name: 'toolkit1',
      builtinTools: ['read'],
    })
    const toolkit2 = createToolkit({
      name: 'toolkit2',
      builtinTools: ['write'],
    })

    const merged = mergeToolkits('merged', [toolkit1, toolkit2])

    expect(merged.name).toBe('merged')
    expect(merged.hasTool('read')).toBe(true)
    expect(merged.hasTool('write')).toBe(true)
  })

  it('should use custom description', () => {
    const toolkit1 = createToolkit({ builtinTools: ['read'] })
    const toolkit2 = createToolkit({ builtinTools: ['write'] })

    const merged = mergeToolkits('merged', [toolkit1, toolkit2], {
      description: 'Custom merged description',
    })

    expect(merged.description).toBe('Custom merged description')
  })

  it('should generate description from toolkit names', () => {
    const toolkit1 = createToolkit({ name: 'first', builtinTools: ['read'] })
    const toolkit2 = createToolkit({ name: 'second', builtinTools: ['write'] })

    const merged = mergeToolkits('merged', [toolkit1, toolkit2])

    expect(merged.description).toBe('Merged toolkit from: first, second')
  })

  it('should deduplicate tools across toolkits', () => {
    const toolkit1 = createToolkit({
      builtinTools: ['read', 'write'],
    })
    const toolkit2 = createToolkit({
      builtinTools: ['read', 'glob'],
    })

    const merged = mergeToolkits('merged', [toolkit1, toolkit2])

    // Should have 3 unique tools: read, write, glob
    expect(merged.tools).toHaveLength(3)
    expect(merged.hasTool('read')).toBe(true)
    expect(merged.hasTool('write')).toBe(true)
    expect(merged.hasTool('glob')).toBe(true)
  })

  it('should keep first occurrence on duplicate', () => {
    const tool1 = createMockTool('shared', 'From toolkit1')
    const tool2 = createMockTool('shared', 'From toolkit2')

    const toolkit1 = createToolkit({ customTools: [tool1] })
    const toolkit2 = createToolkit({ customTools: [tool2] })

    const merged = mergeToolkits('merged', [toolkit1, toolkit2])

    expect(merged.getTool('shared')?.description).toBe('From toolkit1')
  })

  it('should handle empty toolkits array', () => {
    const merged = mergeToolkits('empty', [])

    expect(merged.tools).toHaveLength(0)
    expect(merged.getToolNames()).toEqual([])
  })

  it('should handle single toolkit', () => {
    const toolkit = createToolkit({
      name: 'single',
      builtinTools: ['read', 'write'],
    })

    const merged = mergeToolkits('merged', [toolkit])

    expect(merged.tools).toHaveLength(2)
    expect(merged.description).toBe('Merged toolkit from: single')
  })

  it('should provide working getTool method', () => {
    const toolkit1 = createToolkit({ builtinTools: ['read'] })
    const toolkit2 = createToolkit({ builtinTools: ['write'] })

    const merged = mergeToolkits('merged', [toolkit1, toolkit2])

    expect(merged.getTool('read')?.name).toBe('read')
    expect(merged.getTool('nonexistent')).toBeUndefined()
  })

  it('should provide working hasTool method', () => {
    const toolkit1 = createToolkit({ builtinTools: ['read'] })
    const merged = mergeToolkits('merged', [toolkit1])

    expect(merged.hasTool('read')).toBe(true)
    expect(merged.hasTool('nonexistent')).toBe(false)
  })

  it('should provide working getToolNames method', () => {
    const toolkit1 = createToolkit({ builtinTools: ['read'] })
    const toolkit2 = createToolkit({ builtinTools: ['write'] })

    const merged = mergeToolkits('merged', [toolkit1, toolkit2])

    expect(merged.getToolNames()).toContain('read')
    expect(merged.getToolNames()).toContain('write')
  })
})

describe('getDefaultToolkit', () => {
  it('should return toolkit with all built-in tools', () => {
    const toolkit = getDefaultToolkit()

    expect(toolkit.tools.length).toBe(8)
    expect(toolkit.hasTool('glob')).toBe(true)
    expect(toolkit.hasTool('grep')).toBe(true)
    expect(toolkit.hasTool('read')).toBe(true)
    expect(toolkit.hasTool('write')).toBe(true)
    expect(toolkit.hasTool('edit')).toBe(true)
    expect(toolkit.hasTool('bash')).toBe(true)
    expect(toolkit.hasTool('webSearch')).toBe(true)
    expect(toolkit.hasTool('webFetch')).toBe(true)
  })

  it('should have correct name', () => {
    const toolkit = getDefaultToolkit()
    expect(toolkit.name).toBe('agentkit-default')
  })

  it('should have correct description', () => {
    const toolkit = getDefaultToolkit()
    expect(toolkit.description).toBe('Default AgentKit toolkit with all built-in tools')
  })

  it('should accept optional sandbox', () => {
    const sandbox = createMockSandbox()
    const toolkit = getDefaultToolkit(sandbox)

    expect(toolkit.tools.length).toBe(8)
  })

  it('should work without sandbox', () => {
    const toolkit = getDefaultToolkit()
    expect(toolkit.tools.length).toBe(8)
  })
})

describe('getFilesystemToolkit', () => {
  it('should return toolkit with filesystem tools only', () => {
    const toolkit = getFilesystemToolkit()

    expect(toolkit.tools.length).toBe(5)
    expect(toolkit.hasTool('glob')).toBe(true)
    expect(toolkit.hasTool('grep')).toBe(true)
    expect(toolkit.hasTool('read')).toBe(true)
    expect(toolkit.hasTool('write')).toBe(true)
    expect(toolkit.hasTool('edit')).toBe(true)
  })

  it('should not include non-filesystem tools', () => {
    const toolkit = getFilesystemToolkit()

    expect(toolkit.hasTool('bash')).toBe(false)
    expect(toolkit.hasTool('webSearch')).toBe(false)
    expect(toolkit.hasTool('webFetch')).toBe(false)
  })

  it('should have correct name', () => {
    const toolkit = getFilesystemToolkit()
    expect(toolkit.name).toBe('agentkit-filesystem')
  })

  it('should have correct description', () => {
    const toolkit = getFilesystemToolkit()
    expect(toolkit.description).toBe('AgentKit filesystem tools')
  })

  it('should accept optional sandbox', () => {
    const sandbox = createMockSandbox()
    const toolkit = getFilesystemToolkit(sandbox)

    expect(toolkit.tools.length).toBe(5)
  })
})

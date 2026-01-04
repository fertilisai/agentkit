import type { Tool, Toolkit, BuiltinToolName } from './types.js'
import type { SandboxContext } from '../sandbox/index.js'
import { createGlobTool } from './builtin/glob.js'
import { createGrepTool } from './builtin/grep.js'
import { createReadTool } from './builtin/read.js'
import { createWriteTool } from './builtin/write.js'
import { createEditTool } from './builtin/edit.js'
import { createBashTool } from './builtin/bash.js'
import { createWebSearchTool } from './builtin/web-search.js'
import { createWebFetchTool } from './builtin/web-fetch.js'
import { logger, LogCategory } from '../utils/logger.js'

/**
 * Options for creating a toolkit
 */
export interface CreateToolkitOptions {
  /**
   * Name of the toolkit
   * @default 'default'
   */
  name?: string

  /**
   * Description of the toolkit
   */
  description?: string

  /**
   * Sandbox context for built-in tools
   */
  sandbox?: SandboxContext

  /**
   * Built-in tools to include (by name)
   * Use 'all' to include all built-in tools
   * @default []
   */
  builtinTools?: BuiltinToolName[] | 'all'

  /**
   * Custom tools to include
   * @default []
   */
  customTools?: Tool[]
}

/**
 * All built-in tool names
 */
const ALL_BUILTIN_TOOLS: BuiltinToolName[] = [
  'glob',
  'grep',
  'read',
  'write',
  'edit',
  'bash',
  'webSearch',
  'webFetch',
]

/**
 * Create a built-in tool by name
 * Note: The type cast through unknown is needed because the specific Tool types
 * use concrete ZodObject types, but we need to return a generic Tool interface
 */
function createBuiltinTool(
  name: BuiltinToolName,
  sandbox?: SandboxContext
): Tool {
  switch (name) {
    case 'glob':
      return createGlobTool(sandbox) as unknown as Tool
    case 'grep':
      return createGrepTool(sandbox) as unknown as Tool
    case 'read':
      return createReadTool(sandbox) as unknown as Tool
    case 'write':
      return createWriteTool(sandbox) as unknown as Tool
    case 'edit':
      return createEditTool(sandbox) as unknown as Tool
    case 'bash':
      return createBashTool(sandbox) as unknown as Tool
    case 'webSearch':
      return createWebSearchTool() as unknown as Tool
    case 'webFetch':
      return createWebFetchTool() as unknown as Tool
    default:
      throw new Error(`Unknown built-in tool: ${name as string}`)
  }
}

/**
 * Create a toolkit with built-in and custom tools
 *
 * @example
 * ```typescript
 * const toolkit = createToolkit({
 *   name: 'code-assistant',
 *   sandbox: createSandboxContext({ root: process.cwd() }),
 *   builtinTools: ['read', 'write', 'edit', 'glob', 'grep'],
 *   customTools: [myCustomTool]
 * })
 * ```
 */
export function createToolkit(options: CreateToolkitOptions = {}): Toolkit {
  const {
    name = 'default',
    description = 'Default toolkit',
    sandbox,
    builtinTools = [],
    customTools = [],
  } = options

  // Resolve built-in tool names
  const builtinToolNames =
    builtinTools === 'all' ? ALL_BUILTIN_TOOLS : builtinTools

  // Create built-in tools
  const resolvedBuiltinTools = builtinToolNames.map((toolName) =>
    createBuiltinTool(toolName, sandbox)
  )

  // Combine all tools
  const allTools = [...resolvedBuiltinTools, ...customTools]

  // Create lookup map
  const toolMap = new Map<string, Tool>()
  for (const tool of allTools) {
    if (toolMap.has(tool.name)) {
      logger.warn(LogCategory.Tools, `Duplicate tool name: ${tool.name}. Later definition wins.`)
    }
    toolMap.set(tool.name, tool)
  }

  return {
    name,
    description,
    tools: allTools,

    getTool(toolName: string): Tool | undefined {
      return toolMap.get(toolName)
    },

    hasTool(toolName: string): boolean {
      return toolMap.has(toolName)
    },

    getToolNames(): string[] {
      return Array.from(toolMap.keys())
    },
  }
}

/**
 * Merge multiple toolkits into one
 */
export function mergeToolkits(
  name: string,
  toolkits: Toolkit[],
  options: { description?: string } = {}
): Toolkit {
  const allTools: Tool[] = []
  const toolMap = new Map<string, Tool>()

  for (const toolkit of toolkits) {
    for (const tool of toolkit.tools) {
      if (!toolMap.has(tool.name)) {
        toolMap.set(tool.name, tool)
        allTools.push(tool)
      }
    }
  }

  return {
    name,
    description: options.description ?? `Merged toolkit from: ${toolkits.map((t) => t.name).join(', ')}`,
    tools: allTools,

    getTool(toolName: string): Tool | undefined {
      return toolMap.get(toolName)
    },

    hasTool(toolName: string): boolean {
      return toolMap.has(toolName)
    },

    getToolNames(): string[] {
      return Array.from(toolMap.keys())
    },
  }
}

/**
 * Get the default toolkit with all built-in tools
 */
export function getDefaultToolkit(sandbox?: SandboxContext): Toolkit {
  const options: CreateToolkitOptions = {
    name: 'agentkit-default',
    description: 'Default AgentKit toolkit with all built-in tools',
    builtinTools: 'all',
  }
  if (sandbox) {
    options.sandbox = sandbox
  }
  return createToolkit(options)
}

/**
 * Get a minimal toolkit with only filesystem tools
 */
export function getFilesystemToolkit(sandbox?: SandboxContext): Toolkit {
  const options: CreateToolkitOptions = {
    name: 'agentkit-filesystem',
    description: 'AgentKit filesystem tools',
    builtinTools: ['glob', 'grep', 'read', 'write', 'edit'],
  }
  if (sandbox) {
    options.sandbox = sandbox
  }
  return createToolkit(options)
}

/**
 * Factory utilities for creating builtin tools with consistent patterns
 */

import type { z } from 'zod'
import type { Tool } from '../types.js'
import type { SandboxContext } from '../../sandbox/index.js'
import { toolDefinition } from '../tool-definition.js'

/**
 * Configuration for creating a builtin tool
 */
export interface BuiltinToolConfig<
  TInput extends z.ZodType,
  TOutput extends z.ZodType,
  TName extends string,
> {
  /**
   * Unique name for the tool
   */
  name: TName

  /**
   * Description of what the tool does (shown to LLM)
   */
  description: string

  /**
   * Zod schema for input validation
   */
  inputSchema: TInput

  /**
   * Zod schema for output validation
   */
  outputSchema: TOutput

  /**
   * Tags for categorizing the tool
   */
  tags: string[]

  /**
   * Whether this tool requires human approval before execution
   * @default false
   */
  needsApproval?: boolean

  /**
   * Tool execution function
   * @param input - Validated input matching inputSchema
   * @param sandbox - Optional sandbox context for path/command validation
   */
  execute: (
    input: z.infer<TInput>,
    sandbox?: SandboxContext
  ) => Promise<z.infer<TOutput>>
}

/**
 * Create a factory function for a builtin tool.
 * Returns a function that accepts an optional SandboxContext.
 *
 * @example
 * ```typescript
 * export const createReadTool = createBuiltinTool({
 *   name: 'read',
 *   description: 'Read file contents',
 *   inputSchema: readInputSchema,
 *   outputSchema: readOutputSchema,
 *   tags: ['filesystem', 'read'],
 *   execute: async (input, sandbox) => {
 *     const path = validatePath(input.path, sandbox)
 *     const content = await fs.readFile(path, 'utf8')
 *     return { content, size: content.length, lines: content.split('\n').length }
 *   }
 * })
 *
 * // Usage:
 * const tool = createReadTool(sandboxContext)
 * ```
 */
export function createBuiltinTool<
  TInput extends z.ZodType,
  TOutput extends z.ZodType,
  TName extends string,
>(
  config: BuiltinToolConfig<TInput, TOutput, TName>
): (sandbox?: SandboxContext) => Tool<TInput, TOutput, TName> {
  return (sandbox?: SandboxContext): Tool<TInput, TOutput, TName> => {
    return toolDefinition({
      name: config.name,
      description: config.description,
      inputSchema: config.inputSchema,
      outputSchema: config.outputSchema,
      needsApproval: config.needsApproval ?? false,
      tags: config.tags,
    }).server(async (input: z.infer<TInput>): Promise<z.infer<TOutput>> => {
      return config.execute(input, sandbox)
    })
  }
}

/**
 * Validate a path using sandbox if available, otherwise return as-is.
 *
 * @param path - Path to validate
 * @param sandbox - Optional sandbox context
 * @returns Validated path
 * @throws If sandbox rejects the path
 */
export function validatePath(path: string, sandbox?: SandboxContext): string {
  return sandbox ? sandbox.validatePath(path) : path
}

/**
 * Validate write size using sandbox if available.
 *
 * @param size - Size in bytes to validate
 * @param path - Path being written to (for error messages)
 * @param sandbox - Optional sandbox context
 * @throws If sandbox rejects the write size
 */
export function validateWriteSize(
  size: number,
  path: string,
  sandbox?: SandboxContext
): void {
  if (sandbox) {
    sandbox.validateWriteSize(size, path)
  }
}

/**
 * Get the root directory from sandbox or process.cwd()
 *
 * @param sandbox - Optional sandbox context
 * @returns Root directory path
 */
export function getRoot(sandbox?: SandboxContext): string {
  return sandbox?.root ?? process.cwd()
}

/**
 * Validate a bash command using sandbox if available.
 *
 * @param command - Command to validate
 * @param sandbox - Optional sandbox context
 * @returns true if command is allowed
 * @throws If sandbox rejects the command
 */
export function validateCommand(
  command: string,
  sandbox?: SandboxContext
): boolean {
  if (sandbox) {
    return sandbox.validateCommand(command)
  }
  return true
}

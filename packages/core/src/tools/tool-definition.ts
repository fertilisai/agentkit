import type { z } from 'zod'
import type {
  ToolDefinitionConfig,
  ToolDefinitionBuilder,
  Tool,
} from './types.js'

/**
 * Create a tool definition
 *
 * @example
 * ```typescript
 * const readFile = toolDefinition({
 *   name: 'read',
 *   description: 'Read contents of a file',
 *   inputSchema: z.object({
 *     path: z.string().describe('Path to file'),
 *     encoding: z.enum(['utf8', 'base64']).default('utf8')
 *   }),
 *   outputSchema: z.object({
 *     content: z.string(),
 *     size: z.number()
 *   })
 * }).server(async ({ path, encoding }) => {
 *   const content = await fs.readFile(path, encoding)
 *   return { content, size: content.length }
 * })
 * ```
 */
export function toolDefinition<
  TInput extends z.ZodType,
  TOutput extends z.ZodType,
  TName extends string,
>(
  config: ToolDefinitionConfig<TInput, TOutput, TName>
): ToolDefinitionBuilder<TInput, TOutput, TName> {
  const builder: ToolDefinitionBuilder<TInput, TOutput, TName> = {
    name: config.name,
    description: config.description,
    inputSchema: config.inputSchema,
    needsApproval: config.needsApproval ?? false,
    tags: config.tags ?? [],

    server(
      executor: (input: z.infer<TInput>) => Promise<z.infer<TOutput>>
    ): Tool<TInput, TOutput, TName> {
      const tool: Tool<TInput, TOutput, TName> = {
        name: config.name,
        description: config.description,
        inputSchema: config.inputSchema,
        needsApproval: config.needsApproval ?? false,
        tags: config.tags ?? [],
        execute: async (input: z.infer<TInput>) => {
          // Validate input
          const validatedInput = config.inputSchema.parse(input) as z.infer<TInput>

          // Execute the tool
          const result = await executor(validatedInput)

          // Validate output if schema provided
          if (config.outputSchema) {
            return config.outputSchema.parse(result) as z.infer<TOutput>
          }

          return result
        },
      }

      if (config.outputSchema) {
        tool.outputSchema = config.outputSchema
      }

      return tool
    },
  }

  if (config.outputSchema) {
    builder.outputSchema = config.outputSchema
  }

  return builder
}

/**
 * Create a tool directly without the builder pattern
 */
export function createTool<
  TInput extends z.ZodType,
  TOutput extends z.ZodType,
  TName extends string,
>(
  config: ToolDefinitionConfig<TInput, TOutput, TName> & {
    execute: (input: z.infer<TInput>) => Promise<z.infer<TOutput>>
  }
): Tool<TInput, TOutput, TName> {
  const tool: Tool<TInput, TOutput, TName> = {
    name: config.name,
    description: config.description,
    inputSchema: config.inputSchema,
    needsApproval: config.needsApproval ?? false,
    tags: config.tags ?? [],
    execute: async (input: z.infer<TInput>) => {
      // Validate input
      const validatedInput = config.inputSchema.parse(input) as z.infer<TInput>

      // Execute the tool
      const result = await config.execute(validatedInput)

      // Validate output if schema provided
      if (config.outputSchema) {
        return config.outputSchema.parse(result) as z.infer<TOutput>
      }

      return result
    },
  }

  if (config.outputSchema) {
    tool.outputSchema = config.outputSchema
  }

  return tool
}

/**
 * Wrap an existing tool with additional behavior
 */
export function wrapTool<
  TInput extends z.ZodType,
  TOutput extends z.ZodType,
  TName extends string,
>(
  tool: Tool<TInput, TOutput, TName>,
  wrapper: {
    before?: (input: z.infer<TInput>) => Promise<z.infer<TInput> | void>
    after?: (
      output: z.infer<TOutput>,
      input: z.infer<TInput>
    ) => Promise<z.infer<TOutput>>
    onError?: (error: Error, input: z.infer<TInput>) => Promise<never>
  }
): Tool<TInput, TOutput, TName> {
  return {
    ...tool,
    execute: async (input: z.infer<TInput>) => {
      try {
        // Run before hook
        const transformedInput = wrapper.before
          ? ((await wrapper.before(input)) ?? input)
          : input

        // Execute original tool
        const output = await tool.execute(transformedInput)

        // Run after hook
        if (wrapper.after) {
          return wrapper.after(output, transformedInput)
        }

        return output
      } catch (error) {
        if (wrapper.onError && error instanceof Error) {
          return wrapper.onError(error, input)
        }
        throw error
      }
    },
  }
}

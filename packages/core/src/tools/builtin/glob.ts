import { glob as globModule } from 'glob'
import { z } from 'zod'
import type { Tool, GlobToolInput, GlobToolOutput } from '../types.js'
import type { SandboxContext } from '../../sandbox/index.js'
import { toolDefinition } from '../tool-definition.js'
import { validatePath, getRoot } from './factory.js'

/**
 * Input schema for glob tool
 */
const globInputSchema = z.object({
  pattern: z.string().describe('Glob pattern to match files (e.g., "**/*.ts")'),
  cwd: z
    .string()
    .optional()
    .describe('Working directory for the glob operation'),
  ignore: z
    .array(z.string())
    .optional()
    .describe('Patterns to ignore'),
})

/**
 * Output schema for glob tool
 */
const globOutputSchema = z.object({
  files: z.array(z.string()).describe('List of matched file paths'),
  count: z.number().describe('Number of files found'),
})

/**
 * Create the glob tool for finding files
 */
export function createGlobTool(
  sandbox?: SandboxContext
): Tool<typeof globInputSchema, typeof globOutputSchema, 'glob'> {
  return toolDefinition({
    name: 'glob',
    description:
      'Find files matching a glob pattern. Returns a list of file paths relative to the working directory.',
    inputSchema: globInputSchema,
    outputSchema: globOutputSchema,
    tags: ['filesystem', 'search'],
  }).server(async (input: GlobToolInput): Promise<GlobToolOutput> => {
    // Determine the working directory
    const cwd = input.cwd ? validatePath(input.cwd, sandbox) : getRoot(sandbox)

    // Default ignore patterns
    const ignore = input.ignore ?? ['**/node_modules/**', '**/.git/**']

    // Run glob
    const files = await globModule(input.pattern, {
      cwd,
      ignore,
      nodir: true,
      dot: false,
    })

    // If sandboxed, validate each found file is within sandbox
    if (sandbox) {
      const validFiles: string[] = []
      for (const file of files) {
        try {
          sandbox.validatePath(file)
          validFiles.push(file)
        } catch {
          // Skip files outside sandbox
        }
      }
      return {
        files: validFiles,
        count: validFiles.length,
      }
    }

    return {
      files,
      count: files.length,
    }
  })
}

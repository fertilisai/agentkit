import { glob as globModule } from 'glob'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { z } from 'zod'
import type { Tool, GrepToolInput, GrepToolOutput } from '../types.js'
import type { SandboxContext } from '../../sandbox/index.js'
import { toolDefinition } from '../tool-definition.js'

/**
 * Input schema for grep tool
 */
const grepInputSchema = z.object({
  pattern: z.string().describe('Regular expression pattern to search for'),
  path: z
    .string()
    .optional()
    .describe('File or directory to search in (defaults to current directory)'),
  glob: z
    .string()
    .optional()
    .describe('Glob pattern to filter files (e.g., "**/*.ts")'),
  maxResults: z
    .number()
    .optional()
    .default(100)
    .describe('Maximum number of matches to return'),
  caseSensitive: z
    .boolean()
    .optional()
    .default(true)
    .describe('Whether the search is case sensitive'),
})

/**
 * Output schema for grep tool
 */
const grepOutputSchema = z.object({
  matches: z
    .array(
      z.object({
        file: z.string(),
        line: z.number(),
        content: z.string(),
      })
    )
    .describe('List of matches found'),
  count: z.number().describe('Total number of matches'),
})

/**
 * Create the grep tool for searching file contents
 */
export function createGrepTool(
  sandbox?: SandboxContext
): Tool<typeof grepInputSchema, typeof grepOutputSchema, 'grep'> {
  return toolDefinition({
    name: 'grep',
    description:
      'Search for a pattern in files. Returns matching lines with file paths and line numbers.',
    inputSchema: grepInputSchema,
    outputSchema: grepOutputSchema,
    tags: ['filesystem', 'search'],
  }).server(async (input: GrepToolInput): Promise<GrepToolOutput> => {
    const root = sandbox?.root ?? process.cwd()
    const searchPath = input.path ?? '.'
    const maxResults = input.maxResults ?? 100

    // Create regex
    const flags = input.caseSensitive ? 'g' : 'gi'
    let regex: RegExp
    try {
      regex = new RegExp(input.pattern, flags)
    } catch {
      throw new Error(`Invalid regex pattern: ${input.pattern}`)
    }

    // Resolve search path
    let resolvedPath = path.resolve(root, searchPath)
    if (sandbox) {
      resolvedPath = sandbox.validatePath(searchPath)
    }

    // Get files to search
    let files: string[]
    const stat = await fs.stat(resolvedPath)

    if (stat.isFile()) {
      files = [resolvedPath]
    } else if (stat.isDirectory()) {
      const globPattern = input.glob ?? '**/*'
      files = await globModule(globPattern, {
        cwd: resolvedPath,
        nodir: true,
        absolute: true,
        ignore: ['**/node_modules/**', '**/.git/**'],
      })
    } else {
      throw new Error(`Path is neither file nor directory: ${searchPath}`)
    }

    // Search files
    const matches: Array<{ file: string; line: number; content: string }> = []

    for (const file of files) {
      if (matches.length >= maxResults) break

      // Validate file is in sandbox
      if (sandbox) {
        try {
          sandbox.validatePath(file)
        } catch {
          continue
        }
      }

      try {
        const content = await fs.readFile(file, 'utf8')
        const lines = content.split('\n')

        for (let i = 0; i < lines.length; i++) {
          if (matches.length >= maxResults) break

          const line = lines[i]!
          if (regex.test(line)) {
            // Get relative path for output
            const relativePath = path.relative(root, file)

            matches.push({
              file: relativePath,
              line: i + 1,
              content: line.trim().slice(0, 200), // Limit line length
            })
          }

          // Reset regex lastIndex for global flag
          regex.lastIndex = 0
        }
      } catch {
        // Skip files that can't be read (binary files, permission issues, etc.)
      }
    }

    return {
      matches,
      count: matches.length,
    }
  })
}

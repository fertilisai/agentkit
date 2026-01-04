import * as fs from 'node:fs/promises'
import { z } from 'zod'
import type { Tool, ReadToolInput, ReadToolOutput } from '../types.js'
import type { SandboxContext } from '../../sandbox/index.js'
import { toolDefinition } from '../tool-definition.js'
import { validatePath } from './factory.js'

/**
 * Input schema for read tool
 */
const readInputSchema = z.object({
  path: z.string().describe('Path to the file to read'),
  encoding: z
    .enum(['utf8', 'base64'])
    .optional()
    .default('utf8')
    .describe('File encoding'),
  maxLines: z
    .number()
    .optional()
    .describe('Maximum number of lines to read'),
  startLine: z
    .number()
    .optional()
    .default(1)
    .describe('Line number to start reading from (1-indexed)'),
})

/**
 * Output schema for read tool
 */
const readOutputSchema = z.object({
  content: z.string().describe('File contents'),
  size: z.number().describe('File size in bytes'),
  lines: z.number().describe('Number of lines in the returned content'),
})

/**
 * Create the read tool for reading file contents
 */
export function createReadTool(
  sandbox?: SandboxContext
): Tool<typeof readInputSchema, typeof readOutputSchema, 'read'> {
  return toolDefinition({
    name: 'read',
    description:
      'Read the contents of a file. Supports text and binary (base64) encodings.',
    inputSchema: readInputSchema,
    outputSchema: readOutputSchema,
    tags: ['filesystem', 'read'],
  }).server(async (input: ReadToolInput): Promise<ReadToolOutput> => {
    // Validate path
    const filePath = validatePath(input.path, sandbox)

    // Get file stats
    const stat = await fs.stat(filePath)

    if (!stat.isFile()) {
      throw new Error(`Not a file: ${input.path}`)
    }

    // Read file
    const encoding = input.encoding ?? 'utf8'
    const rawContent = await fs.readFile(filePath, encoding)

    // Handle line slicing for text files
    let content = rawContent
    let lineCount = 0

    if (encoding === 'utf8') {
      const lines = rawContent.split('\n')
      lineCount = lines.length

      const startLine = (input.startLine ?? 1) - 1 // Convert to 0-indexed
      const maxLines = input.maxLines

      if (startLine > 0 || maxLines !== undefined) {
        const endLine = maxLines !== undefined ? startLine + maxLines : undefined
        const slicedLines = lines.slice(startLine, endLine)
        content = slicedLines.join('\n')
        lineCount = slicedLines.length
      }
    } else {
      // For base64, line count doesn't apply
      lineCount = 1
    }

    return {
      content,
      size: stat.size,
      lines: lineCount,
    }
  })
}

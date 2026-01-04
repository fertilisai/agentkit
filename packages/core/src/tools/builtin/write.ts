import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { z } from 'zod'
import type { Tool, WriteToolInput, WriteToolOutput } from '../types.js'
import type { SandboxContext } from '../../sandbox/index.js'
import { toolDefinition } from '../tool-definition.js'

/**
 * Input schema for write tool
 */
const writeInputSchema = z.object({
  path: z.string().describe('Path to write the file to'),
  content: z.string().describe('Content to write'),
  encoding: z
    .enum(['utf8', 'base64'])
    .optional()
    .default('utf8')
    .describe('File encoding'),
  createDirs: z
    .boolean()
    .optional()
    .default(true)
    .describe('Create parent directories if they do not exist'),
})

/**
 * Output schema for write tool
 */
const writeOutputSchema = z.object({
  success: z.boolean().describe('Whether the write was successful'),
  path: z.string().describe('Path that was written to'),
  size: z.number().describe('Number of bytes written'),
})

/**
 * Create the write tool for writing files
 */
export function createWriteTool(
  sandbox?: SandboxContext
): Tool<typeof writeInputSchema, typeof writeOutputSchema, 'write'> {
  return toolDefinition({
    name: 'write',
    description:
      'Write content to a file. Creates the file if it does not exist, or overwrites if it does.',
    inputSchema: writeInputSchema,
    outputSchema: writeOutputSchema,
    needsApproval: true, // Writing files needs approval
    tags: ['filesystem', 'write'],
  }).server(async (input: WriteToolInput): Promise<WriteToolOutput> => {
    // Validate path
    let filePath = input.path
    if (sandbox) {
      filePath = sandbox.validatePath(input.path)
    }

    // Calculate size
    const encoding = input.encoding ?? 'utf8'
    const size = Buffer.byteLength(input.content, encoding)

    // Validate size limits
    if (sandbox) {
      sandbox.validateWriteSize(size, input.path)
    }

    // Create parent directories if needed
    if (input.createDirs !== false) {
      const dir = path.dirname(filePath)
      await fs.mkdir(dir, { recursive: true })
    }

    // Write the file
    await fs.writeFile(filePath, input.content, encoding)

    // Track bytes written
    if (sandbox) {
      sandbox.trackBytesWritten(size)
    }

    return {
      success: true,
      path: input.path,
      size,
    }
  })
}

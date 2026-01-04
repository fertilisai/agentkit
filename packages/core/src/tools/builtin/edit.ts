import * as fs from 'node:fs/promises'
import { z } from 'zod'
import type { Tool, EditToolInput, EditToolOutput } from '../types.js'
import type { SandboxContext } from '../../sandbox/index.js'
import { toolDefinition } from '../tool-definition.js'

/**
 * Input schema for edit tool
 */
const editInputSchema = z.object({
  path: z.string().describe('Path to the file to edit'),
  oldText: z.string().describe('Exact text to find and replace'),
  newText: z.string().describe('Text to replace with'),
})

/**
 * Output schema for edit tool
 */
const editOutputSchema = z.object({
  success: z.boolean().describe('Whether the edit was successful'),
  path: z.string().describe('Path that was edited'),
  replacements: z.number().describe('Number of replacements made'),
})

/**
 * Create the edit tool for making targeted edits to files
 */
export function createEditTool(
  sandbox?: SandboxContext
): Tool<typeof editInputSchema, typeof editOutputSchema, 'edit'> {
  return toolDefinition({
    name: 'edit',
    description:
      'Edit a file by replacing exact text. The oldText must match exactly (including whitespace and indentation).',
    inputSchema: editInputSchema,
    outputSchema: editOutputSchema,
    needsApproval: true, // Editing files needs approval
    tags: ['filesystem', 'write', 'edit'],
  }).server(async (input: EditToolInput): Promise<EditToolOutput> => {
    // Validate path
    let filePath = input.path
    if (sandbox) {
      filePath = sandbox.validatePath(input.path)
    }

    // Read current content
    const currentContent = await fs.readFile(filePath, 'utf8')

    // Check if oldText exists in the file
    if (!currentContent.includes(input.oldText)) {
      throw new Error(
        `The specified text was not found in ${input.path}. ` +
          'Make sure the oldText matches exactly, including whitespace and indentation.'
      )
    }

    // Count occurrences
    let count = 0
    let index = 0
    while ((index = currentContent.indexOf(input.oldText, index)) !== -1) {
      count++
      index += input.oldText.length
    }

    // Replace all occurrences
    const newContent = currentContent.split(input.oldText).join(input.newText)

    // Calculate new size for validation
    const newSize = Buffer.byteLength(newContent, 'utf8')
    if (sandbox) {
      sandbox.validateWriteSize(newSize, input.path)
    }

    // Write the updated content
    await fs.writeFile(filePath, newContent, 'utf8')

    // Track bytes written
    if (sandbox) {
      sandbox.trackBytesWritten(newSize)
    }

    return {
      success: true,
      path: input.path,
      replacements: count,
    }
  })
}

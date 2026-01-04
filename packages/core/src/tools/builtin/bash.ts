import { spawn } from 'node:child_process'
import { z } from 'zod'
import type { Tool, BashToolInput, BashToolOutput } from '../types.js'
import type { SandboxContext } from '../../sandbox/index.js'
import { toolDefinition } from '../tool-definition.js'

/**
 * Input schema for bash tool
 */
const bashInputSchema = z.object({
  command: z.string().describe('The command to execute'),
  cwd: z
    .string()
    .optional()
    .describe('Working directory for the command'),
  timeout: z
    .number()
    .optional()
    .default(30000)
    .describe('Timeout in milliseconds'),
})

/**
 * Output schema for bash tool
 */
const bashOutputSchema = z.object({
  stdout: z.string().describe('Standard output from the command'),
  stderr: z.string().describe('Standard error from the command'),
  exitCode: z.number().describe('Exit code of the command'),
})

/**
 * Execute a command with proper argument parsing
 */
async function executeCommand(
  command: string,
  args: string[],
  options: { cwd: string; timeout: number }
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, {
      cwd: options.cwd,
      shell: false,
      timeout: options.timeout,
    })

    let stdout = ''
    let stderr = ''

    proc.stdout.on('data', (data: Buffer) => {
      stdout += data.toString()
    })

    proc.stderr.on('data', (data: Buffer) => {
      stderr += data.toString()
    })

    proc.on('error', (error: Error) => {
      reject(error)
    })

    proc.on('close', (code: number | null) => {
      resolve({
        stdout,
        stderr,
        exitCode: code ?? 0,
      })
    })
  })
}

/**
 * Create the bash tool for executing shell commands
 */
export function createBashTool(
  sandbox?: SandboxContext
): Tool<typeof bashInputSchema, typeof bashOutputSchema, 'bash'> {
  return toolDefinition({
    name: 'bash',
    description:
      'Execute a bash command. Only allowlisted commands are permitted for security.',
    inputSchema: bashInputSchema,
    outputSchema: bashOutputSchema,
    needsApproval: true, // Bash commands need approval
    tags: ['system', 'bash'],
  }).server(async (input: BashToolInput): Promise<BashToolOutput> => {
    // Validate and parse command
    let command: string
    let args: string[]

    if (sandbox) {
      const validated = sandbox.validateBashCommand(input.command)
      command = validated.command
      args = validated.args
    } else {
      // Simple parse without validation
      const parts = input.command.trim().split(/\s+/)
      command = parts[0] ?? ''
      args = parts.slice(1)
    }

    // Determine working directory
    let cwd = sandbox?.root ?? process.cwd()
    if (input.cwd) {
      if (sandbox) {
        cwd = sandbox.validatePath(input.cwd)
      } else {
        cwd = input.cwd
      }
    }

    // Execute command
    const timeout = input.timeout ?? 30000
    const result = await executeCommand(command, args, { cwd, timeout })

    // Truncate output if too long
    const maxLength = 100000
    return {
      stdout:
        result.stdout.length > maxLength
          ? result.stdout.slice(0, maxLength) + '\n... (truncated)'
          : result.stdout,
      stderr:
        result.stderr.length > maxLength
          ? result.stderr.slice(0, maxLength) + '\n... (truncated)'
          : result.stderr,
      exitCode: result.exitCode,
    }
  })
}

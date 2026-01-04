import type { z } from 'zod'

/**
 * Configuration for defining a tool
 */
export interface ToolDefinitionConfig<
  TInput extends z.ZodType = z.ZodType,
  TOutput extends z.ZodType = z.ZodType,
  TName extends string = string,
> {
  /**
   * Unique name for the tool
   */
  name: TName

  /**
   * Description of what the tool does (shown to the LLM)
   */
  description: string

  /**
   * Zod schema for validating input
   */
  inputSchema: TInput

  /**
   * Optional Zod schema for output validation
   */
  outputSchema?: TOutput

  /**
   * Whether this tool needs human approval before execution
   * @default false
   */
  needsApproval?: boolean

  /**
   * Tags for categorizing the tool
   */
  tags?: string[]
}

/**
 * A fully defined tool with an executor
 */
export interface Tool<
  TInput extends z.ZodType = z.ZodType,
  TOutput extends z.ZodType = z.ZodType,
  TName extends string = string,
> {
  /**
   * Unique name for the tool
   */
  name: TName

  /**
   * Description of what the tool does
   */
  description: string

  /**
   * Zod schema for input validation
   */
  inputSchema: TInput

  /**
   * Optional Zod schema for output validation
   */
  outputSchema?: TOutput

  /**
   * Whether this tool needs human approval
   */
  needsApproval: boolean

  /**
   * Tags for categorizing the tool
   */
  tags: string[]

  /**
   * Execute the tool with validated input
   */
  execute: (input: z.infer<TInput>) => Promise<z.infer<TOutput>>
}

/**
 * Tool definition builder (before executor is attached)
 */
export interface ToolDefinitionBuilder<
  TInput extends z.ZodType,
  TOutput extends z.ZodType,
  TName extends string,
> {
  name: TName
  description: string
  inputSchema: TInput
  outputSchema?: TOutput
  needsApproval: boolean
  tags: string[]

  /**
   * Attach a server-side executor to create the full tool
   */
  server: (
    executor: (input: z.infer<TInput>) => Promise<z.infer<TOutput>>
  ) => Tool<TInput, TOutput, TName>
}

/**
 * Result of a tool call
 */
export interface ToolCallResult {
  /**
   * Unique ID for this tool call
   */
  id: string

  /**
   * Name of the tool that was called
   */
  name: string

  /**
   * Input provided to the tool
   */
  input: unknown

  /**
   * Output from the tool (if successful)
   */
  output?: unknown

  /**
   * Error that occurred (if failed)
   */
  error?: {
    message: string
    code?: string
    details?: Record<string, unknown>
  }

  /**
   * Whether the tool call was successful
   */
  success: boolean

  /**
   * Duration of the tool call in milliseconds
   */
  duration: number

  /**
   * Timestamp when the tool call started
   */
  timestamp: Date
}

/**
 * A collection of tools
 */
export interface Toolkit {
  /**
   * Name of the toolkit
   */
  name: string

  /**
   * Description of what this toolkit provides
   */
  description: string

  /**
   * The tools in this toolkit
   */
  tools: Tool[]

  /**
   * Get a tool by name
   */
  getTool: (name: string) => Tool | undefined

  /**
   * Check if toolkit has a tool
   */
  hasTool: (name: string) => boolean

  /**
   * Get all tool names
   */
  getToolNames: () => string[]
}

/**
 * Built-in tool names
 */
export type BuiltinToolName =
  | 'glob'
  | 'grep'
  | 'read'
  | 'write'
  | 'edit'
  | 'bash'
  | 'webSearch'
  | 'webFetch'

/**
 * Tool input/output for the glob tool
 * Note: Optional properties use `| undefined` to align with Zod's output type
 */
export interface GlobToolInput {
  pattern: string
  cwd?: string | undefined
  ignore?: string[] | undefined
}

export interface GlobToolOutput {
  files: string[]
  count: number
}

/**
 * Tool input/output for the grep tool
 */
export interface GrepToolInput {
  pattern: string
  path?: string | undefined
  glob?: string | undefined
  maxResults?: number | undefined
  caseSensitive?: boolean | undefined
}

export interface GrepToolOutput {
  matches: Array<{
    file: string
    line: number
    content: string
  }>
  count: number
}

/**
 * Tool input/output for the read tool
 */
export interface ReadToolInput {
  path: string
  encoding?: ('utf8' | 'base64') | undefined
  maxLines?: number | undefined
  startLine?: number | undefined
}

export interface ReadToolOutput {
  content: string
  size: number
  lines: number
}

/**
 * Tool input/output for the write tool
 */
export interface WriteToolInput {
  path: string
  content: string
  encoding?: ('utf8' | 'base64') | undefined
  createDirs?: boolean | undefined
}

export interface WriteToolOutput {
  success: boolean
  path: string
  size: number
}

/**
 * Tool input/output for the edit tool
 */
export interface EditToolInput {
  path: string
  oldText: string
  newText: string
}

export interface EditToolOutput {
  success: boolean
  path: string
  replacements: number
}

/**
 * Tool input/output for the bash tool
 */
export interface BashToolInput {
  command: string
  cwd?: string | undefined
  timeout?: number | undefined
}

export interface BashToolOutput {
  stdout: string
  stderr: string
  exitCode: number
}

/**
 * Tool input/output for the webSearch tool
 */
export interface WebSearchToolInput {
  query: string
  maxResults?: number | undefined
}

export interface WebSearchToolOutput {
  results: Array<{
    title: string
    url: string
    snippet: string
  }>
  count: number
}

/**
 * Tool input/output for the webFetch tool
 */
export interface WebFetchToolInput {
  url: string
  method?: ('GET' | 'POST') | undefined
  headers?: Record<string, string> | undefined
  body?: string | undefined
  maxLength?: number | undefined
}

export interface WebFetchToolOutput {
  status: number
  headers: Record<string, string>
  content: string
  truncated: boolean
}

// Types
export type {
  ToolDefinitionConfig,
  ToolDefinitionBuilder,
  Tool,
  ToolCallResult,
  Toolkit,
  BuiltinToolName,
  GlobToolInput,
  GlobToolOutput,
  GrepToolInput,
  GrepToolOutput,
  ReadToolInput,
  ReadToolOutput,
  WriteToolInput,
  WriteToolOutput,
  EditToolInput,
  EditToolOutput,
  BashToolInput,
  BashToolOutput,
  WebSearchToolInput,
  WebSearchToolOutput,
  WebFetchToolInput,
  WebFetchToolOutput,
} from './types.js'

// Tool definition utilities
export { toolDefinition, createTool, wrapTool } from './tool-definition.js'

// Toolkit creation
export {
  createToolkit,
  mergeToolkits,
  getDefaultToolkit,
  getFilesystemToolkit,
} from './create-toolkit.js'
export type { CreateToolkitOptions } from './create-toolkit.js'

// Built-in tools
export {
  createGlobTool,
  createGrepTool,
  createReadTool,
  createWriteTool,
  createEditTool,
  createBashTool,
  createWebSearchTool,
  createWebSearchToolWithProvider,
  createWebFetchTool,
  createWebFetchTextTool,
  htmlToText,
} from './builtin/index.js'

// Tool result types and helpers
export type { ToolResult, ToolResultSuccess, ToolResultError } from './result.js'
export {
  isSuccessResult,
  isErrorResult,
  createSuccessResult,
  createErrorResult,
  mapResult,
  unwrapResult,
  unwrapResultOr,
} from './result.js'

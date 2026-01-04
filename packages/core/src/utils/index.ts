// Filesystem utilities
export {
  pathExists,
  pathExistsSync,
  isDirectory,
  isFile,
  readFile,
  writeFile,
  appendFile,
  readDir,
  readDirWithTypes,
  mkdir,
  remove,
  stat,
  findUp,
  createSymlink,
} from './fs-utils.js'

// Path utilities
export {
  normalizePath,
  resolvePath,
  relativePath,
  isAbsolute,
  dirname,
  basename,
  extname,
  joinPath,
  isWithinDirectory,
  getParentDirectories,
  makeGlobRelative,
  ensureTrailingSlash,
  removeTrailingSlash,
  parsePath,
  formatPath,
} from './path-utils.js'

// YAML parsing utilities
export {
  parseFrontmatter,
  parseYamlString,
  hasFrontmatter,
  extractFrontmatterYaml,
  extractBody,
  createFrontmatter,
} from './yaml-parser.js'

// JSON parsing utilities
export {
  parseToolArguments,
  safeJsonParse,
  ToolArgumentParseError,
} from './json.js'

// Safe execution utilities
export type { SafeExecuteResult } from './safe-execute.js'
export {
  safeExecute,
  safeExecuteTool,
  safeExecuteWithRetry,
  safeExecuteWithTimeout,
  toError,
} from './safe-execute.js'

// Configuration utilities
export type { DeepPartial } from './config.js'
export {
  resolveConfig,
  resolveConfigDeep,
  createConfigBuilder,
} from './config.js'

// Result type for validation and operations
export type { Result, Ok, Err } from './result.js'
export {
  ok,
  err,
  isOk,
  isErr,
  unwrap,
  unwrapOr,
  mapOk,
  mapErr,
  andThen,
  tryCatch,
  tryCatchAsync,
  all,
} from './result.js'

// Disposable pattern utilities
export type {
  Disposable,
  AsyncDisposable,
  Closeable,
  DisposableResource,
  AsyncDisposableResource,
} from './disposable.js'
export {
  isDisposable,
  isCloseable,
  disposeResource,
  disposeAll,
  using,
  createDisposable,
  combineDisposables,
} from './disposable.js'

// Structured logging utilities
export type { LogLevel, LogHandler, LoggerConfig, Logger, LogCategoryType } from './logger.js'
export {
  logger,
  configureLogger,
  getLoggerConfig,
  resetLogger,
  createScopedLogger,
  LogCategory,
} from './logger.js'

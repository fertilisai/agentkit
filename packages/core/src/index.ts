/**
 * @agentkit/core
 *
 * A lightweight, TypeScript-first agent framework built on simple, composable patterns.
 *
 * @example
 * ```typescript
 * import { defineAgent } from '@agentkit/core'
 *
 * const agent = defineAgent({
 *   adapter: myAdapter,
 *   tools: ['read', 'write', 'edit']
 * })
 *
 * const result = await agent.run('Fix the bug in auth.ts')
 * ```
 */

// ============================================================================
// Agent Definition
// ============================================================================

export {
  // Types
  type AgentConfig,
  type RunOptions,
  type AgentResult,
  type Agent,
  type SubAgentConfig,
  type SubAgent,
  // Functions
  defineAgent,
  defineSubAgent,
  simpleAgent,
  codeAssistant,
  researchAgent,
  AgentRuntime,
  createAgentRuntime,
} from './agent/index.js'

// ============================================================================
// Primitives
// ============================================================================

export {
  // Types
  type ChainStep,
  type ChainOptions,
  type ChainResult,
  type RouteHandler,
  type RouterConfig,
  type RouterResult,
  type ParallelTask,
  type ParallelSectionOptions,
  type ParallelVoteOptions,
  type VoteResult,
  type OrchestrateConfig,
  type Subtask,
  type OrchestrateResult,
  // Functions
  chain,
  streamingChain,
  simpleChain,
  router,
  ruleRouter,
  keywordRouter,
  parallel,
  orchestrate,
  staticOrchestrate,
} from './primitives/index.js'

// ============================================================================
// Tools
// ============================================================================

export {
  // Types
  type ToolDefinitionConfig,
  type ToolDefinitionBuilder,
  type Tool,
  type ToolCallResult,
  type Toolkit,
  type BuiltinToolName,
  type CreateToolkitOptions,
  // Functions
  toolDefinition,
  createTool,
  wrapTool,
  createToolkit,
  mergeToolkits,
  getDefaultToolkit,
  getFilesystemToolkit,
  // Built-in tool creators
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
} from './tools/index.js'

// ============================================================================
// Skills
// ============================================================================

export {
  // Types
  type SkillMetadata,
  type SkillLoadLevel,
  type Skill,
  type SkillDefinitionConfig,
  type SkillScript,
  type SkillRegistry,
  type DiscoverSkillsOptions,
  // L3 types
  type ScriptResult,
  type ScriptExecutorConfig,
  type ResourceContent,
  type ScriptExecutor,
  type ResourceLoader,
  type ExtendedSkillRegistry,
  // Functions
  defineSkill,
  skillBuilder,
  quickSkill,
  discoverSkills,
  discoverDefaultSkills,
  findSkill,
  loadSkill,
  loadSkills,
  combineSkillInstructions,
  autoLoadSkills,
  createSkillRegistry,
  // L3 functions
  createScriptExecutor,
  createResourceLoader,
  DEFAULT_SCRIPT_EXECUTOR_CONFIG,
} from './skills/index.js'

// ============================================================================
// Sandbox
// ============================================================================

export {
  // Types
  type SandboxConfig,
  type ResolvedSandboxConfig,
  type PathValidationResult,
  type BashValidationResult,
  // Classes
  SandboxViolationError,
  SandboxContext,
  PathValidator,
  BashValidator,
  // Functions
  createSandboxContext,
  createDefaultSandboxContext,
  createPathValidator,
  createBashValidator,
  DEFAULT_SANDBOX_CONFIG,
} from './sandbox/index.js'

// ============================================================================
// Context Management
// ============================================================================

export {
  // Types
  type ContextStrategy,
  type ContextManagerConfig,
  type ResolvedContextManagerConfig,
  type ContextStats,
  type PruneResult,
  type SummarizeResult,
  type ContextManager,
  type TokenCounter,
  type SummarizeOptions,
  type SummarizerResult,
  // Classes
  SlidingWindowContextManager,
  SummarizeContextManager,
  Summarizer,
  // Functions
  createContextManager,
  createDefaultContextManager,
  createSlidingWindowManager,
  createSummarizeContextManager,
  createSummarizer,
  createTokenCounter,
  approximateTokenCount,
  countMessageTokens,
  countMessagesTokens,
  // Constants
  DEFAULT_CONTEXT_CONFIG,
  DEFAULT_SUMMARY_PROMPT,
} from './context/index.js'

// ============================================================================
// Adapters
// ============================================================================

export {
  // Types
  type ChatMessage,
  type ChatOptions,
  type ChatResult,
  type ModelAdapter,
  type AdapterConfig,
  type AdapterFactory,
  // Functions
  generateMessageId,
  createUserMessage,
  createAssistantMessage,
  createToolMessage,
  createSystemMessage,
  formatToolsForApi,
  approximateTokens,
  calculateMessageTokens,
  createMockAdapter,
  BaseAdapter,
} from './adapters/index.js'

// ============================================================================
// Streaming
// ============================================================================

export {
  // Types
  type TokenUsage,
  type ContentChunk,
  type ToolCallChunk,
  type ToolResultChunk,
  type ThinkingChunk,
  type ErrorChunk,
  type DoneChunk,
  type StreamChunk,
  type StreamCallbacks,
  type StreamState,
  // Functions
  StreamProcessor,
  createStreamProcessor,
  processStream,
  collectStream,
  createContentChunk,
  createToolCallChunk,
  createToolResultChunk,
  mapStream,
  filterStream,
  contentOnly,
} from './streaming/index.js'

// ============================================================================
// Configuration
// ============================================================================

export {
  // Types
  type LogLevel,
  type LogOutput,
  type LoggingConfig,
  type AgentFileConfig,
  type GlobalConfig,
  type ProjectConfig,
  type ResolvedConfig,
  type AgentMdContent,
  // Functions
  loadConfig,
  getConfig,
  resolveConfig,
  loadGlobalConfig,
  loadProjectConfig,
  initProjectConfig,
  findAgentMd,
  loadAgentMd,
  parseAgentMd,
  formatAsSystemPrompt,
  getGlobalConfigDir,
  getProjectConfigDir,
} from './config/index.js'

// ============================================================================
// Logging
// ============================================================================

export {
  // Types
  type SessionLog,
  type MessageLog,
  type ToolLog,
  type EditLog,
  type TokenSummary,
  type Logger,
  type SessionLogger,
  // Functions
  createSessionLogger,
  initSessionLogger,
  createFileLogger,
  shouldLog,
  formatLogEntry,
} from './logging/index.js'

// ============================================================================
// Observability
// ============================================================================

export {
  // Types
  type EventType,
  type ObservabilityEvent,
  type SessionStartData,
  type SessionEndData,
  type TurnStartData,
  type TurnEndData,
  type ToolStartData,
  type ToolEndData,
  type ToolErrorData,
  type TokenUsageData,
  type ContextPruneData,
  type ContextSummarizeData,
  type MemoryCheckpointData,
  type MemoryRestoreData,
  type ErrorData,
  type EventHandler,
  type Exporter,
  type ObservabilityConfig,
  type EventFilter,
  type MetricsSummary,
  type Subscription,
  type Histogram,
  type DetailedMetrics,
  type JsonlExporterConfig,
  // Classes
  ObservabilityEmitter,
  TraceContext,
  Span,
  MetricsCollector,
  JsonlExporter,
  // Functions
  createObservabilityEmitter,
  createTraceContext,
  createSpan,
  createMetricsCollector,
  createJsonlExporter,
  // Constants
  DEFAULT_OBSERVABILITY_CONFIG,
} from './observability/index.js'

// ============================================================================
// Memory
// ============================================================================

export {
  // Types
  type MemoryItemType,
  type MemoryItemSource,
  type MemoryItem,
  type SessionMemoryConfig,
  type PersistentMemoryConfig,
  type CheckpointConfig,
  type ToolCallRecord,
  type ContextStats as MemoryContextStats,
  type Checkpoint,
  type SerializedCheckpoint,
  type MemoryConfig,
  type SessionMemory,
  type PersistentMemory,
  type CheckpointManager,
  type MemoryManager,
  // Classes
  SessionMemoryImpl,
  FilePersistentMemory,
  FileCheckpointManager,
  MemoryManagerImpl,
  // Functions
  createSessionMemory,
  createPersistentMemory,
  createCheckpointManager,
  createMemoryManager,
  // Constants
  DEFAULT_SESSION_MEMORY_CONFIG,
  DEFAULT_PERSISTENT_MEMORY_CONFIG,
  DEFAULT_CHECKPOINT_CONFIG,
} from './memory/index.js'

// ============================================================================
// Utilities
// ============================================================================

export {
  // Filesystem utilities
  pathExists,
  pathExistsSync,
  isDirectory,
  isFile,
  readFile,
  writeFile,
  appendFile,
  readDir,
  mkdir,
  findUp,
  // Path utilities
  normalizePath,
  resolvePath,
  relativePath,
  isAbsolute,
  dirname,
  basename,
  extname,
  joinPath,
  isWithinDirectory,
  // YAML utilities
  parseFrontmatter,
  parseYamlString,
  hasFrontmatter,
} from './utils/index.js'

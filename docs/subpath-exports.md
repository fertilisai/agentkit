# Subpath Exports Reference

AgentKit uses subpath exports for optimal tree-shaking. Import only what you need.

## @agentkit/core

### Agent (`@agentkit/core/agent`)

```typescript
import {
  // Core
  defineAgent,
  AgentRuntime,
  createAgentRuntime,

  // Sub-agents
  defineSubAgent,

  // Templates
  simpleAgent,
  codeAssistant,
  researchAgent,

  // Session helpers
  resolveRunOptions,
  executeToolCall,
  emitTurnEndEvent,
  emitTurnStartEvent,
  emitSessionStartEvent,
  finalizeSession,
} from '@agentkit/core/agent'

// Types
import type {
  AgentConfig,
  RunOptions,
  AgentResult,
  Agent,
  SubAgentConfig,
  SubAgent,
  RuntimeDependencies,
} from '@agentkit/core/agent'
```

### Primitives (`@agentkit/core/primitives`)

```typescript
import {
  // Chain
  chain,
  simpleChain,
  streamingChain,

  // Router
  router,
  ruleRouter,
  keywordRouter,

  // Parallel
  parallel,  // .section(), .vote(), .map(), .race()

  // Orchestrate
  orchestrate,
  staticOrchestrate,
} from '@agentkit/core/primitives'

// Types
import type {
  ChainStep,
  ChainOptions,
  ChainResult,
  RouteHandler,
  RouterConfig,
  RouterResult,
  ParallelTask,
  ParallelSectionOptions,
  ParallelVoteOptions,
  VoteResult,
  OrchestrateConfig,
  Subtask,
  OrchestrateResult,
} from '@agentkit/core/primitives'
```

### Tools (`@agentkit/core/tools`)

```typescript
import {
  // Toolkits
  getDefaultToolkit,
  getFilesystemToolkit,
  createToolkit,
  mergeToolkits,

  // Built-in tools
  globTool,
  grepTool,
  readTool,
  writeTool,
  editTool,
  bashTool,
  webSearchTool,
  webFetchTool,

  // Tool creation
  toolDefinition,
  createBuiltinTool,

  // Results
  createSuccessResult,
  createErrorResult,
  isSuccessResult,
  isErrorResult,
} from '@agentkit/core/tools'

// Types
import type {
  Tool,
  ToolDefinition,
  Toolkit,
  ToolResult,
  ToolCallResult,
} from '@agentkit/core/tools'
```

### Workflow (`@agentkit/core/workflow`)

```typescript
import {
  // Loading
  loadWorkflow,
  parseWorkflowYaml,
  validateWorkflowDefinition,

  // Execution
  executeWorkflow,
  createWorkflowRunner,

  // Context
  createWorkflowContext,
  addStepResult,
  getStepResult,
  setVariable,
  getVariable,
  createCheckpoint,
  restoreFromCheckpoint,

  // Step execution
  executeStep,

  // Templates
  evaluateTemplate,
  evaluateCondition,
  hasTemplateExpressions,
  extractTemplateVariables,
} from '@agentkit/core/workflow'

// Types
import type {
  WorkflowDefinition,
  WorkflowStep,
  WorkflowTrigger,
  WorkflowInput,
  WorkflowGate,
  WorkflowResult,
  WorkflowContext,
  WorkflowCheckpoint,
  ExecuteWorkflowOptions,
  WorkflowRunner,
  WorkflowValidationResult,
} from '@agentkit/core/workflow'
```

### Evaluation (`@agentkit/core/eval`)

```typescript
import {
  // Loading
  loadEval,
  parseEvalYaml,
  validateEvalDefinition,

  // Running
  runEval,
  runEvalDefinition,
  saveEvalResults,
  loadEvalResults,
  compareEvalResults,

  // Assertions
  runAssertion,
  runAssertions,
  createAssertion,
  assertions,

  // Metrics
  collectMetrics,
  calculateAccuracy,
  calculateLatencyStats,
  calculateTokenStats,
  calculateToolCallStats,
  formatMetrics,
  createSummary,
} from '@agentkit/core/eval'

// Types
import type {
  EvalDefinition,
  EvalCase,
  Assertion,
  AssertionType,
  EvalResult,
  EvalCaseResult,
  EvalMetrics,
  RunEvalOptions,
} from '@agentkit/core/eval'
```

### MCP (`@agentkit/core/mcp`)

```typescript
import {
  // Client
  createMCPClient,
  createMCPClientFromConfig,

  // Config
  loadMCPConfig,
  validateMCPConfig,
  createDefaultConfig,
  mergeConfigs,

  // Tool adapters
  mcpToolToAgentKitTool,
  mcpToolsToToolkit,
  mergeWithMCPToolkit,
  getToolDefinitionsForPrompt,
  filterToolkit,
  filterMCPToolsByPattern,
} from '@agentkit/core/mcp'

// Types
import type {
  MCPTransport,
  MCPServerConfig,
  MCPConfig,
  MCPClient,
  MCPClientOptions,
  MCPServer,
  MCPServerInfo,
  MCPToolDefinition,
} from '@agentkit/core/mcp'
```

### Skills (`@agentkit/core/skills`)

```typescript
import {
  defineSkill,
  discoverSkills,
  loadSkill,
  parseSkillMd,
  createSkillManager,
} from '@agentkit/core/skills'

// Types
import type {
  Skill,
  SkillDefinition,
  SkillMetadata,
  SkillLevel,
  SkillManager,
} from '@agentkit/core/skills'
```

### Context (`@agentkit/core/context`)

```typescript
import {
  // Factory
  createContextManager,
  createDefaultContextManager,
  mergeContextConfigs,

  // Strategies
  SlidingWindowContextManager,
  createSlidingWindowManager,
  SummarizeContextManager,
  createSummarizeContextManager,
  SmartContextManager,
  createSmartContextManager,

  // Summarization
  Summarizer,
  createSummarizer,

  // Token counting
  approximateTokenCount,
  countMessageTokens,
  countMessagesTokens,
  createTokenCounter,
  wouldExceedLimit,

  // Defaults
  DEFAULT_CONTEXT_CONFIG,
  DEFAULT_SUMMARY_PROMPT,
} from '@agentkit/core/context'

// Types
import type {
  ContextStrategy,
  ContextManagerConfig,
  ContextManager,
  ContextStats,
  PruneResult,
  SummarizeResult,
  TokenCounter,
} from '@agentkit/core/context'
```

### Memory (`@agentkit/core/memory`)

```typescript
import {
  // Memory Manager
  createMemoryManager,
  MemoryManagerImpl,

  // Session Memory
  createSessionMemory,
  SessionMemoryImpl,

  // Persistent Memory
  createPersistentMemory,
  FilePersistentMemory,

  // Checkpoints
  createCheckpointManager,
  FileCheckpointManager,

  // Defaults
  DEFAULT_SESSION_MEMORY_CONFIG,
  DEFAULT_PERSISTENT_MEMORY_CONFIG,
  DEFAULT_CHECKPOINT_CONFIG,
} from '@agentkit/core/memory'

// Types
import type {
  MemoryItem,
  MemoryItemType,
  MemoryItemSource,
  SessionMemory,
  SessionMemoryConfig,
  PersistentMemory,
  PersistentMemoryConfig,
  CheckpointManager,
  CheckpointConfig,
  Checkpoint,
  MemoryManager,
  MemoryConfig,
} from '@agentkit/core/memory'
```

### Streaming (`@agentkit/core/streaming`)

```typescript
import {
  // Processing
  StreamProcessor,
  createStreamProcessor,
  processStream,
  collectStream,

  // Transformation
  mapStream,
  filterStream,
  contentOnly,

  // Chunk creation
  createContentChunk,
  createToolCallChunk,
  createToolResultChunk,

  // Token tracking
  TokenAccumulator,
  createTokenAccumulator,
} from '@agentkit/core/streaming'

// Types
import type {
  StreamChunk,
  ContentChunk,
  ThinkingChunk,
  ToolCallChunk,
  ToolResultChunk,
  DoneChunk,
  ErrorChunk,
  StreamCallbacks,
  StreamState,
  TokenUsage,
} from '@agentkit/core/streaming'
```

### Sandbox (`@agentkit/core/sandbox`)

```typescript
import {
  PathValidator,
  BashValidator,
  SandboxContext,
  createSandbox,
} from '@agentkit/core/sandbox'

// Types
import type {
  SandboxConfig,
  ValidationResult,
} from '@agentkit/core/sandbox'
```

### Config (`@agentkit/core/config`)

```typescript
import {
  loadConfig,
  loadGlobalConfig,
  loadProjectConfig,
  initProjectConfig,
  parseAgentMd,
  resolveConfig,
  createConfigBuilder,
} from '@agentkit/core/config'
```

### Logging (`@agentkit/core/logging`)

```typescript
import {
  createSessionLogger,
  initSessionLogger,
  createFileLogger,
  formatLogEntry,
} from '@agentkit/core/logging'
```

### Observability (`@agentkit/core/observability`)

```typescript
import {
  createEventEmitter,
  createTraceContext,
} from '@agentkit/core/observability'
```

### Adapters (`@agentkit/core/adapters`)

```typescript
import {
  createMockAdapter,
  BaseAdapter,
  generateMessageId,
  formatToolsForApi,
} from '@agentkit/core/adapters'

// Types
import type {
  ModelAdapter,
  ChatMessage,
  MessageRole,
} from '@agentkit/core/adapters'
```

### Utilities (`@agentkit/core/utils`)

```typescript
import {
  // JSON
  parseToolArguments,
  safeJsonParse,

  // Result type
  ok,
  err,
  isOk,
  isErr,

  // Safe execution
  safeExecute,
  safeExecuteTool,

  // Config
  resolveConfig,
  createConfigBuilder,

  // Logger
  logger,
  configureLogger,
  LogCategory,

  // Disposable
  Disposable,
  AsyncDisposable,
} from '@agentkit/core/utils'

// Types
import type {
  Result,
  LogLevel,
} from '@agentkit/core/utils'
```

## @agentkit/react

### Main Entry

```typescript
import {
  // Provider
  AgentProvider,
  AgentContext,
  useAgentContext,

  // Hooks
  useAgent,
  useSkill,
  useSkills,
  useStreaming,
  useDevTools,

  // Components
  StreamingMessage,
  StreamingMarkdown,
  ThinkingIndicator,
  CollapsibleThinking,
  ToolCallBadge,
  ToolCallList,
} from '@agentkit/react'

// Types
import type {
  AgentProviderConfig,
  UseAgentOptions,
  UseAgentReturn,
  UseSkillReturn,
  StreamingMessageProps,
  ThinkingIndicatorProps,
  ToolCallStatus,
  ToolCallBadgeProps,
} from '@agentkit/react'
```

### DevTools (`@agentkit/react/devtools`)

```typescript
import {
  // Provider
  DevToolsContext,
  DevToolsProvider,
  useDevToolsContext,
  useOptionalDevToolsContext,

  // Panel
  DevToolsPanel,

  // Components
  SessionTimeline,
  TokenUsage,
  ToolCallInspector,
  MemoryViewer,
  ContextStats,

  // Defaults
  DEFAULT_DEVTOOLS_CONFIG,
} from '@agentkit/react/devtools'

// Types
import type {
  DevToolsConfig,
  DevToolsState,
  DevToolsActions,
  DevToolsTab,
  DevToolsPosition,
  SessionData,
  TurnData,
  ToolCallData,
  TokenUsageData,
  ContextStatsData,
} from '@agentkit/react/devtools'
```

## @agentkit/cli

```typescript
import {
  workflowCommand,
  evalCommand,
  mcpCommand,
  initCommand,
} from '@agentkit/cli'
```

## Usage Tips

### Minimal Import

```typescript
// Import only what you need
import { defineAgent } from '@agentkit/core/agent'
import { chain } from '@agentkit/core/primitives'
import { globTool, readTool } from '@agentkit/core/tools'
```

### Full Module Import

```typescript
// Import entire module when using many exports
import * as workflow from '@agentkit/core/workflow'

const wf = await workflow.loadWorkflow('./wf.yaml')
const result = await workflow.executeWorkflow(wf, { inputs: {} })
```

### Type-Only Imports

```typescript
// Import types separately for cleaner code
import { defineAgent } from '@agentkit/core/agent'
import type { AgentConfig, AgentResult } from '@agentkit/core/agent'
```

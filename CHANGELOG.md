# Changelog

All notable changes to AgentKit will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

#### Core Package (@agentkit/core)
- **JSON Parsing Utilities** - `parseToolArguments()` and `safeJsonParse()` with `ToolArgumentParseError`
- **Unified ToolResult Type** - Discriminated union with `isSuccessResult()`/`isErrorResult()` type guards
- **Safe Execution Utilities** - `safeExecute()`, `safeExecuteTool()`, `safeExecuteWithRetry()`, `safeExecuteWithTimeout()`
- **Tool Factory Helpers** - `createBuiltinTool()` with validation utilities
- **Runtime Dependency Injection** - `RuntimeDependencies` interface for testable runtimes
- **Session Helpers** - Extracted `resolveRunOptions()`, `executeToolCall()`, event emission helpers
- **Configuration Utilities** - `resolveConfig()`, `resolveConfigDeep()`, `createConfigBuilder()`
- **Token Accumulator** - `TokenAccumulator` class for tracking token usage across calls
- **Result Types** - Generic `Result<T, E>` type with `ok()`, `err()`, utilities
- **Structured Logging** - `Logger` interface with `configureLogger()`, `createScopedLogger()`
- **Disposable Pattern** - `Disposable`, `AsyncDisposable`, `Closeable` interfaces with utilities
- **Smart Context Manager** - Priority-based message retention for context window management

#### React Package (@agentkit/react)
- **XSS Protection** - Markdown rendering with `marked` and `isomorphic-dompurify`
- **Skill Discovery Error Handling** - `skillDiscoveryError` and `isDiscoveringSkills` in context
- **DevTools Improvements** - Proper typing for internal methods, `onRestoreCheckpoint` callback
- **Integration Tests** - AgentProvider + hooks integration test suite

#### Infrastructure
- **CI Pipeline** - GitHub Actions with React 18/19 matrix testing
- **React 19 Testing** - Local testing script `scripts/test-react-19.sh`

#### Documentation & Examples
- **React Chat Example** - Complete chat UI example with Vite
- **Primitives Examples** - Examples for chain, router, parallel, orchestrate
- **Error Handling Guide** - Comprehensive error handling documentation
- **CONTRIBUTING.md** - Contributor guide with setup and workflow

### Changed
- Replaced all `console.warn` calls with structured `logger.warn()`
- Updated context manager to use `SmartContextManager` for 'smart' strategy
- Improved AbortController cleanup in `useAgent` hook
- Fixed React hook dependency issues in `useAgent`

### Fixed
- XSS vulnerability in `StreamingMessage` component
- AbortController not properly cancelled before new requests
- `messages` array in useAgent causing unnecessary re-renders

## [0.1.0] - 2026-01-03

### Added
- Initial release of AgentKit
- Core agent runtime with `defineAgent()` and `AgentRuntime`
- Composable primitives: `chain()`, `router()`, `parallel()`, `orchestrate()`
- Built-in tools: glob, grep, read, write, edit, bash, web-search, web-fetch
- Sandbox protection with `PathValidator` and `BashValidator`
- Progressive skill loading (L1 metadata → L2 instructions → L3 resources)
- Context window management (sliding window, summarization strategies)
- Session and persistent memory with checkpoints
- Observability with events, metrics, tracing
- Model adapters for Anthropic, OpenAI, Gemini, Ollama
- React integration with `AgentProvider`, hooks, and components
- DevTools debugging panel

[Unreleased]: https://github.com/agentkit/agentkit/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/agentkit/agentkit/releases/tag/v0.1.0

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AgentKit is a TypeScript-first agent framework built on TanStack AI. It provides composable primitives for building agentic systems with React integration, sandboxed execution, and progressive skill loading.

## Commands

```bash
# Install dependencies (uses pnpm workspaces)
pnpm install

# Build all packages (turbo-orchestrated)
pnpm build

# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Type check
pnpm typecheck

# Lint
pnpm lint

# Auto-fix lint issues
pnpm lint:fix

# Format code
pnpm format

# Run a single test file
cd packages/core && npx vitest run src/path/to/file.test.ts

# Run tests matching a pattern
cd packages/core && npx vitest run -t "pattern"

# Test React package with React 19
./scripts/test-react-19.sh
```

## Architecture

```
packages/
  core/           # @agentkit/core - Agent runtime, primitives, tools
  react/          # @agentkit/react - React hooks and components
examples/
  basic-agent/    # Node.js CLI example
  react-chat/     # React chat UI example
  primitives/     # Composable primitives examples
docs/
  error-handling.md  # Error handling patterns guide
```

### @agentkit/core Structure

- `agent/` - `defineAgent`, `AgentRuntime`, session helpers, dependency injection
- `primitives/` - Composable patterns: `chain`, `router`, `parallel`, `orchestrate`
- `tools/` - Tool system, factory helpers, and built-ins (glob, grep, read, write, edit, bash, web-search, web-fetch)
- `sandbox/` - Path validation and bash command allowlisting
- `skills/` - SKILL.md parsing, progressive loading (L1 metadata → L2 instructions → L3 resources)
- `config/` - AGENT.md parsing and config resolution
- `context/` - Context window management (sliding window, summarization, smart priority-based)
- `memory/` - Session and persistent memory, checkpoints
- `observability/` - Events, metrics, tracing, JSONL export
- `adapters/` - Model adapter abstractions for Anthropic, OpenAI, Gemini, Ollama
- `streaming/` - Token accumulator and stream utilities
- `utils/` - Shared utilities:
  - `json.ts` - `parseToolArguments()`, `safeJsonParse()`
  - `result.ts` - Generic `Result<T, E>` type with utilities
  - `safe-execute.ts` - `safeExecute()`, `safeExecuteTool()`, retry/timeout
  - `config.ts` - `resolveConfig()`, `createConfigBuilder()`
  - `logger.ts` - Structured logging with `configureLogger()`
  - `disposable.ts` - `Disposable`, `AsyncDisposable` interfaces

### @agentkit/react Structure

- `provider/` - `AgentProvider` and React context with skill discovery
- `hooks/` - `useAgent`, `useSkill`, `useStreaming`, `useDevTools`
- `components/` - `StreamingMessage` (XSS-safe), `ThinkingIndicator`, `ToolCallBadge`
- `devtools/` - Debug panel with typed internal methods, session timeline, token usage, memory viewer
- `integration/` - Integration tests for provider + hooks

### Tools

- `tools/result.ts` - Unified `ToolResult<T>` type with `isSuccessResult()`/`isErrorResult()` guards
- `tools/builtin/factory.ts` - `createBuiltinTool()` factory with validation helpers

## Code Style

- Single quotes, no semicolons (Prettier enforced)
- Use `const` by default, `let` only when reassignment needed
- Prefer named exports over default exports
- Use type imports: `import type { Foo } from './foo'`
- Prefer functional patterns over classes
- TypeScript strict mode required
- Use structured logging via `logger` instead of `console.warn`

## Testing

- Vitest with globals enabled
- Test files: `*.test.ts` or `*.spec.ts` in `src/` directories
- Core package: 90% coverage threshold (statements, functions, lines), 85% branches
- React package: 85% coverage threshold, 80% branches
- React tests use jsdom environment
- CI tests against both React 18 and React 19

### Test Categories

- Unit tests in same directory as source
- Integration tests in `src/integration/` directory
- DevTools tests in `src/devtools/`

## Key Patterns

**Sandbox validation**: All filesystem tools validate paths through `PathValidator`. Bash commands must pass `BashValidator` allowlist checks.

**Progressive skill loading**: Skills load in stages to minimize token usage:
- L1: Metadata only (name, description, triggers)
- L2: Full instructions (when skill is activated)
- L3: Associated resources (on demand)

**Dependency injection**: `AgentRuntime` accepts optional `RuntimeDependencies` for testing:
```typescript
const runtime = new AgentRuntime(config, {
  contextManager: mockContextManager,
  sandbox: mockSandbox,
})
```

**Structured logging**: Use the logger utility instead of console:
```typescript
import { logger, LogCategory } from './utils/logger.js'
logger.warn(LogCategory.Tools, 'Tool execution warning', { context })
```

**Result types**: Use `Result<T, E>` for operations that can fail:
```typescript
import { ok, err, isOk } from './utils/result.js'
const result = isOk(parsed) ? parsed.value : defaultValue
```

**Tool results**: Use unified `ToolResult<T>` type:
```typescript
import { createSuccessResult, createErrorResult } from './tools/result.js'
return createSuccessResult(output, duration)
```

**Subpath exports**: Both packages export via subpaths for tree-shaking:
```typescript
import { defineAgent } from '@agentkit/core/agent'
import { chain } from '@agentkit/core/primitives'
import { globTool } from '@agentkit/core/tools'
```

## Documentation

- `CONTRIBUTING.md` - Contributor guide with setup and PR workflow
- `CHANGELOG.md` - Version history following Keep a Changelog format
- `docs/error-handling.md` - Error handling patterns for core and React
- `IMPROVEMENTS.md` - Completed refactoring improvements tracker

## CI/CD

GitHub Actions workflow (`.github/workflows/ci.yml`):
- Lint and typecheck
- Test core package
- Test React package with React 18 and 19 matrix
- Build verification

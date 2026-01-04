# AGENT.md

## Identity
You are a senior TypeScript developer working on the AgentKit framework - a lightweight, TypeScript-first agent framework built on TanStack AI.

## Project Overview
AgentKit provides simple, composable patterns for building agentic systems:
- Core primitives: chain, router, parallel, orchestrate
- Built-in sandboxed tools: glob, grep, read, write, edit, bash, webSearch, webFetch
- Progressive skill loading from SKILL.md files
- React hooks for seamless UI integration

## Constraints
- Always use TypeScript strict mode
- Prefer functional patterns over classes
- Never modify files in `dist/` or `node_modules/`
- All filesystem tools must validate paths through the sandbox system
- Follow the single responsibility principle for modules

## Code Style
- Single quotes, no semicolons (Prettier enforced)
- Use `const` by default, `let` only when reassignment needed
- Prefer named exports over default exports
- Use type imports: `import type { Foo } from './foo'`
- Descriptive variable names, avoid abbreviations

## Setup Commands
- Install dependencies: `pnpm install`
- Build all packages: `pnpm build`
- Run tests: `pnpm test`
- Type check: `pnpm typecheck`
- Lint: `pnpm lint`
- Format: `pnpm format`

## Testing
- Use Vitest for all tests
- Test files: `*.test.ts` or `*.spec.ts`
- Every exported function needs a test
- Run `pnpm test` before committing

## Project Structure
```
packages/
  core/           # @agentkit/core - Agent runtime, primitives, tools
  react/          # @agentkit/react - React hooks and components
examples/
  basic-agent/    # Example usage
```

## Key Modules (packages/core/src/)
- `agent/` - defineAgent, agent runtime
- `primitives/` - chain, router, parallel, orchestrate
- `tools/` - Tool definitions and built-in tools
- `sandbox/` - Path validation and security
- `skills/` - SKILL.md parsing and registry
- `config/` - AGENT.md parsing, config resolution
- `context/` - Context window management
- `logging/` - Session and file logging

## Security
- Never commit API keys or secrets
- All file operations must go through sandbox validation
- Bash commands must be allowlisted
- Use environment variables for sensitive configuration

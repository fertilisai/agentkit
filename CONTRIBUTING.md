# Contributing to AgentKit

Thank you for your interest in contributing to AgentKit! This guide will help you get started.

## Development Setup

### Prerequisites

- Node.js 20+
- pnpm 8+ (`npm install -g pnpm`)
- Git

### Getting Started

1. **Clone the repository**
   ```bash
   git clone https://github.com/agentkit/agentkit.git
   cd agentkit
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```

3. **Build all packages**
   ```bash
   pnpm build
   ```

4. **Run tests**
   ```bash
   pnpm test
   ```

## Project Structure

```
agentkit/
├── packages/
│   ├── core/           # @agentkit/core - Agent runtime, primitives, tools
│   └── react/          # @agentkit/react - React hooks and components
├── examples/
│   ├── basic-agent/    # Node.js example
│   ├── react-chat/     # React example
│   └── primitives/     # Primitives examples
├── docs/               # Documentation
└── scripts/            # Build and utility scripts
```

## Development Workflow

### Running Tests

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests for a specific package
cd packages/core && pnpm test

# Run a single test file
cd packages/core && npx vitest run src/path/to/file.test.ts

# Run tests matching a pattern
cd packages/core && npx vitest run -t "pattern"
```

### Type Checking

```bash
pnpm typecheck
```

### Linting

```bash
# Check for lint errors
pnpm lint

# Auto-fix lint errors
pnpm lint:fix
```

### Formatting

```bash
pnpm format
```

## Code Style

- **TypeScript** - All code must be written in TypeScript with strict mode
- **Single quotes** - Use single quotes for strings
- **No semicolons** - Omit semicolons (enforced by Prettier)
- **Named exports** - Prefer named exports over default exports
- **Type imports** - Use `import type` for type-only imports
- **Functional style** - Prefer functional patterns over classes where practical

### Example

```typescript
import type { AgentConfig } from './types.js'
import { createRuntime } from './runtime.js'

export function defineAgent(config: AgentConfig) {
  const runtime = createRuntime(config)
  return runtime
}
```

## Testing Requirements

### Coverage Thresholds

- **Core package**: 90% statements, functions, lines; 85% branches
- **React package**: 85% statements, functions, lines; 80% branches

### Test File Naming

- Unit tests: `*.test.ts` or `*.spec.ts`
- Integration tests: Place in `src/integration/` directory

### Testing React Components

```tsx
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { MyComponent } from './MyComponent'

describe('MyComponent', () => {
  it('should render correctly', () => {
    render(<MyComponent />)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })
})
```

## Pull Request Process

1. **Create a branch**
   ```bash
   git checkout -b feature/my-feature
   ```

2. **Make your changes**
   - Write code
   - Add tests
   - Update documentation if needed

3. **Verify your changes**
   ```bash
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

4. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: add new feature"
   ```

   Follow [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat:` - New feature
   - `fix:` - Bug fix
   - `docs:` - Documentation changes
   - `test:` - Adding or updating tests
   - `refactor:` - Code refactoring
   - `chore:` - Maintenance tasks

5. **Push and create a PR**
   ```bash
   git push origin feature/my-feature
   ```

6. **Wait for review**
   - Address any feedback
   - Ensure CI passes

## Adding New Features

### Adding a New Tool

1. Create the tool file in `packages/core/src/tools/builtin/`
2. Export from `packages/core/src/tools/builtin/index.ts`
3. Add to the toolkit in `packages/core/src/tools/create-toolkit.ts`
4. Write tests (aim for 90%+ coverage)
5. Update documentation

### Adding a New React Hook

1. Create the hook file in `packages/react/src/hooks/`
2. Export from `packages/react/src/hooks/index.ts`
3. Export from `packages/react/src/index.ts`
4. Write tests with React Testing Library
5. Add usage example to documentation

### Adding a New Primitive

1. Create the primitive in `packages/core/src/primitives/`
2. Add types to `packages/core/src/primitives/types.ts`
3. Export from `packages/core/src/primitives/index.ts`
4. Write comprehensive tests
5. Add example to `examples/primitives/`

## Reporting Issues

- Use GitHub Issues for bug reports and feature requests
- Include reproduction steps for bugs
- Provide context for feature requests

## Questions?

- Open a GitHub Discussion for questions
- Check existing issues and discussions first

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

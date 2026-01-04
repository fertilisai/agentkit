import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'agent/index': 'src/agent/index.ts',
    'primitives/index': 'src/primitives/index.ts',
    'tools/index': 'src/tools/index.ts',
    'sandbox/index': 'src/sandbox/index.ts',
    'skills/index': 'src/skills/index.ts',
    'config/index': 'src/config/index.ts',
    'context/index': 'src/context/index.ts',
    'logging/index': 'src/logging/index.ts',
    'workflow/index': 'src/workflow/index.ts',
    'eval/index': 'src/eval/index.ts',
    'mcp/index': 'src/mcp/index.ts',
  },
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  external: ['@anthropic-ai/sdk', 'openai'],
})

import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  external: ['react', '@agentkit/core'],
  esbuildOptions(options) {
    options.jsx = 'automatic'
  },
})

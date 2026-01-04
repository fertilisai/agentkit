/**
 * Orchestrate Example
 *
 * Demonstrates the orchestrator-workers pattern for complex
 * multi-step workflows with dynamic task decomposition.
 *
 * Use cases:
 * - Code generation with planning, writing, testing
 * - Document processing pipelines
 * - Multi-agent collaboration
 */

import { orchestrate, staticOrchestrate } from '@agentkit/core/primitives'
import { createMockAdapter } from '@agentkit/core'

// Mock adapter for demo
const adapter = createMockAdapter([
  // Planner response
  JSON.stringify([
    { id: '1', worker: 'analyze', task: 'Analyze the codebase structure', dependencies: [] },
    { id: '2', worker: 'design', task: 'Design the new feature', dependencies: ['1'] },
    { id: '3', worker: 'implement', task: 'Implement the feature', dependencies: ['2'] },
    { id: '4', worker: 'test', task: 'Write and run tests', dependencies: ['3'] },
  ]),
  // Synthesizer response
  'Feature implementation complete! Analysis identified key integration points, design proposed a modular approach, implementation added the new functionality, and all tests pass.',
])

// Simulated workers
const workers = {
  analyze: async (input: { task: string; context: Record<string, unknown> }) => ({
    files: ['src/index.ts', 'src/utils.ts'],
    patterns: ['factory', 'singleton'],
    recommendation: 'Add new module in src/features/',
  }),

  design: async (input: { task: string; context: Record<string, unknown> }) => ({
    architecture: 'Modular with dependency injection',
    interfaces: ['IFeature', 'IConfig'],
    dependencies: input.context['1'],
  }),

  implement: async (input: { task: string; context: Record<string, unknown> }) => ({
    files: ['src/features/new-feature.ts', 'src/features/index.ts'],
    linesAdded: 150,
    design: input.context['2'],
  }),

  test: async (input: { task: string; context: Record<string, unknown> }) => ({
    testsRun: 12,
    passed: 12,
    coverage: '95%',
    implementation: input.context['3'],
  }),

  review: async (input: { task: string; context: Record<string, unknown> }) => ({
    approved: true,
    comments: ['Good modular design', 'Consider adding more edge case tests'],
  }),
}

async function dynamicOrchestrateExample() {
  console.log('=== Dynamic Orchestrate Example ===\n')

  // Create an orchestrator that dynamically plans subtasks
  const codeAgent = orchestrate({
    adapter,
    planner: 'Break down this coding task into subtasks. Use available workers.',
    workers,
    synthesizer: 'Combine all worker results into a summary of what was accomplished.',
    maxDepth: 3,
  })

  // Run the orchestrator
  const result = await codeAgent.run('Add a user authentication feature')

  console.log('Final output:', result.output)
  console.log('\nSubtask results:')
  for (const subtask of result.subtasks) {
    console.log(`  ${subtask.id}. [${subtask.worker}] ${subtask.task}`)
    console.log(`     Result:`, JSON.stringify(subtask.result).substring(0, 80) + '...')
  }
}

async function planOnlyExample() {
  console.log('\n=== Plan Only Example ===\n')

  const codeAgent = orchestrate({
    adapter,
    planner: 'Create a step-by-step plan for this task.',
    workers,
    synthesizer: 'Summarize the results.',
  })

  // Just get the plan without executing
  const plan = await codeAgent.plan('Refactor the database layer', adapter)

  console.log('Generated plan:')
  for (const step of plan) {
    console.log(`  ${step.id}. [${step.worker}] ${step.task}`)
    if (step.dependencies?.length) {
      console.log(`     Depends on: ${step.dependencies.join(', ')}`)
    }
  }
}

async function staticOrchestrateExample() {
  console.log('\n=== Static Orchestrate Example ===\n')

  // Predefined workflow without LLM planning
  const pipeline = staticOrchestrate({
    steps: [
      { worker: 'analyze', task: 'Analyze the input' },
      { worker: 'design', task: 'Create a design' },
      { worker: 'review', task: 'Review the design' },
    ],
    workers,
  })

  const results = await pipeline.run({ code: 'function example() {}' })

  console.log('Pipeline results:')
  results.forEach((result, index) => {
    console.log(`  Step ${index + 1}:`, result)
  })
}

async function dependencyExample() {
  console.log('\n=== Dependency Graph Example ===\n')

  // Demonstrate parallel execution with dependencies
  const complexWorkflow = orchestrate({
    adapter,
    planner: `Plan the following workflow:
1. Two independent analysis tasks can run in parallel
2. Design step depends on both analyses
3. Implementation depends on design
4. Two independent review tasks can run in parallel after implementation`,
    workers: {
      ...workers,
      'security-analyze': async (input) => ({ security: 'No issues found' }),
      'perf-analyze': async (input) => ({ performance: 'Optimized' }),
      'code-review': async (input) => ({ codeReview: 'Approved' }),
      'security-review': async (input) => ({ securityReview: 'Passed' }),
    },
    synthesizer: 'Summarize the complete workflow execution.',
  })

  console.log('Workflow with dependencies would execute as:')
  console.log('  Phase 1 (parallel): security-analyze, perf-analyze')
  console.log('  Phase 2 (sequential): design')
  console.log('  Phase 3 (sequential): implement')
  console.log('  Phase 4 (parallel): code-review, security-review')
}

// Run examples
async function main() {
  await dynamicOrchestrateExample()
  await planOnlyExample()
  await staticOrchestrateExample()
  await dependencyExample()
}

main().catch(console.error)

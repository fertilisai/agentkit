/**
 * Chain Example
 *
 * Demonstrates sequential execution of prompts where each step
 * can use the output of the previous step.
 *
 * Use cases:
 * - Multi-step analysis pipelines
 * - Document processing workflows
 * - Code review and fix workflows
 */

import { chain, simpleChain, streamingChain } from '@agentkit/core/primitives'
import { createMockAdapter } from '@agentkit/core'

// Mock adapter for demo
const adapter = createMockAdapter([
  'Found 3 bugs: null reference on line 10, missing error handling on line 25, SQL injection on line 42.',
  'Fixes: 1) Add null check before access. 2) Wrap in try-catch. 3) Use parameterized queries.',
  '# Bug Report Summary\n\n- 3 bugs found\n- 3 fixes suggested\n- Priority: High',
])

async function basicChainExample() {
  console.log('=== Basic Chain Example ===\n')

  const result = await chain(
    [
      {
        prompt: 'Analyze this code for bugs',
        input: 'function getData(id) { return db.query("SELECT * FROM users WHERE id = " + id) }',
      },
      {
        prompt: 'Suggest fixes for each bug found',
        // Previous result is automatically passed
      },
      {
        prompt: 'Generate a summary report',
      },
    ],
    {
      adapter,
      onStep: (index, result) => {
        console.log(`Step ${index + 1} completed:`)
        console.log(result)
        console.log()
      },
    }
  )

  console.log('Final output:', result.output)
  console.log('Completed:', result.completed)
}

async function gatedChainExample() {
  console.log('\n=== Gated Chain Example ===\n')

  // Chain with conditional steps using gates
  const result = await chain(
    [
      {
        prompt: 'Check if this code has security issues',
        input: 'const safe = sanitize(input); db.query(safe);',
        transform: (result) => ({
          hasIssues: result.toLowerCase().includes('vulnerability') ||
                     result.toLowerCase().includes('issue'),
          analysis: result,
        }),
      },
      {
        prompt: 'Generate security fixes',
        // Only runs if previous step found issues
        gate: (prev: { hasIssues: boolean }) => prev?.hasIssues === true,
      },
    ],
    { adapter }
  )

  console.log('Completed:', result.completed)
  console.log('Steps executed:', result.steps.length)
}

async function simpleChainExample() {
  console.log('\n=== Simple Chain Example ===\n')

  // Simplified API for basic prompt sequences
  const result = await simpleChain(
    [
      'Summarize the key points of this document.',
      'Identify any action items from the summary.',
      'Prioritize the action items by urgency.',
    ],
    { adapter }
  )

  console.log('Final output:', result.output)
}

async function streamingChainExample() {
  console.log('\n=== Streaming Chain Example ===\n')

  // Stream results as they're generated
  for await (const chunk of streamingChain(
    [
      { prompt: 'List 3 ideas' },
      { prompt: 'Expand on the best idea' },
    ],
    { adapter }
  )) {
    if (chunk.delta) {
      process.stdout.write(chunk.delta)
    }
    if (chunk.done) {
      console.log(`\n[Step ${chunk.step + 1} complete]\n`)
    }
  }
}

// Run examples
async function main() {
  await basicChainExample()
  await gatedChainExample()
  await simpleChainExample()
  await streamingChainExample()
}

main().catch(console.error)

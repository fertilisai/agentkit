/**
 * Parallel Example
 *
 * Demonstrates concurrent execution patterns for improved throughput.
 *
 * Use cases:
 * - Code review with multiple aspects in parallel
 * - Voting/consensus for content moderation
 * - Racing multiple approaches for fastest result
 */

import { parallel } from '@agentkit/core/primitives'
import { createMockAdapter } from '@agentkit/core'

// Mock adapter for demo
const adapter = createMockAdapter([
  'Security: No SQL injection risks found.',
  'Performance: Consider adding index on user_id column.',
  'Style: Use consistent naming conventions.',
  'yes',
  'yes',
  'no',
  'Detailed analysis with multiple perspectives...',
  'Quick response from fast model.',
])

async function sectionExample() {
  console.log('=== Parallel Section Example ===\n')

  const code = `
    function getUser(id) {
      return db.query(\`SELECT * FROM users WHERE id = ?\`, [id])
    }
  `

  // Run multiple review aspects in parallel
  const [security, performance, style] = await parallel.section(
    [
      { prompt: 'Review this code for security issues', input: code },
      { prompt: 'Review this code for performance', input: code },
      { prompt: 'Review this code for style and best practices', input: code },
    ],
    {
      adapter,
      maxConcurrency: 3, // Run all 3 in parallel
    }
  )

  console.log('Security Review:', security)
  console.log('Performance Review:', performance)
  console.log('Style Review:', style)
}

async function voteExample() {
  console.log('\n=== Parallel Vote Example ===\n')

  // Use voting for content moderation decisions
  const result = await parallel.vote({
    prompt: 'Is this content appropriate for all audiences?',
    input: 'A heartwarming story about friendship and adventure.',
    voters: 3, // Ask 3 times
    threshold: 0.66, // Need 66% agreement
    adapter,
  })

  console.log('Decision:', result.decision ? 'Appropriate' : 'Needs Review')
  console.log('Votes:', result.votes)
  console.log('Consensus reached:', result.consensus)
  console.log('Agreement ratio:', (result.ratio * 100).toFixed(0) + '%')
}

async function ensembleExample() {
  console.log('\n=== Parallel Ensemble Example ===\n')

  // Run same task multiple times and aggregate for better quality
  const result = await parallel.ensemble(
    {
      prompt: 'Analyze the pros and cons of microservices architecture',
    },
    {
      adapter,
      variations: 3, // Run 3 times
      aggregator: (results) => {
        // Custom aggregation: combine unique points
        const allPoints = results.join('\n\n---\n\n')
        return `Combined analysis from ${results.length} perspectives:\n\n${allPoints}`
      },
    }
  )

  console.log('Ensemble result:')
  console.log(result)
}

async function raceExample() {
  console.log('\n=== Parallel Race Example ===\n')

  // Race different approaches, return first to complete
  const { result, taskIndex } = await parallel.race(
    [
      { prompt: 'Explain quantum computing in simple terms (detailed)' },
      { prompt: 'Explain quantum computing in one sentence' },
      { prompt: 'Give a quantum computing analogy' },
    ],
    { adapter }
  )

  console.log(`Fastest approach: Task ${taskIndex + 1}`)
  console.log('Result:', result)
}

async function fallbackExample() {
  console.log('\n=== Parallel Fallback Example ===\n')

  // Try primary task, fall back if it fails
  const result = await parallel.withFallback(
    { prompt: 'Generate a complex analysis' },
    { prompt: 'Generate a simple summary' }, // Fallback
    { adapter }
  )

  console.log('Result:', result)
}

// Run examples
async function main() {
  await sectionExample()
  await voteExample()
  await ensembleExample()
  await raceExample()
  await fallbackExample()
}

main().catch(console.error)

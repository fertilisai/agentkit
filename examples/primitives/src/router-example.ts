/**
 * Router Example
 *
 * Demonstrates conditional routing of inputs to specialized handlers.
 *
 * Use cases:
 * - Customer support ticket routing
 * - Intent-based chatbots
 * - Multi-domain assistants
 */

import { router, ruleRouter, keywordRouter } from '@agentkit/core/primitives'
import { createMockAdapter } from '@agentkit/core'

// Mock adapter for demo
const adapter = createMockAdapter(['technical'])

// Simulated specialized handlers
const handlers = {
  refund: async (input: unknown) => ({
    response: `Processing refund request: ${input}`,
    department: 'billing',
  }),

  technical: async (input: unknown) => ({
    response: `Technical support ticket created for: ${input}`,
    department: 'engineering',
  }),

  general: async (input: unknown) => ({
    response: `General inquiry received: ${input}`,
    department: 'support',
  }),
}

async function llmRouterExample() {
  console.log('=== LLM Router Example ===\n')

  // Router that uses LLM to classify inputs
  const supportRouter = router({
    adapter,
    classifier: 'Classify this customer query into one of: refund, technical, general',
    routes: {
      refund: handlers.refund,
      technical: handlers.technical,
      general: handlers.general,
    },
    fallback: handlers.general,
  })

  // Test different inputs
  const queries = [
    'My app keeps crashing when I try to upload files',
    'I want my money back for the subscription',
    'What are your business hours?',
  ]

  for (const query of queries) {
    console.log(`Query: "${query}"`)
    const result = await supportRouter.handle(query)
    console.log(`Route: ${result.route}`)
    console.log(`Result:`, result.result)
    console.log()
  }
}

async function ruleRouterExample() {
  console.log('=== Rule Router Example ===\n')

  // Router with explicit rules (no LLM needed)
  const ruleBasedRouter = ruleRouter({
    rules: [
      {
        match: (input) =>
          typeof input === 'string' && input.toLowerCase().includes('urgent'),
        handler: async (input) => ({
          priority: 'high',
          response: `URGENT: ${input}`,
        }),
      },
      {
        match: (input) =>
          typeof input === 'string' && input.length > 100,
        handler: async (input) => ({
          priority: 'medium',
          response: `Long message received, summarizing...`,
        }),
      },
    ],
    fallback: async (input) => ({
      priority: 'normal',
      response: `Standard handling: ${input}`,
    }),
  })

  const inputs = [
    'URGENT: Server is down!',
    'Quick question about pricing',
    'I have a very detailed question about your product that requires a lot of context and explanation to properly understand the situation at hand.',
  ]

  for (const input of inputs) {
    console.log(`Input: "${input.substring(0, 50)}..."`)
    const result = await ruleBasedRouter.handle(input)
    console.log(`Route: ${result.route}`)
    console.log(`Result:`, result.result)
    console.log()
  }
}

async function keywordRouterExample() {
  console.log('=== Keyword Router Example ===\n')

  // Router based on keyword matching
  const keywordBasedRouter = keywordRouter({
    keywords: {
      billing: ['refund', 'payment', 'invoice', 'charge', 'subscription'],
      technical: ['error', 'bug', 'crash', 'not working', 'broken'],
      sales: ['pricing', 'demo', 'trial', 'upgrade', 'enterprise'],
    },
    handlers: {
      billing: async (input) => ({
        team: 'billing',
        action: 'Create billing ticket',
      }),
      technical: async (input) => ({
        team: 'engineering',
        action: 'Create bug report',
      }),
      sales: async (input) => ({
        team: 'sales',
        action: 'Schedule demo',
      }),
    },
    fallback: async (input) => ({
      team: 'general',
      action: 'Route to general support',
    }),
  })

  const queries = [
    'I need a refund for my subscription',
    'The app crashes on startup',
    'Can I get a demo of the enterprise plan?',
    'Hello, how are you?',
  ]

  for (const query of queries) {
    console.log(`Query: "${query}"`)
    const result = await keywordBasedRouter.handle(query)
    console.log(`Route: ${result.route}`)
    console.log(`Result:`, result.result)
    console.log()
  }
}

// Run examples
async function main() {
  await llmRouterExample()
  await ruleRouterExample()
  await keywordRouterExample()
}

main().catch(console.error)

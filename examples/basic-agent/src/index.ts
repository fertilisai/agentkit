/**
 * Basic Agent Example
 *
 * This example demonstrates how to create a simple coding assistant
 * using @agentkit/core in under 50 lines of code.
 */

import { defineAgent, getFilesystemToolkit } from '@agentkit/core'
// Import the adapter for your preferred provider:
// import { anthropicText } from '@tanstack/ai-anthropic'
// import { openaiText } from '@tanstack/ai-openai'
// import { geminiText } from '@tanstack/ai-gemini'

// For this example, we'll use a mock adapter
// Replace with your preferred adapter in production
import { createMockAdapter } from '@agentkit/core'

async function main() {
  // Create a simple coding assistant agent
  const agent = defineAgent({
    name: 'coding-assistant',

    // Use a mock adapter for demo (replace with real adapter)
    // adapter: anthropicText('claude-sonnet-4-20250514'),
    // adapter: openaiText('gpt-4o'),
    // adapter: geminiText('gemini-2.0-flash'),
    adapter: createMockAdapter({
      response: 'I can help you with coding tasks! Try asking me to read or modify files.',
    }),

    // Enable filesystem tools with sandbox protection
    tools: getFilesystemToolkit(),

    // Sandbox configuration limits file access
    sandbox: {
      root: process.cwd(),
      allowedPaths: ['./src', './tests'],
      deniedPaths: ['./node_modules', './.env'],
    },

    // Optional: Load AGENT.md from project root
    agentMd: './AGENT.md',
  })

  // Run the agent with a prompt
  const result = await agent.run({
    prompt: 'Hello! What can you help me with?',
  })

  console.log('Agent response:')
  console.log(result.content)

  // Or stream the response
  console.log('\nStreaming response:')
  const stream = agent.stream({
    prompt: 'List the files in the current directory',
  })

  for await (const chunk of stream) {
    if (chunk.type === 'content') {
      process.stdout.write(chunk.content)
    } else if (chunk.type === 'tool_call') {
      console.log(`\n[Tool: ${chunk.name}]`)
    }
  }

  console.log('\n\nDone!')
}

main().catch(console.error)

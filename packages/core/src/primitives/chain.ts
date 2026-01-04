import type { ChainStep, ChainOptions, ChainResult } from './types.js'
import { createUserMessage } from '../adapters/adapter-wrapper.js'

/**
 * Execute a chain of prompts sequentially
 *
 * @example
 * ```typescript
 * const result = await chain([
 *   { prompt: 'Analyze this code for bugs', input: sourceCode },
 *   { prompt: 'Suggest fixes for each bug found', gate: (prev) => prev.bugs?.length > 0 },
 *   { prompt: 'Generate a summary report' }
 * ], { adapter })
 * ```
 */
export async function chain(
  steps: ChainStep[],
  options: ChainOptions
): Promise<ChainResult> {
  const { adapter, onStep, systemPrompts, maxTokensPerStep } = options

  const results: ChainResult['steps'] = []
  let currentInput: unknown = null
  let completed = true

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!

    // Check gate
    if (step.gate && !step.gate(currentInput)) {
      results.push({
        index: i,
        prompt: step.prompt,
        result: '',
        skipped: true,
      })
      completed = false
      break
    }

    // Build prompt with input
    let fullPrompt = step.prompt
    if (step.input !== undefined) {
      fullPrompt = `${step.prompt}\n\nInput:\n${JSON.stringify(step.input, null, 2)}`
    } else if (currentInput !== null) {
      fullPrompt = `${step.prompt}\n\nPrevious result:\n${JSON.stringify(currentInput, null, 2)}`
    }

    // Execute step
    const response = await adapter.complete({
      messages: [createUserMessage(fullPrompt)],
      ...(systemPrompts && { systemPrompts }),
      ...(maxTokensPerStep && { maxTokens: maxTokensPerStep }),
    })

    const result = response.content

    // Transform if needed
    const transformedResult = step.transform ? step.transform(result) : result

    results.push({
      index: i,
      prompt: step.prompt,
      result,
      skipped: false,
    })

    // Update current input for next step
    currentInput = transformedResult

    // Call step callback
    onStep?.(i, transformedResult)
  }

  return {
    output: currentInput,
    steps: results,
    completed,
  }
}

/**
 * Create a streaming chain that yields intermediate results
 */
export async function* streamingChain(
  steps: ChainStep[],
  options: ChainOptions
): AsyncIterable<{ step: number; delta: string; done: boolean }> {
  const { adapter, systemPrompts, maxTokensPerStep } = options

  let currentInput: unknown = null

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!

    // Check gate
    if (step.gate && !step.gate(currentInput)) {
      yield { step: i, delta: '', done: true }
      break
    }

    // Build prompt
    let fullPrompt = step.prompt
    if (step.input !== undefined) {
      fullPrompt = `${step.prompt}\n\nInput:\n${JSON.stringify(step.input, null, 2)}`
    } else if (currentInput !== null) {
      fullPrompt = `${step.prompt}\n\nPrevious result:\n${JSON.stringify(currentInput, null, 2)}`
    }

    // Stream step
    let accumulated = ''
    for await (const chunk of adapter.stream({
      messages: [createUserMessage(fullPrompt)],
      ...(systemPrompts && { systemPrompts }),
      ...(maxTokensPerStep && { maxTokens: maxTokensPerStep }),
    })) {
      if (chunk.type === 'content') {
        accumulated = chunk.content
        yield { step: i, delta: chunk.delta, done: false }
      }
    }

    // Transform and update for next step
    currentInput = step.transform ? step.transform(accumulated) : accumulated
    yield { step: i, delta: '', done: true }
  }
}

/**
 * Create a simple chain from string prompts
 */
export function simpleChain(
  prompts: string[],
  options: ChainOptions
): Promise<ChainResult> {
  const steps = prompts.map((prompt) => ({ prompt }))
  return chain(steps, options)
}

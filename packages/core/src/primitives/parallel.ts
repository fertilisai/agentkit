import type {
  ParallelTask,
  ParallelSectionOptions,
  ParallelVoteOptions,
  VoteResult,
} from './types.js'
import { createUserMessage } from '../adapters/adapter-wrapper.js'

/**
 * Execute multiple tasks in parallel (sectioning pattern)
 *
 * @example
 * ```typescript
 * const [security, performance, style] = await parallel.section([
 *   { prompt: 'Review for security issues', input: code },
 *   { prompt: 'Review for performance', input: code },
 *   { prompt: 'Review for style', input: code }
 * ], { adapter })
 * ```
 */
async function section(
  tasks: ParallelTask[],
  options: ParallelSectionOptions
): Promise<string[]> {
  const { adapter, systemPrompts, maxConcurrency = 5 } = options

  // Execute in batches if concurrency is limited
  const results: string[] = []

  for (let i = 0; i < tasks.length; i += maxConcurrency) {
    const batch = tasks.slice(i, i + maxConcurrency)

    const batchResults = await Promise.all(
      batch.map(async (task) => {
        let prompt = task.prompt
        if (task.input !== undefined) {
          prompt = `${task.prompt}\n\nInput:\n${JSON.stringify(task.input, null, 2)}`
        }

        const response = await adapter.complete({
          messages: [createUserMessage(prompt)],
          ...(systemPrompts && { systemPrompts }),
        })

        return response.content
      })
    )

    results.push(...batchResults)
  }

  return results
}

/**
 * Execute voting pattern - same task multiple times for consensus
 *
 * @example
 * ```typescript
 * const result = await parallel.vote({
 *   prompt: 'Is this content appropriate? Answer yes or no.',
 *   input: content,
 *   voters: 3,
 *   threshold: 0.66,
 *   adapter
 * })
 *
 * if (result.consensus) {
 *   console.log('Decision:', result.decision)
 * }
 * ```
 */
async function vote(options: ParallelVoteOptions): Promise<VoteResult> {
  const { prompt, input, voters, threshold, adapter, systemPrompts } = options

  // Build full prompt
  const fullPrompt = `${prompt}

Input:
${typeof input === 'string' ? input : JSON.stringify(input, null, 2)}

Respond with only 'yes' or 'no'.`

  // Execute votes in parallel
  const votePromises = Array.from({ length: voters }, async () => {
    const response = await adapter.complete({
      messages: [createUserMessage(fullPrompt)],
      ...(systemPrompts && { systemPrompts }),
      temperature: 0.7, // Add some variation
    })

    const answer = response.content.trim().toLowerCase()
    return answer === 'yes' || answer === 'true' || answer === '1'
  })

  const votes = await Promise.all(votePromises)

  // Calculate results
  const yesCount = votes.filter((v) => v).length
  const ratio = yesCount / voters
  const decision = ratio >= threshold
  const consensus = ratio >= threshold || ratio <= 1 - threshold

  return {
    decision,
    votes,
    consensus,
    ratio,
  }
}

/**
 * Execute tasks with different models/temperatures and aggregate
 */
async function ensemble(
  task: ParallelTask,
  options: ParallelSectionOptions & {
    variations: number
    aggregator?: (results: string[]) => string
  }
): Promise<string> {
  const { adapter, systemPrompts, variations } = options

  // Run same task multiple times
  const tasks = Array.from({ length: variations }, () => task)
  const sectionOptions: ParallelSectionOptions = { adapter }
  if (systemPrompts) {
    sectionOptions.systemPrompts = systemPrompts
  }
  const results = await section(tasks, sectionOptions)

  // Aggregate results
  if (options.aggregator) {
    return options.aggregator(results)
  }

  // Default: return longest response (heuristic for most detailed)
  return results.reduce((a, b) => (a.length > b.length ? a : b), '')
}

/**
 * Execute with fallback on failure
 */
async function withFallback(
  primary: ParallelTask,
  fallback: ParallelTask,
  options: ParallelSectionOptions
): Promise<string> {
  const { adapter, systemPrompts } = options

  const sectionOptions: ParallelSectionOptions = { adapter }
  if (systemPrompts) {
    sectionOptions.systemPrompts = systemPrompts
  }

  try {
    const results = await section([primary], sectionOptions)
    return results[0]!
  } catch {
    const results = await section([fallback], sectionOptions)
    return results[0]!
  }
}

/**
 * Race multiple tasks and return first to complete
 */
async function race(
  tasks: ParallelTask[],
  options: ParallelSectionOptions
): Promise<{ result: string; taskIndex: number }> {
  const { adapter, systemPrompts } = options

  const promises = tasks.map(async (task, index) => {
    let prompt = task.prompt
    if (task.input !== undefined) {
      prompt = `${task.prompt}\n\nInput:\n${JSON.stringify(task.input, null, 2)}`
    }

    const response = await adapter.complete({
      messages: [createUserMessage(prompt)],
      ...(systemPrompts && { systemPrompts }),
    })

    return { result: response.content, taskIndex: index }
  })

  return Promise.race(promises)
}

/**
 * Parallel execution utilities
 */
export const parallel = {
  section,
  vote,
  ensemble,
  withFallback,
  race,
}

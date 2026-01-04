import type { EvalCaseResult, EvalMetrics, MetricType } from './types.js'

/**
 * Cost per 1K tokens for different models (approximate)
 */
const TOKEN_COSTS: Record<string, { input: number; output: number }> = {
  'claude-opus-4': { input: 0.015, output: 0.075 },
  'claude-sonnet-4': { input: 0.003, output: 0.015 },
  'claude-haiku': { input: 0.00025, output: 0.00125 },
  'gpt-4': { input: 0.03, output: 0.06 },
  'gpt-4-turbo': { input: 0.01, output: 0.03 },
  'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
  default: { input: 0.001, output: 0.002 },
}

/**
 * Collect metrics from evaluation results
 */
export function collectMetrics(
  results: EvalCaseResult[],
  types: MetricType[],
  modelName?: string
): EvalMetrics {
  if (results.length === 0) {
    return {
      accuracy: 0,
      avgLatency: 0,
      totalLatency: 0,
      avgTokens: 0,
      totalTokens: 0,
      avgToolCalls: 0,
      totalToolCalls: 0,
    }
  }

  // Calculate base metrics
  const passed = results.filter((r) => r.passed).length
  const accuracy = passed / results.length

  const totalLatency = results.reduce((sum, r) => sum + r.duration, 0)
  const avgLatency = totalLatency / results.length

  const totalTokens = results.reduce((sum, r) => sum + r.tokens.total, 0)
  const avgTokens = totalTokens / results.length

  const totalToolCalls = results.reduce((sum, r) => sum + r.toolCalls.length, 0)
  const avgToolCalls = totalToolCalls / results.length

  const metrics: EvalMetrics = {
    accuracy,
    avgLatency,
    totalLatency,
    avgTokens,
    totalTokens,
    avgToolCalls,
    totalToolCalls,
  }

  // Calculate cost if requested
  if (types.includes('cost')) {
    metrics.estimatedCost = calculateCost(results, modelName)
  }

  return metrics
}

/**
 * Calculate estimated cost for evaluation results
 */
function calculateCost(results: EvalCaseResult[], modelName?: string): number {
  const costs = TOKEN_COSTS[modelName ?? 'default'] ?? TOKEN_COSTS.default!

  let totalCost = 0

  for (const result of results) {
    const inputCost = (result.tokens.input / 1000) * costs.input
    const outputCost = (result.tokens.output / 1000) * costs.output
    totalCost += inputCost + outputCost
  }

  return Math.round(totalCost * 10000) / 10000 // Round to 4 decimal places
}

/**
 * Calculate accuracy metric
 */
export function calculateAccuracy(results: EvalCaseResult[]): number {
  if (results.length === 0) return 0
  const passed = results.filter((r) => r.passed).length
  return passed / results.length
}

/**
 * Calculate latency statistics
 */
export function calculateLatencyStats(results: EvalCaseResult[]): {
  avg: number
  min: number
  max: number
  p50: number
  p90: number
  p99: number
} {
  if (results.length === 0) {
    return { avg: 0, min: 0, max: 0, p50: 0, p90: 0, p99: 0 }
  }

  const latencies = results.map((r) => r.duration).sort((a, b) => a - b)
  const sum = latencies.reduce((a, b) => a + b, 0)

  return {
    avg: sum / latencies.length,
    min: latencies[0]!,
    max: latencies[latencies.length - 1]!,
    p50: percentile(latencies, 50),
    p90: percentile(latencies, 90),
    p99: percentile(latencies, 99),
  }
}

/**
 * Calculate token usage statistics
 */
export function calculateTokenStats(results: EvalCaseResult[]): {
  avgInput: number
  avgOutput: number
  avgTotal: number
  totalInput: number
  totalOutput: number
  total: number
} {
  if (results.length === 0) {
    return {
      avgInput: 0,
      avgOutput: 0,
      avgTotal: 0,
      totalInput: 0,
      totalOutput: 0,
      total: 0,
    }
  }

  const totalInput = results.reduce((sum, r) => sum + r.tokens.input, 0)
  const totalOutput = results.reduce((sum, r) => sum + r.tokens.output, 0)
  const total = totalInput + totalOutput

  return {
    avgInput: totalInput / results.length,
    avgOutput: totalOutput / results.length,
    avgTotal: total / results.length,
    totalInput,
    totalOutput,
    total,
  }
}

/**
 * Calculate tool call statistics
 */
export function calculateToolCallStats(results: EvalCaseResult[]): {
  avg: number
  total: number
  byTool: Record<string, number>
} {
  if (results.length === 0) {
    return { avg: 0, total: 0, byTool: {} }
  }

  const byTool: Record<string, number> = {}
  let total = 0

  for (const result of results) {
    total += result.toolCalls.length
    for (const tc of result.toolCalls) {
      byTool[tc.name] = (byTool[tc.name] ?? 0) + 1
    }
  }

  return {
    avg: total / results.length,
    total,
    byTool,
  }
}

/**
 * Calculate percentile value
 */
function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0
  const index = Math.ceil((p / 100) * sortedValues.length) - 1
  return sortedValues[Math.max(0, index)]!
}

/**
 * Format metrics for display
 */
export function formatMetrics(metrics: EvalMetrics): string {
  const lines = [
    `Accuracy: ${(metrics.accuracy * 100).toFixed(1)}%`,
    `Avg Latency: ${metrics.avgLatency.toFixed(0)}ms`,
    `Total Tokens: ${metrics.totalTokens.toLocaleString()}`,
    `Avg Tokens: ${metrics.avgTokens.toFixed(0)}`,
    `Tool Calls: ${metrics.totalToolCalls} (avg: ${metrics.avgToolCalls.toFixed(1)})`,
  ]

  if (metrics.estimatedCost !== undefined) {
    lines.push(`Estimated Cost: $${metrics.estimatedCost.toFixed(4)}`)
  }

  return lines.join('\n')
}

/**
 * Create a summary object for display
 */
export function createSummary(
  results: EvalCaseResult[]
): {
  total: number
  passed: number
  failed: number
  accuracy: number
} {
  const passed = results.filter((r) => r.passed).length
  const failed = results.length - passed

  return {
    total: results.length,
    passed,
    failed,
    accuracy: results.length > 0 ? passed / results.length : 0,
  }
}

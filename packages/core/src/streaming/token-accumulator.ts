/**
 * Token accumulator for aggregating token usage across multiple calls
 */

import type { TokenUsage } from './types.js'

/**
 * Accumulator for tracking token usage across multiple API calls.
 *
 * @example
 * ```typescript
 * const accumulator = new TokenAccumulator()
 *
 * // Add usage from multiple calls
 * accumulator.add({ input: 100, output: 50, total: 150 })
 * accumulator.add({ input: 200, output: 100, total: 300 })
 *
 * // Get aggregated totals
 * console.log(accumulator.total) // { input: 300, output: 150, total: 450 }
 * ```
 */
export class TokenAccumulator {
  private _input: number = 0
  private _output: number = 0
  private _total: number = 0
  private _callCount: number = 0

  /**
   * Create a new TokenAccumulator
   *
   * @param initial - Optional initial token usage to start with
   */
  constructor(initial?: TokenUsage) {
    if (initial) {
      this.add(initial)
    }
  }

  /**
   * Add token usage to the accumulator
   */
  add(usage: TokenUsage): void {
    this._input += usage.input
    this._output += usage.output
    this._total += usage.total
    this._callCount++
  }

  /**
   * Get the accumulated totals
   */
  get total(): TokenUsage {
    return {
      input: this._input,
      output: this._output,
      total: this._total,
    }
  }

  /**
   * Get the input token count
   */
  get input(): number {
    return this._input
  }

  /**
   * Get the output token count
   */
  get output(): number {
    return this._output
  }

  /**
   * Get the total token count
   */
  get tokens(): number {
    return this._total
  }

  /**
   * Get the number of calls that have been accumulated
   */
  get callCount(): number {
    return this._callCount
  }

  /**
   * Get the average tokens per call
   */
  get averagePerCall(): TokenUsage {
    if (this._callCount === 0) {
      return { input: 0, output: 0, total: 0 }
    }
    return {
      input: Math.round(this._input / this._callCount),
      output: Math.round(this._output / this._callCount),
      total: Math.round(this._total / this._callCount),
    }
  }

  /**
   * Reset the accumulator to zero
   */
  reset(): void {
    this._input = 0
    this._output = 0
    this._total = 0
    this._callCount = 0
  }

  /**
   * Create a copy of this accumulator
   */
  clone(): TokenAccumulator {
    const copy = new TokenAccumulator()
    copy._input = this._input
    copy._output = this._output
    copy._total = this._total
    copy._callCount = this._callCount
    return copy
  }

  /**
   * Merge another accumulator into this one
   */
  merge(other: TokenAccumulator): void {
    this._input += other._input
    this._output += other._output
    this._total += other._total
    this._callCount += other._callCount
  }
}

/**
 * Create a new token accumulator
 */
export function createTokenAccumulator(initial?: TokenUsage): TokenAccumulator {
  return new TokenAccumulator(initial)
}

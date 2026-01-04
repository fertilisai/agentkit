import { describe, it, expect } from 'vitest'
import { TokenAccumulator, createTokenAccumulator } from './token-accumulator.js'

describe('TokenAccumulator', () => {
  describe('constructor', () => {
    it('should start at zero without initial value', () => {
      const acc = new TokenAccumulator()
      expect(acc.total).toEqual({ input: 0, output: 0, total: 0 })
      expect(acc.callCount).toBe(0)
    })

    it('should initialize with provided value', () => {
      const acc = new TokenAccumulator({ input: 100, output: 50, total: 150 })
      expect(acc.total).toEqual({ input: 100, output: 50, total: 150 })
      expect(acc.callCount).toBe(1)
    })
  })

  describe('add', () => {
    it('should accumulate token usage', () => {
      const acc = new TokenAccumulator()

      acc.add({ input: 100, output: 50, total: 150 })
      expect(acc.total).toEqual({ input: 100, output: 50, total: 150 })

      acc.add({ input: 200, output: 100, total: 300 })
      expect(acc.total).toEqual({ input: 300, output: 150, total: 450 })
    })

    it('should increment call count', () => {
      const acc = new TokenAccumulator()
      expect(acc.callCount).toBe(0)

      acc.add({ input: 100, output: 50, total: 150 })
      expect(acc.callCount).toBe(1)

      acc.add({ input: 100, output: 50, total: 150 })
      expect(acc.callCount).toBe(2)
    })
  })

  describe('getters', () => {
    it('should return individual counts', () => {
      const acc = new TokenAccumulator()
      acc.add({ input: 100, output: 50, total: 150 })

      expect(acc.input).toBe(100)
      expect(acc.output).toBe(50)
      expect(acc.tokens).toBe(150)
    })
  })

  describe('averagePerCall', () => {
    it('should return zero averages when no calls', () => {
      const acc = new TokenAccumulator()
      expect(acc.averagePerCall).toEqual({ input: 0, output: 0, total: 0 })
    })

    it('should calculate correct averages', () => {
      const acc = new TokenAccumulator()
      acc.add({ input: 100, output: 50, total: 150 })
      acc.add({ input: 200, output: 100, total: 300 })

      expect(acc.averagePerCall).toEqual({ input: 150, output: 75, total: 225 })
    })

    it('should round averages', () => {
      const acc = new TokenAccumulator()
      acc.add({ input: 100, output: 50, total: 150 })
      acc.add({ input: 101, output: 51, total: 152 })
      acc.add({ input: 102, output: 52, total: 154 })

      const avg = acc.averagePerCall
      expect(avg.input).toBe(101) // 303/3
      expect(avg.output).toBe(51) // 153/3
      expect(avg.total).toBe(152) // 456/3
    })
  })

  describe('reset', () => {
    it('should reset all values to zero', () => {
      const acc = new TokenAccumulator()
      acc.add({ input: 100, output: 50, total: 150 })
      acc.add({ input: 200, output: 100, total: 300 })

      acc.reset()

      expect(acc.total).toEqual({ input: 0, output: 0, total: 0 })
      expect(acc.callCount).toBe(0)
    })
  })

  describe('clone', () => {
    it('should create an independent copy', () => {
      const acc = new TokenAccumulator()
      acc.add({ input: 100, output: 50, total: 150 })

      const copy = acc.clone()

      // Copy should have same values
      expect(copy.total).toEqual(acc.total)
      expect(copy.callCount).toBe(acc.callCount)

      // Modifying original should not affect copy
      acc.add({ input: 100, output: 50, total: 150 })
      expect(copy.total).toEqual({ input: 100, output: 50, total: 150 })
      expect(acc.total).toEqual({ input: 200, output: 100, total: 300 })
    })
  })

  describe('merge', () => {
    it('should merge another accumulator', () => {
      const acc1 = new TokenAccumulator()
      acc1.add({ input: 100, output: 50, total: 150 })

      const acc2 = new TokenAccumulator()
      acc2.add({ input: 200, output: 100, total: 300 })
      acc2.add({ input: 300, output: 150, total: 450 })

      acc1.merge(acc2)

      expect(acc1.total).toEqual({ input: 600, output: 300, total: 900 })
      expect(acc1.callCount).toBe(3)
    })

    it('should not modify the source accumulator', () => {
      const acc1 = new TokenAccumulator()
      acc1.add({ input: 100, output: 50, total: 150 })

      const acc2 = new TokenAccumulator()
      acc2.add({ input: 200, output: 100, total: 300 })

      acc1.merge(acc2)

      expect(acc2.total).toEqual({ input: 200, output: 100, total: 300 })
      expect(acc2.callCount).toBe(1)
    })
  })
})

describe('createTokenAccumulator', () => {
  it('should create a new accumulator', () => {
    const acc = createTokenAccumulator()
    expect(acc).toBeInstanceOf(TokenAccumulator)
    expect(acc.total).toEqual({ input: 0, output: 0, total: 0 })
  })

  it('should accept initial value', () => {
    const acc = createTokenAccumulator({ input: 100, output: 50, total: 150 })
    expect(acc.total).toEqual({ input: 100, output: 50, total: 150 })
  })
})

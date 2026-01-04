import { vi, beforeEach, afterEach } from 'vitest'

// Reset all mocks before each test
beforeEach(() => {
  vi.clearAllMocks()
})

// Cleanup after each test
afterEach(() => {
  vi.restoreAllMocks()
})

// Global test timeout
vi.setConfig({ testTimeout: 10000 })

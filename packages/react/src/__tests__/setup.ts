import { vi, beforeEach, afterEach } from 'vitest'
import '@testing-library/jest-dom/vitest'

// Reset all mocks before each test
beforeEach(() => {
  vi.clearAllMocks()
})

// Restore mocks after each test
afterEach(() => {
  vi.restoreAllMocks()
})

// Mock window.matchMedia for jsdom
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

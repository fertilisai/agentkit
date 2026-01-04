import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  createWebSearchTool,
  createWebSearchToolWithProvider,
} from './web-search.js'

describe('webSearch tool', () => {
  const originalEnv = process.env

  beforeEach(() => {
    vi.resetModules()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
    vi.restoreAllMocks()
  })

  describe('createWebSearchTool', () => {
    describe('without API key', () => {
      it('should return helpful message when no API key configured', async () => {
        delete process.env.BRAVE_API_KEY
        delete process.env.AGENTKIT_SEARCH_API_KEY

        const tool = createWebSearchTool()
        const result = await tool.execute({ query: 'test query' })

        expect(result.count).toBe(1)
        expect(result.results[0].title).toBe('Search Provider Not Configured')
        expect(result.results[0].snippet).toContain('BRAVE_API_KEY')
        expect(result.results[0].url).toContain('brave.com')
      })

      it('should include the query in the message', async () => {
        delete process.env.BRAVE_API_KEY

        const tool = createWebSearchTool()
        const result = await tool.execute({ query: 'my search term' })

        expect(result.results[0].snippet).toContain('my search term')
      })
    })

    describe('with API key from environment', () => {
      it('should use BRAVE_API_KEY from environment', async () => {
        process.env.BRAVE_API_KEY = 'test-api-key'

        const mockFetch = vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            web: {
              results: [
                {
                  title: 'Test Result',
                  url: 'https://example.com',
                  description: 'A test result',
                },
              ],
            },
          }),
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        const result = await tool.execute({ query: 'test' })

        expect(mockFetch).toHaveBeenCalled()
        const [url, options] = mockFetch.mock.calls[0]
        expect(url).toContain('api.search.brave.com')
        expect(options.headers['X-Subscription-Token']).toBe('test-api-key')
      })

      it('should use AGENTKIT_SEARCH_API_KEY as fallback', async () => {
        delete process.env.BRAVE_API_KEY
        process.env.AGENTKIT_SEARCH_API_KEY = 'agentkit-key'

        const mockFetch = vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ web: { results: [] } }),
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        await tool.execute({ query: 'test' })

        const [, options] = mockFetch.mock.calls[0]
        expect(options.headers['X-Subscription-Token']).toBe('agentkit-key')
      })
    })

    describe('with API key from config', () => {
      it('should use API key from config over environment', async () => {
        process.env.BRAVE_API_KEY = 'env-key'

        const mockFetch = vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ web: { results: [] } }),
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool({ braveApiKey: 'config-key' })
        await tool.execute({ query: 'test' })

        const [, options] = mockFetch.mock.calls[0]
        expect(options.headers['X-Subscription-Token']).toBe('config-key')
      })
    })

    describe('search execution', () => {
      beforeEach(() => {
        process.env.BRAVE_API_KEY = 'test-key'
      })

      it('should return search results', async () => {
        const mockFetch = vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            web: {
              results: [
                {
                  title: 'Result 1',
                  url: 'https://example.com/1',
                  description: 'First result',
                },
                {
                  title: 'Result 2',
                  url: 'https://example.com/2',
                  description: 'Second result',
                },
              ],
            },
          }),
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        const result = await tool.execute({ query: 'test query' })

        expect(result.count).toBe(2)
        expect(result.results).toHaveLength(2)
        expect(result.results[0]).toEqual({
          title: 'Result 1',
          url: 'https://example.com/1',
          snippet: 'First result',
        })
      })

      it('should handle maxResults parameter', async () => {
        const mockFetch = vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ web: { results: [] } }),
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        await tool.execute({ query: 'test', maxResults: 5 })

        const [url] = mockFetch.mock.calls[0]
        expect(url).toContain('count=5')
      })

      it('should cap maxResults at 20 (Brave API limit)', async () => {
        const mockFetch = vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({ web: { results: [] } }),
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        await tool.execute({ query: 'test', maxResults: 50 })

        const [url] = mockFetch.mock.calls[0]
        expect(url).toContain('count=20')
      })

      it('should handle missing results gracefully', async () => {
        const mockFetch = vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({}),
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        const result = await tool.execute({ query: 'test' })

        expect(result.count).toBe(0)
        expect(result.results).toEqual([])
      })

      it('should handle missing fields in results', async () => {
        const mockFetch = vi.fn().mockResolvedValue({
          ok: true,
          json: async () => ({
            web: {
              results: [{ url: 'https://example.com' }],
            },
          }),
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        const result = await tool.execute({ query: 'test' })

        expect(result.results[0]).toEqual({
          title: 'Untitled',
          url: 'https://example.com',
          snippet: '',
        })
      })
    })

    describe('error handling', () => {
      beforeEach(() => {
        process.env.BRAVE_API_KEY = 'test-key'
      })

      it('should handle API errors', async () => {
        const mockFetch = vi.fn().mockResolvedValue({
          ok: false,
          status: 401,
          text: async () => 'Unauthorized',
        })
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        const result = await tool.execute({ query: 'test' })

        expect(result.count).toBe(1)
        expect(result.results[0].title).toBe('Search Error')
        expect(result.results[0].snippet).toContain('401')
      })

      it('should handle network errors', async () => {
        const mockFetch = vi
          .fn()
          .mockRejectedValue(new Error('Network error'))
        global.fetch = mockFetch

        const tool = createWebSearchTool()
        const result = await tool.execute({ query: 'test' })

        expect(result.count).toBe(1)
        expect(result.results[0].title).toBe('Search Error')
        expect(result.results[0].snippet).toContain('Network error')
      })
    })
  })

  describe('createWebSearchToolWithProvider', () => {
    it('should use custom search function', async () => {
      const customSearch = vi.fn().mockResolvedValue([
        { title: 'Custom Result', url: 'https://custom.com', snippet: 'Custom' },
      ])

      const tool = createWebSearchToolWithProvider(customSearch)
      const result = await tool.execute({ query: 'test', maxResults: 5 })

      expect(customSearch).toHaveBeenCalledWith('test', 5)
      expect(result.results).toHaveLength(1)
      expect(result.results[0].title).toBe('Custom Result')
    })

    it('should default maxResults to 10', async () => {
      const customSearch = vi.fn().mockResolvedValue([])

      const tool = createWebSearchToolWithProvider(customSearch)
      await tool.execute({ query: 'test' })

      expect(customSearch).toHaveBeenCalledWith('test', 10)
    })

    it('should return count from results', async () => {
      const customSearch = vi.fn().mockResolvedValue([
        { title: 'R1', url: 'u1', snippet: 's1' },
        { title: 'R2', url: 'u2', snippet: 's2' },
        { title: 'R3', url: 'u3', snippet: 's3' },
      ])

      const tool = createWebSearchToolWithProvider(customSearch)
      const result = await tool.execute({ query: 'test' })

      expect(result.count).toBe(3)
    })
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      const tool = createWebSearchTool()
      expect(tool.name).toBe('webSearch')
    })

    it('should have description', () => {
      const tool = createWebSearchTool()
      expect(tool.description).toContain('Search the web')
    })

    it('should have correct tags', () => {
      const tool = createWebSearchTool()
      expect(tool.tags).toContain('web')
      expect(tool.tags).toContain('search')
    })
  })
})

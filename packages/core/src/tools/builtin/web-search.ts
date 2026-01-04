import { z } from 'zod'
import type { Tool, WebSearchToolInput, WebSearchToolOutput } from '../types.js'
import { toolDefinition } from '../tool-definition.js'
import { logger, LogCategory } from '../../utils/logger.js'

/**
 * Search result type
 */
export interface SearchResult {
  title: string
  url: string
  snippet: string
}

/**
 * Search provider configuration
 */
export interface SearchProviderConfig {
  /**
   * Brave Search API key
   * Can also be set via BRAVE_API_KEY or AGENTKIT_SEARCH_API_KEY environment variable
   */
  braveApiKey?: string
}

/**
 * Input schema for webSearch tool
 */
const webSearchInputSchema = z.object({
  query: z.string().describe('Search query'),
  maxResults: z
    .number()
    .optional()
    .default(10)
    .describe('Maximum number of results to return'),
})

/**
 * Output schema for webSearch tool
 */
const webSearchOutputSchema = z.object({
  results: z
    .array(
      z.object({
        title: z.string(),
        url: z.string(),
        snippet: z.string(),
      })
    )
    .describe('Search results'),
  count: z.number().describe('Number of results returned'),
})

/**
 * Get the Brave API key from config or environment
 */
function getBraveApiKey(config?: SearchProviderConfig): string | undefined {
  return (
    config?.braveApiKey ??
    process.env['BRAVE_API_KEY'] ??
    process.env['AGENTKIT_SEARCH_API_KEY']
  )
}

/**
 * Search using Brave Search API
 */
async function searchWithBrave(
  query: string,
  maxResults: number,
  apiKey: string
): Promise<SearchResult[]> {
  const url = new URL('https://api.search.brave.com/res/v1/web/search')
  url.searchParams.set('q', query)
  url.searchParams.set('count', String(Math.min(maxResults, 20))) // Brave max is 20

  const response = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      'Accept-Encoding': 'gzip',
      'X-Subscription-Token': apiKey,
    },
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Brave Search API error: ${response.status} - ${errorText}`)
  }

  const data = (await response.json()) as {
    web?: {
      results?: Array<{
        title?: string
        url?: string
        description?: string
      }>
    }
  }

  if (!data.web?.results) {
    return []
  }

  return data.web.results.map((result) => ({
    title: result.title ?? 'Untitled',
    url: result.url ?? '',
    snippet: result.description ?? '',
  }))
}

/**
 * Create the webSearch tool for searching the web
 *
 * Supports the following search providers:
 * - Brave Search API (set BRAVE_API_KEY or pass braveApiKey in config)
 *
 * If no API key is configured, returns a helpful error message.
 *
 * @example
 * ```typescript
 * // Using environment variable
 * // Set BRAVE_API_KEY=your-api-key
 * const webSearch = createWebSearchTool()
 *
 * // Using config
 * const webSearch = createWebSearchTool({ braveApiKey: 'your-api-key' })
 * ```
 */
export function createWebSearchTool(
  config?: SearchProviderConfig
): Tool<typeof webSearchInputSchema, typeof webSearchOutputSchema, 'webSearch'> {
  const apiKey = getBraveApiKey(config)

  return toolDefinition({
    name: 'webSearch',
    description:
      'Search the web for information. Returns a list of relevant results with titles, URLs, and snippets.',
    inputSchema: webSearchInputSchema,
    outputSchema: webSearchOutputSchema,
    tags: ['web', 'search'],
  }).server(async (input: WebSearchToolInput): Promise<WebSearchToolOutput> => {
    const maxResults = input.maxResults ?? 10

    // If API key is available, use Brave Search
    if (apiKey) {
      try {
        const results = await searchWithBrave(input.query, maxResults, apiKey)
        return {
          results,
          count: results.length,
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return {
          results: [
            {
              title: 'Search Error',
              url: '',
              snippet: `Failed to search: ${message}`,
            },
          ],
          count: 1,
        }
      }
    }

    // No API key configured
    logger.warn(
      LogCategory.Tools,
      'webSearch tool called but no search provider configured. ' +
        'Set BRAVE_API_KEY environment variable or pass braveApiKey in config.'
    )

    return {
      results: [
        {
          title: 'Search Provider Not Configured',
          url: 'https://brave.com/search/api/',
          snippet:
            `Web search for "${input.query}" requires a search API key. ` +
            'Set the BRAVE_API_KEY environment variable to enable web search. ' +
            'Get a free API key at https://brave.com/search/api/',
        },
      ],
      count: 1,
    }
  })
}

/**
 * Create a webSearch tool with a custom search function
 *
 * @example
 * ```typescript
 * const webSearch = createWebSearchToolWithProvider(async (query, maxResults) => {
 *   const response = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${maxResults}`, {
 *     headers: { 'X-Subscription-Token': process.env.BRAVE_API_KEY }
 *   })
 *   const data = await response.json()
 *   return data.web.results.map(r => ({
 *     title: r.title,
 *     url: r.url,
 *     snippet: r.description
 *   }))
 * })
 * ```
 */
export function createWebSearchToolWithProvider(
  searchFn: (
    query: string,
    maxResults: number
  ) => Promise<Array<{ title: string; url: string; snippet: string }>>
): Tool<
  typeof webSearchInputSchema,
  typeof webSearchOutputSchema,
  'webSearch'
> {
  return toolDefinition({
    name: 'webSearch',
    description:
      'Search the web for information. Returns a list of relevant results with titles, URLs, and snippets.',
    inputSchema: webSearchInputSchema,
    outputSchema: webSearchOutputSchema,
    tags: ['web', 'search'],
  }).server(
    async (input: WebSearchToolInput): Promise<WebSearchToolOutput> => {
      const maxResults = input.maxResults ?? 10
      const results = await searchFn(input.query, maxResults)

      return {
        results,
        count: results.length,
      }
    }
  )
}

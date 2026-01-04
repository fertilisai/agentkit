import { z } from 'zod'
import type { Tool, WebFetchToolInput, WebFetchToolOutput } from '../types.js'
import { toolDefinition } from '../tool-definition.js'

/**
 * Input schema for webFetch tool
 */
const webFetchInputSchema = z.object({
  url: z.string().url().describe('URL to fetch'),
  method: z
    .enum(['GET', 'POST'])
    .optional()
    .default('GET')
    .describe('HTTP method'),
  headers: z
    .record(z.string())
    .optional()
    .describe('HTTP headers to include'),
  body: z
    .string()
    .optional()
    .describe('Request body for POST requests'),
  maxLength: z
    .number()
    .optional()
    .default(100000)
    .describe('Maximum content length to return'),
})

/**
 * Output schema for webFetch tool
 */
const webFetchOutputSchema = z.object({
  status: z.number().describe('HTTP status code'),
  headers: z.record(z.string()).describe('Response headers'),
  content: z.string().describe('Response body content'),
  truncated: z.boolean().describe('Whether content was truncated'),
})

/**
 * Create the webFetch tool for fetching URL contents
 */
export function createWebFetchTool(): Tool<
  typeof webFetchInputSchema,
  typeof webFetchOutputSchema,
  'webFetch'
> {
  return toolDefinition({
    name: 'webFetch',
    description:
      'Fetch content from a URL. Supports GET and POST requests.',
    inputSchema: webFetchInputSchema,
    outputSchema: webFetchOutputSchema,
    tags: ['web', 'fetch'],
  }).server(
    async (input: WebFetchToolInput): Promise<WebFetchToolOutput> => {
      const maxLength = input.maxLength ?? 100000

      // Prepare request options
      const requestInit: RequestInit = {
        method: input.method ?? 'GET',
        headers: {
          'User-Agent': 'AgentKit/0.1.0',
          ...input.headers,
        },
      }

      if (input.body && input.method === 'POST') {
        requestInit.body = input.body
      }

      // Fetch the URL
      const response = await fetch(input.url, requestInit)

      // Get response headers
      const responseHeaders: Record<string, string> = {}
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value
      })

      // Get content
      let content = await response.text()
      let truncated = false

      if (content.length > maxLength) {
        content = content.slice(0, maxLength)
        truncated = true
      }

      return {
        status: response.status,
        headers: responseHeaders,
        content,
        truncated,
      }
    }
  )
}

/**
 * Simple HTML to text conversion for web content
 */
export function htmlToText(html: string): string {
  return html
    // Remove script and style tags with content
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    // Remove HTML comments
    .replace(/<!--[\s\S]*?-->/g, '')
    // Replace block elements with newlines
    .replace(/<\/(div|p|h[1-6]|li|tr|br|hr)[^>]*>/gi, '\n')
    .replace(/<(br|hr)[^>]*\/?>/gi, '\n')
    // Remove remaining HTML tags
    .replace(/<[^>]+>/g, '')
    // Decode common HTML entities
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    // Collapse multiple whitespace
    .replace(/\s+/g, ' ')
    // Collapse multiple newlines
    .replace(/\n\s*\n/g, '\n\n')
    .trim()
}

/**
 * Create a webFetch tool that converts HTML to text
 */
export function createWebFetchTextTool(): Tool<
  typeof webFetchInputSchema,
  typeof webFetchOutputSchema,
  'webFetch'
> {
  return toolDefinition({
    name: 'webFetch',
    description:
      'Fetch content from a URL and convert HTML to plain text.',
    inputSchema: webFetchInputSchema,
    outputSchema: webFetchOutputSchema,
    tags: ['web', 'fetch'],
  }).server(
    async (input: WebFetchToolInput): Promise<WebFetchToolOutput> => {
      const maxLength = input.maxLength ?? 100000

      // Prepare request options
      const requestInit: RequestInit = {
        method: input.method ?? 'GET',
        headers: {
          'User-Agent': 'AgentKit/0.1.0',
          ...input.headers,
        },
      }

      if (input.body && input.method === 'POST') {
        requestInit.body = input.body
      }

      // Fetch the URL
      const response = await fetch(input.url, requestInit)

      // Get response headers
      const responseHeaders: Record<string, string> = {}
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value
      })

      // Get content and convert to text if HTML
      let content = await response.text()
      const contentType = response.headers.get('content-type') ?? ''

      if (contentType.includes('text/html')) {
        content = htmlToText(content)
      }

      let truncated = false
      if (content.length > maxLength) {
        content = content.slice(0, maxLength)
        truncated = true
      }

      return {
        status: response.status,
        headers: responseHeaders,
        content,
        truncated,
      }
    }
  )
}

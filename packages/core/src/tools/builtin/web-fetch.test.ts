import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createWebFetchTool, createWebFetchTextTool, htmlToText } from './web-fetch.js'

/**
 * Mock Response class for testing
 */
function createMockResponse(
  body: string,
  options: {
    status?: number
    headers?: Record<string, string>
  } = {}
): Response {
  const { status = 200, headers = {} } = options

  const headerMap = new Map(Object.entries(headers))

  return {
    status,
    headers: {
      forEach: (callback: (value: string, key: string) => void) => {
        headerMap.forEach((value, key) => callback(value, key))
      },
      get: (key: string) => headerMap.get(key.toLowerCase()) ?? null,
    },
    text: vi.fn().mockResolvedValue(body),
    ok: status >= 200 && status < 300,
  } as unknown as Response
}

describe('createWebFetchTool', () => {
  let tool: ReturnType<typeof createWebFetchTool>
  let mockFetch: ReturnType<typeof vi.fn>

  beforeEach(() => {
    tool = createWebFetchTool()
    mockFetch = vi.fn()
    vi.stubGlobal('fetch', mockFetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      expect(tool.name).toBe('webFetch')
    })

    it('should have description', () => {
      expect(tool.description).toBe(
        'Fetch content from a URL. Supports GET and POST requests.'
      )
    })

    it('should have correct tags', () => {
      expect(tool.tags).toEqual(['web', 'fetch'])
    })
  })

  describe('execute - GET requests', () => {
    it('should fetch URL with GET by default', async () => {
      mockFetch.mockResolvedValue(
        createMockResponse('Hello World', {
          headers: { 'content-type': 'text/plain' },
        })
      )

      const result = await tool.execute({ url: 'https://example.com' })

      expect(mockFetch).toHaveBeenCalledWith('https://example.com', {
        method: 'GET',
        headers: {
          'User-Agent': 'AgentKit/0.1.0',
        },
      })

      expect(result.status).toBe(200)
      expect(result.content).toBe('Hello World')
      expect(result.truncated).toBe(false)
    })

    it('should include custom headers', async () => {
      mockFetch.mockResolvedValue(createMockResponse('OK'))

      await tool.execute({
        url: 'https://example.com',
        headers: { Authorization: 'Bearer token123' },
      })

      expect(mockFetch).toHaveBeenCalledWith('https://example.com', {
        method: 'GET',
        headers: {
          'User-Agent': 'AgentKit/0.1.0',
          Authorization: 'Bearer token123',
        },
      })
    })

    it('should extract response headers', async () => {
      mockFetch.mockResolvedValue(
        createMockResponse('data', {
          headers: {
            'content-type': 'application/json',
            'x-custom': 'value',
          },
        })
      )

      const result = await tool.execute({ url: 'https://api.example.com' })

      expect(result.headers).toEqual({
        'content-type': 'application/json',
        'x-custom': 'value',
      })
    })
  })

  describe('execute - POST requests', () => {
    it('should send POST request with body', async () => {
      mockFetch.mockResolvedValue(createMockResponse('Created', { status: 201 }))

      const result = await tool.execute({
        url: 'https://api.example.com/data',
        method: 'POST',
        body: JSON.stringify({ key: 'value' }),
      })

      expect(mockFetch).toHaveBeenCalledWith('https://api.example.com/data', {
        method: 'POST',
        headers: {
          'User-Agent': 'AgentKit/0.1.0',
        },
        body: JSON.stringify({ key: 'value' }),
      })

      expect(result.status).toBe(201)
    })

    it('should not include body for GET even if provided', async () => {
      mockFetch.mockResolvedValue(createMockResponse('OK'))

      await tool.execute({
        url: 'https://example.com',
        method: 'GET',
        body: 'ignored',
      })

      expect(mockFetch).toHaveBeenCalledWith('https://example.com', {
        method: 'GET',
        headers: {
          'User-Agent': 'AgentKit/0.1.0',
        },
      })
    })
  })

  describe('execute - content truncation', () => {
    it('should truncate content exceeding maxLength', async () => {
      const longContent = 'a'.repeat(200)
      mockFetch.mockResolvedValue(createMockResponse(longContent))

      const result = await tool.execute({
        url: 'https://example.com',
        maxLength: 100,
      })

      expect(result.content).toBe('a'.repeat(100))
      expect(result.truncated).toBe(true)
    })

    it('should not truncate when content is under maxLength', async () => {
      mockFetch.mockResolvedValue(createMockResponse('short'))

      const result = await tool.execute({
        url: 'https://example.com',
        maxLength: 100,
      })

      expect(result.content).toBe('short')
      expect(result.truncated).toBe(false)
    })

    it('should use default maxLength of 100000', async () => {
      const content = 'a'.repeat(100001)
      mockFetch.mockResolvedValue(createMockResponse(content))

      const result = await tool.execute({ url: 'https://example.com' })

      expect(result.content.length).toBe(100000)
      expect(result.truncated).toBe(true)
    })
  })

  describe('execute - HTTP status codes', () => {
    it('should return non-200 status codes', async () => {
      mockFetch.mockResolvedValue(
        createMockResponse('Not Found', { status: 404 })
      )

      const result = await tool.execute({ url: 'https://example.com/missing' })

      expect(result.status).toBe(404)
      expect(result.content).toBe('Not Found')
    })

    it('should handle 500 errors', async () => {
      mockFetch.mockResolvedValue(
        createMockResponse('Internal Server Error', { status: 500 })
      )

      const result = await tool.execute({ url: 'https://example.com/error' })

      expect(result.status).toBe(500)
    })
  })

  describe('execute - error handling', () => {
    it('should throw on network error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'))

      await expect(
        tool.execute({ url: 'https://example.com' })
      ).rejects.toThrow('Network error')
    })

    it('should throw on fetch timeout', async () => {
      mockFetch.mockRejectedValue(new Error('Request timeout'))

      await expect(
        tool.execute({ url: 'https://example.com' })
      ).rejects.toThrow('Request timeout')
    })
  })
})

describe('createWebFetchTextTool', () => {
  let tool: ReturnType<typeof createWebFetchTextTool>
  let mockFetch: ReturnType<typeof vi.fn>

  beforeEach(() => {
    tool = createWebFetchTextTool()
    mockFetch = vi.fn()
    vi.stubGlobal('fetch', mockFetch)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('tool metadata', () => {
    it('should have correct name', () => {
      expect(tool.name).toBe('webFetch')
    })

    it('should have text-specific description', () => {
      expect(tool.description).toBe(
        'Fetch content from a URL and convert HTML to plain text.'
      )
    })
  })

  describe('HTML to text conversion', () => {
    it('should convert HTML to text for HTML content-type', async () => {
      const html = '<html><body><p>Hello <b>World</b></p></body></html>'
      mockFetch.mockResolvedValue(
        createMockResponse(html, {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        })
      )

      const result = await tool.execute({ url: 'https://example.com' })

      expect(result.content).not.toContain('<')
      expect(result.content).toContain('Hello')
      expect(result.content).toContain('World')
    })

    it('should not convert non-HTML content', async () => {
      const json = '{"key": "value"}'
      mockFetch.mockResolvedValue(
        createMockResponse(json, {
          headers: { 'content-type': 'application/json' },
        })
      )

      const result = await tool.execute({ url: 'https://api.example.com/data' })

      expect(result.content).toBe(json)
    })

    it('should not convert plain text content', async () => {
      const text = 'Plain text content'
      mockFetch.mockResolvedValue(
        createMockResponse(text, {
          headers: { 'content-type': 'text/plain' },
        })
      )

      const result = await tool.execute({ url: 'https://example.com/text' })

      expect(result.content).toBe(text)
    })
  })

  describe('truncation with HTML conversion', () => {
    it('should truncate after HTML to text conversion', async () => {
      const html = '<p>' + 'a'.repeat(200) + '</p>'
      mockFetch.mockResolvedValue(
        createMockResponse(html, {
          headers: { 'content-type': 'text/html' },
        })
      )

      const result = await tool.execute({
        url: 'https://example.com',
        maxLength: 100,
      })

      expect(result.content.length).toBe(100)
      expect(result.truncated).toBe(true)
    })
  })
})

describe('htmlToText', () => {
  describe('script and style removal', () => {
    it('should remove script tags with content', () => {
      const html = '<p>Before</p><script>alert("hi")</script><p>After</p>'
      expect(htmlToText(html)).toBe('Before After')
    })

    it('should remove style tags with content', () => {
      const html = '<p>Before</p><style>.class { color: red; }</style><p>After</p>'
      expect(htmlToText(html)).toBe('Before After')
    })

    it('should remove multiline script tags', () => {
      const html = `<script>
        function test() {
          return 42;
        }
      </script><p>Content</p>`
      expect(htmlToText(html)).toBe('Content')
    })
  })

  describe('HTML comments removal', () => {
    it('should remove HTML comments', () => {
      const html = '<p>Before</p><!-- comment --><p>After</p>'
      expect(htmlToText(html)).toBe('Before After')
    })

    it('should remove multiline comments', () => {
      const html = `<!--
        Multi-line
        comment
      --><p>Content</p>`
      expect(htmlToText(html)).toBe('Content')
    })
  })

  describe('block element handling', () => {
    it('should add newlines for div tags', () => {
      const html = '<div>First</div><div>Second</div>'
      const result = htmlToText(html)
      expect(result).toContain('First')
      expect(result).toContain('Second')
    })

    it('should separate paragraphs', () => {
      const html = '<p>Paragraph 1</p><p>Paragraph 2</p>'
      const result = htmlToText(html)
      expect(result).toContain('Paragraph 1')
      expect(result).toContain('Paragraph 2')
    })

    it('should handle br tags', () => {
      const html = 'Line 1<br>Line 2<br/>Line 3'
      const result = htmlToText(html)
      expect(result).toContain('Line 1')
      expect(result).toContain('Line 2')
      expect(result).toContain('Line 3')
    })

    it('should handle hr tags', () => {
      const html = 'Before<hr>After'
      const result = htmlToText(html)
      expect(result).toContain('Before')
      expect(result).toContain('After')
    })

    it('should handle heading tags', () => {
      const html = '<h1>Title</h1><h2>Subtitle</h2><p>Content</p>'
      const result = htmlToText(html)
      expect(result).toContain('Title')
      expect(result).toContain('Subtitle')
      expect(result).toContain('Content')
    })
  })

  describe('tag removal', () => {
    it('should remove remaining HTML tags', () => {
      const html = '<span class="highlight">Text</span>'
      expect(htmlToText(html)).toBe('Text')
    })

    it('should remove nested tags', () => {
      const html = '<div><span><b>Bold</b> text</span></div>'
      const result = htmlToText(html)
      expect(result).toContain('Bold')
      expect(result).toContain('text')
      expect(result).not.toContain('<')
    })

    it('should handle self-closing tags', () => {
      const html = '<img src="test.jpg" /><p>Text</p>'
      expect(htmlToText(html)).toContain('Text')
    })
  })

  describe('HTML entity decoding', () => {
    it('should decode &nbsp;', () => {
      const html = 'Hello&nbsp;World'
      expect(htmlToText(html)).toBe('Hello World')
    })

    it('should decode &amp;', () => {
      const html = 'Fish &amp; Chips'
      expect(htmlToText(html)).toBe('Fish & Chips')
    })

    it('should decode &lt; and &gt;', () => {
      const html = '5 &lt; 10 &gt; 1'
      expect(htmlToText(html)).toBe('5 < 10 > 1')
    })

    it('should decode &quot;', () => {
      const html = 'Say &quot;Hello&quot;'
      expect(htmlToText(html)).toBe('Say "Hello"')
    })

    it('should decode &#39;', () => {
      const html = "It&#39;s working"
      expect(htmlToText(html)).toBe("It's working")
    })

    it('should decode multiple entities', () => {
      const html = '&lt;div&gt; &amp;&amp; &quot;test&quot;'
      expect(htmlToText(html)).toBe('<div> && "test"')
    })
  })

  describe('whitespace normalization', () => {
    it('should collapse multiple spaces', () => {
      const html = 'Hello     World'
      expect(htmlToText(html)).toBe('Hello World')
    })

    it('should collapse multiple newlines to spaces', () => {
      // Note: the htmlToText function collapses ALL whitespace to single spaces
      const html = 'Line 1\n\n\n\nLine 2'
      const result = htmlToText(html)
      expect(result).toBe('Line 1 Line 2')
    })

    it('should trim leading and trailing whitespace', () => {
      const html = '   Hello World   '
      expect(htmlToText(html)).toBe('Hello World')
    })

    it('should handle tabs and mixed whitespace', () => {
      const html = 'Hello\t\t  \t World'
      expect(htmlToText(html)).toBe('Hello World')
    })
  })

  describe('complex documents', () => {
    it('should handle a full HTML document', () => {
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Test</title>
          <style>body { margin: 0; }</style>
          <script>console.log('hi');</script>
        </head>
        <body>
          <h1>Welcome</h1>
          <!-- Navigation -->
          <nav>
            <a href="/">Home</a>
            <a href="/about">About</a>
          </nav>
          <p>This is a <strong>test</strong> page.</p>
        </body>
        </html>
      `
      const result = htmlToText(html)

      expect(result).toContain('Welcome')
      expect(result).toContain('Home')
      expect(result).toContain('About')
      expect(result).toContain('test')
      expect(result).not.toContain('<')
      expect(result).not.toContain('console.log')
      expect(result).not.toContain('margin')
    })

    it('should handle empty HTML', () => {
      expect(htmlToText('')).toBe('')
    })

    it('should handle plain text (no HTML)', () => {
      const text = 'Just plain text without any HTML'
      expect(htmlToText(text)).toBe(text)
    })
  })
})

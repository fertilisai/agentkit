import { describe, it, expect } from 'vitest'
import {
  parseFrontmatter,
  parseYamlString,
  hasFrontmatter,
  extractFrontmatterYaml,
  extractBody,
  createFrontmatter,
} from './yaml-parser.js'

describe('yaml-parser', () => {
  describe('parseFrontmatter', () => {
    it('should parse valid frontmatter', () => {
      const content = `---
title: Test
author: John
---
Body content here`

      const result = parseFrontmatter(content)

      expect(result.frontmatter).toEqual({
        title: 'Test',
        author: 'John',
      })
      expect(result.body).toBe('Body content here')
    })

    it('should return null frontmatter when no frontmatter present', () => {
      const content = 'Just body content'

      const result = parseFrontmatter(content)

      expect(result.frontmatter).toBeNull()
      expect(result.body).toBe('Just body content')
    })

    it('should handle empty frontmatter', () => {
      const content = `---
---
Body content`

      const result = parseFrontmatter(content)

      // Empty YAML parses to null, body returned as original content since parse fails
      expect(result.frontmatter).toBeNull()
      // When YAML parsing fails, body is the original content
      expect(result.body).toBe(content)
    })

    it('should handle nested objects', () => {
      const content = `---
config:
  key: value
  nested:
    deep: true
---
Body`

      const result = parseFrontmatter<{ config: { key: string; nested: { deep: boolean } } }>(content)

      expect(result.frontmatter?.config.key).toBe('value')
      expect(result.frontmatter?.config.nested.deep).toBe(true)
    })

    it('should handle arrays', () => {
      const content = `---
tags:
  - typescript
  - testing
---
Body`

      const result = parseFrontmatter<{ tags: string[] }>(content)

      expect(result.frontmatter?.tags).toEqual(['typescript', 'testing'])
    })

    it('should handle invalid YAML gracefully', () => {
      const content = `---
invalid: yaml: content: here
  bad indentation
---
Body`

      const result = parseFrontmatter(content)

      // Should return null frontmatter on parse error
      expect(result.frontmatter).toBeNull()
      expect(result.body).toBe(content)
    })

    it('should handle Windows line endings', () => {
      const content = '---\r\ntitle: Test\r\n---\r\nBody'

      const result = parseFrontmatter(content)

      expect(result.frontmatter).toEqual({ title: 'Test' })
      expect(result.body).toBe('Body')
    })
  })

  describe('parseYamlString', () => {
    it('should parse YAML string', () => {
      const yaml = `
name: test
value: 123
`
      const result = parseYamlString<{ name: string; value: number }>(yaml)

      expect(result.name).toBe('test')
      expect(result.value).toBe(123)
    })

    it('should parse arrays', () => {
      const yaml = `
- item1
- item2
- item3
`
      const result = parseYamlString<string[]>(yaml)

      expect(result).toEqual(['item1', 'item2', 'item3'])
    })

    it('should handle boolean values', () => {
      const yaml = `
enabled: true
disabled: false
`
      const result = parseYamlString<{ enabled: boolean; disabled: boolean }>(yaml)

      expect(result.enabled).toBe(true)
      expect(result.disabled).toBe(false)
    })
  })

  describe('hasFrontmatter', () => {
    it('should return true when frontmatter present', () => {
      const content = `---
title: Test
---
Body`

      expect(hasFrontmatter(content)).toBe(true)
    })

    it('should return false when no frontmatter', () => {
      expect(hasFrontmatter('Just body')).toBe(false)
      expect(hasFrontmatter('--- not valid frontmatter')).toBe(false)
    })

    it('should return false for partial frontmatter', () => {
      const content = `---
title: Test
no closing delimiter`

      expect(hasFrontmatter(content)).toBe(false)
    })
  })

  describe('extractFrontmatterYaml', () => {
    it('should extract YAML string without parsing', () => {
      const content = `---
title: Test
author: John
---
Body`

      const yaml = extractFrontmatterYaml(content)

      expect(yaml).toBe('title: Test\nauthor: John')
    })

    it('should return null when no frontmatter', () => {
      expect(extractFrontmatterYaml('Just body')).toBeNull()
    })
  })

  describe('extractBody', () => {
    it('should extract body after frontmatter', () => {
      const content = `---
title: Test
---
Body content here`

      expect(extractBody(content)).toBe('Body content here')
    })

    it('should return full content when no frontmatter', () => {
      const content = 'Just body content'

      expect(extractBody(content)).toBe('Just body content')
    })
  })

  describe('createFrontmatter', () => {
    it('should create frontmatter string', () => {
      const result = createFrontmatter(
        { title: 'Test', version: 1 },
        'Body content'
      )

      expect(result).toContain('---')
      expect(result).toContain('title: "Test"')
      expect(result).toContain('version: 1')
      expect(result).toContain('Body content')
    })

    it('should handle arrays', () => {
      const result = createFrontmatter(
        { tags: ['a', 'b', 'c'] },
        'Body'
      )

      expect(result).toContain('tags:')
      expect(result).toContain('  - a')
      expect(result).toContain('  - b')
      expect(result).toContain('  - c')
    })

    it('should handle multi-line strings', () => {
      const result = createFrontmatter(
        { description: 'Line 1\nLine 2\nLine 3' },
        'Body'
      )

      expect(result).toContain('description: |')
    })

    it('should handle nested objects', () => {
      const result = createFrontmatter(
        { config: { key: 'value', num: 42 } },
        'Body'
      )

      expect(result).toContain('config:')
      expect(result).toContain('key: "value"')
    })
  })
})

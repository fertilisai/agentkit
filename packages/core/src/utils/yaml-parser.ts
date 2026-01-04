import { parse as parseYaml } from 'yaml'

/**
 * Regular expression to match YAML frontmatter
 * Matches content between --- delimiters at the start of a file
 */
const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/

/**
 * Parse YAML frontmatter from a markdown string
 * Returns the parsed frontmatter object and the remaining content
 */
export function parseFrontmatter<T = Record<string, unknown>>(
  content: string
): { frontmatter: T | null; body: string } {
  const match = content.match(FRONTMATTER_REGEX)

  if (!match) {
    return {
      frontmatter: null,
      body: content,
    }
  }

  const yamlContent = match[1]
  const body = content.slice(match[0].length)

  try {
    const frontmatter = parseYaml(yamlContent ?? '') as T
    return {
      frontmatter,
      body,
    }
  } catch (error) {
    // Return null frontmatter if YAML parsing fails
    return {
      frontmatter: null,
      body: content,
    }
  }
}

/**
 * Parse a YAML string into an object
 */
export function parseYamlString<T = Record<string, unknown>>(
  content: string
): T {
  return parseYaml(content) as T
}

/**
 * Check if a string has YAML frontmatter
 */
export function hasFrontmatter(content: string): boolean {
  return FRONTMATTER_REGEX.test(content)
}

/**
 * Extract just the frontmatter YAML string (without parsing)
 */
export function extractFrontmatterYaml(content: string): string | null {
  const match = content.match(FRONTMATTER_REGEX)
  return match?.[1] ?? null
}

/**
 * Extract just the body (content after frontmatter)
 */
export function extractBody(content: string): string {
  const match = content.match(FRONTMATTER_REGEX)
  if (!match) {
    return content
  }
  return content.slice(match[0].length)
}

/**
 * Create a string with YAML frontmatter
 */
export function createFrontmatter(
  frontmatter: Record<string, unknown>,
  body: string
): string {
  const yaml = Object.entries(frontmatter)
    .map(([key, value]) => {
      if (typeof value === 'string' && value.includes('\n')) {
        // Multi-line strings use the | syntax
        const indented = value
          .split('\n')
          .map((line) => `  ${line}`)
          .join('\n')
        return `${key}: |\n${indented}`
      } else if (Array.isArray(value)) {
        const items = value.map((item) => `  - ${item}`).join('\n')
        return `${key}:\n${items}`
      } else if (typeof value === 'object' && value !== null) {
        // Nested objects - simple key: value pairs
        const nested = Object.entries(value)
          .map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`)
          .join('\n')
        return `${key}:\n${nested}`
      }
      return `${key}: ${JSON.stringify(value)}`
    })
    .join('\n')

  return `---\n${yaml}\n---\n${body}`
}

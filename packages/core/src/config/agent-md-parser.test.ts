import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'
import * as os from 'node:os'
import {
  parseAgentMd,
  findAgentMd,
  loadAgentMd,
  extractSection,
  getIdentity,
  getConstraints,
  getSetupCommands,
  formatAsSystemPrompt,
  mergeAgentMd,
} from './agent-md-parser.js'
import type { AgentMdContent } from './types.js'

describe('agent-md-parser', () => {
  describe('parseAgentMd', () => {
    it('should parse intro section', () => {
      const content = `# Agent Name

This is the intro section.
`
      const sections = parseAgentMd(content)

      expect(sections.intro).toContain('This is the intro section')
    })

    it('should parse multiple sections', () => {
      const content = `# Agent

Intro content.

## Identity

You are a helpful assistant.

## Constraints

- Be concise
- Be accurate

## Code Style

Use TypeScript.
`
      const sections = parseAgentMd(content)

      expect(sections.intro).toContain('Intro content')
      expect(sections.identity).toContain('You are a helpful assistant')
      expect(sections.constraints).toContain('Be concise')
      expect(sections['code-style']).toContain('Use TypeScript')
    })

    it('should normalize section names', () => {
      const content = `## Code Style Guidelines

Style content.

## Testing & Quality

Testing content.
`
      const sections = parseAgentMd(content)

      expect(sections['code-style-guidelines']).toContain('Style content')
      expect(sections['testing--quality']).toContain('Testing content')
    })

    it('should handle empty content', () => {
      const sections = parseAgentMd('')
      // Empty content still creates intro key with empty value
      expect(sections.intro).toBe('')
    })
  })

  describe('loadAgentMd / findAgentMd', () => {
    let tempDir: string

    beforeEach(async () => {
      tempDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'agent-md-test-'))
    })

    afterEach(async () => {
      try {
        await fsPromises.rm(tempDir, { recursive: true, force: true })
      } catch {
        // Ignore
      }
    })

    it('should return null for non-existent file', async () => {
      const result = await loadAgentMd('/nonexistent/AGENT.md')
      expect(result).toBeNull()
    })

    it('should load and parse AGENT.md', async () => {
      const content = `# Test Agent

Introduction.

## Identity

I am a test agent.
`
      await fsPromises.writeFile(path.join(tempDir, 'AGENT.md'), content)

      const result = await loadAgentMd(path.join(tempDir, 'AGENT.md'))

      expect(result).not.toBeNull()
      expect(result?.raw).toBe(content)
      expect(result?.sections.identity).toContain('I am a test agent')
      expect(result?.path).toBe(path.join(tempDir, 'AGENT.md'))
    })

    it('should find AGENT.md in parent directories', async () => {
      const subDir = path.join(tempDir, 'sub', 'dir')
      await fsPromises.mkdir(subDir, { recursive: true })
      await fsPromises.writeFile(
        path.join(tempDir, 'AGENT.md'),
        '# Agent\nTest'
      )

      const result = await findAgentMd(subDir)

      expect(result).not.toBeNull()
      expect(result?.path).toBe(path.join(tempDir, 'AGENT.md'))
    })

    it('should return null when no AGENT.md found', async () => {
      const result = await findAgentMd(tempDir)
      expect(result).toBeNull()
    })
  })

  describe('extractSection', () => {
    const agentMd: AgentMdContent = {
      raw: '',
      sections: {
        identity: 'Identity content',
        constraints: 'Constraints content',
        'code-style': 'Code style content',
      },
      path: '/test/AGENT.md',
    }

    it('should extract existing section', () => {
      expect(extractSection(agentMd, 'identity')).toBe('Identity content')
      expect(extractSection(agentMd, 'Code Style')).toBe('Code style content')
    })

    it('should return null for missing section', () => {
      expect(extractSection(agentMd, 'missing')).toBeNull()
    })

    it('should normalize section names', () => {
      expect(extractSection(agentMd, 'CODE STYLE')).toBe('Code style content')
    })
  })

  describe('getIdentity', () => {
    it('should return identity section', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: { identity: 'I am an agent' },
        path: '',
      }

      expect(getIdentity(agentMd)).toBe('I am an agent')
    })

    it('should fall back to persona section', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: { persona: 'I am a persona' },
        path: '',
      }

      expect(getIdentity(agentMd)).toBe('I am a persona')
    })

    it('should fall back to intro section', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: { intro: 'I am intro' },
        path: '',
      }

      expect(getIdentity(agentMd)).toBe('I am intro')
    })

    it('should return null if no identity', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: {},
        path: '',
      }

      expect(getIdentity(agentMd)).toBeNull()
    })
  })

  describe('getConstraints', () => {
    it('should parse bullet points', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: {
          constraints: `- First constraint
- Second constraint
* Third constraint`,
        },
        path: '',
      }

      const constraints = getConstraints(agentMd)

      expect(constraints).toHaveLength(3)
      expect(constraints[0]).toBe('First constraint')
      expect(constraints[2]).toBe('Third constraint')
    })

    it('should return empty array when no constraints', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: {},
        path: '',
      }

      expect(getConstraints(agentMd)).toEqual([])
    })
  })

  describe('getSetupCommands', () => {
    it('should parse setup commands', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: {
          'setup-commands': `- Install deps: \`npm install\`
- Build: \`npm run build\`
- Test: \`npm test\``,
        },
        path: '',
      }

      const commands = getSetupCommands(agentMd)

      expect(commands).toHaveLength(3)
      expect(commands[0]).toEqual({ name: 'Install deps', command: 'npm install' })
      expect(commands[1]).toEqual({ name: 'Build', command: 'npm run build' })
    })

    it('should return empty array when no setup section', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: {},
        path: '',
      }

      expect(getSetupCommands(agentMd)).toEqual([])
    })

    it('should fall back to setup section', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: {
          setup: '- Run: `npm start`',
        },
        path: '',
      }

      const commands = getSetupCommands(agentMd)
      expect(commands).toHaveLength(1)
    })
  })

  describe('formatAsSystemPrompt', () => {
    it('should format as system prompt', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: {
          identity: 'You are helpful.',
          constraints: '- Be kind\n- Be accurate',
          'code-style': 'Use TypeScript.',
        },
        path: '',
      }

      const prompt = formatAsSystemPrompt(agentMd)

      expect(prompt).toContain('You are helpful.')
      expect(prompt).toContain('Constraints:')
      expect(prompt).toContain('- Be kind')
      expect(prompt).toContain('code style:')
      expect(prompt).toContain('Use TypeScript.')
    })

    it('should handle empty sections', () => {
      const agentMd: AgentMdContent = {
        raw: '',
        sections: {},
        path: '',
      }

      const prompt = formatAsSystemPrompt(agentMd)
      expect(prompt).toBe('')
    })
  })

  describe('mergeAgentMd', () => {
    it('should merge parent and child', () => {
      const parent: AgentMdContent = {
        raw: 'parent',
        sections: {
          identity: 'Parent identity',
          constraints: 'Parent constraints',
        },
        path: '/parent/AGENT.md',
      }

      const child: AgentMdContent = {
        raw: 'child',
        sections: {
          identity: 'Child identity',
          'code-style': 'Child style',
        },
        path: '/child/AGENT.md',
      }

      const merged = mergeAgentMd(parent, child)

      expect(merged.raw).toBe('child')
      expect(merged.path).toBe('/child/AGENT.md')
      expect(merged.sections.identity).toBe('Child identity') // Overridden
      expect(merged.sections.constraints).toBe('Parent constraints') // Inherited
      expect(merged.sections['code-style']).toBe('Child style') // New
    })
  })
})

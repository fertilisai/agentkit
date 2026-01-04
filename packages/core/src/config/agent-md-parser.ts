import * as path from 'node:path'
import { findUp, readFile, pathExists } from '../utils/fs-utils.js'
import type { AgentMdContent } from './types.js'

/**
 * Parse AGENT.md content into sections
 */
export function parseAgentMd(content: string): Record<string, string> {
  const sections: Record<string, string> = {}
  const lines = content.split('\n')

  let currentSection = 'intro'
  let currentContent: string[] = []

  for (const line of lines) {
    // Check for section headers (## Section Name)
    const headerMatch = line.match(/^##\s+(.+)$/)

    if (headerMatch) {
      // Save previous section
      if (currentContent.length > 0) {
        sections[currentSection] = currentContent.join('\n').trim()
      }

      // Start new section
      currentSection = normalizeSection(headerMatch[1] ?? '')
      currentContent = []
    } else {
      currentContent.push(line)
    }
  }

  // Save last section
  if (currentContent.length > 0) {
    sections[currentSection] = currentContent.join('\n').trim()
  }

  return sections
}

/**
 * Normalize section name for consistent lookup
 */
function normalizeSection(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
}

/**
 * Find and load AGENT.md file
 * Searches from the given directory up to root
 */
export async function findAgentMd(
  startDir: string = process.cwd()
): Promise<AgentMdContent | null> {
  const agentMdPath = await findUp('AGENT.md', startDir)

  if (!agentMdPath) {
    return null
  }

  const content = await readFile(agentMdPath)
  const sections = parseAgentMd(content)

  return {
    raw: content,
    sections,
    path: agentMdPath,
  }
}

/**
 * Load AGENT.md from a specific path
 */
export async function loadAgentMd(
  filePath: string
): Promise<AgentMdContent | null> {
  if (!(await pathExists(filePath))) {
    return null
  }

  const content = await readFile(filePath)
  const sections = parseAgentMd(content)

  return {
    raw: content,
    sections,
    path: filePath,
  }
}

/**
 * Extract a specific section from AGENT.md
 */
export function extractSection(
  agentMd: AgentMdContent,
  sectionName: string
): string | null {
  const normalized = normalizeSection(sectionName)
  return agentMd.sections[normalized] ?? null
}

/**
 * Get the identity/persona section
 */
export function getIdentity(agentMd: AgentMdContent): string | null {
  return (
    agentMd.sections['identity'] ??
    agentMd.sections['persona'] ??
    agentMd.sections['intro'] ??
    null
  )
}

/**
 * Get constraints from AGENT.md
 */
export function getConstraints(agentMd: AgentMdContent): string[] {
  const constraintsSection = agentMd.sections['constraints']
  if (!constraintsSection) {
    return []
  }

  // Parse bullet points
  return constraintsSection
    .split('\n')
    .filter((line) => line.trim().startsWith('-') || line.trim().startsWith('*'))
    .map((line) => line.replace(/^[\s-*]+/, '').trim())
}

/**
 * Get setup commands from AGENT.md
 */
export function getSetupCommands(
  agentMd: AgentMdContent
): Array<{ name: string; command: string }> {
  const setupSection =
    agentMd.sections['setup-commands'] ?? agentMd.sections['setup']
  if (!setupSection) {
    return []
  }

  const commands: Array<{ name: string; command: string }> = []

  // Parse "- Name: `command`" format
  const lines = setupSection.split('\n')
  for (const line of lines) {
    const match = line.match(/^[-*]\s*(.+?):\s*`(.+?)`/)
    if (match) {
      commands.push({
        name: match[1]!.trim(),
        command: match[2]!.trim(),
      })
    }
  }

  return commands
}

/**
 * Format AGENT.md content as a system prompt
 */
export function formatAsSystemPrompt(agentMd: AgentMdContent): string {
  const parts: string[] = []

  // Add identity/intro
  const identity = getIdentity(agentMd)
  if (identity) {
    parts.push(identity)
  }

  // Add constraints
  const constraints = getConstraints(agentMd)
  if (constraints.length > 0) {
    parts.push('\nConstraints:')
    for (const constraint of constraints) {
      parts.push(`- ${constraint}`)
    }
  }

  // Add relevant sections
  const relevantSections = [
    'code-style',
    'testing',
    'security',
    'project-structure',
  ]

  for (const section of relevantSections) {
    if (agentMd.sections[section]) {
      parts.push(`\n${section.replace(/-/g, ' ')}:`)
      parts.push(agentMd.sections[section]!)
    }
  }

  return parts.join('\n')
}

/**
 * Merge multiple AGENT.md files (child overrides parent)
 */
export function mergeAgentMd(
  parent: AgentMdContent,
  child: AgentMdContent
): AgentMdContent {
  return {
    raw: child.raw,
    sections: {
      ...parent.sections,
      ...child.sections,
    },
    path: child.path,
  }
}

import * as path from 'node:path'
import { readFile, pathExists, readDirWithTypes } from '../utils/fs-utils.js'
import { parseFrontmatter } from '../utils/yaml-parser.js'
import type { SkillMetadata, Skill, SkillFrontmatter } from './types.js'

/**
 * Parse a SKILL.md file
 */
export async function parseSkillMd(
  filePath: string
): Promise<{ metadata: SkillMetadata; instructions: string } | null> {
  if (!(await pathExists(filePath))) {
    return null
  }

  const content = await readFile(filePath)
  const { frontmatter, body } = parseFrontmatter<SkillFrontmatter>(content)

  if (!frontmatter || !frontmatter.name) {
    // Try to extract from markdown if no frontmatter
    const nameMatch = content.match(/^#\s+(.+)$/m)
    const name = nameMatch ? nameMatch[1]!.trim() : path.basename(path.dirname(filePath))

    return {
      metadata: {
        name,
        description: body.slice(0, 200).trim(),
      },
      instructions: body,
    }
  }

  return {
    metadata: {
      name: frontmatter.name,
      description: frontmatter.description,
      triggers: frontmatter.triggers,
      version: frontmatter.version,
      author: frontmatter.author,
      tags: frontmatter.tags,
    },
    instructions: body,
  }
}

/**
 * Load a skill from a directory
 */
export async function loadSkillFromDir(
  skillDir: string,
  loadLevel: 'metadata' | 'instructions' | 'resources' = 'metadata'
): Promise<Skill | null> {
  const skillMdPath = path.join(skillDir, 'SKILL.md')

  // Check if SKILL.md exists
  if (!(await pathExists(skillMdPath))) {
    return null
  }

  // Parse SKILL.md
  const parsed = await parseSkillMd(skillMdPath)
  if (!parsed) {
    return null
  }

  const skill: Skill = {
    metadata: parsed.metadata,
    loadLevel: 'metadata',
    path: skillDir,
  }

  // Load instructions if requested
  if (loadLevel === 'instructions' || loadLevel === 'resources') {
    skill.instructions = parsed.instructions
    skill.loadLevel = 'instructions'
  }

  // Load resources if requested
  if (loadLevel === 'resources') {
    skill.scripts = await discoverScripts(skillDir)
    skill.resources = await discoverResources(skillDir)
    skill.loadLevel = 'resources'
  }

  return skill
}

/**
 * Discover scripts in a skill directory
 */
async function discoverScripts(skillDir: string): Promise<string[]> {
  const scriptsDir = path.join(skillDir, 'scripts')

  if (!(await pathExists(scriptsDir))) {
    return []
  }

  const entries = await readDirWithTypes(scriptsDir)
  return entries
    .filter((e) => e.isFile && (e.name.endsWith('.sh') || e.name.endsWith('.py') || e.name.endsWith('.ts') || e.name.endsWith('.js')))
    .map((e) => e.name)
}

/**
 * Discover resources/templates in a skill directory
 */
async function discoverResources(skillDir: string): Promise<string[]> {
  const resources: string[] = []

  // Check templates directory
  const templatesDir = path.join(skillDir, 'templates')
  if (await pathExists(templatesDir)) {
    const entries = await readDirWithTypes(templatesDir)
    resources.push(...entries.filter((e) => e.isFile).map((e) => `templates/${e.name}`))
  }

  // Check for additional markdown files
  const entries = await readDirWithTypes(skillDir)
  const mdFiles = entries
    .filter((e) => e.isFile && e.name.endsWith('.md') && e.name !== 'SKILL.md')
    .map((e) => e.name)

  resources.push(...mdFiles)

  return resources
}

/**
 * Get the content of a skill resource
 */
export async function getSkillResource(
  skill: Skill,
  resourceName: string
): Promise<string | null> {
  const resourcePath = path.join(skill.path, resourceName)

  if (!(await pathExists(resourcePath))) {
    return null
  }

  return readFile(resourcePath)
}

/**
 * Get additional instruction files for a skill
 */
export async function getAdditionalInstructions(
  skill: Skill
): Promise<string[]> {
  if (!skill.resources) {
    return []
  }

  const instructions: string[] = []

  for (const resource of skill.resources) {
    if (resource.endsWith('.md')) {
      const content = await getSkillResource(skill, resource)
      if (content) {
        instructions.push(content)
      }
    }
  }

  return instructions
}

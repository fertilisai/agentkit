/**
 * Resource loader for loading skill resources/templates
 */

import { readFile, readdir, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { Skill, ResourceContent, ResourceLoader } from './types.js'

/**
 * Default resource loader implementation
 *
 * Resources can be located in:
 * - skill/resources/ directory
 * - skill/templates/ directory
 * - skill root as .md files (except SKILL.md)
 */
export class DefaultResourceLoader implements ResourceLoader {
  /**
   * Load a resource by name
   * Resource name can be relative path like 'templates/foo.txt' or just 'foo.txt'
   */
  async load(skill: Skill, resourceName: string): Promise<ResourceContent | null> {
    // Try direct path first (for paths like 'templates/foo.txt' or 'resources/bar.md')
    const directPath = join(skill.path, resourceName)
    const directResult = await this.loadFromPath(directPath, resourceName)
    if (directResult) return directResult

    // Try resources/ directory
    const resourcesPath = join(skill.path, 'resources', resourceName)
    const resourcesResult = await this.loadFromPath(resourcesPath, resourceName)
    if (resourcesResult) return resourcesResult

    // Try templates/ directory
    const templatesPath = join(skill.path, 'templates', resourceName)
    const templatesResult = await this.loadFromPath(templatesPath, resourceName)
    if (templatesResult) return templatesResult

    return null
  }

  /**
   * Load resource from a specific path
   */
  private async loadFromPath(filePath: string, name: string): Promise<ResourceContent | null> {
    try {
      const stats = await stat(filePath)
      if (!stats.isFile()) {
        return null
      }

      const content = await readFile(filePath, 'utf-8')
      const extension = extname(name).slice(1) // Remove leading dot

      return {
        name,
        content,
        extension,
        size: stats.size,
      }
    } catch {
      return null
    }
  }

  /**
   * Load all resources for a skill
   */
  async loadAll(skill: Skill): Promise<ResourceContent[]> {
    const resources: ResourceContent[] = []

    // Load from resources/ directory
    await this.loadFromDirectory(skill.path, 'resources', resources)

    // Load from templates/ directory
    await this.loadFromDirectory(skill.path, 'templates', resources)

    // Load root .md files (except SKILL.md)
    try {
      const entries = await readdir(skill.path, { withFileTypes: true })
      for (const entry of entries) {
        if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'SKILL.md') {
          const resource = await this.loadFromPath(join(skill.path, entry.name), entry.name)
          if (resource) {
            resources.push(resource)
          }
        }
      }
    } catch {
      // Skill directory not readable
    }

    return resources
  }

  /**
   * Load all files from a subdirectory
   */
  private async loadFromDirectory(
    skillPath: string,
    subdir: string,
    resources: ResourceContent[]
  ): Promise<void> {
    const dirPath = join(skillPath, subdir)
    try {
      const entries = await readdir(dirPath, { withFileTypes: true })

      for (const entry of entries) {
        if (entry.isFile()) {
          const name = `${subdir}/${entry.name}`
          const resource = await this.loadFromPath(join(dirPath, entry.name), name)
          if (resource) {
            resources.push(resource)
          }
        }
      }
    } catch {
      // Directory doesn't exist or not readable
    }
  }

  /**
   * Check if a resource exists
   */
  async exists(skill: Skill, resourceName: string): Promise<boolean> {
    // Try direct path
    const directPath = join(skill.path, resourceName)
    if (await this.pathIsFile(directPath)) return true

    // Try resources/
    const resourcesPath = join(skill.path, 'resources', resourceName)
    if (await this.pathIsFile(resourcesPath)) return true

    // Try templates/
    const templatesPath = join(skill.path, 'templates', resourceName)
    if (await this.pathIsFile(templatesPath)) return true

    return false
  }

  /**
   * Check if a path is a file
   */
  private async pathIsFile(filePath: string): Promise<boolean> {
    try {
      const stats = await stat(filePath)
      return stats.isFile()
    } catch {
      return false
    }
  }
}

/**
 * Create a resource loader instance
 */
export function createResourceLoader(): ResourceLoader {
  return new DefaultResourceLoader()
}

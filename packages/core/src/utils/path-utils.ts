import * as path from 'node:path'

/**
 * Normalize a path to use forward slashes and resolve . and ..
 */
export function normalizePath(filePath: string): string {
  return path.normalize(filePath).replace(/\\/g, '/')
}

/**
 * Resolve a path relative to a base directory
 */
export function resolvePath(basePath: string, relativePath: string): string {
  return path.resolve(basePath, relativePath)
}

/**
 * Get relative path from base to target
 */
export function relativePath(basePath: string, targetPath: string): string {
  return path.relative(basePath, targetPath).replace(/\\/g, '/')
}

/**
 * Check if a path is absolute
 */
export function isAbsolute(filePath: string): boolean {
  return path.isAbsolute(filePath)
}

/**
 * Get the directory name of a path
 */
export function dirname(filePath: string): string {
  return path.dirname(filePath)
}

/**
 * Get the file name from a path
 */
export function basename(filePath: string, ext?: string): string {
  return path.basename(filePath, ext)
}

/**
 * Get the extension of a file
 */
export function extname(filePath: string): string {
  return path.extname(filePath)
}

/**
 * Join path segments
 */
export function joinPath(...segments: string[]): string {
  return path.join(...segments).replace(/\\/g, '/')
}

/**
 * Check if a path is within a base directory (containment check)
 */
export function isWithinDirectory(
  basePath: string,
  targetPath: string
): boolean {
  const resolvedBase = path.resolve(basePath)
  const resolvedTarget = path.resolve(targetPath)

  // Normalize both paths
  const normalizedBase = normalizePath(resolvedBase)
  const normalizedTarget = normalizePath(resolvedTarget)

  // Check if target starts with base
  return (
    normalizedTarget === normalizedBase ||
    normalizedTarget.startsWith(normalizedBase + '/')
  )
}

/**
 * Get all parent directories of a path up to root
 */
export function getParentDirectories(filePath: string): string[] {
  const parents: string[] = []
  let currentPath = path.resolve(filePath)
  const root = path.parse(currentPath).root

  while (currentPath !== root) {
    currentPath = path.dirname(currentPath)
    parents.push(currentPath)
  }

  return parents
}

/**
 * Convert a glob pattern to be relative to a base path
 */
export function makeGlobRelative(basePath: string, pattern: string): string {
  if (path.isAbsolute(pattern)) {
    return relativePath(basePath, pattern)
  }
  return pattern
}

/**
 * Ensure path has trailing slash (for directory paths)
 */
export function ensureTrailingSlash(dirPath: string): string {
  return dirPath.endsWith('/') ? dirPath : dirPath + '/'
}

/**
 * Remove trailing slash from path
 */
export function removeTrailingSlash(filePath: string): string {
  return filePath.endsWith('/') ? filePath.slice(0, -1) : filePath
}

/**
 * Parse a path into its components
 */
export function parsePath(filePath: string): {
  root: string
  dir: string
  base: string
  ext: string
  name: string
} {
  return path.parse(filePath)
}

/**
 * Create a path from components
 */
export function formatPath(pathObject: {
  root?: string
  dir?: string
  base?: string
  ext?: string
  name?: string
}): string {
  return path.format(pathObject)
}

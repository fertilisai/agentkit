import * as fs from 'node:fs'
import * as fsPromises from 'node:fs/promises'
import * as path from 'node:path'

/**
 * Check if a path exists
 */
export async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fsPromises.access(filePath)
    return true
  } catch {
    return false
  }
}

/**
 * Check if path exists (sync)
 */
export function pathExistsSync(filePath: string): boolean {
  try {
    fs.accessSync(filePath)
    return true
  } catch {
    return false
  }
}

/**
 * Check if path is a directory
 */
export async function isDirectory(filePath: string): Promise<boolean> {
  try {
    const stat = await fsPromises.stat(filePath)
    return stat.isDirectory()
  } catch {
    return false
  }
}

/**
 * Check if path is a file
 */
export async function isFile(filePath: string): Promise<boolean> {
  try {
    const stat = await fsPromises.stat(filePath)
    return stat.isFile()
  } catch {
    return false
  }
}

/**
 * Read file as string with optional encoding
 */
export async function readFile(
  filePath: string,
  encoding: BufferEncoding = 'utf8'
): Promise<string> {
  return fsPromises.readFile(filePath, encoding)
}

/**
 * Write content to file, creating directories if needed
 */
export async function writeFile(
  filePath: string,
  content: string,
  encoding: BufferEncoding = 'utf8'
): Promise<void> {
  const dir = path.dirname(filePath)
  await fsPromises.mkdir(dir, { recursive: true })
  await fsPromises.writeFile(filePath, content, encoding)
}

/**
 * Append content to file, creating file if needed
 */
export async function appendFile(
  filePath: string,
  content: string,
  encoding: BufferEncoding = 'utf8'
): Promise<void> {
  const dir = path.dirname(filePath)
  await fsPromises.mkdir(dir, { recursive: true })
  await fsPromises.appendFile(filePath, content, encoding)
}

/**
 * Read directory contents
 */
export async function readDir(dirPath: string): Promise<string[]> {
  return fsPromises.readdir(dirPath)
}

/**
 * Read directory with file types
 */
export async function readDirWithTypes(
  dirPath: string
): Promise<Array<{ name: string; isDirectory: boolean; isFile: boolean }>> {
  const entries = await fsPromises.readdir(dirPath, { withFileTypes: true })
  return entries.map((entry) => ({
    name: entry.name,
    isDirectory: entry.isDirectory(),
    isFile: entry.isFile(),
  }))
}

/**
 * Create directory recursively
 */
export async function mkdir(dirPath: string): Promise<void> {
  await fsPromises.mkdir(dirPath, { recursive: true })
}

/**
 * Remove file or directory
 */
export async function remove(filePath: string): Promise<void> {
  await fsPromises.rm(filePath, { recursive: true, force: true })
}

/**
 * Get file stats
 */
export async function stat(
  filePath: string
): Promise<{ size: number; mtime: Date; isDirectory: boolean; isFile: boolean }> {
  const stats = await fsPromises.stat(filePath)
  return {
    size: stats.size,
    mtime: stats.mtime,
    isDirectory: stats.isDirectory(),
    isFile: stats.isFile(),
  }
}

/**
 * Find files walking up from a starting directory
 */
export async function findUp(
  filename: string,
  startDir: string = process.cwd()
): Promise<string | null> {
  let currentDir = path.resolve(startDir)
  const root = path.parse(currentDir).root

  while (currentDir !== root) {
    const filePath = path.join(currentDir, filename)
    if (await pathExists(filePath)) {
      return filePath
    }
    currentDir = path.dirname(currentDir)
  }

  // Check root directory
  const rootFilePath = path.join(root, filename)
  if (await pathExists(rootFilePath)) {
    return rootFilePath
  }

  return null
}

/**
 * Create a symlink (used for latest session link)
 */
export async function createSymlink(
  target: string,
  linkPath: string
): Promise<void> {
  try {
    await fsPromises.unlink(linkPath)
  } catch {
    // Link doesn't exist, that's fine
  }
  await fsPromises.symlink(target, linkPath)
}

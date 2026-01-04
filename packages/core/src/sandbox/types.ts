/**
 * Configuration for the sandbox system
 */
export interface SandboxConfig {
  /**
   * Root directory for the sandbox (absolute path)
   * All operations will be confined to this directory
   */
  root: string

  /**
   * Glob patterns for allowed paths relative to root
   * @default ['**\/*']
   */
  allowedPaths?: string[]

  /**
   * Glob patterns for denied paths relative to root
   * These take precedence over allowedPaths
   * @default ['.git', 'node_modules']
   */
  deniedPaths?: string[]

  /**
   * Patterns that should never be allowed in paths
   * @default ['..']
   */
  deniedPatterns?: string[]

  /**
   * Commands allowed to be executed via bash tool
   * @default ['ls', 'cat', 'head', 'tail', 'wc', 'grep', 'find', 'echo']
   */
  bashAllowlist?: string[]

  /**
   * Commands that should never be executed
   * Takes precedence over allowlist
   * @default ['rm', 'rmdir', 'mv', 'chmod', 'chown', 'sudo', 'su']
   */
  bashDenylist?: string[]

  /**
   * Maximum file size in bytes for write operations
   * @default 10485760 (10MB)
   */
  maxFileSize?: number

  /**
   * Maximum total bytes that can be written in a session
   * @default 104857600 (100MB)
   */
  maxTotalSize?: number
}

/**
 * Default sandbox configuration
 */
export const DEFAULT_SANDBOX_CONFIG: Required<
  Omit<SandboxConfig, 'root'>
> = {
  allowedPaths: ['**/*'],
  deniedPaths: ['.git', '.git/**', 'node_modules', 'node_modules/**'],
  deniedPatterns: ['..'],
  bashAllowlist: [
    'ls',
    'cat',
    'head',
    'tail',
    'wc',
    'grep',
    'find',
    'echo',
    'pwd',
    'date',
    'whoami',
    'which',
    'env',
    'sort',
    'uniq',
    'diff',
    'tr',
    'cut',
    'sed',
    'awk',
    'jq',
    'tree',
  ],
  bashDenylist: [
    'rm',
    'rmdir',
    'mv',
    'chmod',
    'chown',
    'chgrp',
    'sudo',
    'su',
    'kill',
    'killall',
    'pkill',
    'shutdown',
    'reboot',
    'init',
    'systemctl',
    'service',
    'apt',
    'apt-get',
    'yum',
    'dnf',
    'brew',
    'npm',
    'pnpm',
    'yarn',
    'pip',
    'curl',
    'wget',
    'ssh',
    'scp',
    'rsync',
    'nc',
    'netcat',
    'telnet',
    'nmap',
    'dd',
    'mkfs',
    'mount',
    'umount',
  ],
  maxFileSize: 10 * 1024 * 1024, // 10MB
  maxTotalSize: 100 * 1024 * 1024, // 100MB
}

/**
 * Resolved sandbox configuration with all defaults applied
 */
export interface ResolvedSandboxConfig {
  root: string
  allowedPaths: string[]
  deniedPaths: string[]
  deniedPatterns: string[]
  bashAllowlist: string[]
  bashDenylist: string[]
  maxFileSize: number
  maxTotalSize: number
}

/**
 * Result of path validation
 */
export interface PathValidationResult {
  valid: boolean
  resolvedPath: string
  relativePath: string
  error?: string
}

/**
 * Result of bash command validation
 */
export interface BashValidationResult {
  valid: boolean
  command: string
  args: string[]
  error?: string
}

import { promises as fs } from 'fs'
import type {
  MCPConfig,
  MCPServerConfig,
  MCPConfigValidationResult,
  MCPConfigValidationError,
} from './types.js'

/**
 * Load MCP configuration from a JSON file
 *
 * @example
 * ```typescript
 * const config = await loadMCPConfig('.project/mcps.json')
 * console.log('Servers:', config.servers.map(s => s.name))
 * ```
 */
export async function loadMCPConfig(filePath: string): Promise<MCPConfig> {
  const content = await fs.readFile(filePath, 'utf-8')
  const parsed = JSON.parse(content)
  return normalizeConfig(parsed)
}

/**
 * Validate MCP configuration
 *
 * @example
 * ```typescript
 * const result = validateMCPConfig(config)
 * if (!result.valid) {
 *   console.error('Errors:', result.errors)
 * }
 * ```
 */
export function validateMCPConfig(config: MCPConfig): MCPConfigValidationResult {
  const errors: MCPConfigValidationError[] = []

  // Validate servers array
  if (!config.servers || !Array.isArray(config.servers)) {
    errors.push({
      code: 'MISSING_SERVERS',
      message: 'Configuration must have a servers array',
      path: 'servers',
    })
    return { valid: false, errors }
  }

  if (config.servers.length === 0) {
    errors.push({
      code: 'NO_SERVERS',
      message: 'Configuration must have at least one server',
      path: 'servers',
    })
  }

  // Validate each server
  const serverNames = new Set<string>()

  for (let i = 0; i < config.servers.length; i++) {
    const server = config.servers[i]!
    const serverPath = `servers[${i}]`

    // Validate name
    if (!server.name || server.name.trim() === '') {
      errors.push({
        code: 'MISSING_SERVER_NAME',
        message: `Server at index ${i} must have a name`,
        path: serverPath,
      })
    } else if (serverNames.has(server.name)) {
      errors.push({
        code: 'DUPLICATE_SERVER_NAME',
        message: `Duplicate server name: ${server.name}`,
        path: `${serverPath}.name`,
      })
    } else {
      serverNames.add(server.name)
    }

    // Validate transport
    if (!server.transport) {
      errors.push({
        code: 'MISSING_TRANSPORT',
        message: `Server ${server.name || i} must have a transport`,
        path: `${serverPath}.transport`,
      })
    } else if (!['stdio', 'sse'].includes(server.transport)) {
      errors.push({
        code: 'INVALID_TRANSPORT',
        message: `Invalid transport: ${server.transport}. Must be 'stdio' or 'sse'`,
        path: `${serverPath}.transport`,
      })
    }

    // Validate transport-specific config
    if (server.transport === 'stdio') {
      if (!server.command) {
        errors.push({
          code: 'MISSING_COMMAND',
          message: `Server ${server.name || i} with stdio transport must have a command`,
          path: `${serverPath}.command`,
        })
      }
    } else if (server.transport === 'sse') {
      if (!server.url) {
        errors.push({
          code: 'MISSING_URL',
          message: `Server ${server.name || i} with sse transport must have a url`,
          path: `${serverPath}.url`,
        })
      }
    }

    // Validate timeout
    if (server.timeout !== undefined && server.timeout <= 0) {
      errors.push({
        code: 'INVALID_TIMEOUT',
        message: `Server ${server.name || i} timeout must be positive`,
        path: `${serverPath}.timeout`,
      })
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

/**
 * Normalize raw configuration
 */
function normalizeConfig(raw: unknown): MCPConfig {
  const config = raw as Record<string, unknown>

  const servers: MCPServerConfig[] = []

  if (Array.isArray(config.servers)) {
    for (const server of config.servers) {
      servers.push(normalizeServerConfig(server))
    }
  }

  return {
    servers,
    defaults: config.defaults as MCPConfig['defaults'],
  }
}

/**
 * Normalize server configuration
 */
function normalizeServerConfig(raw: unknown): MCPServerConfig {
  const server = raw as Record<string, unknown>

  return {
    name: String(server.name ?? ''),
    transport: normalizeTransport(server.transport),
    command: server.command ? String(server.command) : undefined,
    args: Array.isArray(server.args)
      ? server.args.map(String)
      : undefined,
    env: server.env as Record<string, string> | undefined,
    url: server.url ? String(server.url) : undefined,
    timeout: server.timeout ? Number(server.timeout) : undefined,
    autoReconnect: server.autoReconnect !== false,
  }
}

/**
 * Normalize transport type
 */
function normalizeTransport(transport: unknown): 'stdio' | 'sse' {
  const t = String(transport ?? '').toLowerCase()
  if (t === 'sse') {
    return 'sse'
  }
  return 'stdio'
}

/**
 * Create a default MCP configuration
 */
export function createDefaultConfig(): MCPConfig {
  return {
    servers: [],
    defaults: {
      timeout: 10000,
      autoReconnect: true,
    },
  }
}

/**
 * Merge multiple configurations
 */
export function mergeConfigs(...configs: MCPConfig[]): MCPConfig {
  const servers: MCPServerConfig[] = []
  const serverNames = new Set<string>()

  for (const config of configs) {
    for (const server of config.servers) {
      if (!serverNames.has(server.name)) {
        servers.push(server)
        serverNames.add(server.name)
      }
    }
  }

  return {
    servers,
    defaults: configs[configs.length - 1]?.defaults,
  }
}

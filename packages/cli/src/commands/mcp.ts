import { Command } from 'commander'
import chalk from 'chalk'
import ora from 'ora'
import { promises as fs } from 'fs'
import {
  createMCPClient,
  loadMCPConfig,
  validateMCPConfig,
  getToolDefinitionsForPrompt,
} from '@agentkit/core/mcp'

export const mcpCommand = new Command('mcp')
  .description('Manage MCP server connections')

// List configured servers
mcpCommand
  .command('list')
  .description('List configured MCP servers')
  .option('-c, --config <path>', 'Config file path', 'mcps.json')
  .action(async (options) => {
    const spinner = ora('Loading MCP configuration...').start()

    try {
      const config = await loadMCPConfig(options.config)
      spinner.stop()

      if (config.servers.length === 0) {
        console.log(chalk.yellow('No MCP servers configured'))
        return
      }

      console.log(chalk.cyan(`MCP Servers (${config.servers.length}):\n`))

      for (const server of config.servers) {
        console.log(`  ${chalk.white(server.name)}`)
        console.log(chalk.gray(`    Transport: ${server.transport}`))

        if (server.transport === 'stdio') {
          console.log(chalk.gray(`    Command: ${server.command}`))
          if (server.args && server.args.length > 0) {
            console.log(chalk.gray(`    Args: ${server.args.join(' ')}`))
          }
        } else if (server.transport === 'sse') {
          console.log(chalk.gray(`    URL: ${server.url}`))
        }

        if (server.timeout) {
          console.log(chalk.gray(`    Timeout: ${server.timeout}ms`))
        }
        console.log()
      }
    } catch (error) {
      spinner.fail('Failed to load MCP configuration')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// Validate configuration
mcpCommand
  .command('validate')
  .description('Validate MCP configuration file')
  .option('-c, --config <path>', 'Config file path', 'mcps.json')
  .action(async (options) => {
    const spinner = ora('Validating MCP configuration...').start()

    try {
      const config = await loadMCPConfig(options.config)
      const result = validateMCPConfig(config)

      if (result.valid) {
        spinner.succeed('MCP configuration is valid')
        console.log(chalk.gray(`  Servers: ${config.servers.length}`))
      } else {
        spinner.fail('MCP configuration is invalid')
        for (const error of result.errors) {
          console.error(chalk.red(`  - [${error.code}] ${error.message}`))
          if (error.path) {
            console.error(chalk.gray(`    at ${error.path}`))
          }
        }
        process.exit(1)
      }
    } catch (error) {
      spinner.fail('Failed to validate configuration')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// Connect and list tools from a server
mcpCommand
  .command('tools [server]')
  .description('List tools from MCP server(s)')
  .option('-c, --config <path>', 'Config file path', 'mcps.json')
  .option('-f, --format <format>', 'Output format (list, json, prompt)', 'list')
  .action(async (serverName: string | undefined, options) => {
    const spinner = ora('Connecting to MCP servers...').start()

    try {
      const client = await createMCPClient(options.config)

      if (serverName) {
        await client.connect(serverName)
      } else {
        await client.connect()
      }

      spinner.text = 'Fetching tools...'
      const tools = await client.listTools(serverName)

      spinner.stop()

      if (tools.length === 0) {
        console.log(chalk.yellow('No tools available'))
        await client.close()
        return
      }

      switch (options.format) {
        case 'json':
          console.log(JSON.stringify(tools, null, 2))
          break

        case 'prompt':
          const toolkit = await client.getToolkit(serverName)
          console.log(getToolDefinitionsForPrompt(toolkit))
          break

        default:
          console.log(chalk.cyan(`Available Tools (${tools.length}):\n`))
          for (const tool of tools) {
            console.log(`  ${chalk.white(tool.name)}`)
            console.log(chalk.gray(`    ${tool.description}`))

            const schema = tool.inputSchema as {
              properties?: Record<string, unknown>
              required?: string[]
            }
            if (schema?.properties) {
              const params = Object.keys(schema.properties)
              const required = schema.required || []
              console.log(chalk.gray(`    Parameters:`))
              for (const param of params) {
                const isRequired = required.includes(param)
                const marker = isRequired ? '*' : ''
                console.log(chalk.gray(`      - ${param}${marker}`))
              }
            }
            console.log()
          }
      }

      await client.close()
    } catch (error) {
      spinner.fail('Failed to fetch tools')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// Test connection to a server
mcpCommand
  .command('connect <server>')
  .description('Test connection to an MCP server')
  .option('-c, --config <path>', 'Config file path', 'mcps.json')
  .action(async (serverName: string, options) => {
    const spinner = ora(`Connecting to ${serverName}...`).start()

    try {
      const client = await createMCPClient(options.config)
      await client.connect(serverName)

      const server = client.getServer(serverName)
      if (!server) {
        throw new Error(`Server not found: ${serverName}`)
      }

      spinner.succeed(`Connected to ${serverName}`)

      if (server.serverInfo) {
        console.log(chalk.gray(`  Name: ${server.serverInfo.name}`))
        if (server.serverInfo.version) {
          console.log(chalk.gray(`  Version: ${server.serverInfo.version}`))
        }
        if (server.serverInfo.protocolVersion) {
          console.log(chalk.gray(`  Protocol: ${server.serverInfo.protocolVersion}`))
        }
        if (server.serverInfo.capabilities) {
          const caps = []
          if (server.serverInfo.capabilities.tools) caps.push('tools')
          if (server.serverInfo.capabilities.resources) caps.push('resources')
          if (server.serverInfo.capabilities.prompts) caps.push('prompts')
          console.log(chalk.gray(`  Capabilities: ${caps.join(', ')}`))
        }
      }

      await client.close()
    } catch (error) {
      spinner.fail(`Failed to connect to ${serverName}`)
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// Initialize a new MCP config file
mcpCommand
  .command('init')
  .description('Create a new MCP configuration file')
  .option('-c, --config <path>', 'Config file path', 'mcps.json')
  .option('-f, --force', 'Overwrite existing file')
  .action(async (options) => {
    const configPath = options.config

    try {
      // Check if file exists
      try {
        await fs.access(configPath)
        if (!options.force) {
          console.error(chalk.red(`Config file already exists: ${configPath}`))
          console.error(chalk.gray('Use --force to overwrite'))
          process.exit(1)
        }
      } catch {
        // File doesn't exist, continue
      }

      const defaultConfig = {
        servers: [
          {
            name: 'example',
            transport: 'stdio',
            command: 'npx',
            args: ['-y', '@modelcontextprotocol/server-example'],
            env: {},
            timeout: 10000,
            autoReconnect: true,
          },
        ],
        defaults: {
          timeout: 10000,
          autoReconnect: true,
        },
      }

      await fs.writeFile(
        configPath,
        JSON.stringify(defaultConfig, null, 2)
      )

      console.log(chalk.green(`Created MCP config: ${configPath}`))
      console.log(chalk.gray('\nEdit this file to add your MCP servers.'))
      console.log(chalk.gray('Available transports: stdio, sse'))
    } catch (error) {
      console.error(chalk.red(`Failed to create config: ${(error as Error).message}`))
      process.exit(1)
    }
  })

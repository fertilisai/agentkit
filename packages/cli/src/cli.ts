#!/usr/bin/env node

import { Command } from 'commander'
import chalk from 'chalk'
import { workflowCommand } from './commands/workflow.js'
import { evalCommand } from './commands/eval.js'
import { mcpCommand } from './commands/mcp.js'
import { initCommand } from './commands/init.js'

const program = new Command()

program
  .name('agentkit')
  .description('CLI tool for AgentKit workflows, evaluations, and MCP servers')
  .version('0.1.0')

// Add commands
program.addCommand(workflowCommand)
program.addCommand(evalCommand)
program.addCommand(mcpCommand)
program.addCommand(initCommand)

// Error handling
program.showHelpAfterError('(add --help for additional information)')

// Parse arguments
program.parseAsync(process.argv).catch((error) => {
  console.error(chalk.red('Error:'), error.message)
  process.exit(1)
})

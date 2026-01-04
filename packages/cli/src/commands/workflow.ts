import { Command } from 'commander'
import chalk from 'chalk'
import ora from 'ora'
import { promises as fs } from 'fs'
import {
  loadWorkflow,
  executeWorkflow,
  validateWorkflowDefinition,
} from '@agentkit/core/workflow'

export const workflowCommand = new Command('workflow')
  .description('Manage and execute workflows')

// Run a workflow
workflowCommand
  .command('run <path>')
  .description('Execute a workflow from a YAML file')
  .option('-i, --input <key=value...>', 'Input values for the workflow')
  .option('--dry-run', 'Validate without executing')
  .option('-v, --verbose', 'Show detailed output')
  .action(async (path: string, options) => {
    const spinner = ora('Loading workflow...').start()

    try {
      // Load workflow
      const workflow = await loadWorkflow(path)
      spinner.text = `Running workflow: ${workflow.name}`

      // Parse inputs
      const inputs: Record<string, unknown> = {}
      if (options.input) {
        for (const input of options.input) {
          const [key, value] = input.split('=')
          if (key && value !== undefined) {
            // Try to parse as JSON, otherwise use as string
            try {
              inputs[key] = JSON.parse(value)
            } catch {
              inputs[key] = value
            }
          }
        }
      }

      if (options.dryRun) {
        spinner.succeed('Workflow validated successfully (dry run)')
        console.log(chalk.gray(`  Steps: ${workflow.steps.length}`))
        return
      }

      // Execute workflow
      spinner.text = 'Executing workflow...'

      const result = await executeWorkflow(workflow, {
        inputs,
        onStepStart: (step) => {
          if (options.verbose) {
            spinner.text = `Running step: ${step.id}`
          }
        },
        onStepComplete: (step, stepResult) => {
          if (options.verbose) {
            const status = stepResult.status === 'completed'
              ? chalk.green('✓')
              : stepResult.status === 'skipped'
                ? chalk.yellow('○')
                : chalk.red('✗')
            console.log(`  ${status} ${step.id}`)
          }
        },
      })

      if (result.status === 'completed') {
        spinner.succeed(`Workflow completed: ${workflow.name}`)
        console.log(chalk.gray(`  Duration: ${result.duration}ms`))
        console.log(chalk.gray(`  Steps: ${result.steps.length}`))

        // Show outputs
        if (result.outputs && Object.keys(result.outputs).length > 0) {
          console.log(chalk.cyan('\nOutputs:'))
          for (const [key, value] of Object.entries(result.outputs)) {
            console.log(`  ${key}: ${JSON.stringify(value)}`)
          }
        }
      } else {
        spinner.fail(`Workflow ${result.status}: ${workflow.name}`)
        if (result.error) {
          console.error(chalk.red(`  Error: ${result.error}`))
        }
        process.exit(1)
      }
    } catch (error) {
      spinner.fail('Workflow execution failed')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// Validate a workflow
workflowCommand
  .command('validate <path>')
  .description('Validate a workflow YAML file')
  .action(async (path: string) => {
    const spinner = ora('Validating workflow...').start()

    try {
      const workflow = await loadWorkflow(path)
      const result = validateWorkflowDefinition(workflow)

      if (result.valid) {
        spinner.succeed(`Workflow is valid: ${workflow.name}`)
        console.log(chalk.gray(`  Steps: ${workflow.steps.length}`))
        if (workflow.triggers && workflow.triggers.length > 0) {
          console.log(chalk.gray(`  Triggers: ${workflow.triggers.length}`))
        }
      } else {
        spinner.fail('Workflow validation failed')
        for (const error of result.errors) {
          console.error(chalk.red(`  - ${error.message}`))
        }
        process.exit(1)
      }
    } catch (error) {
      spinner.fail('Failed to validate workflow')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// List workflows in a directory
workflowCommand
  .command('list [directory]')
  .description('List workflows in a directory')
  .option('-r, --recursive', 'Search recursively')
  .action(async (directory: string = '.', options) => {
    const spinner = ora('Searching for workflows...').start()

    try {
      const workflows: Array<{ path: string; name: string; steps: number }> = []
      await findWorkflows(directory, workflows, options.recursive)

      spinner.stop()

      if (workflows.length === 0) {
        console.log(chalk.yellow('No workflows found'))
        return
      }

      console.log(chalk.cyan(`Found ${workflows.length} workflow(s):\n`))
      for (const wf of workflows) {
        console.log(`  ${chalk.white(wf.name)}`)
        console.log(chalk.gray(`    Path: ${wf.path}`))
        console.log(chalk.gray(`    Steps: ${wf.steps}`))
        console.log()
      }
    } catch (error) {
      spinner.fail('Failed to list workflows')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

async function findWorkflows(
  dir: string,
  results: Array<{ path: string; name: string; steps: number }>,
  recursive: boolean
): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = `${dir}/${entry.name}`

    if (entry.isDirectory() && recursive) {
      await findWorkflows(fullPath, results, recursive)
    } else if (
      entry.isFile() &&
      (entry.name.endsWith('.workflow.yaml') ||
        entry.name.endsWith('.workflow.yml'))
    ) {
      try {
        const workflow = await loadWorkflow(fullPath)
        results.push({
          path: fullPath,
          name: workflow.name,
          steps: workflow.steps.length,
        })
      } catch {
        // Skip invalid files
      }
    }
  }
}

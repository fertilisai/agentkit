import { Command } from 'commander'
import chalk from 'chalk'
import ora from 'ora'
import { promises as fs } from 'fs'
import {
  loadEval,
  runEvalDefinition,
  validateEvalDefinition,
} from '@agentkit/core/eval'
import type { EvalResult } from '@agentkit/core/eval'

export const evalCommand = new Command('eval')
  .description('Run evaluations on agents')

// Run an evaluation
evalCommand
  .command('run <path>')
  .description('Run an evaluation from a YAML file')
  .option('-r, --runs <number>', 'Number of runs per case', '1')
  .option('-p, --parallel <number>', 'Parallel execution limit', '1')
  .option('--filter <pattern>', 'Filter cases by ID pattern')
  .option('-v, --verbose', 'Show detailed output')
  .option('-o, --output <path>', 'Output results to JSON file')
  .action(async (path: string, options) => {
    const spinner = ora('Loading evaluation...').start()

    try {
      // Load eval definition
      const evalDef = await loadEval(path)
      spinner.text = `Running evaluation: ${evalDef.name}`

      const runs = parseInt(options.runs, 10)
      const parallel = parseInt(options.parallel, 10)

      // Filter cases if pattern provided
      let cases = evalDef.cases
      if (options.filter) {
        const pattern = new RegExp(options.filter)
        cases = cases.filter((c) => pattern.test(c.id))
        spinner.text = `Running ${cases.length} filtered cases`
      }

      // Run evaluation
      const results: EvalResult[] = []
      let completedCases = 0
      const totalCases = cases.length * runs

      for (const testCase of cases) {
        for (let run = 0; run < runs; run++) {
          spinner.text = `Running: ${testCase.id} (${completedCases + 1}/${totalCases})`

          try {
            const result = await runEvalDefinition(
              { ...evalDef, cases: [testCase] },
              {
                runs: 1,
                parallel,
              }
            )
            results.push(...result.results)

            if (options.verbose) {
              const passed = result.results[0]?.passed
              const icon = passed ? chalk.green('✓') : chalk.red('✗')
              console.log(`  ${icon} ${testCase.id}`)
            }
          } catch (error) {
            results.push({
              caseId: testCase.id,
              runNumber: run,
              passed: false,
              assertions: [],
              metrics: {},
              error: (error as Error).message,
              duration: 0,
            })

            if (options.verbose) {
              console.log(`  ${chalk.red('✗')} ${testCase.id}: ${(error as Error).message}`)
            }
          }

          completedCases++
        }
      }

      // Calculate summary
      const passed = results.filter((r) => r.passed).length
      const failed = results.length - passed
      const accuracy = results.length > 0 ? (passed / results.length) * 100 : 0

      spinner.stop()

      // Display results
      console.log()
      console.log(chalk.cyan(`Evaluation Results: ${evalDef.name}`))
      console.log(chalk.gray('─'.repeat(40)))
      console.log(`  ${chalk.green('Passed:')} ${passed}`)
      console.log(`  ${chalk.red('Failed:')} ${failed}`)
      console.log(`  ${chalk.blue('Accuracy:')} ${accuracy.toFixed(1)}%`)

      // Show metrics summary
      const avgLatency = results.reduce((sum, r) => sum + r.duration, 0) / results.length
      console.log(`  ${chalk.gray('Avg Latency:')} ${avgLatency.toFixed(0)}ms`)

      // Output to file if requested
      if (options.output) {
        const output = {
          evaluation: evalDef.name,
          timestamp: new Date().toISOString(),
          summary: { passed, failed, accuracy, avgLatency },
          results,
        }
        await fs.writeFile(options.output, JSON.stringify(output, null, 2))
        console.log(chalk.gray(`\nResults saved to: ${options.output}`))
      }

      // Exit with error code if any failures
      if (failed > 0) {
        process.exit(1)
      }
    } catch (error) {
      spinner.fail('Evaluation failed')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// Validate an evaluation
evalCommand
  .command('validate <path>')
  .description('Validate an evaluation YAML file')
  .action(async (path: string) => {
    const spinner = ora('Validating evaluation...').start()

    try {
      const evalDef = await loadEval(path)
      const result = validateEvalDefinition(evalDef)

      if (result.valid) {
        spinner.succeed(`Evaluation is valid: ${evalDef.name}`)
        console.log(chalk.gray(`  Cases: ${evalDef.cases.length}`))
        console.log(chalk.gray(`  Metrics: ${evalDef.metrics.join(', ')}`))

        if (result.warnings.length > 0) {
          console.log(chalk.yellow('\n  Warnings:'))
          for (const warning of result.warnings) {
            console.log(chalk.yellow(`    - ${warning}`))
          }
        }
      } else {
        spinner.fail('Evaluation validation failed')
        for (const error of result.errors) {
          console.error(chalk.red(`  - ${error.message}`))
        }
        process.exit(1)
      }
    } catch (error) {
      spinner.fail('Failed to validate evaluation')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// List evaluations in a directory
evalCommand
  .command('list [directory]')
  .description('List evaluations in a directory')
  .option('-r, --recursive', 'Search recursively')
  .action(async (directory: string = '.', options) => {
    const spinner = ora('Searching for evaluations...').start()

    try {
      const evals: Array<{
        path: string
        name: string
        cases: number
        agent: string
      }> = []
      await findEvals(directory, evals, options.recursive)

      spinner.stop()

      if (evals.length === 0) {
        console.log(chalk.yellow('No evaluations found'))
        return
      }

      console.log(chalk.cyan(`Found ${evals.length} evaluation(s):\n`))
      for (const ev of evals) {
        console.log(`  ${chalk.white(ev.name)}`)
        console.log(chalk.gray(`    Path: ${ev.path}`))
        console.log(chalk.gray(`    Agent: ${ev.agent}`))
        console.log(chalk.gray(`    Cases: ${ev.cases}`))
        console.log()
      }
    } catch (error) {
      spinner.fail('Failed to list evaluations')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

// Generate evaluation report
evalCommand
  .command('report <results-file>')
  .description('Generate a report from evaluation results')
  .option('-f, --format <format>', 'Output format (text, json, markdown)', 'text')
  .option('-o, --output <path>', 'Output file path')
  .action(async (resultsFile: string, options) => {
    try {
      const content = await fs.readFile(resultsFile, 'utf-8')
      const data = JSON.parse(content) as {
        evaluation: string
        timestamp: string
        summary: { passed: number; failed: number; accuracy: number; avgLatency: number }
        results: EvalResult[]
      }

      let report: string

      switch (options.format) {
        case 'json':
          report = JSON.stringify(data, null, 2)
          break

        case 'markdown':
          report = generateMarkdownReport(data)
          break

        default:
          report = generateTextReport(data)
      }

      if (options.output) {
        await fs.writeFile(options.output, report)
        console.log(chalk.green(`Report saved to: ${options.output}`))
      } else {
        console.log(report)
      }
    } catch (error) {
      console.error(chalk.red(`Failed to generate report: ${(error as Error).message}`))
      process.exit(1)
    }
  })

async function findEvals(
  dir: string,
  results: Array<{ path: string; name: string; cases: number; agent: string }>,
  recursive: boolean
): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = `${dir}/${entry.name}`

    if (entry.isDirectory() && recursive) {
      await findEvals(fullPath, results, recursive)
    } else if (
      entry.isFile() &&
      (entry.name.endsWith('.eval.yaml') || entry.name.endsWith('.eval.yml'))
    ) {
      try {
        const evalDef = await loadEval(fullPath)
        results.push({
          path: fullPath,
          name: evalDef.name,
          cases: evalDef.cases.length,
          agent: evalDef.agent,
        })
      } catch {
        // Skip invalid files
      }
    }
  }
}

function generateTextReport(data: {
  evaluation: string
  timestamp: string
  summary: { passed: number; failed: number; accuracy: number; avgLatency: number }
  results: EvalResult[]
}): string {
  const lines: string[] = []

  lines.push(`Evaluation Report: ${data.evaluation}`)
  lines.push(`Generated: ${data.timestamp}`)
  lines.push('─'.repeat(50))
  lines.push('')
  lines.push('Summary:')
  lines.push(`  Passed: ${data.summary.passed}`)
  lines.push(`  Failed: ${data.summary.failed}`)
  lines.push(`  Accuracy: ${data.summary.accuracy.toFixed(1)}%`)
  lines.push(`  Avg Latency: ${data.summary.avgLatency.toFixed(0)}ms`)
  lines.push('')
  lines.push('Results:')

  for (const result of data.results) {
    const icon = result.passed ? '✓' : '✗'
    lines.push(`  ${icon} ${result.caseId} (${result.duration}ms)`)
    if (result.error) {
      lines.push(`      Error: ${result.error}`)
    }
  }

  return lines.join('\n')
}

function generateMarkdownReport(data: {
  evaluation: string
  timestamp: string
  summary: { passed: number; failed: number; accuracy: number; avgLatency: number }
  results: EvalResult[]
}): string {
  const lines: string[] = []

  lines.push(`# Evaluation Report: ${data.evaluation}`)
  lines.push('')
  lines.push(`*Generated: ${data.timestamp}*`)
  lines.push('')
  lines.push('## Summary')
  lines.push('')
  lines.push('| Metric | Value |')
  lines.push('|--------|-------|')
  lines.push(`| Passed | ${data.summary.passed} |`)
  lines.push(`| Failed | ${data.summary.failed} |`)
  lines.push(`| Accuracy | ${data.summary.accuracy.toFixed(1)}% |`)
  lines.push(`| Avg Latency | ${data.summary.avgLatency.toFixed(0)}ms |`)
  lines.push('')
  lines.push('## Results')
  lines.push('')
  lines.push('| Case ID | Status | Duration |')
  lines.push('|---------|--------|----------|')

  for (const result of data.results) {
    const status = result.passed ? '✓ Passed' : '✗ Failed'
    lines.push(`| ${result.caseId} | ${status} | ${result.duration}ms |`)
  }

  return lines.join('\n')
}

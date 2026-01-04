import { Command } from 'commander'
import chalk from 'chalk'
import ora from 'ora'
import { promises as fs } from 'fs'

export const initCommand = new Command('init')
  .description('Initialize a new AgentKit project')
  .option('-t, --template <template>', 'Project template (basic, advanced)', 'basic')
  .option('-d, --directory <path>', 'Target directory', '.')
  .option('-f, --force', 'Overwrite existing files')
  .action(async (options) => {
    const spinner = ora('Initializing AgentKit project...').start()

    try {
      const targetDir = options.directory

      // Create directory if it doesn't exist
      await fs.mkdir(targetDir, { recursive: true })

      // Check for existing files
      if (!options.force) {
        const existing = await checkExistingFiles(targetDir)
        if (existing.length > 0) {
          spinner.fail('Directory contains existing AgentKit files')
          console.error(chalk.gray('Files found:'))
          for (const file of existing) {
            console.error(chalk.gray(`  - ${file}`))
          }
          console.error(chalk.gray('\nUse --force to overwrite'))
          process.exit(1)
        }
      }

      // Generate files based on template
      const files =
        options.template === 'advanced'
          ? getAdvancedTemplate()
          : getBasicTemplate()

      for (const [filename, content] of Object.entries(files)) {
        const filePath = `${targetDir}/${filename}`
        const dir = filePath.substring(0, filePath.lastIndexOf('/'))
        if (dir && dir !== targetDir) {
          await fs.mkdir(dir, { recursive: true })
        }
        await fs.writeFile(filePath, content)
      }

      spinner.succeed('AgentKit project initialized')

      console.log()
      console.log(chalk.cyan('Created files:'))
      for (const filename of Object.keys(files)) {
        console.log(chalk.gray(`  - ${filename}`))
      }

      console.log()
      console.log(chalk.cyan('Next steps:'))
      console.log(chalk.gray('  1. Install dependencies:'))
      console.log(chalk.white('     npm install @agentkit/core'))
      console.log()
      console.log(chalk.gray('  2. Run a workflow:'))
      console.log(chalk.white('     agentkit workflow run workflows/example.workflow.yaml'))
      console.log()
      console.log(chalk.gray('  3. Run an evaluation:'))
      console.log(chalk.white('     agentkit eval run evals/example.eval.yaml'))
    } catch (error) {
      spinner.fail('Failed to initialize project')
      console.error(chalk.red((error as Error).message))
      process.exit(1)
    }
  })

async function checkExistingFiles(dir: string): Promise<string[]> {
  const agentKitFiles = [
    'AGENT.md',
    'mcps.json',
    'workflows',
    'evals',
    'skills',
  ]
  const existing: string[] = []

  for (const file of agentKitFiles) {
    try {
      await fs.access(`${dir}/${file}`)
      existing.push(file)
    } catch {
      // File doesn't exist
    }
  }

  return existing
}

function getBasicTemplate(): Record<string, string> {
  return {
    'AGENT.md': `# My Agent

A description of your agent and its capabilities.

## Instructions

You are a helpful assistant that can perform various tasks.

## Tools

- read_file: Read files from the filesystem
- write_file: Write files to the filesystem

## Examples

User: Read the package.json file
Assistant: I'll read the package.json file for you.
`,

    'mcps.json': JSON.stringify(
      {
        servers: [
          {
            name: 'filesystem',
            transport: 'stdio',
            command: 'npx',
            args: ['-y', '@modelcontextprotocol/server-filesystem', '.'],
            timeout: 10000,
          },
        ],
        defaults: {
          timeout: 10000,
          autoReconnect: true,
        },
      },
      null,
      2
    ),

    'workflows/example.workflow.yaml': `name: example-workflow
description: An example workflow that demonstrates basic steps

inputs:
  name:
    type: string
    description: A name to greet
    default: World

steps:
  - id: greet
    prompt: |
      Say hello to {{inputs.name}} in a friendly way.

  - id: summarize
    prompt: |
      Summarize what you just said in one sentence.

      Previous response: {{steps.greet.output}}

outputs:
  greeting: "{{steps.greet.output}}"
  summary: "{{steps.summarize.output}}"
`,

    'evals/example.eval.yaml': `name: example-eval
agent: my-agent
description: Example evaluation for testing agent responses

cases:
  - id: greeting-test
    input: "Say hello"
    assertions:
      - type: contains
        value: "hello"

  - id: math-test
    input: "What is 2 + 2?"
    assertions:
      - type: contains
        value: "4"

metrics:
  - accuracy
  - latency
`,
  }
}

function getAdvancedTemplate(): Record<string, string> {
  const basic = getBasicTemplate()

  return {
    ...basic,

    'skills/code-review.md': `# Code Review Skill

## Triggers
- "review this code"
- "check my code"
- "code review"

## Instructions

When reviewing code, follow these steps:

1. Read through the code carefully
2. Check for common issues:
   - Security vulnerabilities
   - Performance problems
   - Code style violations
   - Missing error handling
3. Provide constructive feedback
4. Suggest improvements with examples

## Examples

User: Review this function
Assistant: I'll review this code for you. Here's my analysis:
`,

    'skills/debugging.md': `# Debugging Skill

## Triggers
- "debug this"
- "find the bug"
- "why isn't this working"

## Instructions

When debugging code:

1. Understand the expected behavior
2. Identify the actual behavior
3. Narrow down the problem area
4. Form hypotheses
5. Test each hypothesis
6. Fix the root cause

## Examples

User: My function returns undefined
Assistant: Let me help you debug this issue.
`,

    'workflows/code-review.workflow.yaml': `name: code-review
description: Automated code review workflow

inputs:
  file_path:
    type: string
    description: Path to the file to review
    required: true
  severity:
    type: string
    description: Minimum severity to report
    default: warning

steps:
  - id: read-file
    tool: read_file
    args:
      path: "{{inputs.file_path}}"

  - id: analyze
    prompt: |
      Analyze this code for issues. Look for:
      - Security vulnerabilities
      - Performance issues
      - Code style problems
      - Missing error handling

      Code:
      \`\`\`
      {{steps.read-file.output}}
      \`\`\`

      Report issues with severity {{inputs.severity}} or higher.

  - id: suggest-fixes
    prompt: |
      For each issue found, suggest a fix:

      Issues:
      {{steps.analyze.output}}

outputs:
  issues: "{{steps.analyze.output}}"
  fixes: "{{steps.suggest-fixes.output}}"
`,

    'evals/code-review.eval.yaml': `name: code-review-eval
agent: code-reviewer
description: Evaluation for code review quality

setup:
  - mkdir -p fixtures

cases:
  - id: security-vuln
    input: "Review this code for security issues"
    fixtures:
      - source: fixtures/vulnerable.ts
        dest: src/vulnerable.ts
    assertions:
      - type: contains
        value: "security"
      - type: contains
        value: "injection"

  - id: performance
    input: "Check this code for performance issues"
    fixtures:
      - source: fixtures/slow.ts
        dest: src/slow.ts
    assertions:
      - type: pattern
        value: "O\\([^)]+\\)"

metrics:
  - accuracy
  - latency
  - tokenUsage
`,

    'fixtures/vulnerable.ts': `// Example code with security vulnerability
export function query(userInput: string) {
  // SQL injection vulnerability
  const sql = \`SELECT * FROM users WHERE name = '\${userInput}'\`
  return db.execute(sql)
}
`,

    'fixtures/slow.ts': `// Example code with performance issues
export function findDuplicates(arr: number[]): number[] {
  const duplicates: number[] = []

  // O(n^2) complexity - inefficient
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[i] === arr[j] && !duplicates.includes(arr[i])) {
        duplicates.push(arr[i])
      }
    }
  }

  return duplicates
}
`,
  }
}

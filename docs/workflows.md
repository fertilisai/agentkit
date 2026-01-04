# Workflows Guide

The AgentKit workflow engine enables YAML-based orchestration of multi-step agent tasks with conditions, gates, parallel execution, and checkpoints.

## Quick Start

```yaml
# workflows/greet.workflow.yaml
name: greeting-workflow
inputs:
  name:
    type: string
    default: World
steps:
  - id: greet
    prompt: Say hello to {{inputs.name}}
outputs:
  greeting: "{{steps.greet.output}}"
```

Run with CLI:

```bash
agentkit workflow run workflows/greet.workflow.yaml -i name=Alice
```

Or programmatically:

```typescript
import { loadWorkflow, executeWorkflow } from '@agentkit/core/workflow'
import { anthropicAdapter } from '@agentkit/core/adapters'

const workflow = await loadWorkflow('./workflows/greet.workflow.yaml')
const result = await executeWorkflow(workflow, {
  inputs: { name: 'Alice' },
  adapter: anthropicAdapter,
})

console.log(result.outputs.greeting)
```

## YAML Format

### Basic Structure

```yaml
name: workflow-name
description: Optional description
version: "1.0.0"

triggers:
  - command: /run-workflow
  - schedule: "0 9 * * *"

inputs:
  inputName:
    type: string
    required: true
    description: Input description

steps:
  - id: step-id
    prompt: Step prompt with {{inputs.inputName}}

outputs:
  outputName: "{{steps.step-id.output}}"
```

### Inputs

Define required and optional inputs with types and defaults.

```yaml
inputs:
  topic:
    type: string
    required: true
    description: The topic to research

  depth:
    type: enum
    values: [shallow, medium, deep]
    default: medium

  maxResults:
    type: number
    default: 10

  includeImages:
    type: boolean
    default: false

  config:
    type: object
    default: { format: "markdown" }

  tags:
    type: array
    default: ["general"]
```

**Input Types:**

| Type | Description | Example Default |
|------|-------------|-----------------|
| `string` | Text value | `"hello"` |
| `number` | Numeric value | `42` |
| `boolean` | True/false | `true` |
| `enum` | One of specified values | Uses `values` array |
| `object` | JSON object | `{ key: "value" }` |
| `array` | JSON array | `["a", "b"]` |

### Steps

#### Prompt Steps

Execute an LLM prompt:

```yaml
steps:
  - id: analyze
    prompt: |
      Analyze the following content and extract key points:

      {{inputs.content}}

      Format your response as a bullet list.
```

#### Tool Steps

Execute a tool directly:

```yaml
steps:
  - id: read-file
    tool: read_file
    args:
      path: "{{inputs.filePath}}"

  - id: analyze
    prompt: |
      Analyze this file content:
      {{steps.read-file.output}}
```

#### Agent Steps

Use a named agent:

```yaml
steps:
  - id: code-review
    agent: code-reviewer
    prompt: Review this code for issues
```

### Template Expressions

Use `{{expression}}` syntax to reference values:

```yaml
# Input values
{{inputs.name}}

# Previous step outputs
{{steps.previous-step.output}}

# Variables
{{variables.counter}}

# Nested access
{{inputs.config.format}}

# Array indexing
{{steps.list.output[0]}}
```

### Conditions

Skip steps based on conditions:

```yaml
steps:
  - id: check
    prompt: Is this content appropriate?

  - id: process
    condition: "{{steps.check.output}} == 'yes'"
    prompt: Process the content
```

### Gates

Control execution flow with gates:

```yaml
steps:
  - id: validate
    prompt: Validate the input
    gate:
      condition: "{{steps.validate.output.valid}} == true"
      onFail: skip  # skip, retry, abort, or fallback

  - id: with-retry
    prompt: Attempt operation
    gate:
      condition: "{{steps.with-retry.output.success}}"
      onFail: retry
      maxRetries: 3

  - id: with-fallback
    prompt: Try primary approach
    gate:
      condition: "{{steps.with-fallback.output.success}}"
      onFail: fallback
      fallbackStep: alternative-approach
```

**Gate Actions:**

| Action | Description |
|--------|-------------|
| `skip` | Skip to next step |
| `retry` | Retry the step (up to `maxRetries`) |
| `abort` | Stop workflow execution |
| `fallback` | Jump to `fallbackStep` |

### Parallel Execution

Execute steps in parallel:

```yaml
steps:
  - id: parallel-analysis
    parallel:
      - id: security-check
        prompt: Check for security issues
      - id: performance-check
        prompt: Check for performance issues
      - id: style-check
        prompt: Check code style
    aggregate: all  # all, any, first, majority
    maxConcurrency: 3

  - id: summary
    prompt: |
      Summarize the analysis results:
      Security: {{steps.security-check.output}}
      Performance: {{steps.performance-check.output}}
      Style: {{steps.style-check.output}}
```

**Aggregation Modes:**

| Mode | Description |
|------|-------------|
| `all` | Wait for all steps, fail if any fails |
| `any` | Wait for all, succeed if any succeeds |
| `first` | Return first completed result |
| `majority` | Succeed if majority succeed |

### Step Options

```yaml
steps:
  - id: slow-operation
    prompt: Process large dataset
    timeout: 60000    # 60 seconds
    retries: 2        # Retry up to 2 times on failure
```

### Outputs

Map final outputs from step results:

```yaml
outputs:
  summary: "{{steps.summarize.output}}"
  analysis: "{{steps.analyze.output}}"
  metadata:
    processedAt: "{{variables.timestamp}}"
    stepCount: "{{variables.stepCount}}"
```

## Programmatic API

### Loading Workflows

```typescript
import { loadWorkflow, parseWorkflowYaml } from '@agentkit/core/workflow'

// Load from file
const workflow = await loadWorkflow('./workflow.yaml')

// Parse from string
const yaml = `
name: inline-workflow
steps:
  - id: greet
    prompt: Say hello
`
const workflow = parseWorkflowYaml(yaml)
```

### Executing Workflows

```typescript
import { executeWorkflow, createWorkflowRunner } from '@agentkit/core/workflow'

// Simple execution
const result = await executeWorkflow(workflow, {
  inputs: { name: 'Alice' },
  adapter: anthropicAdapter,
})

// With callbacks
const result = await executeWorkflow(workflow, {
  inputs: { topic: 'AI' },
  adapter: anthropicAdapter,
  onStepStart: (step) => console.log(`Starting: ${step.id}`),
  onStepComplete: (step, result) => {
    console.log(`Completed: ${step.id} - ${result.status}`)
  },
  onCheckpoint: (checkpoint) => {
    // Save checkpoint for resume
    saveCheckpoint(checkpoint)
  },
})
```

### Workflow Runner

For more control, use the runner interface:

```typescript
import { createWorkflowRunner } from '@agentkit/core/workflow'

const runner = createWorkflowRunner(workflow, {
  adapter: anthropicAdapter,
  tools: { read_file: readFileTool },
})

// Start execution
const resultPromise = runner.run({ name: 'Alice' })

// Check status
console.log(runner.getStatus()) // 'running'

// Pause execution
runner.pause()

// Resume later
const result = await runner.resume()

// Or cancel
runner.cancel()
```

### Validation

```typescript
import { validateWorkflowDefinition } from '@agentkit/core/workflow'

const result = validateWorkflowDefinition(workflow)

if (!result.valid) {
  for (const error of result.errors) {
    console.error(`[${error.code}] ${error.message}`)
    if (error.path) console.error(`  at: ${error.path}`)
  }
}

for (const warning of result.warnings) {
  console.warn(`Warning: ${warning.message}`)
}
```

### Context Helpers

```typescript
import {
  createWorkflowContext,
  addStepResult,
  getStepResult,
  setVariable,
  getVariable,
  createCheckpoint,
  restoreFromCheckpoint,
} from '@agentkit/core/workflow'

// Create context
const context = createWorkflowContext({ name: 'Alice' })

// Add step result
addStepResult(context, {
  stepId: 'greet',
  status: 'success',
  output: 'Hello Alice!',
  duration: 150,
  retryCount: 0,
})

// Get result
const greetResult = getStepResult(context, 'greet')

// Set/get variables
setVariable(context, 'counter', 1)
const counter = getVariable(context, 'counter')

// Checkpoints
const checkpoint = createCheckpoint(workflow, 2, context)
const restoredContext = restoreFromCheckpoint(checkpoint)
```

### Template Evaluation

```typescript
import {
  evaluateTemplate,
  evaluateCondition,
  hasTemplateExpressions,
  extractTemplateVariables,
} from '@agentkit/core/workflow'

const context = {
  inputs: { name: 'Alice' },
  steps: { greet: { output: 'Hello!' } },
}

// Evaluate template
const result = evaluateTemplate('Hello {{inputs.name}}!', context)
// => 'Hello Alice!'

// Evaluate condition
const shouldRun = evaluateCondition('{{inputs.name}} == "Alice"', context)
// => true

// Check for templates
hasTemplateExpressions('Hello {{name}}') // => true
hasTemplateExpressions('Hello World')    // => false

// Extract variables
extractTemplateVariables('{{inputs.a}} and {{steps.b.output}}')
// => ['inputs.a', 'steps.b.output']
```

## API Reference

### Types

```typescript
interface WorkflowDefinition {
  name: string
  description?: string
  version?: string
  triggers?: WorkflowTrigger[]
  inputs?: Record<string, WorkflowInput>
  steps: WorkflowStep[]
  outputs?: Record<string, string>
}

interface WorkflowStep {
  id: string
  agent?: string
  prompt?: string
  tool?: string
  args?: Record<string, unknown>
  inputs?: Record<string, string>
  outputs?: string[]
  gate?: WorkflowGate
  condition?: string
  parallel?: WorkflowStep[]
  aggregate?: 'all' | 'any' | 'first' | 'majority'
  maxConcurrency?: number
  timeout?: number
  retries?: number
}

interface WorkflowResult {
  workflowName: string
  status: 'idle' | 'running' | 'paused' | 'completed' | 'failed' | 'aborted'
  steps: StepResult[]
  outputs: Record<string, unknown>
  duration: number
  startedAt: Date
  completedAt: Date
  error?: string
}

interface ExecuteWorkflowOptions {
  inputs?: Record<string, unknown>
  adapter?: ModelAdapter
  agents?: Record<string, Agent>
  tools?: Record<string, Tool>
  toolkit?: Toolkit
  onStepStart?: (step: WorkflowStep) => void
  onStepComplete?: (step: WorkflowStep, result: StepResult) => void
  onCheckpoint?: (checkpoint: WorkflowCheckpoint) => void
  abortSignal?: AbortSignal
}
```

## Examples

### Research Pipeline

```yaml
name: research-pipeline
description: Research a topic and generate a report

inputs:
  topic:
    type: string
    required: true
  depth:
    type: enum
    values: [brief, detailed, comprehensive]
    default: detailed

steps:
  - id: search
    tool: web_search
    args:
      query: "{{inputs.topic}}"
      maxResults: 10

  - id: analyze
    prompt: |
      Analyze these search results about {{inputs.topic}}:

      {{steps.search.output}}

      Extract the key findings and themes.

  - id: expand
    condition: "{{inputs.depth}} != 'brief'"
    prompt: |
      Expand on these findings with more detail:
      {{steps.analyze.output}}

  - id: format
    prompt: |
      Create a {{inputs.depth}} report on {{inputs.topic}}:

      Findings:
      {{steps.expand.output || steps.analyze.output}}

outputs:
  report: "{{steps.format.output}}"
```

### Code Review Workflow

```yaml
name: code-review
description: Automated multi-perspective code review

inputs:
  file_path:
    type: string
    required: true

steps:
  - id: read-code
    tool: read_file
    args:
      path: "{{inputs.file_path}}"

  - id: parallel-review
    parallel:
      - id: security
        prompt: |
          Review for security vulnerabilities:
          {{steps.read-code.output}}
      - id: performance
        prompt: |
          Review for performance issues:
          {{steps.read-code.output}}
      - id: maintainability
        prompt: |
          Review for maintainability:
          {{steps.read-code.output}}
    aggregate: all
    maxConcurrency: 3

  - id: synthesize
    prompt: |
      Synthesize these reviews into a final report:

      Security: {{steps.security.output}}
      Performance: {{steps.performance.output}}
      Maintainability: {{steps.maintainability.output}}

outputs:
  review: "{{steps.synthesize.output}}"
  details:
    security: "{{steps.security.output}}"
    performance: "{{steps.performance.output}}"
    maintainability: "{{steps.maintainability.output}}"
```

## Related Documentation

- [CLI Guide](./cli.md) - Running workflows from command line
- [Evaluation Guide](./evaluation.md) - Testing workflow outputs
- [MCP Integration Guide](./mcp.md) - Using MCP tools in workflows

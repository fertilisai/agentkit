# Evaluation Framework Guide

The AgentKit evaluation framework provides end-to-end testing for agent behavior with structured assertions, metrics collection, and result comparison.

## Quick Start

```yaml
# evals/greeting.eval.yaml
name: greeting-eval
agent: my-agent
cases:
  - id: basic-greeting
    input: "Say hello"
    assertions:
      - type: contains
        value: "hello"
metrics:
  - accuracy
  - latency
```

Run with CLI:

```bash
agentkit eval run evals/greeting.eval.yaml
```

Or programmatically:

```typescript
import { runEval } from '@agentkit/core/eval'

const result = await runEval('./evals/greeting.eval.yaml', {
  runs: 3,
  parallel: 2,
  onCaseComplete: (caseResult) => {
    console.log(`${caseResult.caseId}: ${caseResult.passed ? 'PASS' : 'FAIL'}`)
  },
})

console.log(`Accuracy: ${result.summary.accuracy * 100}%`)
```

## YAML Format

### Basic Structure

```yaml
name: eval-name
agent: agent-name
description: Optional description
version: "1.0.0"

setup:
  - mkdir -p fixtures

cases:
  - id: case-id
    input: "User input"
    assertions:
      - type: contains
        value: "expected text"

teardown:
  - rm -rf fixtures

metrics:
  - accuracy
  - latency
  - tokenUsage
  - toolCalls
```

### Test Cases

```yaml
cases:
  - id: greeting-test
    input: "Say hello to the user"
    description: Tests basic greeting behavior
    timeout: 30000
    tags: [basic, greeting]
    expectedOutput: "Hello! How can I help you today?"
    assertions:
      - type: contains
        value: "hello"
        description: Response should contain greeting
```

### Fixtures

Set up files before test execution:

```yaml
cases:
  - id: file-analysis
    input: "Analyze the code in src/example.ts"
    fixtures:
      - source: fixtures/example.ts
        dest: src/example.ts
      - source: fixtures/config.json
        dest: config.json
    assertions:
      - type: contains
        value: "function"
```

### Assertions

#### contains / not-contains

Check if output contains (or doesn't contain) text:

```yaml
assertions:
  - type: contains
    value: "expected text"
    description: Should mention expected text

  - type: not-contains
    value: "error"
    description: Should not contain errors
```

#### pattern / no-pattern

Match against regular expressions:

```yaml
assertions:
  - type: pattern
    value: "\\d{3}-\\d{4}"
    description: Should contain phone number format

  - type: no-pattern
    value: "TODO|FIXME"
    description: Should not contain TODO markers
```

#### equals / not-equals

Exact match comparison:

```yaml
assertions:
  - type: equals
    value: "yes"
    description: Should respond with exactly "yes"

  - type: not-equals
    value: "I don't know"
    description: Should not give up
```

#### json-schema

Validate output against JSON Schema:

```yaml
assertions:
  - type: json-schema
    schema:
      type: object
      required: [name, age]
      properties:
        name:
          type: string
        age:
          type: number
          minimum: 0
    description: Should return valid user object
```

#### custom

Use custom assertion functions (programmatic only):

```typescript
import { runEvalDefinition, createAssertion } from '@agentkit/core/eval'

const customAssertion = createAssertion('custom', {
  fn: (result) => {
    return result.output.length > 100
  },
  description: 'Output should be substantial',
})
```

### Assertion Targets

Check different parts of the response:

```yaml
assertions:
  # Check agent output (default)
  - type: contains
    target: output
    value: "result"

  # Check tool calls
  - type: pattern
    target: toolCalls
    value: "read_file"
    description: Should use read_file tool

  # Check token usage
  - type: pattern
    target: tokens
    value: "\\d+"
```

### Metrics

Available metrics to collect:

```yaml
metrics:
  - accuracy     # Pass rate (passed / total)
  - latency      # Execution time
  - tokenUsage   # Input/output tokens
  - toolCalls    # Tool usage statistics
  - cost         # Estimated API cost
```

### Setup and Teardown

Run commands before/after evaluation:

```yaml
setup:
  - mkdir -p test-fixtures
  - cp sample-data.json test-fixtures/

teardown:
  - rm -rf test-fixtures
```

## Programmatic API

### Running Evaluations

```typescript
import { runEval, loadEval, runEvalDefinition } from '@agentkit/core/eval'

// Run from file
const result = await runEval('./evals/test.eval.yaml', {
  runs: 3,
  parallel: 2,
})

// Load and run separately
const evalDef = await loadEval('./evals/test.eval.yaml')
const result = await runEvalDefinition(evalDef, {
  runs: 3,
  agent: myAgent,
})
```

### Run Options

```typescript
interface RunEvalOptions {
  // Number of times to run each case
  runs?: number          // default: 1

  // Concurrent evaluations
  parallel?: number      // default: 1

  // Save results to disk
  saveResults?: boolean  // default: false
  resultsDir?: string

  // Filter cases
  filter?: string[]      // Case IDs to include
  tags?: string[]        // Tags to filter by

  // Override agent
  agent?: Agent

  // Callbacks
  onCaseComplete?: (result: EvalCaseResult) => void

  // Cancellation
  abortSignal?: AbortSignal
}
```

### Working with Results

```typescript
import {
  saveEvalResults,
  loadEvalResults,
  compareEvalResults,
} from '@agentkit/core/eval'

// Save results
await saveEvalResults(result, './results/eval-results.json')

// Load previous results
const previous = await loadEvalResults('./results/baseline.json')

// Compare results
const comparison = compareEvalResults(previous, result)
console.log(`Accuracy change: ${comparison.accuracyDelta}`)
console.log(`Latency change: ${comparison.latencyDelta}ms`)
```

### Assertions API

```typescript
import {
  runAssertion,
  runAssertions,
  createAssertion,
  assertions,
} from '@agentkit/core/eval'

// Use built-in assertions
const containsResult = await runAssertion(
  assertions.contains('hello'),
  caseResult
)

// Create custom assertion
const lengthCheck = createAssertion('custom', {
  fn: (result) => result.output.length > 50,
  description: 'Output should be at least 50 characters',
})

// Run multiple assertions
const results = await runAssertions(
  [
    assertions.contains('hello'),
    assertions.notContains('error'),
    lengthCheck,
  ],
  caseResult
)
```

### Metrics API

```typescript
import {
  collectMetrics,
  calculateAccuracy,
  calculateLatencyStats,
  calculateTokenStats,
  calculateToolCallStats,
  formatMetrics,
  createSummary,
} from '@agentkit/core/eval'

// Collect all metrics from results
const metrics = collectMetrics(caseResults)

// Individual calculations
const accuracy = calculateAccuracy(caseResults)
const latency = calculateLatencyStats(caseResults)
const tokens = calculateTokenStats(caseResults)
const toolCalls = calculateToolCallStats(caseResults)

// Format for display
const formatted = formatMetrics(metrics)
console.log(formatted)

// Create summary
const summary = createSummary(caseResults)
console.log(`Passed: ${summary.passed}/${summary.total}`)
```

### Validation

```typescript
import { validateEvalDefinition, loadEval } from '@agentkit/core/eval'

const evalDef = await loadEval('./evals/test.eval.yaml')
const validation = validateEvalDefinition(evalDef)

if (!validation.valid) {
  for (const error of validation.errors) {
    console.error(`[${error.code}] ${error.message}`)
  }
}

for (const warning of validation.warnings) {
  console.warn(`Warning: ${warning}`)
}
```

## API Reference

### Types

```typescript
interface EvalDefinition {
  name: string
  agent: string
  description?: string
  cases: EvalCase[]
  metrics: MetricType[]
  setup?: string[]
  teardown?: string[]
  version?: string
}

interface EvalCase {
  id: string
  input: string
  description?: string
  fixtures?: EvalFixture[]
  assertions: Assertion[]
  timeout?: number
  expectedOutput?: string
  tags?: string[]
}

interface Assertion {
  type: AssertionType
  target?: 'output' | 'toolCalls' | 'tokens'
  value?: string
  schema?: object
  fn?: (result: EvalCaseResult) => boolean
  description?: string
}

type AssertionType =
  | 'contains'
  | 'not-contains'
  | 'pattern'
  | 'no-pattern'
  | 'equals'
  | 'not-equals'
  | 'json-schema'
  | 'custom'

type MetricType =
  | 'accuracy'
  | 'latency'
  | 'tokenUsage'
  | 'toolCalls'
  | 'cost'

interface EvalResult {
  evalName: string
  agentName: string
  timestamp: Date
  cases: EvalCaseResult[]
  summary: {
    total: number
    passed: number
    failed: number
    accuracy: number
  }
  metrics: EvalMetrics
  duration: number
}

interface EvalCaseResult {
  caseId: string
  runIndex: number
  passed: boolean
  assertions: AssertionResult[]
  output: string
  toolCalls: RecordedToolCall[]
  tokens: { input: number; output: number; total: number }
  duration: number
  error?: string
}
```

## Examples

### API Response Validation

```yaml
name: api-response-eval
agent: api-agent
description: Validate API response formatting

cases:
  - id: user-lookup
    input: "Look up user with ID 123"
    assertions:
      - type: json-schema
        schema:
          type: object
          required: [id, name, email]
          properties:
            id: { type: number }
            name: { type: string }
            email: { type: string, format: email }
      - type: not-contains
        value: "error"

  - id: user-not-found
    input: "Look up user with ID 999999"
    assertions:
      - type: contains
        value: "not found"
      - type: pattern
        value: "(?i)user.*not found"

metrics:
  - accuracy
  - latency
```

### Code Generation Quality

```yaml
name: code-gen-eval
agent: code-assistant
description: Evaluate code generation quality

setup:
  - mkdir -p test-output

cases:
  - id: function-generation
    input: "Write a TypeScript function that calculates factorial"
    assertions:
      - type: pattern
        value: "function.*factorial"
        description: Should define a factorial function
      - type: contains
        value: "return"
        description: Should have return statement
      - type: not-contains
        value: "TODO"
        description: Should not have TODOs

  - id: error-handling
    input: "Add error handling to handle negative inputs"
    assertions:
      - type: pattern
        value: "throw|Error|if.*<.*0"
        description: Should handle negative numbers
      - type: contains
        value: "Error"

metrics:
  - accuracy
  - tokenUsage
  - toolCalls

teardown:
  - rm -rf test-output
```

### Multi-Run Statistical Evaluation

```typescript
import { runEval, compareEvalResults } from '@agentkit/core/eval'

// Run multiple times for statistical significance
const result = await runEval('./evals/accuracy.eval.yaml', {
  runs: 10,
  parallel: 3,
  saveResults: true,
  resultsDir: './eval-results',
})

console.log(`
Evaluation: ${result.evalName}
Total Runs: ${result.summary.total}
Accuracy: ${(result.summary.accuracy * 100).toFixed(1)}%
Avg Latency: ${result.metrics.avgLatency.toFixed(0)}ms
Avg Tokens: ${result.metrics.avgTokens.toFixed(0)}
`)

// Compare with baseline
const baseline = await loadEvalResults('./eval-results/baseline.json')
const comparison = compareEvalResults(baseline, result)

if (comparison.accuracyDelta < -0.05) {
  console.error('Accuracy regression detected!')
  process.exit(1)
}
```

## CI/CD Integration

### GitHub Actions

```yaml
name: Agent Evaluation

on:
  push:
    branches: [main]
  pull_request:

jobs:
  evaluate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - run: npm ci

      - name: Run Evaluations
        run: |
          npx agentkit eval run evals/*.eval.yaml \
            -r 3 \
            -p 2 \
            -o results.json

      - name: Check Accuracy Threshold
        run: |
          ACCURACY=$(jq '.summary.accuracy' results.json)
          if (( $(echo "$ACCURACY < 0.9" | bc -l) )); then
            echo "Accuracy below 90% threshold"
            exit 1
          fi

      - name: Upload Results
        uses: actions/upload-artifact@v4
        if: always()
        with:
          name: eval-results
          path: results.json
```

### Regression Detection

```typescript
import { runEval, loadEvalResults, compareEvalResults } from '@agentkit/core/eval'

async function runWithRegressionCheck() {
  const current = await runEval('./evals/suite.eval.yaml', { runs: 5 })

  try {
    const baseline = await loadEvalResults('./baseline.json')
    const comparison = compareEvalResults(baseline, current)

    if (comparison.accuracyDelta < -0.05) {
      throw new Error(`Accuracy regression: ${comparison.accuracyDelta}`)
    }
    if (comparison.latencyDelta > 1000) {
      console.warn(`Latency increased by ${comparison.latencyDelta}ms`)
    }
  } catch (e) {
    // No baseline, save current as baseline
    await saveEvalResults(current, './baseline.json')
  }

  return current
}
```

## Troubleshooting

### Common Issues

**Assertion fails unexpectedly**

```yaml
# Use description to debug
assertions:
  - type: contains
    value: "hello"
    description: "DEBUG: Checking for greeting word"
```

**Timeout issues**

```yaml
cases:
  - id: slow-case
    input: "Complex query..."
    timeout: 120000  # 2 minutes
```

**Flaky tests**

```bash
# Run multiple times to identify flakiness
agentkit eval run evals/test.eval.yaml -r 10 -v
```

## Related Documentation

- [CLI Guide](./cli.md) - Running evaluations from command line
- [Workflows Guide](./workflows.md) - Evaluating workflow outputs
- [Error Handling](./error-handling.md) - Handling evaluation errors

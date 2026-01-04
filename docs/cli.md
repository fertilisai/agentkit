# CLI Tool Guide

The AgentKit CLI (`@agentkit/cli`) provides command-line tools for managing workflows, running evaluations, and working with MCP servers.

## Quick Start

```bash
# Install globally
npm install -g @agentkit/cli

# Initialize a project
agentkit init

# Run your first workflow
agentkit workflow run workflows/example.workflow.yaml -i name=World
```

## Installation

### Global Installation

```bash
npm install -g @agentkit/cli
```

### Local Installation

```bash
npm install -D @agentkit/cli
```

Then run via npx:

```bash
npx agentkit <command>
```

### Verify Installation

```bash
agentkit --version
agentkit --help
```

## Commands

### `init` - Initialize Project

Create a new AgentKit project with starter files.

```bash
agentkit init [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-t, --template <template>` | Project template | `basic` |
| `-d, --directory <path>` | Target directory | `.` |
| `-f, --force` | Overwrite existing files | `false` |

**Templates:**

- `basic` - Minimal setup with AGENT.md, mcps.json, and example workflow/eval
- `advanced` - Includes skills, additional workflows, and test fixtures

**Example:**

```bash
# Basic project in current directory
agentkit init

# Advanced project in new directory
agentkit init -t advanced -d my-agent

# Overwrite existing files
agentkit init --force
```

**Generated Files (basic template):**

```
./
├── AGENT.md                          # Agent configuration
├── mcps.json                         # MCP server config
├── workflows/
│   └── example.workflow.yaml         # Example workflow
└── evals/
    └── example.eval.yaml             # Example evaluation
```

---

### `workflow` - Manage Workflows

Execute and manage YAML-based workflows.

#### `workflow run`

Execute a workflow from a YAML file.

```bash
agentkit workflow run <path> [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-i, --input <key=value...>` | Input values (repeatable) | - |
| `--dry-run` | Validate without executing | `false` |
| `-v, --verbose` | Show detailed output | `false` |

**Example:**

```bash
# Run with inputs
agentkit workflow run workflows/greet.workflow.yaml -i name=Alice -i style=formal

# Validate only
agentkit workflow run workflows/pipeline.yaml --dry-run

# Verbose output
agentkit workflow run workflows/review.workflow.yaml -v
```

#### `workflow validate`

Validate a workflow YAML file without executing.

```bash
agentkit workflow validate <path>
```

**Example:**

```bash
agentkit workflow validate workflows/example.workflow.yaml
```

#### `workflow list`

List workflows in a directory.

```bash
agentkit workflow list [directory] [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-r, --recursive` | Search subdirectories | `false` |

**Example:**

```bash
# List in current directory
agentkit workflow list

# Recursive search
agentkit workflow list ./workflows -r
```

---

### `eval` - Run Evaluations

Test agent behavior with structured evaluations.

#### `eval run`

Run an evaluation from a YAML file.

```bash
agentkit eval run <path> [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-r, --runs <number>` | Runs per test case | `1` |
| `-p, --parallel <number>` | Parallel execution limit | `1` |
| `--filter <pattern>` | Filter cases by ID (regex) | - |
| `-v, --verbose` | Show detailed output | `false` |
| `-o, --output <path>` | Save results to JSON file | - |

**Example:**

```bash
# Basic run
agentkit eval run evals/example.eval.yaml

# Multiple runs with parallelism
agentkit eval run evals/accuracy.eval.yaml -r 3 -p 2

# Filter specific cases
agentkit eval run evals/full.eval.yaml --filter "security-*"

# Save results for CI
agentkit eval run evals/regression.eval.yaml -o results.json
```

#### `eval validate`

Validate an evaluation YAML file.

```bash
agentkit eval validate <path>
```

#### `eval list`

List evaluations in a directory.

```bash
agentkit eval list [directory] [-r, --recursive]
```

#### `eval report`

Generate a report from evaluation results.

```bash
agentkit eval report <results-file> [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-f, --format <format>` | Output format: text, json, markdown | `text` |
| `-o, --output <path>` | Output file path | stdout |

**Example:**

```bash
# Text report to console
agentkit eval report results.json

# Markdown report to file
agentkit eval report results.json -f markdown -o report.md
```

---

### `mcp` - MCP Server Management

Manage Model Context Protocol (MCP) server connections.

#### `mcp list`

List configured MCP servers.

```bash
agentkit mcp list [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-c, --config <path>` | Config file path | `mcps.json` |

#### `mcp validate`

Validate MCP configuration file.

```bash
agentkit mcp validate [-c, --config <path>]
```

#### `mcp tools`

List tools available from MCP server(s).

```bash
agentkit mcp tools [server] [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-c, --config <path>` | Config file path | `mcps.json` |
| `-f, --format <format>` | Output format: list, json, prompt | `list` |

**Example:**

```bash
# List all tools
agentkit mcp tools

# Tools from specific server
agentkit mcp tools filesystem

# JSON format for programmatic use
agentkit mcp tools -f json

# Prompt format for LLM context
agentkit mcp tools -f prompt
```

#### `mcp connect`

Test connection to an MCP server.

```bash
agentkit mcp connect <server> [-c, --config <path>]
```

**Example:**

```bash
agentkit mcp connect filesystem
```

#### `mcp init`

Create a new MCP configuration file.

```bash
agentkit mcp init [options]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-c, --config <path>` | Config file path | `mcps.json` |
| `-f, --force` | Overwrite existing file | `false` |

---

## Configuration Files

### mcps.json

MCP server configuration file.

```json
{
  "servers": [
    {
      "name": "filesystem",
      "transport": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "."],
      "timeout": 10000
    },
    {
      "name": "database",
      "transport": "sse",
      "url": "http://localhost:3001/sse",
      "timeout": 30000
    }
  ],
  "defaults": {
    "timeout": 10000,
    "autoReconnect": true
  }
}
```

### Workflow YAML

See [Workflows Guide](./workflows.md) for full documentation.

```yaml
name: example-workflow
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

### Evaluation YAML

See [Evaluation Guide](./evaluation.md) for full documentation.

```yaml
name: example-eval
agent: my-agent
cases:
  - id: greeting-test
    input: "Say hello"
    assertions:
      - type: contains
        value: "hello"
metrics:
  - accuracy
  - latency
```

---

## CI/CD Integration

### GitHub Actions

```yaml
name: Evaluate Agent

on: [push, pull_request]

jobs:
  evaluate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - run: npm install

      - name: Run Evaluations
        run: npx agentkit eval run evals/*.eval.yaml -o results.json

      - name: Generate Report
        run: npx agentkit eval report results.json -f markdown -o report.md

      - name: Upload Results
        uses: actions/upload-artifact@v4
        with:
          name: eval-results
          path: |
            results.json
            report.md
```

### Exit Codes

| Code | Description |
|------|-------------|
| `0` | Success |
| `1` | Error or evaluation failures |

---

## Troubleshooting

### Common Issues

**Command not found**

```bash
# Ensure global installation
npm install -g @agentkit/cli

# Or use npx
npx @agentkit/cli --help
```

**Permission denied**

```bash
# Fix npm permissions
npm config set prefix '~/.npm-global'
export PATH=~/.npm-global/bin:$PATH
```

**MCP connection timeout**

```bash
# Increase timeout in mcps.json
{
  "servers": [{
    "name": "slow-server",
    "timeout": 60000
  }]
}
```

**Workflow input parsing**

```bash
# For complex values, use JSON
agentkit workflow run wf.yaml -i 'config={"key": "value"}'
```

---

## Related Documentation

- [Workflows Guide](./workflows.md) - YAML workflow format and execution
- [Evaluation Guide](./evaluation.md) - Testing agent behavior
- [MCP Integration Guide](./mcp.md) - Model Context Protocol details

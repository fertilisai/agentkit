# @agentkit/cli

Command-line interface for AgentKit workflows, evaluations, and MCP server management.

## Installation

```bash
# Global installation
npm install -g @agentkit/cli

# Or use with npx
npx @agentkit/cli <command>
```

## Quick Start

```bash
# Initialize a new project
agentkit init

# Run a workflow
agentkit workflow run workflows/example.workflow.yaml

# Run evaluations
agentkit eval run evals/example.eval.yaml

# List MCP server tools
agentkit mcp tools
```

## Commands

### `agentkit init`

Initialize a new AgentKit project with starter files.

```bash
agentkit init [options]

Options:
  -t, --template <template>  Project template: basic, advanced (default: "basic")
  -d, --directory <path>     Target directory (default: ".")
  -f, --force                Overwrite existing files
```

### `agentkit workflow`

Manage and execute YAML workflows.

```bash
# Run a workflow
agentkit workflow run <path> [options]
  -i, --input <key=value...>  Input values
  --dry-run                   Validate only
  -v, --verbose               Detailed output

# Validate a workflow
agentkit workflow validate <path>

# List workflows
agentkit workflow list [directory] [-r, --recursive]
```

### `agentkit eval`

Run evaluations on agents.

```bash
# Run evaluation
agentkit eval run <path> [options]
  -r, --runs <number>      Runs per case (default: 1)
  -p, --parallel <number>  Parallel limit (default: 1)
  --filter <pattern>       Filter cases by ID
  -v, --verbose            Detailed output
  -o, --output <path>      Save results to JSON

# Validate evaluation
agentkit eval validate <path>

# List evaluations
agentkit eval list [directory] [-r, --recursive]

# Generate report
agentkit eval report <results-file> [-f, --format text|json|markdown] [-o, --output <path>]
```

### `agentkit mcp`

Manage MCP (Model Context Protocol) server connections.

```bash
# List configured servers
agentkit mcp list [-c, --config <path>]

# Validate configuration
agentkit mcp validate [-c, --config <path>]

# List tools from servers
agentkit mcp tools [server] [-f, --format list|json|prompt]

# Test connection
agentkit mcp connect <server>

# Create config file
agentkit mcp init [-c, --config <path>] [-f, --force]
```

## Documentation

For detailed documentation, see:

- [CLI Guide](../../docs/cli.md)
- [Workflows Guide](../../docs/workflows.md)
- [Evaluation Guide](../../docs/evaluation.md)
- [MCP Integration Guide](../../docs/mcp.md)

## License

MIT

import type { AgentConfig, Agent, SubAgentConfig, SubAgent } from './types.js'
import { AgentRuntime, createAgentRuntime } from './agent-runtime.js'

/**
 * Define a new agent
 *
 * @example
 * ```typescript
 * const agent = defineAgent({
 *   adapter: anthropicText('claude-sonnet-4-5'),
 *   tools: ['read', 'write', 'edit']
 * })
 *
 * const result = await agent.run('Fix any TypeScript errors in src/')
 * ```
 */
export function defineAgent(config: AgentConfig): Agent {
  return createAgentRuntime(config)
}

/**
 * Define a sub-agent for orchestrator patterns
 *
 * @example
 * ```typescript
 * const researchAgent = defineSubAgent({
 *   name: 'researcher',
 *   description: 'Searches and synthesizes information',
 *   capabilities: ['webSearch', 'webFetch', 'read'],
 *   maxIterations: 10
 * })
 * ```
 */
export function defineSubAgent(config: SubAgentConfig): SubAgent {
  return {
    name: config.name,
    description: config.description,

    async run(task, parentAgent) {
      // Create a new agent with limited capabilities
      const subAgentConfig: AgentConfig = {
        name: config.name,
        adapter: parentAgent.config.adapter,
        tools: config.capabilities,
        maxIterations: config.maxIterations ?? 10,
        systemPrompts: [
          `You are a ${config.name} agent. ${config.description}`,
        ],
      }

      if (config.skills) {
        subAgentConfig.skills = config.skills
      }

      const subAgent = createAgentRuntime(subAgentConfig)
      return subAgent.run(task)
    },
  }
}

/**
 * Create a simple agent with minimal configuration
 */
export function simpleAgent(
  config: Pick<AgentConfig, 'adapter'> & Partial<AgentConfig>
): Agent {
  return defineAgent({
    name: 'simple-agent',
    tools: ['read', 'write', 'edit', 'glob', 'grep'],
    maxIterations: 20,
    ...config,
  })
}

/**
 * Create a code assistant agent
 */
export function codeAssistant(
  config: Pick<AgentConfig, 'adapter'> & Partial<AgentConfig>
): Agent {
  return defineAgent({
    name: 'code-assistant',
    tools: ['read', 'write', 'edit', 'glob', 'grep', 'bash'],
    maxIterations: 30,
    systemPrompts: [
      'You are a helpful coding assistant. Help the user with their programming tasks.',
      'Always read files before modifying them.',
      'Use glob and grep to understand the codebase structure.',
    ],
    ...config,
  })
}

/**
 * Create a research agent
 */
export function researchAgent(
  config: Pick<AgentConfig, 'adapter'> & Partial<AgentConfig>
): Agent {
  return defineAgent({
    name: 'research-agent',
    tools: ['webSearch', 'webFetch', 'read', 'write'],
    maxIterations: 20,
    systemPrompts: [
      'You are a research assistant. Search the web and gather information to answer questions.',
      'Cite your sources and provide links when possible.',
      'Synthesize information from multiple sources.',
    ],
    ...config,
  })
}

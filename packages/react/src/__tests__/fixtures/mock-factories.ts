import { vi } from 'vitest'
import type {
  Agent,
  ChatMessage,
  ModelAdapter,
  Skill,
  SkillRegistry,
  StreamChunk,
  ToolCallResult,
  TokenUsage,
} from '@agentkit/core'

/**
 * Create a mock chat message
 */
export function createMockMessage(
  overrides: Partial<ChatMessage> = {}
): ChatMessage {
  return {
    id: `msg_${Math.random().toString(36).slice(2)}`,
    role: 'assistant',
    content: 'Hello, how can I help you?',
    timestamp: new Date(),
    ...overrides,
  }
}

/**
 * Create a mock user message
 */
export function createMockUserMessage(content: string): ChatMessage {
  return createMockMessage({
    role: 'user',
    content,
  })
}

/**
 * Create a mock assistant message
 */
export function createMockAssistantMessage(content: string): ChatMessage {
  return createMockMessage({
    role: 'assistant',
    content,
  })
}

/**
 * Create mock token usage
 */
export function createMockTokenUsage(
  overrides: Partial<TokenUsage> = {}
): TokenUsage {
  return {
    input: 100,
    output: 50,
    total: 150,
    ...overrides,
  }
}

/**
 * Create a mock tool call result
 */
export function createMockToolCallResult(
  overrides: Partial<ToolCallResult> = {}
): ToolCallResult {
  return {
    id: `tool_${Math.random().toString(36).slice(2)}`,
    name: 'read',
    input: { path: 'test.txt' },
    output: { content: 'file contents' },
    success: true,
    duration: 100,
    timestamp: new Date(),
    ...overrides,
  }
}

/**
 * Create a mock stream chunk
 */
export function createMockStreamChunk(
  overrides: Partial<StreamChunk> = {}
): StreamChunk {
  return {
    type: 'content',
    content: 'Hello',
    ...overrides,
  } as StreamChunk
}

/**
 * Create a mock skill
 */
export function createMockSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    metadata: {
      name: 'test-skill',
      description: 'A test skill for unit tests',
      triggers: ['test', 'mock'],
    },
    instructions: '# Test Skill\n\nThis is a test skill.',
    loadLevel: 'instructions',
    path: '/mock/skills/test-skill',
    ...overrides,
  } as Skill
}

/**
 * Create a mock model adapter
 */
export function createMockAdapter(): ModelAdapter {
  const mockStream = async function* (): AsyncIterable<StreamChunk> {
    yield { type: 'content', content: 'Hello' } as StreamChunk
    yield { type: 'content', content: ' world' } as StreamChunk
    yield { type: 'done' } as StreamChunk
  }

  return {
    chat: vi.fn().mockResolvedValue({
      content: 'Hello, how can I help you?',
      role: 'assistant',
    }),
    stream: vi.fn().mockReturnValue(mockStream()),
    name: 'mock-adapter',
  } as unknown as ModelAdapter
}

/**
 * Create a mock agent
 */
export function createMockAgent(overrides: Partial<Agent> = {}): Agent {
  const mockStream = async function* (): AsyncIterable<StreamChunk> {
    yield { type: 'content', content: 'Mock response', delta: '' } as StreamChunk
    yield {
      type: 'done',
      usage: { input: 10, output: 5, total: 15 },
    } as StreamChunk
  }

  return {
    name: 'mock-agent',
    run: vi.fn().mockResolvedValue({
      content: 'Mock response',
      messages: [],
      tokens: createMockTokenUsage(),
      toolCalls: [],
    }),
    stream: vi.fn().mockReturnValue(mockStream()),
    ...overrides,
  } as unknown as Agent
}

/**
 * Create a mock skill registry
 */
export function createMockSkillRegistry(): SkillRegistry {
  const skills = new Map<string, Skill>()

  return {
    register: vi.fn((skill: Skill) => {
      skills.set(skill.metadata.name, skill)
    }),
    has: vi.fn((name: string) => skills.has(name)),
    get: vi.fn((name: string) => skills.get(name)),
    load: vi.fn(async (name: string) => {
      const skill = skills.get(name)
      if (!skill) throw new Error(`Skill not found: ${name}`)
      return skill
    }),
    list: vi.fn(() => Array.from(skills.values()).map(s => s.metadata)),
    matchTriggers: vi.fn(() => []),
    count: vi.fn(() => skills.size),
  } as unknown as SkillRegistry
}

/**
 * Create an async iterable stream for testing
 */
export async function* createMockStream(
  chunks: StreamChunk[]
): AsyncIterable<StreamChunk> {
  for (const chunk of chunks) {
    yield chunk
  }
}

/**
 * Create a delayed async iterable for testing streaming behavior
 */
export async function* createDelayedStream(
  chunks: StreamChunk[],
  delayMs = 10
): AsyncIterable<StreamChunk> {
  for (const chunk of chunks) {
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    yield chunk
  }
}

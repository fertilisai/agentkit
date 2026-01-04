import type { ChatMessage } from '../../adapters/types.js'
import type { ResolvedSandboxConfig } from '../../sandbox/types.js'

let messageCounter = 0

/**
 * Create a test chat message
 */
export function createTestMessage(
  overrides: Partial<ChatMessage> = {}
): ChatMessage {
  return {
    id: `msg_test_${++messageCounter}`,
    role: 'user',
    content: 'Test message',
    timestamp: new Date(),
    ...overrides,
  }
}

/**
 * Create a user message
 */
export function createTestUserMessage(content: string): ChatMessage {
  return createTestMessage({ role: 'user', content })
}

/**
 * Create an assistant message
 */
export function createTestAssistantMessage(
  content: string,
  toolCalls?: Array<{ id: string; name: string; arguments: string }>
): ChatMessage {
  const overrides: Partial<ChatMessage> = { role: 'assistant', content }
  if (toolCalls) {
    overrides.toolCalls = toolCalls
  }
  return createTestMessage(overrides)
}

/**
 * Create a tool result message
 */
export function createTestToolMessage(
  toolCallId: string,
  content: string
): ChatMessage {
  return createTestMessage({ role: 'tool', content, toolCallId })
}

/**
 * Create a system message
 */
export function createTestSystemMessage(content: string): ChatMessage {
  return createTestMessage({ role: 'system', content })
}

/**
 * Create a sandbox config for testing
 */
export function createTestSandboxConfig(
  root: string = '/test/sandbox',
  overrides: Partial<ResolvedSandboxConfig> = {}
): ResolvedSandboxConfig {
  return {
    root,
    allowedPaths: ['**/*'],
    deniedPaths: ['.git', '.git/**', 'node_modules', 'node_modules/**'],
    deniedPatterns: ['..'],
    bashAllowlist: ['ls', 'cat', 'echo', 'head', 'tail', 'grep', 'find', 'pwd'],
    bashDenylist: ['rm', 'rmdir', 'sudo', 'su', 'chmod', 'chown', 'curl', 'wget'],
    maxFileSize: 10 * 1024 * 1024,
    maxTotalSize: 100 * 1024 * 1024,
    ...overrides,
  }
}

/**
 * Create a restrictive sandbox config
 */
export function createRestrictiveSandboxConfig(
  root: string = '/test/sandbox'
): ResolvedSandboxConfig {
  return createTestSandboxConfig(root, {
    allowedPaths: ['src/**/*.ts', 'tests/**/*.ts'],
    deniedPaths: ['.git/**', 'node_modules/**', '.env', '*.secret'],
    bashAllowlist: ['ls', 'cat'],
    bashDenylist: ['rm', 'rmdir', 'sudo', 'su', 'chmod', 'chown', 'curl', 'wget', 'ssh'],
  })
}

/**
 * Reset the message counter (useful for deterministic tests)
 */
export function resetMessageCounter(): void {
  messageCounter = 0
}

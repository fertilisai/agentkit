import type { ChatMessage } from '../adapters/types.js'

/**
 * Token counter interface
 */
export interface TokenCounter {
  /**
   * Count tokens in a string
   */
  countTokens(text: string): number

  /**
   * Count tokens in a message
   */
  countMessageTokens(message: ChatMessage): number

  /**
   * Count tokens in multiple messages
   */
  countMessagesTokens(messages: ChatMessage[]): number
}

/**
 * Approximate token count using character-based heuristic
 * This is a simple approximation: ~4 characters per token for English text
 * More accurate for English; may be less accurate for other languages or code
 */
export function approximateTokenCount(text: string): number {
  if (!text) return 0

  // Base approximation: ~4 characters per token
  let estimate = Math.ceil(text.length / 4)

  // Adjust for whitespace (tends to be more efficient)
  const whitespaceRatio = (text.match(/\s/g)?.length ?? 0) / text.length
  if (whitespaceRatio > 0.2) {
    estimate = Math.ceil(estimate * 0.9)
  }

  // Adjust for code (tends to use more tokens due to special characters)
  const codeIndicators = /[{}[\]();=<>]/g
  const codeMatches = text.match(codeIndicators)?.length ?? 0
  if (codeMatches > text.length * 0.05) {
    estimate = Math.ceil(estimate * 1.1)
  }

  return estimate
}

/**
 * Count tokens in a chat message
 */
export function countMessageTokens(message: ChatMessage): number {
  let tokens = 0

  // Content tokens
  tokens += approximateTokenCount(message.content)

  // Role overhead (~4 tokens per message for role/formatting)
  tokens += 4

  // Tool call tokens
  if (message.toolCalls) {
    for (const tc of message.toolCalls) {
      tokens += approximateTokenCount(tc.name)
      tokens += approximateTokenCount(tc.arguments)
      tokens += 3 // Tool call formatting overhead
    }
  }

  return tokens
}

/**
 * Count tokens across multiple messages
 */
export function countMessagesTokens(messages: ChatMessage[]): number {
  let total = 0
  for (const message of messages) {
    total += countMessageTokens(message)
  }
  // Add conversation formatting overhead (~3 tokens)
  total += 3
  return total
}

/**
 * Create a token counter instance
 */
export function createTokenCounter(): TokenCounter {
  return {
    countTokens: approximateTokenCount,
    countMessageTokens,
    countMessagesTokens,
  }
}

/**
 * Estimate tokens for a system prompt
 */
export function countSystemPromptTokens(prompt: string): number {
  return approximateTokenCount(prompt) + 4 // Role overhead
}

/**
 * Estimate tokens for multiple system prompts
 */
export function countSystemPromptsTokens(prompts: string[]): number {
  let total = 0
  for (const prompt of prompts) {
    total += countSystemPromptTokens(prompt)
  }
  return total
}

/**
 * Check if adding a message would exceed the token limit
 */
export function wouldExceedLimit(
  currentTokens: number,
  message: ChatMessage,
  maxTokens: number,
  reserveTokens: number
): boolean {
  const messageTokens = countMessageTokens(message)
  const available = maxTokens - reserveTokens
  return currentTokens + messageTokens > available
}

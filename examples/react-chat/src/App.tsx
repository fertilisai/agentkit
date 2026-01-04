/**
 * React Chat Example
 *
 * This example demonstrates how to build a chat interface using
 * @agentkit/react hooks and components.
 *
 * Features shown:
 * - AgentProvider setup
 * - useAgent hook for chat state
 * - StreamingMessage for markdown rendering
 * - DevTools integration for debugging
 */

import { useState, FormEvent } from 'react'
import {
  AgentProvider,
  useAgent,
  StreamingMessage,
  ThinkingIndicator,
  ToolCallBadge,
  DevToolsProvider,
} from '@agentkit/react'
import { createMockAdapter } from '@agentkit/core'

// Create a mock adapter for demo purposes
// Replace with a real adapter in production:
// import { anthropicText } from '@tanstack/ai-anthropic'
// adapter: anthropicText('claude-sonnet-4-20250514')
const mockAdapter = createMockAdapter({
  response: `# Hello! 👋

I'm your AI assistant. I can help you with:

- **Code analysis** - Review and explain code
- **File operations** - Read, write, and edit files
- **Problem solving** - Debug issues and suggest solutions

What would you like help with today?`,
  streamDelay: 50,
})

/**
 * Chat component using useAgent hook
 */
function Chat() {
  const [input, setInput] = useState('')
  const {
    messages,
    send,
    isStreaming,
    isLoading,
    error,
    streamingContent,
    toolCalls,
    tokens,
    reset,
  } = useAgent()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    const message = input
    setInput('')
    await send(message)
  }

  return (
    <div className="chat-container">
      {/* Header with token usage */}
      <header className="chat-header">
        <h1>AgentKit React Chat</h1>
        <div className="token-usage">
          Tokens: {tokens.input} in / {tokens.output} out
        </div>
        <button onClick={reset} className="reset-button">
          Reset
        </button>
      </header>

      {/* Messages area */}
      <div className="messages">
        {messages.length === 0 && (
          <div className="empty-state">
            <p>Send a message to start chatting!</p>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            className={`message message-${message.role}`}
          >
            <div className="message-role">
              {message.role === 'user' ? 'You' : 'Assistant'}
            </div>
            <div className="message-content">
              {typeof message.content === 'string' ? (
                <StreamingMessage content={message.content} />
              ) : (
                <span>{JSON.stringify(message.content)}</span>
              )}
            </div>
          </div>
        ))}

        {/* Show streaming content */}
        {isStreaming && streamingContent && (
          <div className="message message-assistant streaming">
            <div className="message-role">Assistant</div>
            <div className="message-content">
              <StreamingMessage content={streamingContent} />
            </div>
          </div>
        )}

        {/* Loading indicator */}
        {isLoading && !streamingContent && (
          <div className="message message-assistant">
            <ThinkingIndicator />
          </div>
        )}

        {/* Error display */}
        {error && (
          <div className="error-message">
            Error: {error.message}
          </div>
        )}
      </div>

      {/* Tool calls display */}
      {toolCalls.length > 0 && (
        <div className="tool-calls">
          <h3>Tool Calls</h3>
          <div className="tool-call-list">
            {toolCalls.map((call) => (
              <ToolCallBadge
                key={call.id}
                name={call.name}
                status={call.success ? 'success' : 'error'}
              />
            ))}
          </div>
        </div>
      )}

      {/* Input form */}
      <form onSubmit={handleSubmit} className="input-form">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          disabled={isLoading}
          className="message-input"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="send-button"
        >
          {isLoading ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  )
}

/**
 * Main App with providers
 */
export default function App() {
  return (
    // DevToolsProvider enables debugging panel (optional)
    <DevToolsProvider config={{ defaultPosition: 'right' }}>
      {/* AgentProvider supplies agent configuration */}
      <AgentProvider
        config={{
          adapter: mockAdapter,
          projectRoot: '.',
          // Optional: Configure sandbox for file access
          sandbox: {
            root: '.',
            allowedPaths: ['./src'],
          },
        }}
      >
        <Chat />
      </AgentProvider>
    </DevToolsProvider>
  )
}

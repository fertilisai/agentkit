import type {
  RouterConfig,
  RouterResult,
  RouteHandler,
} from './types.js'
import type { ModelAdapter } from '../adapters/types.js'
import { createUserMessage } from '../adapters/adapter-wrapper.js'

/**
 * Router for directing inputs to specialized handlers
 *
 * @example
 * ```typescript
 * const support = router({
 *   classifier: 'Classify this query into: refund, technical, general',
 *   routes: {
 *     refund: refundAgent,
 *     technical: techSupportAgent,
 *     general: generalAgent
 *   },
 *   fallback: generalAgent
 * })
 *
 * const response = await support.handle(userQuery)
 * ```
 */
export function router(config: RouterConfig): {
  handle: (input: unknown, adapter?: ModelAdapter) => Promise<RouterResult>
  classify: (input: unknown, adapter: ModelAdapter) => Promise<string>
} {
  const { classifier, routes, fallback } = config

  /**
   * Classify input to determine route
   */
  async function classify(input: unknown, adapter: ModelAdapter): Promise<string> {
    const prompt = `${classifier}

Input to classify:
${typeof input === 'string' ? input : JSON.stringify(input, null, 2)}

Respond with only the classification category, nothing else.`

    const response = await adapter.complete({
      messages: [createUserMessage(prompt)],
    })

    return response.content.trim().toLowerCase()
  }

  /**
   * Handle input by routing to appropriate handler
   */
  async function handle(
    input: unknown,
    adapter?: ModelAdapter
  ): Promise<RouterResult> {
    const resolvedAdapter = adapter ?? config.adapter
    if (!resolvedAdapter) {
      throw new Error('No adapter provided for router')
    }

    // Classify the input
    const route = await classify(input, resolvedAdapter)

    // Find handler
    let handler = routes[route]
    let usedFallback = false

    if (!handler) {
      if (fallback) {
        handler = fallback
        usedFallback = true
      } else {
        throw new Error(`No handler for route: ${route}`)
      }
    }

    // Execute handler
    const result = await executeHandler(handler, input)

    return {
      route,
      result,
      usedFallback,
    }
  }

  return { handle, classify }
}

/**
 * Execute a route handler
 */
async function executeHandler(
  handler: RouteHandler,
  input: unknown
): Promise<unknown> {
  if (typeof handler === 'function') {
    return handler(input)
  }
  return handler.handle(input)
}

/**
 * Create a rule-based router (no LLM classification)
 */
export function ruleRouter(config: {
  rules: Array<{
    match: (input: unknown) => boolean
    handler: RouteHandler
  }>
  fallback?: RouteHandler
}): {
  handle: (input: unknown) => Promise<RouterResult>
} {
  return {
    async handle(input: unknown): Promise<RouterResult> {
      // Find matching rule
      for (let i = 0; i < config.rules.length; i++) {
        const rule = config.rules[i]!
        if (rule.match(input)) {
          const result = await executeHandler(rule.handler, input)
          return {
            route: `rule-${i}`,
            result,
            usedFallback: false,
          }
        }
      }

      // Use fallback
      if (config.fallback) {
        const result = await executeHandler(config.fallback, input)
        return {
          route: 'fallback',
          result,
          usedFallback: true,
        }
      }

      throw new Error('No matching rule and no fallback')
    },
  }
}

/**
 * Create a keyword-based router
 */
export function keywordRouter(config: {
  keywords: Record<string, string[]>
  handlers: Record<string, RouteHandler>
  fallback?: RouteHandler
}): {
  handle: (input: string) => Promise<RouterResult>
} {
  return {
    async handle(input: string): Promise<RouterResult> {
      const inputLower = input.toLowerCase()

      // Check each keyword set
      for (const [route, keywords] of Object.entries(config.keywords)) {
        if (keywords.some((kw) => inputLower.includes(kw.toLowerCase()))) {
          const handler = config.handlers[route]
          if (handler) {
            const result = await executeHandler(handler, input)
            return {
              route,
              result,
              usedFallback: false,
            }
          }
        }
      }

      // Use fallback
      if (config.fallback) {
        const result = await executeHandler(config.fallback, input)
        return {
          route: 'fallback',
          result,
          usedFallback: true,
        }
      }

      throw new Error('No matching keywords and no fallback')
    },
  }
}

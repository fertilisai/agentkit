import { describe, it, expect } from 'vitest'
import {
  resolveConfig,
  resolveConfigDeep,
  createConfigBuilder,
} from './config.js'

describe('resolveConfig', () => {
  interface TestConfig {
    timeout: number
    retries: number
    debug: boolean
  }

  const defaults: TestConfig = {
    timeout: 5000,
    retries: 3,
    debug: false,
  }

  it('should return defaults when partial is empty', () => {
    const result = resolveConfig({}, defaults)
    expect(result).toEqual(defaults)
  })

  it('should override defaults with partial values', () => {
    const result = resolveConfig({ timeout: 10000 }, defaults)
    expect(result).toEqual({
      timeout: 10000,
      retries: 3,
      debug: false,
    })
  })

  it('should override multiple values', () => {
    const result = resolveConfig({ timeout: 10000, debug: true }, defaults)
    expect(result).toEqual({
      timeout: 10000,
      retries: 3,
      debug: true,
    })
  })

  it('should override all values', () => {
    const partial: TestConfig = {
      timeout: 1000,
      retries: 5,
      debug: true,
    }
    const result = resolveConfig(partial, defaults)
    expect(result).toEqual(partial)
  })

  it('should not mutate defaults', () => {
    const originalDefaults = { ...defaults }
    resolveConfig({ timeout: 10000 }, defaults)
    expect(defaults).toEqual(originalDefaults)
  })

  it('should not mutate partial', () => {
    const partial = { timeout: 10000 }
    const originalPartial = { ...partial }
    resolveConfig(partial, defaults)
    expect(partial).toEqual(originalPartial)
  })
})

describe('resolveConfigDeep', () => {
  interface NestedConfig {
    server: {
      host: string
      port: number
    }
    logging: {
      level: string
      format: string
    }
    debug: boolean
  }

  const defaults: NestedConfig = {
    server: {
      host: 'localhost',
      port: 3000,
    },
    logging: {
      level: 'info',
      format: 'json',
    },
    debug: false,
  }

  it('should return defaults when partial is empty', () => {
    const result = resolveConfigDeep({}, defaults)
    expect(result).toEqual(defaults)
  })

  it('should deep merge nested objects', () => {
    const result = resolveConfigDeep(
      { server: { port: 8080 } },
      defaults
    )
    expect(result).toEqual({
      server: {
        host: 'localhost',
        port: 8080,
      },
      logging: {
        level: 'info',
        format: 'json',
      },
      debug: false,
    })
  })

  it('should merge multiple nested properties', () => {
    const result = resolveConfigDeep(
      {
        server: { port: 8080 },
        logging: { level: 'debug' },
      },
      defaults
    )
    expect(result).toEqual({
      server: {
        host: 'localhost',
        port: 8080,
      },
      logging: {
        level: 'debug',
        format: 'json',
      },
      debug: false,
    })
  })

  it('should override top-level primitives', () => {
    const result = resolveConfigDeep({ debug: true }, defaults)
    expect(result.debug).toBe(true)
  })

  it('should not deep merge arrays', () => {
    interface ConfigWithArray {
      items: string[]
      value: number
    }
    const arrayDefaults: ConfigWithArray = {
      items: ['a', 'b'],
      value: 1,
    }
    const result = resolveConfigDeep(
      { items: ['c'] },
      arrayDefaults
    )
    expect(result.items).toEqual(['c'])
  })

  it('should handle undefined partial values', () => {
    const result = resolveConfigDeep(
      { server: { port: undefined } },
      defaults
    )
    // undefined values should not override
    expect(result.server.port).toBe(3000)
  })

  it('should not mutate defaults', () => {
    const originalServer = { ...defaults.server }
    resolveConfigDeep({ server: { port: 8080 } }, defaults)
    expect(defaults.server).toEqual(originalServer)
  })
})

describe('createConfigBuilder', () => {
  interface BuilderConfig {
    name: string
    count: number
    enabled: boolean
  }

  const defaults: BuilderConfig = {
    name: 'default',
    count: 0,
    enabled: false,
  }

  it('should create a builder function', () => {
    const builder = createConfigBuilder(defaults)
    expect(typeof builder).toBe('function')
  })

  it('should return defaults when called with no args', () => {
    const builder = createConfigBuilder(defaults)
    const result = builder()
    expect(result).toEqual(defaults)
  })

  it('should return defaults when called with empty object', () => {
    const builder = createConfigBuilder(defaults)
    const result = builder({})
    expect(result).toEqual(defaults)
  })

  it('should merge partial config', () => {
    const builder = createConfigBuilder(defaults)
    const result = builder({ name: 'custom', enabled: true })
    expect(result).toEqual({
      name: 'custom',
      count: 0,
      enabled: true,
    })
  })

  it('should be reusable', () => {
    const builder = createConfigBuilder(defaults)
    const config1 = builder({ name: 'first' })
    const config2 = builder({ name: 'second' })
    expect(config1.name).toBe('first')
    expect(config2.name).toBe('second')
  })
})

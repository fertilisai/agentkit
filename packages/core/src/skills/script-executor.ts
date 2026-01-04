/**
 * Script executor for running skill scripts
 */

import { spawn } from 'node:child_process'
import { access, constants } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type {
  Skill,
  ScriptResult,
  ScriptExecutor,
  ScriptExecutorConfig,
} from './types.js'
import { DEFAULT_SCRIPT_EXECUTOR_CONFIG } from './types.js'

/**
 * Supported script extensions and their runners
 */
const SCRIPT_RUNNERS: Record<string, string[]> = {
  '.sh': ['bash'],
  '.bash': ['bash'],
  '.py': ['python3', 'python'],
  '.js': ['node'],
  '.ts': ['npx', 'ts-node'],
  '.mjs': ['node'],
  '.cjs': ['node'],
}

/**
 * Default script executor implementation
 */
export class DefaultScriptExecutor implements ScriptExecutor {
  /**
   * Execute a script by name
   */
  async execute(
    skill: Skill,
    scriptName: string,
    args: string[] = [],
    config: ScriptExecutorConfig = {}
  ): Promise<ScriptResult> {
    const startTime = Date.now()
    const resolvedConfig = {
      ...DEFAULT_SCRIPT_EXECUTOR_CONFIG,
      cwd: config.cwd ?? skill.path,
      ...config,
    }

    // Build script path
    const scriptPath = join(skill.path, 'scripts', scriptName)

    // Verify script exists
    try {
      await access(scriptPath, constants.R_OK)
    } catch {
      return {
        success: false,
        exitCode: 1,
        stdout: '',
        stderr: `Script not found: ${scriptName}`,
        duration: Date.now() - startTime,
        error: new Error(`Script not found: ${scriptName}`),
      }
    }

    // Get runner for script type
    const ext = extname(scriptName).toLowerCase()
    const runners = SCRIPT_RUNNERS[ext]

    if (!runners) {
      return {
        success: false,
        exitCode: 1,
        stdout: '',
        stderr: `Unsupported script type: ${ext}`,
        duration: Date.now() - startTime,
        error: new Error(`Unsupported script type: ${ext}`),
      }
    }

    // Build environment
    const env = resolvedConfig.inheritEnv
      ? { ...process.env, ...resolvedConfig.env }
      : resolvedConfig.env

    // Try each runner until one works
    for (const runner of runners) {
      try {
        const result = await this.runScript(
          runner,
          scriptPath,
          args,
          resolvedConfig.cwd,
          env,
          resolvedConfig.timeout,
          startTime
        )
        return result
      } catch (error) {
        // If this runner failed and there are more to try, continue
        if (runner !== runners[runners.length - 1]) {
          continue
        }
        // Last runner failed
        return {
          success: false,
          exitCode: 1,
          stdout: '',
          stderr: error instanceof Error ? error.message : String(error),
          duration: Date.now() - startTime,
          error: error instanceof Error ? error : new Error(String(error)),
        }
      }
    }

    // Should not reach here
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: 'No runner available',
      duration: Date.now() - startTime,
      error: new Error('No runner available'),
    }
  }

  /**
   * Run a script with given runner
   */
  private runScript(
    runner: string,
    scriptPath: string,
    args: string[],
    cwd: string,
    env: Record<string, string | undefined>,
    timeout: number,
    startTime: number
  ): Promise<ScriptResult> {
    return new Promise((resolve) => {
      // Build command args
      const cmdArgs = runner === 'npx'
        ? ['ts-node', scriptPath, ...args]
        : [scriptPath, ...args]

      const child = spawn(runner, cmdArgs, {
        cwd,
        env: env as NodeJS.ProcessEnv,
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: false,
      })

      let stdout = ''
      let stderr = ''
      let killed = false

      // Set timeout
      const timeoutHandle = setTimeout(() => {
        killed = true
        child.kill('SIGTERM')
        // Give it a moment to terminate gracefully
        setTimeout(() => {
          if (!child.killed) {
            child.kill('SIGKILL')
          }
        }, 1000)
      }, timeout)

      child.stdout?.on('data', (data: Buffer) => {
        stdout += data.toString()
      })

      child.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString()
      })

      child.on('error', (error) => {
        clearTimeout(timeoutHandle)
        resolve({
          success: false,
          exitCode: 1,
          stdout,
          stderr: error.message,
          duration: Date.now() - startTime,
          error,
        })
      })

      child.on('close', (code) => {
        clearTimeout(timeoutHandle)
        const exitCode = code ?? (killed ? 124 : 1)

        if (killed) {
          stderr += '\nScript timed out'
        }

        resolve({
          success: exitCode === 0,
          exitCode,
          stdout,
          stderr,
          duration: Date.now() - startTime,
        })
      })
    })
  }

  /**
   * Check if a script type is supported
   */
  isSupported(scriptName: string): boolean {
    const ext = extname(scriptName).toLowerCase()
    return ext in SCRIPT_RUNNERS
  }

  /**
   * List supported script extensions
   */
  supportedExtensions(): string[] {
    return Object.keys(SCRIPT_RUNNERS)
  }
}

/**
 * Create a script executor instance
 */
export function createScriptExecutor(): ScriptExecutor {
  return new DefaultScriptExecutor()
}

// author: Stephen Eaton
// Memory configuration: .claude/memory-config.json, found by walking up from the
// project directory. The token itself never lives here: `tokenEnv` names an
// environment variable that the login shell fills from the macOS keychain.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

export const DEFAULT_BASE = 'http://127.0.0.1:8125/mcp'

/**
 * Credential precedence: the env var named by tokenEnv (keychain-backed), then the
 * per-vault key file content, then the process-wide token.
 */
export function pickCredential(vault, config, env = process.env, keyToken = null) {
  if (
    config.tokenEnv &&
    (!config.vault || config.vault === vault) &&
    env[config.tokenEnv]
  ) {
    return env[config.tokenEnv]
  }
  if (keyToken) return keyToken
  return env.MUNINN_MCP_TOKEN || env.MUNINN_TOKEN || null
}

export function loadMemoryConfig(startDir = process.env.CLAUDE_PROJECT_DIR || process.cwd()) {
  let dir = resolve(startDir)
  for (let i = 0; i < 40; i++) {
    const candidate = join(dir, '.claude', 'memory-config.json')
    if (existsSync(candidate)) {
      try {
        const parsed = JSON.parse(readFileSync(candidate, 'utf8'))
        if (parsed && typeof parsed.vault === 'string' && parsed.vault) {
          return {
            vault: parsed.vault,
            base: parsed.base || DEFAULT_BASE,
            tokenEnv: parsed.tokenEnv || null,
            configPath: candidate,
            projectDir: dir,
          }
        }
      } catch {
        // An unreadable config falls through to the defaults below.
      }
    }
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return {
    vault: null,
    base: DEFAULT_BASE,
    tokenEnv: null,
    configPath: null,
    projectDir: resolve(startDir),
  }
}

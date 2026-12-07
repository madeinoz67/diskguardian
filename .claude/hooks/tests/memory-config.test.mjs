// author: Stephen Eaton
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { DEFAULT_BASE, loadMemoryConfig, pickCredential } from '../memory-config.mjs'

function project(config) {
  const root = mkdtempSync(join(tmpdir(), 'memory-config-'))
  mkdirSync(join(root, '.claude'))
  writeFileSync(join(root, '.claude', 'memory-config.json'), JSON.stringify(config))
  return root
}

test('reads vault, base and tokenEnv from .claude/memory-config.json', () => {
  const root = project({ vault: 'benchweave', base: 'http://x/mcp', tokenEnv: 'TOK' })
  const cfg = loadMemoryConfig(root)
  assert.equal(cfg.vault, 'benchweave')
  assert.equal(cfg.base, 'http://x/mcp')
  assert.equal(cfg.tokenEnv, 'TOK')
  assert.equal(cfg.projectDir, root)
})

test('walks up from a subdirectory', () => {
  const root = project({ vault: 'benchweave', tokenEnv: 'TOK' })
  const sub = join(root, 'packages', 'sdk')
  mkdirSync(sub, { recursive: true })
  assert.equal(loadMemoryConfig(sub).vault, 'benchweave')
})

test('defaults when no config is found', () => {
  const root = mkdtempSync(join(tmpdir(), 'memory-config-'))
  const cfg = loadMemoryConfig(root)
  assert.equal(cfg.vault, null)
  assert.equal(cfg.base, DEFAULT_BASE)
  assert.equal(cfg.tokenEnv, null)
})

test('an invalid config falls back to the defaults', () => {
  const root = mkdtempSync(join(tmpdir(), 'memory-config-'))
  mkdirSync(join(root, '.claude'))
  writeFileSync(join(root, '.claude', 'memory-config.json'), '{not json')
  const cfg = loadMemoryConfig(root)
  assert.equal(cfg.vault, null)
  assert.equal(cfg.base, DEFAULT_BASE)
})

test('the keychain env var wins over the per-vault key file', () => {
  const config = { vault: 'benchweave', tokenEnv: 'TOK' }
  assert.equal(pickCredential('benchweave', config, { TOK: 'env-token' }, 'file-token'), 'env-token')
})

test('the key file is used for another vault or when the env is empty', () => {
  const config = { vault: 'benchweave', tokenEnv: 'TOK' }
  assert.equal(pickCredential('other', config, { TOK: 'env-token' }, 'file-token'), 'file-token')
  assert.equal(pickCredential('benchweave', config, {}, 'file-token'), 'file-token')
})

test('the process-wide token is the last fallback', () => {
  const config = { vault: 'benchweave', tokenEnv: 'TOK' }
  assert.equal(pickCredential('benchweave', config, { MUNINN_MCP_TOKEN: 'mcp-token' }, null), 'mcp-token')
  assert.equal(pickCredential('benchweave', config, { MUNINN_TOKEN: 'token' }, null), 'token')
  assert.equal(pickCredential('benchweave', config, {}, null), null)
})

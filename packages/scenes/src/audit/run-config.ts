/**
 * Environment contract between scripts/scene-audit.mjs and the vitest entry
 * files (*.audit.ts). Running an entry file directly also works; it then
 * writes to artifacts/scene-audit/direct.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { SceneAuditExceptionFile } from './conventions'
import { SCENE_AUDIT_CHECKS, type SceneAuditCheck } from './report'

export const AUDIT_DIR = dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = resolve(AUDIT_DIR, '../../../..')
export const EXCEPTIONS_PATH = resolve(AUDIT_DIR, 'exceptions.json')

export type AuditRunConfig = {
  out: string
  ids?: string[]
  visibleOnly: boolean
  shard: { index: number; count: number }
  checks: SceneAuditCheck[]
}

export function readRunConfig(env: NodeJS.ProcessEnv = process.env): AuditRunConfig {
  const ids = env.SCENE_AUDIT_IDS?.split(',').map(id => id.trim()).filter(Boolean)
  const [index, count] = (env.SCENE_AUDIT_SHARD ?? '1/1').split('/').map(Number)
  if (!Number.isInteger(index) || !Number.isInteger(count) || index! < 1 || count! < 1 || index! > count!) {
    throw new Error(`SCENE_AUDIT_SHARD must look like k/N, got ${env.SCENE_AUDIT_SHARD}`)
  }
  const checks = (env.SCENE_AUDIT_CHECKS ?? SCENE_AUDIT_CHECKS.join(','))
    .split(',').map(check => check.trim()).filter(Boolean) as SceneAuditCheck[]
  for (const check of checks) if (!SCENE_AUDIT_CHECKS.includes(check)) throw new Error(`Unknown check: ${check}`)
  return {
    out: resolve(env.SCENE_AUDIT_OUT ?? resolve(REPO_ROOT, 'artifacts/scene-audit/direct')),
    ...(ids?.length ? { ids } : {}),
    visibleOnly: env.SCENE_AUDIT_VISIBLE_ONLY === '1',
    shard: { index: index!, count: count! },
    checks,
  }
}

export function readExceptionFile(): unknown {
  return JSON.parse(readFileSync(EXCEPTIONS_PATH, 'utf8')) as unknown
}

/** Valid entries only; structure.audit.ts reports invalid ones. */
export function usableExceptions(file: unknown): SceneAuditExceptionFile['exceptions'] {
  const list = (file as Partial<SceneAuditExceptionFile> | undefined)?.exceptions
  return Array.isArray(list) ? list.filter(entry => entry && typeof entry.id === 'string' && typeof entry.scene === 'string' && typeof entry.code === 'string') : []
}

/**
 * Vitest entry for the mounted checks (G1, F1). Not part of `vitest run`
 * (the default include only matches *.test.ts); run through
 * `npm run scene:audit`, which shards scenes across processes and aggregates
 * the per-scene JSON written here.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { builtInScenes, isSceneVisibleInApp } from '@wbr/core/daily-scenes'
import { SCENE_AUDIT_VIEWPORTS } from './capture'
import { SCENE_AUDIT_CODES } from './report'
import { readExceptionFile, readRunConfig, usableExceptions } from './run-config'
import { auditSceneEntry } from './scene-runner'

const config = readRunConfig()
const mounted = config.checks.filter(check => check !== 'structure')
const unknownIds = (config.ids ?? []).filter(id => !builtInScenes.some(entry => entry.id === id))
const targets = builtInScenes
  .filter(entry => !config.ids || config.ids.includes(entry.id))
  .filter(entry => !config.visibleOnly || isSceneVisibleInApp(entry))
  .filter((_entry, index) => index % config.shard.count === config.shard.index - 1)
const exceptions = usableExceptions(readExceptionFile())
const scenesDir = resolve(config.out, 'scenes')
mkdirSync(scenesDir, { recursive: true })
// Lets the wrapper detect scenes that never produced a result.
mkdirSync(resolve(config.out, 'shards'), { recursive: true })
writeFileSync(resolve(config.out, 'shards', `${config.shard.index}-of-${config.shard.count}.json`), `${JSON.stringify({
  shard: config.shard,
  checks: mounted,
  targets: mounted.length ? targets.map(entry => entry.id) : [],
  codes: SCENE_AUDIT_CODES,
  viewports: SCENE_AUDIT_VIEWPORTS,
}, null, 2)}\n`)

describe('scene audit: mounted checks', () => {
  it('only receives known scene ids', () => {
    expect(unknownIds, 'unknown --ids').toEqual([])
  })

  if (!mounted.length) return
  it.each(targets.map(entry => ({ id: entry.id, entry })))('$id', async ({ entry }) => {
    const result = await auditSceneEntry(entry, { checks: mounted, exceptions })
    writeFileSync(resolve(scenesDir, `${entry.id}.json`), `${JSON.stringify(result, null, 2)}\n`)
    // Findings are data for the report; only a crash inside the runner fails this test.
    expect(result.scene).toBe(entry.id)
  }, 600_000)
})

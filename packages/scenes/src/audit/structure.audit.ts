/**
 * Vitest entry for check family A (structure / registration). Loads module
 * metadata but never calls `create()`. Run through `npm run scene:audit`
 * (or `npm run scene:audit -- --checks structure` for this family alone).
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { builtInScenes } from '@wbr/core/daily-scenes'
import { getEnvironmentProfile } from '@wbr/scene-runtime'
import { isSceneImplemented, loadScene, PRODUCT_ORIGINAL, sceneRegistry } from '../registry'
import { auditStructure } from './checks/structure'
import { applyExceptions } from './conventions'
import { countIssues, SCENE_AUDIT_CODES } from './report'
import { AUDIT_DIR, readExceptionFile, readRunConfig, REPO_ROOT, usableExceptions } from './run-config'

const config = readRunConfig()
const scenesSrc = resolve(AUDIT_DIR, '..')

describe('scene audit: structure', () => {
  it.skipIf(!config.checks.includes('structure'))('registry, host catalog, files and metadata agree', async () => {
    const started = Date.now()
    const sceneDirs = readdirSync(scenesSrc, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && existsSync(resolve(scenesSrc, entry.name, 'index.ts')))
      .map(entry => entry.name)
    const exceptionFile = readExceptionFile()
    const issues = await auditStructure({
      registry: sceneRegistry,
      productOriginal: PRODUCT_ORIGINAL,
      isImplemented: isSceneImplemented,
      loadMeta: async id => (await loadScene(id)).meta,
      hostEntries: builtInScenes,
      sceneDirs,
      filesIn: dir => readdirSync(resolve(scenesSrc, dir)),
      traditionCardExists: slug => existsSync(resolve(REPO_ROOT, 'content/traditions', `${slug}.md`)),
      hasEnvironmentProfile: id => getEnvironmentProfile(id) !== undefined,
      exceptionFile,
    })
    const matchedExceptions = applyExceptions(issues, usableExceptions(exceptionFile))
    const counts = countIssues(issues)
    mkdirSync(config.out, { recursive: true })
    writeFileSync(resolve(config.out, 'structure.json'), `${JSON.stringify({
      check: 'structure',
      registry: sceneRegistry.length,
      hostEntries: builtInScenes.length,
      sceneDirs: sceneDirs.length,
      ...counts,
      durationMs: Date.now() - started,
      matchedExceptions,
      codes: SCENE_AUDIT_CODES,
      issues,
    }, null, 2)}\n`)
    expect(Array.isArray(issues)).toBe(true)
  }, 600_000)
})

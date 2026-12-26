/**
 * A — structure and registration. Pure function over the registry, host
 * catalog, files and module metadata; no scene is mounted.
 *
 * It mechanizes only the field-level parts of docs/scene-provenance.md §6
 * (registry / host catalog / module metadata agree, bound tradition cards
 * exist, product-original hosts omit a slug). Whether a card's evidence really
 * supports the scene is a human review and is never inferred here.
 */
import type { SceneMeta } from '@wbr/shared'
import { validateExceptionFile } from '../conventions'
import { makeIssue, type SceneAuditIssue } from '../report'

export const CATALOG_SCOPE = '(catalog)'

export type StructureHostEntry = { id: string; title: string; engine: string; traditionSlug?: string }

export type StructureInputs = {
  registry: readonly SceneMeta[]
  productOriginal: string
  isImplemented(id: string): boolean
  loadMeta(id: string): Promise<SceneMeta>
  hostEntries: readonly StructureHostEntry[]
  /** Directory names under packages/scenes/src that contain an index.ts. */
  sceneDirs: readonly string[]
  /** File names directly inside packages/scenes/src/<dir>. */
  filesIn(dir: string): readonly string[]
  traditionCardExists(slug: string): boolean
  hasEnvironmentProfile(id: string): boolean
  exceptionFile: unknown
}

const META_FIELDS = ['id', 'title', 'traditionSlug', 'grade', 'sensitivity', 'gestures'] as const

function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b)
}

export async function auditStructure(input: StructureInputs): Promise<SceneAuditIssue[]> {
  const issues: SceneAuditIssue[] = []
  const registryIds = new Set<string>()
  for (const meta of input.registry) {
    if (registryIds.has(meta.id)) issues.push(makeIssue('registry-duplicate-id', meta.id, `sceneRegistry lists "${meta.id}" more than once`))
    registryIds.add(meta.id)
  }

  const dirs = new Set(input.sceneDirs)
  for (const dir of [...dirs].sort()) {
    if (!registryIds.has(dir)) issues.push(makeIssue('scene-dir-unregistered', dir, `packages/scenes/src/${dir}/index.ts exists but "${dir}" is not in sceneRegistry`))
  }

  const host = new Map(input.hostEntries.map(entry => [entry.id, entry]))
  for (const meta of input.registry) {
    const id = meta.id
    if (!dirs.has(id)) issues.push(makeIssue('registry-dir-missing', id, `sceneRegistry lists "${id}" but packages/scenes/src/${id}/index.ts is missing`))
    else {
      const files = input.filesIn(id)
      if (!files.includes('README.md')) issues.push(makeIssue('scene-readme-missing', id, `packages/scenes/src/${id}/README.md is missing`))
      if (!files.some(file => /\.test\.tsx?$/.test(file))) issues.push(makeIssue('scene-test-missing', id, `packages/scenes/src/${id}/ has no *.test.ts`))
    }

    if (!input.isImplemented(id)) issues.push(makeIssue('registry-not-loadable', id, `isSceneImplemented("${id}") is false`))
    else {
      try {
        const loaded = await input.loadMeta(id)
        const differing = META_FIELDS.filter(field => !sameValue(loaded[field], meta[field]))
        if (differing.length) {
          issues.push(makeIssue('module-meta-mismatch', id, `module meta differs from sceneRegistry in ${differing.join(', ')}`,
            { metrics: Object.fromEntries(differing.map(field => [field, `module=${JSON.stringify(loaded[field])} registry=${JSON.stringify(meta[field])}`])) }))
        }
      } catch (error) {
        issues.push(makeIssue('registry-not-loadable', id, `loadScene("${id}") failed: ${error instanceof Error ? error.message : String(error)}`))
      }
    }

    const entry = host.get(id)
    if (!entry) {
      issues.push(makeIssue('host-entry-missing', id, `"${id}" is registered but has no builtInScenes entry in packages/core/src/daily-scenes.ts`))
      continue
    }
    if (entry.title !== meta.title) issues.push(makeIssue('host-title-mismatch', id, `host title "${entry.title}" differs from registry title "${meta.title}"`))
    if (meta.traditionSlug === input.productOriginal) {
      if (entry.traditionSlug !== undefined) issues.push(makeIssue('host-slug-mismatch', id, `product-original scene must omit traditionSlug in builtInScenes (found "${entry.traditionSlug}")`))
    } else if (entry.traditionSlug !== meta.traditionSlug) {
      issues.push(makeIssue('host-slug-mismatch', id, `host traditionSlug "${entry.traditionSlug ?? '(none)'}" differs from registry "${meta.traditionSlug}"`))
    }
  }

  for (const entry of input.hostEntries) {
    // The GLB woodfish engine lives in packages/app and is intentionally unregistered.
    if (!registryIds.has(entry.id) && entry.engine !== 'woodfish@1') {
      issues.push(makeIssue('host-entry-unregistered', entry.id, `builtInScenes entry "${entry.id}" (${entry.engine}) has no sceneRegistry entry`))
    }
    if (!input.hasEnvironmentProfile(entry.id)) issues.push(makeIssue('environment-profile-missing', entry.id, `no environment profile for "${entry.id}"`))
  }

  const slugs = new Map<string, string>()
  for (const meta of input.registry) if (meta.traditionSlug && meta.traditionSlug !== input.productOriginal) slugs.set(meta.traditionSlug, meta.id)
  for (const entry of input.hostEntries) if (entry.traditionSlug) slugs.set(entry.traditionSlug, slugs.get(entry.traditionSlug) ?? entry.id)
  for (const [slug, id] of [...slugs].sort()) {
    if (!input.traditionCardExists(slug)) issues.push(makeIssue('tradition-card-missing', id, `content/traditions/${slug}.md is missing (bound by "${id}")`))
  }

  const known = new Set([...registryIds, ...input.hostEntries.map(entry => entry.id)])
  for (const problem of validateExceptionFile(input.exceptionFile, known)) {
    issues.push(makeIssue('audit-exception-invalid', CATALOG_SCOPE, `packages/scenes/src/audit/exceptions.json: ${problem}`))
  }
  return issues
}

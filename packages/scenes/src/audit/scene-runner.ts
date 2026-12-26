/**
 * Runs the mounted checks for one host catalog entry:
 *  - primary viewport, checkpoints 0..N: G1 geometry, G3 support, G5 coplanar,
 *    G4 dependency (cues recorded at k, judged at k+1);
 *  - three viewports, checkpoints 0..N-1: F1 cue framing, F3 cue occlusion;
 *  - D lifecycle at checkpoints 0 and N (two extra mounts each).
 * Used by scene-checks.audit.ts; needs the audit-setup.ts mocks.
 */
import { sceneStepCount } from '@wbr/core'
import { isSceneVisibleInApp } from '@wbr/core/daily-scenes'
import { getEnvironmentProfile, getEnvironmentRiverbedY, getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { isSceneImplemented } from '../registry'
import { mountSceneSnapshot, PRIMARY_VIEWPORT, SCENE_AUDIT_VIEWPORTS, SceneMountError, type SceneAuditViewport } from './capture'
import { auditCoplanar, type CoplanarSample } from './checks/coplanar'
import { auditCueFraming, collectEnabledCues } from './checks/cue-framing'
import { auditCueOcclusion, type OcclusionStats } from './checks/cue-occlusion'
import { auditDependencies, collectDependencies, type Dependency, type DependencySample } from './checks/dependency'
import { auditGeometryIntegrity, countVisibleDrawables } from './checks/geometry-integrity'
import { auditLifecycle, type LifecycleStats } from './checks/lifecycle'
import { collectSolidMeshes } from './checks/solid-meshes'
import { auditSupport, type SupportStats } from './checks/support'
import { auditDuplicates } from './checks/duplicates'
import { auditCueCrowding, auditSubjectCrop } from './checks/framing-crowding'
import { auditGrounding } from './checks/grounding'
import { auditInterpenetration, type InterpenetrationSample, type InterpenetrationStats } from './checks/interpenetration'
import { auditBelowGround, auditScale, meshesInView, type ScaleSample } from './checks/stage-scale'
import { applyExceptions, isEffectivelyVisible, objectPath, type SceneAuditException } from './conventions'
import {
  countIssues,
  dedupeIssues,
  makeIssue,
  type SceneAuditCheck,
  type SceneAuditIssue,
  type SceneAuditSceneResult,
} from './report'
import type { RoleCounts } from './roles'

export type SceneRunnerOptions = {
  checks: readonly SceneAuditCheck[]
  exceptions: readonly SceneAuditException[]
}

const VIEWPORT_ORDER = ['phone', 'short', 'desktop']
const MOUNTED: readonly SceneAuditCheck[] = ['geometry', 'cues', 'support', 'dependency', 'coplanar', 'occlusion', 'lifecycle',
  'grounding', 'bounds', 'duplicate', 'scale', 'interpenetration', 'crop', 'crowding']

/**
 * Static geometry (a table, a fixed rack) repeats the same finding at every
 * checkpoint. For these codes, issues with the same code, object and partner
 * are folded into the first one, which records every checkpoint it occurred at.
 */
const FOLD_ACROSS_CHECKPOINTS = new Set<string>(['object-unsupported', 'coplanar-z-fighting', 'coplanar-overlap-same-look', 'coplanar-overlap-hidden', 'geometry-empty', 'mesh-zero-world-area',
  'object-below-ground', 'object-outside-view', 'duplicate-mesh', 'interpenetration', 'interpenetration-same-assembly', 'interpenetration-static', 'cue-object-scale-tiny', 'cue-object-scale-huge', 'scene-scale-extreme'])

function foldAcrossCheckpoints(issues: SceneAuditIssue[]): SceneAuditIssue[] {
  const kept = new Map<string, SceneAuditIssue>()
  const out: SceneAuditIssue[] = []
  for (const issue of issues) {
    if (!FOLD_ACROSS_CHECKPOINTS.has(issue.code)) { out.push(issue); continue }
    const key = [issue.code, issue.object ?? '', String(issue.metrics?.other ?? ''), issue.viewport ?? ''].join('|')
    const first = kept.get(key)
    if (!first) {
      kept.set(key, issue)
      issue.metrics = { ...issue.metrics, checkpoints: String(issue.checkpoint ?? '') }
      out.push(issue)
    } else {
      const seen = String(first.metrics!.checkpoints).split(',')
      if (!seen.includes(String(issue.checkpoint))) first.metrics!.checkpoints = [...seen, String(issue.checkpoint)].join(',')
    }
  }
  return out
}

function sortIssues(issues: SceneAuditIssue[]) {
  return issues.sort((a, b) =>
    (a.checkpoint ?? -1) - (b.checkpoint ?? -1)
    || VIEWPORT_ORDER.indexOf(a.viewport ?? 'phone') - VIEWPORT_ORDER.indexOf(b.viewport ?? 'phone')
    || a.code.localeCompare(b.code)
    || (a.object ?? '').localeCompare(b.object ?? ''))
}

function groundLevels(id: string): number[] {
  const levels = [getEnvironmentSurfaceY(id)]
  if (getEnvironmentProfile(id)?.kind === 'river') levels.push(getEnvironmentRiverbedY(id))
  return levels
}

export async function auditSceneEntry(
  entry: { id: string; engine: string },
  options: SceneRunnerOptions,
): Promise<SceneAuditSceneResult> {
  const started = Date.now()
  const steps = sceneStepCount(entry)
  const checks = options.checks.filter(check => MOUNTED.includes(check))
  const has = (check: SceneAuditCheck) => checks.includes(check)
  const result: SceneAuditSceneResult = {
    scene: entry.id,
    visible: isSceneVisibleInApp(entry),
    engine: entry.engine,
    steps,
    checks: [...checks],
    status: 'pass',
    errors: 0,
    warnings: 0,
    infos: 0,
    exempted: 0,
    harness: { mounts: 0, failedMounts: 0, maxCapturesPerMount: 0, durationMs: 0 },
    coverage: { drawablesChecked: 0, cuesProjected: 0 },
    matchedExceptions: [],
    issues: [],
  }

  if (entry.engine === 'woodfish@1' || !isSceneImplemented(entry.id)) {
    result.status = 'not-applicable'
    result.notApplicableReason = entry.engine === 'woodfish@1'
      ? 'woodfish@1 is a GLB engine in packages/app; it is covered by scripts/check-woodfish-glb.mjs, not by the procedural harness'
      : 'not implemented in packages/scenes'
    result.harness.durationMs = Date.now() - started
    return result
  }

  const issues: SceneAuditIssue[] = []
  const roles: RoleCounts = {}
  const supportStats: SupportStats = { meshes: 0, clusters: 0, unsupported: 0 }
  const occlusionStats: OcclusionStats = { cuesTested: 0, occluded: 0, ownAssembly: 0 }
  const coplanarSamples: CoplanarSample[] = []
  const dependencySamples: DependencySample[] = []
  const levels = groundLevels(entry.id)
  const profile = getEnvironmentProfile(entry.id)
  const solidChecks = has('support') || has('coplanar') || has('dependency') || has('bounds') || has('scale') || has('interpenetration')
  const interSamples: InterpenetrationSample[] = []
  const interStats: InterpenetrationStats = { pairsTested: 0, skippedOpen: 0 }
  const scaleSamples: ScaleSample[] = []
  let batch3Snapshots = 0
  const interactivePaths = new Set<string>()
  let pendingDeps: Dependency[] = []

  for (let checkpoint = 0; checkpoint <= steps; checkpoint++) {
    const completed = checkpoint === steps
    const wantPrimary = has('geometry') || solidChecks || has('grounding') || has('duplicate')
    const wantViewports = (has('cues') || has('occlusion') || has('crop') || has('crowding') || has('bounds')) && !completed
    // G6 outside-view: union of solid meshes inside any viewport frustum at this checkpoint.
    const inView = new Set<string>()
    let primarySolidPaths: string[] = []
    if (!wantPrimary && !wantViewports) continue
    const viewports: SceneAuditViewport[] = wantViewports
      ? [PRIMARY_VIEWPORT, SCENE_AUDIT_VIEWPORTS.short, SCENE_AUDIT_VIEWPORTS.desktop]
      : [PRIMARY_VIEWPORT]
    for (const viewport of viewports) {
      let snapshot
      try {
        snapshot = await mountSceneSnapshot(entry.id, checkpoint, viewport)
        result.harness.mounts++
      } catch (error) {
        result.harness.mounts++
        result.harness.failedMounts++
        const code = error instanceof SceneMountError ? error.code : 'harness-mount-failed'
        issues.push(makeIssue(code, entry.id, error instanceof Error ? error.message : String(error), { checkpoint, viewport: viewport.name }))
        continue
      }
      try {
        result.harness.maxCapturesPerMount = Math.max(result.harness.maxCapturesPerMount, snapshot.captures)
        const context = { sceneId: entry.id, checkpoint }
        // One check crashing must not hide the others; it is reported as a harness error.
        const guard = (name: string, run: () => SceneAuditIssue[]) => {
          try { issues.push(...run()) } catch (error) {
            issues.push(makeIssue('harness-check-failed', entry.id, `${name} threw at checkpoint ${checkpoint} (${viewport.name}): ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`, { checkpoint, viewport: viewport.name }))
          }
        }
        if (viewport === PRIMARY_VIEWPORT) {
          if (has('geometry')) {
            result.coverage.drawablesChecked += countVisibleDrawables(snapshot.scene)
            guard('geometry', () => auditGeometryIntegrity(snapshot.scene, context))
          }
          if (solidChecks) {
            const solids = collectSolidMeshes(snapshot.scene, roles)
            if (has('support')) guard('support', () => auditSupport(solids, { ...context, groundLevels: levels }, supportStats))
            if (has('coplanar')) guard('coplanar', () => auditCoplanar(solids, snapshot.camera, context, coplanarSamples, snapshot.scene))
            if (has('dependency')) {
              guard('dependency', () => auditDependencies(snapshot.scene, solids, pendingDeps, context, dependencySamples))
              pendingDeps = completed ? [] : collectDependencies(snapshot.scene, checkpoint)
            }
            if (has('bounds')) {
              guard('bounds', () => auditBelowGround(solids, { ...context, lowestGround: Math.min(...levels) }))
              // Furniture and other supports routinely run off the frame; anchored held parts enter from the edge.
              primarySolidPaths = solids.filter(s => s.role.role !== 'support' && !s.role.anchored).map(s => s.path)
              meshesInView(solids, snapshot.camera).forEach(path => inView.add(path))
            }
            if (has('scale')) guard('scale', () => auditScale(snapshot.scene, solids, context, scaleSamples))
            if (has('interpenetration')) {
              for (const { object, cue } of collectEnabledCues(snapshot.scene)) {
                interactivePaths.add(objectPath(object))
                const destination = cue.destination
                if (destination && typeof destination !== 'function') interactivePaths.add(objectPath(destination))
              }
              guard('interpenetration', () => auditInterpenetration(snapshot.scene, solids, context, interSamples, interStats, interactivePaths))
            }
          }
          if (has('grounding') && profile) {
            guard('grounding', () => auditGrounding(snapshot.scene, { ...context, surfaceY: levels[0]!, floor: profile.floor, kind: profile.kind }))
          }
          if (has('duplicate')) guard('duplicate', () => auditDuplicates(snapshot.scene, context))
          batch3Snapshots++
        }
        if (wantViewports) {
          if (has('cues')) {
            result.coverage.cuesProjected += collectEnabledCues(snapshot.scene).filter(({ object }) => isEffectivelyVisible(object)).length
            guard('cues', () => auditCueFraming(snapshot.scene, snapshot.camera, { ...context, completed, viewport }))
          }
          if (has('occlusion')) guard('occlusion', () => auditCueOcclusion(snapshot.scene, snapshot.camera, { ...context, viewport: viewport.name }, occlusionStats))
          if (has('crowding')) guard('crowding', () => auditCueCrowding(snapshot.scene, snapshot.camera, { ...context, viewport }))
          if (has('crop') || (has('bounds') && viewport !== PRIMARY_VIEWPORT)) {
            const viewSolids = collectSolidMeshes(snapshot.scene)
            if (has('crop')) guard('crop', () => auditSubjectCrop(snapshot.scene, snapshot.camera, viewSolids, { ...context, viewport }))
            if (has('bounds') && viewport !== PRIMARY_VIEWPORT) meshesInView(viewSolids, snapshot.camera).forEach(path => inView.add(path))
          }
        }
      } finally {
        snapshot.dispose()
      }
    }
    if (has('bounds')) {
      // Judge whole assemblies: the path prefix one level below the top-level world group.
      const assemblyOf = (path: string) => { const parts = path.split('/'); return parts.slice(0, Math.min(parts.length, 2)).join('/') }
      const assemblies = new Map<string, { total: number; seen: number }>()
      for (const path of primarySolidPaths) {
        const key = assemblyOf(path)
        const entryStats = assemblies.get(key) ?? { total: 0, seen: 0 }
        entryStats.total++
        if (inView.has(path)) entryStats.seen++
        assemblies.set(key, entryStats)
      }
      for (const [assembly, counts] of assemblies) {
        if (counts.seen > 0) continue
        issues.push(makeIssue('object-outside-view', entry.id,
          `${assembly}: all ${counts.total} visible solid mesh(es) of this assembly lie outside the camera frustum in every audited viewport at checkpoint ${checkpoint}`,
          { checkpoint, object: assembly, metrics: { meshes: counts.total } }))
      }
    }
  }

  if (has('lifecycle')) {
    const stats: LifecycleStats = { resourcesTracked: 0, sharedAcrossMounts: 0, listenersRemaining: 0, timersTracked: 0 }
    for (const checkpoint of [...new Set([0, steps])]) {
      try {
        issues.push(...await auditLifecycle(entry.id, checkpoint, stats))
        result.harness.mounts += 2
      } catch (error) {
        result.harness.mounts += 2
        result.harness.failedMounts++
        const code = error instanceof SceneMountError ? error.code : 'harness-mount-failed'
        issues.push(makeIssue(code, entry.id, `lifecycle: ${error instanceof Error ? error.message : String(error)}`, { checkpoint, viewport: PRIMARY_VIEWPORT.name }))
      }
    }
    result.coverage.lifecycleResources = stats.resourcesTracked
    result.coverage.lifecycleShared = stats.sharedAcrossMounts
  }

  if (has('support')) { result.coverage.supportMeshes = supportStats.meshes; result.coverage.supportClusters = supportStats.clusters }
  if (has('dependency')) result.coverage.dependenciesJudged = dependencySamples.length
  if (has('coplanar')) result.coverage.coplanarCandidates = coplanarSamples.length
  if (has('occlusion')) result.coverage.occlusionRays = occlusionStats.cuesTested
  if (solidChecks) result.coverage.roles = roles
  if (has('interpenetration')) { result.coverage.interpenetrationPairs = interStats.pairsTested; result.coverage.interpenetrationSkippedOpen = interStats.skippedOpen }
  result.coverage.batch3Snapshots = batch3Snapshots
  if (coplanarSamples.length || dependencySamples.length || interSamples.length || scaleSamples.length) {
    result.samples = {
      ...(coplanarSamples.length ? { coplanar: coplanarSamples } : {}),
      ...(dependencySamples.length ? { dependency: dependencySamples } : {}),
      ...(interSamples.length ? { interpenetration: interSamples } : {}),
      ...(scaleSamples.length ? { scale: scaleSamples } : {}),
    }
  }

  result.issues = foldAcrossCheckpoints(sortIssues(dedupeIssues(issues)))
  result.matchedExceptions = applyExceptions(result.issues, options.exceptions)
  Object.assign(result, countIssues(result.issues))
  result.status = result.errors > 0 ? 'fail' : 'pass'
  result.harness.durationMs = Date.now() - started
  return result
}

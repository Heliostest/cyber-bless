/**
 * G4 — dependency detachment. The only machine-readable "this object belongs
 * on that one" relation in Cyber Bless is a drag cue whose `destination` is an
 * Object3D (pose-placement, placement-hit and similar helpers use it for the
 * actual next support). At checkpoint k the runner records
 * (cue object → destination object) for every enabled drag cue; at the next
 * restored checkpoint k+1 the moved object must rest on, or be within
 * `DEPENDENCY_MAX_GAP_M` of, its destination.
 *
 * Function destinations (screen points) and empty slot markers are not
 * judged: calibration showed markers are mostly gesture-direction targets
 * (e.g. omikuji's tilt target), not supports. When the cue sits on a handle
 * (a lid knob), the moved assembly is the handle's parent group, so the parent
 * subtree is measured too and the closer result counts. Objects missing or
 * hidden at k+1 (consumed, merged, swapped) are reported as unresolved info.
 */
import * as THREE from 'three'
import type { InteractionCue } from '@wbr/scene-runtime/interaction-cues'
import { isEffectivelyVisible, objectPath, readAuditExemption } from '../conventions'
import { minMeshClearance, meshBoundsGap } from '../geometry-kernel'
import { makeIssue, type SceneAuditIssue } from '../report'
import { collectEnabledCues } from './cue-framing'
import { isInSubtree, round, type SolidMesh } from './solid-meshes'

/** A placed object farther than 2 cm from its declared destination is detached. */
export const DEPENDENCY_MAX_GAP_M = 0.02
const SEARCH_M = 0.5

export type Dependency = { source: string; destination: string; label: string; fromCheckpoint: number; sourcePosition?: [number, number, number] }

export type DependencySample = Omit<Dependency, 'sourcePosition'> & { checkpoint: number; gapCm: number | null; mode: 'mesh' | 'parent-assembly' | 'marker-skipped' | 'not-moved' | 'unresolved' | 'nested' }

/** A source that moved less than this between k and k+1 was not relocated (a tool that returned). */
export const DEPENDENCY_MOVED_M = 0.01

export function collectDependencies(scene: THREE.Object3D, checkpoint: number): Dependency[] {
  const deps: Dependency[] = []
  for (const { object, cue } of collectEnabledCues(scene)) {
    const destination = (cue as InteractionCue).destination
    if (cue.kind !== 'drag' || !destination || typeof destination === 'function') continue
    const source = objectPath(object), target = objectPath(destination)
    if (source === target) continue
    deps.push({ source, destination: target, label: cue.label ?? '', fromCheckpoint: checkpoint, sourcePosition: object.getWorldPosition(new THREE.Vector3()).toArray() as [number, number, number] })
  }
  return deps
}

function indexByPath(scene: THREE.Object3D) {
  const map = new Map<string, THREE.Object3D>()
  scene.traverse(object => { const path = objectPath(object); if (!map.has(path)) map.set(path, object) })
  return map
}

export function auditDependencies(
  scene: THREE.Object3D,
  solids: readonly SolidMesh[],
  deps: readonly Dependency[],
  context: { sceneId: string; checkpoint: number },
  samples?: DependencySample[],
): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  if (!deps.length) return issues
  const byPath = indexByPath(scene)
  for (const dep of deps) {
    const { sourcePosition, ...plain } = dep
    const record = (gapCm: number | null, mode: DependencySample['mode']) => samples?.push({ ...plain, checkpoint: context.checkpoint, gapCm, mode })
    const label = `${dep.source} → ${dep.destination} (cue "${dep.label}" from checkpoint ${dep.fromCheckpoint})`
    const source = byPath.get(dep.source), destination = byPath.get(dep.destination)
    const base = { checkpoint: context.checkpoint, object: dep.source }
    if (!source || !destination || !isEffectivelyVisible(source)) {
      issues.push(makeIssue('dependency-unresolved', context.sceneId,
        `${label}: ${!source ? 'source object no longer exists' : !destination ? 'destination object no longer exists' : 'source object is hidden'} at checkpoint ${context.checkpoint}`, base))
      record(null, 'unresolved')
      continue
    }
    if (isInSubtree(source, destination) || isInSubtree(destination, source)) {
      record(0, 'nested')
      continue
    }
    // Tool cues (grip, scoop, cloth) act on the destination and return to rest: not a placement.
    if (sourcePosition && source.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(...sourcePosition)) < DEPENDENCY_MOVED_M) {
      record(null, 'not-moved')
      continue
    }
    const sourceMeshes = solids.filter(solid => isInSubtree(solid.mesh, source))
    const destinationMeshes = solids.filter(solid => isInSubtree(solid.mesh, destination))
    if (!destinationMeshes.length) {
      record(null, 'marker-skipped')
      continue
    }
    const clearance = (root: THREE.Object3D) => {
      let best = Infinity
      for (const a of solids) {
        if (!isInSubtree(a.mesh, root) || isInSubtree(a.mesh, destination)) continue
        for (const b of destinationMeshes) {
          if (meshBoundsGap(a.kernel, b.kernel) > Math.min(best, SEARCH_M)) continue
          best = Math.min(best, minMeshClearance(a.kernel, b.kernel, Math.min(best, SEARCH_M)))
        }
      }
      return best
    }
    let gap = clearance(source)
    let mode: DependencySample['mode'] = 'mesh'
    // Handle cues (knob, grip) move their parent assembly: climb up to two levels,
    // never into a top-level world group, and keep the closer result.
    for (let level = 0, parent = source.parent; level < 2 && gap > DEPENDENCY_MAX_GAP_M && parent && parent.parent && parent.parent !== scene && !isInSubtree(destination, parent); level++, parent = parent.parent) {
      const parentGap = clearance(parent)
      if (parentGap < gap) { gap = parentGap; mode = 'parent-assembly' }
    }
    if (!sourceMeshes.length && !Number.isFinite(gap)) {
      record(null, 'unresolved')
      issues.push(makeIssue('dependency-unresolved', context.sceneId, `${label}: source has no solid mesh at checkpoint ${context.checkpoint}`, base))
      continue
    }
    record(Number.isFinite(gap) ? round(gap * 100) : null, mode)
    if (gap <= DEPENDENCY_MAX_GAP_M) continue
    const issue = makeIssue('dependency-detached', context.sceneId,
      `${label}: after the step the object is ${Number.isFinite(gap) ? `${(gap * 100).toFixed(1)} cm` : `> ${SEARCH_M * 100} cm`} from its destination (surface to surface${mode === 'parent-assembly' ? ', measured on the parent assembly' : ''})`,
      { ...base, metrics: { gapCm: Number.isFinite(gap) ? round(gap * 100) : -1, destination: dep.destination, mode, fromCheckpoint: dep.fromCheckpoint } })
    const reason = readAuditExemption(source, 'dependency-detached')
    if (reason) issue.exemptedBy = `userData.audit: ${reason}`
    issues.push(issue)
  }
  return issues
}

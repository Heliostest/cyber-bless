/**
 * G6 — outside the stage, and G8 — scale sanity. Both judge solid meshes
 * (see solid-meshes.ts) of one snapshot.
 *
 * G6 `object-below-ground`: a solid mesh lies entirely below the environment
 * surface (river scenes: below the riverbed) by more than 5 cm — it can never
 * be seen through the shared ground. `object-outside-view` is decided by the
 * runner across the three viewports: a solid mesh whose bounds intersect no
 * viewport's camera frustum at that checkpoint.
 *
 * G8: the whole solid content of a snapshot must fit a ritual-object stage
 * (diagonal ≤ 60 m), and each cue object (the thing the player handles) must
 * measure between 1 cm and 4 m. Props are modelled at roughly 2–3× real size,
 * so these bounds only catch unit errors and runaway scales.
 */
import * as THREE from 'three'
import { readAuditExemption } from '../conventions'
import { makeIssue, type SceneAuditIssue } from '../report'
import { collectEnabledCues } from './cue-framing'
import { isInSubtree, round, type SolidMesh } from './solid-meshes'

export const BELOW_GROUND_M = 0.05
export const SCENE_MAX_DIAGONAL_M = 60
export const CUE_OBJECT_MIN_M = 0.01
export const CUE_OBJECT_MAX_M = 4

export function auditBelowGround(solids: readonly SolidMesh[], context: { sceneId: string; checkpoint: number; lowestGround: number }): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  for (const solid of solids) {
    const top = solid.kernel.boundsMax[1]
    if (top >= context.lowestGround - BELOW_GROUND_M) continue
    const issue = makeIssue('object-below-ground', context.sceneId,
      `${solid.path}: entirely ${((context.lowestGround - top) * 100).toFixed(1)} cm below the ground (top y=${top.toFixed(3)}, ground y=${context.lowestGround.toFixed(3)})`,
      { checkpoint: context.checkpoint, object: solid.path, metrics: { depthCm: round((context.lowestGround - top) * 100), topY: round(top, 4) } })
    const reason = readAuditExemption(solid.mesh, 'object-below-ground')
    if (reason) issue.exemptedBy = `userData.audit: ${reason}`
    issues.push(issue)
  }
  return issues
}

/** Paths of solid meshes whose bounds intersect this camera's frustum. */
export function meshesInView(solids: readonly SolidMesh[], camera: THREE.Camera): Set<string> {
  camera.updateMatrixWorld(true)
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  const inside = new Set<string>()
  const box = new THREE.Box3()
  for (const solid of solids) {
    box.min.set(...solid.kernel.boundsMin); box.max.set(...solid.kernel.boundsMax)
    if (frustum.intersectsBox(box)) inside.add(solid.path)
  }
  return inside
}

export type ScaleSample = { checkpoint: number; object: string; maxDimCm: number }

export function auditScale(scene: THREE.Object3D, solids: readonly SolidMesh[], context: { sceneId: string; checkpoint: number }, samples?: ScaleSample[]): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  if (solids.length) {
    const min = [0, 1, 2].map(a => Math.min(...solids.map(s => s.kernel.boundsMin[a]!)))
    const max = [0, 1, 2].map(a => Math.max(...solids.map(s => s.kernel.boundsMax[a]!)))
    const diagonal = Math.hypot(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!)
    if (diagonal > SCENE_MAX_DIAGONAL_M) {
      issues.push(makeIssue('scene-scale-extreme', context.sceneId,
        `solid content spans ${diagonal.toFixed(1)} m (> ${SCENE_MAX_DIAGONAL_M} m); check units or a runaway object`,
        { checkpoint: context.checkpoint, metrics: { diagonalM: round(diagonal, 1) } }))
    }
  }
  const seen = new Set<THREE.Object3D>()
  for (const { object } of collectEnabledCues(scene)) {
    if (seen.has(object)) continue
    seen.add(object)
    // A cue on an empty handle measures the assembly it belongs to.
    let root: THREE.Object3D = object
    let own = solids.filter(s => isInSubtree(s.mesh, root))
    // Never climb into a top-level world group (it holds the whole stage, e.g. a river).
    if (!own.length && object.parent && object.parent.parent && object.parent.parent !== scene) { root = object.parent; own = solids.filter(s => isInSubtree(s.mesh, root)) }
    if (!own.length) continue
    const size = [0, 1, 2].map(a => Math.max(...own.map(s => s.kernel.boundsMax[a]!)) - Math.min(...own.map(s => s.kernel.boundsMin[a]!)))
    const maxDim = Math.max(...size)
    const path = own.length === 1 ? own[0]!.path : (root.name || root.type)
    samples?.push({ checkpoint: context.checkpoint, object: path, maxDimCm: round(maxDim * 100, 1) })
    const code = maxDim < CUE_OBJECT_MIN_M ? 'cue-object-scale-tiny' : maxDim > CUE_OBJECT_MAX_M ? 'cue-object-scale-huge' : undefined
    if (!code) continue
    const issue = makeIssue(code, context.sceneId,
      `${path}: the object a cue asks the player to handle measures ${(maxDim * 100).toFixed(1)} cm (expected ${CUE_OBJECT_MIN_M * 100} cm – ${CUE_OBJECT_MAX_M} m)`,
      { checkpoint: context.checkpoint, object: path, metrics: { maxDimCm: round(maxDim * 100, 1), sizeCm: size.map(v => round(v * 100, 1)).join('×') } })
    const reason = readAuditExemption(object, code)
    if (reason) issue.exemptedBy = `userData.audit: ${reason}`
    issues.push(issue)
  }
  return issues
}

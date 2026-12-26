/**
 * F3 — cue anchor occlusion. For every enabled, visible, on-screen cue (F1
 * already handles off-screen ones) a ray is cast from the camera to the cue
 * anchor. The first opaque, visible, non-effect mesh hit before the anchor
 * must belong to the cue object's own subtree; otherwise the marker points at
 * something the player cannot touch directly.
 *
 * A hit on another part of the cue object's assembly (up to two levels above
 * it, never a top-level world group; e.g. the lid body in front of the lid
 * knob, or a ribbon strip in front of its joint) is reported at info level,
 * because many scenes pick the whole assembly; a hit on an unrelated object is
 * a warning.
 */
import * as THREE from 'three'
import { isEffectivelyVisible, objectPath, readAuditExemption } from '../conventions'
import { meshBoundsGap, minMeshClearance, prepareKernelMesh } from '../geometry-kernel'
import { makeIssue, type SceneAuditIssue, type SceneAuditViewportName } from '../report'
import { inferRole } from '../roles'
import { collectEnabledCues } from './cue-framing'
import { isInSubtree, round } from './solid-meshes'

/** Ignore hits within 2 mm in front of the anchor (anchors usually sit on the surface). */
export const OCCLUSION_EPSILON_M = 0.002
/** A blocker within 1 cm of the cue object's own meshes is part of the same physical assembly. */
export const OCCLUSION_ATTACHED_M = 0.01

function touches(blocker: THREE.Mesh, cueObject: THREE.Object3D): boolean {
  const own: THREE.Mesh[] = []
  cueObject.traverse(child => { const mesh = child as THREE.Mesh; if (mesh.isMesh && isEffectivelyVisible(mesh)) own.push(mesh) })
  // A cue on an empty handle (joint, anchor group) uses its parent's meshes.
  if (!own.length) cueObject.parent?.traverse(child => { const mesh = child as THREE.Mesh; if (mesh.isMesh && mesh !== blocker && isEffectivelyVisible(mesh)) own.push(mesh) })
  if (!own.length || !blocker.geometry) return false
  const kb = prepareKernelMesh(blocker)
  return own.some(mesh => {
    const ka = prepareKernelMesh(mesh)
    return meshBoundsGap(ka, kb) <= OCCLUSION_ATTACHED_M && minMeshClearance(ka, kb, OCCLUSION_ATTACHED_M) <= OCCLUSION_ATTACHED_M
  })
}

export type OcclusionStats = { cuesTested: number; occluded: number; ownAssembly: number }

export function auditCueOcclusion(
  scene: THREE.Object3D,
  camera: THREE.Camera,
  context: { sceneId: string; checkpoint: number; viewport: SceneAuditViewportName },
  stats?: OcclusionStats,
): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  const origin = camera.getWorldPosition(new THREE.Vector3())
  const raycaster = new THREE.Raycaster()
  raycaster.layers.mask = camera.layers.mask
  // Sprites (labels, glows) need the camera to raycast.
  raycaster.camera = camera
  for (const { object, cue, index } of collectEnabledCues(scene)) {
    if (!isEffectivelyVisible(object)) continue
    const anchor = new THREE.Vector3(...(cue.anchor ?? [0, 0, 0])).applyMatrix4(object.matrixWorld)
    const ndc = anchor.clone().project(camera)
    if (![ndc.x, ndc.y, ndc.z].every(Number.isFinite) || Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1 || Math.abs(ndc.z) > 1) continue
    const distance = anchor.distanceTo(origin)
    if (distance < 1e-6) continue
    stats && stats.cuesTested++
    raycaster.set(origin, anchor.clone().sub(origin).normalize())
    raycaster.far = Math.max(0, distance - OCCLUSION_EPSILON_M)
    const hits = raycaster.intersectObject(scene, true)
    const blocker = hits.find(hit => {
      const mesh = hit.object as THREE.Mesh
      return mesh.isMesh && isEffectivelyVisible(mesh) && inferRole(mesh).role !== 'effect'
    })
    if (!blocker || isInSubtree(blocker.object, object) || isInSubtree(object, blocker.object)) continue
    const path = objectPath(object), blockerPath = objectPath(blocker.object)
    // Own assembly: up to two levels above the cue object (never a top-level
    // world group), or any blocker that physically touches the cue object
    // (painted relief on a plaque, a lantern shell around its light).
    let ownAssembly = false
    for (let level = 0, cur = object.parent; level < 2 && cur && cur.parent && cur.parent !== scene; level++, cur = cur.parent) {
      if (isInSubtree(blocker.object, cur)) { ownAssembly = true; break }
    }
    if (!ownAssembly) ownAssembly = touches(blocker.object as THREE.Mesh, object)
    const code = ownAssembly ? 'cue-anchor-occluded-own-assembly' : 'cue-anchor-occluded'
    if (stats) { if (ownAssembly) stats.ownAssembly++; else stats.occluded++ }
    const issue = makeIssue(code, context.sceneId,
      `${path} cue#${index} (${cue.kind}${cue.label ? ` "${cue.label}"` : ''}): anchor is hidden behind ${blockerPath}, ${((distance - blocker.distance) * 100).toFixed(1)} cm in front of it`,
      { checkpoint: context.checkpoint, viewport: context.viewport, object: path, metrics: { blocker: blockerPath, depthCm: round((distance - blocker.distance) * 100) } })
    const reason = readAuditExemption(object, code)
    if (reason) issue.exemptedBy = `userData.audit: ${reason}`
    issues.push(issue)
  }
  return issues
}

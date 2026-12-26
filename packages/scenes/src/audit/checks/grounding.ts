/**
 * G2 — scene grounding. Ports the rule of
 * packages/scenes/src/ritual-stands-grounding.test.ts into the audit without
 * changing that test or any scene: the lowest visible support candidate of the
 * whole snapshot must lie within 1 cm of `getEnvironmentSurfaceY(id)`, and a
 * scene whose environment floor is deeper than 2.5 cm (except rivers) must
 * not still hover at the legacy y = 0.
 *
 * The test sweeps only App-visible scenes at checkpoints 0 and N with a small
 * whitelist; the audit runs every checkpoint of every scene, and the same
 * whitelist lives in exceptions.json with the test's geometric reasons.
 */
import * as THREE from 'three'
import { isEffectivelyVisible, objectPath } from '../conventions'
import { makeIssue, type SceneAuditIssue } from '../report'
import { round } from './solid-meshes'

export const GROUNDING_MAX_GAP_M = 0.01

/** Same candidate filter as ritual-stands-grounding.test.ts `isGroundedSupportCandidate`. */
export function isGroundingCandidate(mesh: THREE.Mesh): boolean {
  if (!isEffectivelyVisible(mesh)) return false
  for (let cur: THREE.Object3D | null = mesh; cur; cur = cur.parent) if (cur.userData?.effect === true) return false
  if (mesh.name === 'stylized-water-surface' || mesh.name === 'stylized-water-caustic-bed') return false
  const pos = mesh.geometry?.getAttribute('position')
  if (!pos || pos.count === 0) return false
  const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).filter(Boolean) as THREE.Material[]
  if (!materials.length) return false
  if (materials.every(m => (m as THREE.ShadowMaterial).isShadowMaterial)) return false
  if (materials.every(m => m.visible === false)) return false
  if (materials.every(m => m.transparent && m.opacity <= 0.05)) return false
  if (materials.every(m => ((m as THREE.ShaderMaterial).isShaderMaterial || (m as THREE.RawShaderMaterial).isRawShaderMaterial) && m.transparent && m.depthWrite === false)) return false
  if (materials.every(m => m.userData?.waterRendering === true)) return false
  if (materials.every(m => (m as THREE.MeshBasicMaterial).isMeshBasicMaterial && m.transparent && m.depthWrite === false)) return false
  return true
}

function ownWorldMinY(mesh: THREE.Mesh): number {
  const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
  const v = new THREE.Vector3()
  let min = Infinity
  const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : undefined
  if (instanced) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    const box = new THREE.Box3(), m = new THREE.Matrix4(), w = new THREE.Matrix4()
    for (let i = 0; i < instanced.count; i++) {
      instanced.getMatrixAt(i, m)
      w.multiplyMatrices(mesh.matrixWorld, m)
      min = Math.min(min, box.copy(mesh.geometry.boundingBox!).applyMatrix4(w).min.y)
    }
    return min
  }
  for (let i = 0; i < pos.count; i++) min = Math.min(min, v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).y)
  return min
}

export type GroundingContext = { sceneId: string; checkpoint: number; surfaceY: number; floor: number; kind: string }

export function auditGrounding(scene: THREE.Object3D, context: GroundingContext): SceneAuditIssue[] {
  let minY = Infinity, lowest = '', count = 0
  scene.traverse(object => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || !isGroundingCandidate(mesh)) return
    const y = ownWorldMinY(mesh)
    if (!Number.isFinite(y)) return
    count++
    if (y < minY) { minY = y; lowest = objectPath(mesh) }
  })
  const base = { checkpoint: context.checkpoint }
  if (!count) return [makeIssue('scene-not-grounded', context.sceneId, `checkpoint ${context.checkpoint}: no visible support candidate at all`, base)]
  const issues: SceneAuditIssue[] = []
  const gap = minY - context.surfaceY
  if (gap > GROUNDING_MAX_GAP_M) {
    issues.push(makeIssue('scene-not-grounded', context.sceneId,
      `checkpoint ${context.checkpoint}: lowest support (${lowest}) is ${(gap * 100).toFixed(2)} cm above the ${context.kind} surface y=${context.surfaceY.toFixed(4)}`,
      { ...base, object: lowest, metrics: { gapCm: round(gap * 100), minY: round(minY, 4), surfaceY: round(context.surfaceY, 4) } }))
  }
  if (context.floor < -0.025 && context.kind !== 'river' && minY >= -0.005) {
    issues.push(makeIssue('scene-legacy-floor', context.sceneId,
      `checkpoint ${context.checkpoint}: still rests near legacy y=0 (minY=${minY.toFixed(4)}) although the environment floor is ${context.floor}`,
      { ...base, object: lowest, metrics: { minY: round(minY, 4), floor: context.floor } }))
  }
  return issues
}

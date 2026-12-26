/**
 * G7 — duplicate meshes. Two visible meshes that draw the same geometry data
 * with the same materials at the same world transform render twice for no
 * visible gain and z-fight with themselves. Typical causes are a restore path
 * that adds an object a second time, or a model builder called twice.
 *
 * Same geometry means the same BufferGeometry object, or identical position
 * (and index) arrays; same transform means world matrices equal within 1e-6.
 */
import * as THREE from 'three'
import { isEffectivelyVisible, objectPath, readAuditExemption } from '../conventions'
import { makeIssue, type SceneAuditIssue } from '../report'

const MATRIX_EPS = 1e-6

function materialKey(mesh: THREE.Mesh): string {
  const m = mesh.material as THREE.Material | THREE.Material[]
  return (Array.isArray(m) ? m : [m]).map(x => x?.uuid ?? 'none').join(',')
}

function geometryFingerprint(geometry: THREE.BufferGeometry): string {
  const pos = geometry.getAttribute('position')
  if (!pos) return 'empty'
  const n = pos.count
  const pick = [0, Math.floor(n / 3), Math.floor((2 * n) / 3), n - 1].filter(i => i >= 0)
  const sample = pick.map(i => [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => v.toFixed(5)).join(':')).join('|')
  return `${n}/${geometry.index?.count ?? -1}/${sample}`
}

function sameArrays(a: THREE.BufferGeometry, b: THREE.BufferGeometry): boolean {
  if (a === b) return true
  const pa = a.getAttribute('position'), pb = b.getAttribute('position')
  if (!pa || !pb || pa.count !== pb.count) return false
  for (let i = 0; i < pa.count; i++) {
    if (pa.getX(i) !== pb.getX(i) || pa.getY(i) !== pb.getY(i) || pa.getZ(i) !== pb.getZ(i)) return false
  }
  const ia = a.index, ib = b.index
  if (Boolean(ia) !== Boolean(ib)) return false
  if (ia && ib) {
    if (ia.count !== ib.count) return false
    for (let i = 0; i < ia.count; i++) if (ia.getX(i) !== ib.getX(i)) return false
  }
  return true
}

function sameMatrix(a: THREE.Matrix4, b: THREE.Matrix4): boolean {
  return a.elements.every((v, i) => Math.abs(v - b.elements[i]!) <= MATRIX_EPS)
}

export function auditDuplicates(scene: THREE.Object3D, context: { sceneId: string; checkpoint: number }): SceneAuditIssue[] {
  const buckets = new Map<string, THREE.Mesh[]>()
  scene.traverse(object => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh || !isEffectivelyVisible(mesh) || !mesh.geometry) return
    const t = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld)
    const key = `${materialKey(mesh)}#${geometryFingerprint(mesh.geometry)}#${t.toArray().map(v => v.toFixed(4)).join(',')}`
    buckets.set(key, [...(buckets.get(key) ?? []), mesh])
  })
  const issues: SceneAuditIssue[] = []
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue
    const used = new Set<THREE.Mesh>()
    for (let i = 0; i < meshes.length; i++) {
      const a = meshes[i]!
      if (used.has(a)) continue
      const twins = meshes.slice(i + 1).filter(b => !used.has(b) && sameMatrix(a.matrixWorld, b.matrixWorld) && sameArrays(a.geometry, b.geometry))
      if (!twins.length) continue
      twins.forEach(b => used.add(b))
      const path = objectPath(a)
      const issue = makeIssue('duplicate-mesh', context.sceneId,
        `${path}: drawn ${twins.length + 1} times with identical geometry, materials and world transform (${twins.map(objectPath).slice(0, 3).join(', ')})`,
        { checkpoint: context.checkpoint, object: path, metrics: { copies: twins.length + 1, other: objectPath(twins[0]!) } })
      const reason = readAuditExemption(a, 'duplicate-mesh')
      if (reason) issue.exemptedBy = `userData.audit: ${reason}`
      issues.push(issue)
    }
  }
  return issues
}

/**
 * Shared input for the solid-geometry checks (G3/G4/G5): visible meshes whose
 * inferred role is not 'effect', prepared once per snapshot as world-space
 * triangle BVHs.
 */
import type * as THREE from 'three'
import { isEffectivelyVisible, objectPath } from '../conventions'
import { prepareKernelMesh, type KernelMesh } from '../geometry-kernel'
import { countRole, inferRole, type InferredRole, type RoleCounts } from '../roles'

export type SolidMesh = { mesh: THREE.Mesh; path: string; role: InferredRole; kernel: KernelMesh }

export function collectSolidMeshes(root: THREE.Object3D, roleCounts?: RoleCounts): SolidMesh[] {
  const solids: SolidMesh[] = []
  root.traverse(object => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || !isEffectivelyVisible(mesh) || !mesh.geometry?.getAttribute('position')) return
    if (!mesh.matrixWorld.elements.every(Number.isFinite)) return // G1 reports it
    const role = inferRole(mesh)
    if (roleCounts) countRole(roleCounts, role)
    if (role.role === 'effect') return
    const kernel = prepareKernelMesh(mesh)
    if (!kernel.triCount) return
    solids.push({ mesh, path: objectPath(mesh), role, kernel })
  })
  return solids
}

/** Deepest common ancestor of the given objects (excluding the scene root when possible). */
export function commonAncestor(objects: readonly THREE.Object3D[]): THREE.Object3D | undefined {
  if (!objects.length) return undefined
  const chain = (object: THREE.Object3D) => {
    const list: THREE.Object3D[] = []
    for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) list.unshift(cur)
    return list
  }
  let prefix = chain(objects[0]!)
  for (const object of objects.slice(1)) {
    const other = chain(object)
    let i = 0
    while (i < prefix.length && i < other.length && prefix[i] === other[i]) i++
    prefix = prefix.slice(0, i)
  }
  return prefix.at(-1)
}

export function isInSubtree(object: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) if (cur === root) return true
  return false
}

export const round = (value: number, digits = 2) => Number(value.toFixed(digits))

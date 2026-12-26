/**
 * G1 — degenerate geometry. Checks visible meshes, lines and points of one
 * snapshot for data that no correct scene produces: non-finite vertices,
 * attributes or transforms, indices past the vertex count, attribute counts
 * that disagree with the position count, missing materials and coordinates
 * beyond 10 km. Empty or zero-area meshes are reported at lower severity
 * because scenes sometimes park objects at scale 0 between steps.
 *
 * Skinning and morph targets are not applied; vertices are judged in bind
 * pose. Hidden objects (any ancestor `visible = false`) are skipped.
 */
import * as THREE from 'three'
import { isEffectivelyVisible, objectPath, readAuditExemption } from '../conventions'
import { makeIssue, type SceneAuditCode, type SceneAuditIssue } from '../report'

export const EXTREME_COORDINATE_M = 10_000
const ZERO_AREA_M2 = 1e-12

type Drawable = THREE.Mesh | THREE.Line | THREE.Points

function isDrawable(object: THREE.Object3D): object is Drawable {
  const flags = object as Partial<Record<'isMesh' | 'isLine' | 'isPoints', boolean>>
  return Boolean(flags.isMesh || flags.isLine || flags.isPoints)
}

function finiteMatrix(matrix: THREE.Matrix4): boolean {
  return matrix.elements.every(Number.isFinite)
}

function firstNonFinite(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): { index: number; bad: number } | undefined {
  let bad = 0, index = -1
  for (let i = 0; i < attribute.count; i++) {
    for (let c = 0; c < attribute.itemSize; c++) {
      if (!Number.isFinite(attribute.getComponent(i, c))) {
        bad++
        if (index < 0) index = i
        break
      }
    }
  }
  return bad ? { index, bad } : undefined
}

export type GeometryIntegrityContext = { sceneId: string; checkpoint: number }

/** Number of drawables G1 judges in this snapshot (for report coverage). */
export function countVisibleDrawables(scene: THREE.Object3D): number {
  let count = 0
  scene.traverse(object => { if (isDrawable(object) && isEffectivelyVisible(object)) count++ })
  return count
}

export function auditGeometryIntegrity(scene: THREE.Object3D, context: GeometryIntegrityContext): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  const vertex = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const instanceMatrix = new THREE.Matrix4(), worldMatrix = new THREE.Matrix4()

  scene.traverse(object => {
    if (!isDrawable(object) || !isEffectivelyVisible(object)) return
    const path = objectPath(object)
    const push = (code: SceneAuditCode, message: string, metrics?: SceneAuditIssue['metrics']) => {
      const issue = makeIssue(code, context.sceneId, `${path}: ${message}`, { checkpoint: context.checkpoint, object: path, ...(metrics ? { metrics } : {}) })
      const reason = readAuditExemption(object, code)
      if (reason) issue.exemptedBy = `userData.audit: ${reason}`
      issues.push(issue)
    }

    if (!finiteMatrix(object.matrixWorld)) {
      push('geometry-nonfinite-transform', 'world matrix contains NaN or Infinity')
      return
    }

    // Materials: a visible drawable needs a material for every group it draws.
    const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined | null
    const materials = Array.isArray(material) ? material : [material]
    const geometry = object.geometry as THREE.BufferGeometry | undefined
    if (!material || materials.some(entry => !entry)) push('material-missing', 'has no material (or an empty slot in its material array)')
    else if (Array.isArray(material) && geometry) {
      for (const group of geometry.groups) {
        const index = group.materialIndex ?? 0
        if (!material[index]) {
          push('material-missing', `geometry group starting at ${group.start} uses material index ${index}, but only ${material.length} materials exist`, { materialIndex: index, materials: material.length })
          break
        }
      }
    }

    const position = geometry?.getAttribute('position') as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined
    const index = geometry?.getIndex()
    const drawCount = geometry ? Math.min(geometry.drawRange.count, index ? index.count : position?.count ?? 0) : 0
    if (!geometry || !position || position.count === 0 || drawCount === 0) {
      push('geometry-empty', 'is visible but has no drawable vertices', { vertices: position?.count ?? 0, drawCount })
      return
    }

    const nonFinitePosition = firstNonFinite(position)
    if (nonFinitePosition) {
      push('geometry-nonfinite-position', `${nonFinitePosition.bad}/${position.count} vertices have NaN or Infinity (first at ${nonFinitePosition.index})`, { badVertices: nonFinitePosition.bad, vertices: position.count, firstIndex: nonFinitePosition.index })
    }

    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      if (name === 'position') continue
      const attr = attribute as THREE.BufferAttribute | THREE.InterleavedBufferAttribute
      if ((attr as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) continue
      if (attr.count !== position.count) {
        push('geometry-attribute-count-mismatch', `attribute "${name}" has ${attr.count} items for ${position.count} vertices`, { attribute: name, count: attr.count, vertices: position.count })
      }
      const bad = firstNonFinite(attr)
      if (bad) push('geometry-nonfinite-attribute', `attribute "${name}" has ${bad.bad} non-finite items (first at ${bad.index})`, { attribute: name, badItems: bad.bad })
    }

    let indexBroken = false
    if (index) {
      let max = -1
      for (let i = 0; i < index.count; i++) max = Math.max(max, index.getX(i))
      if (max >= position.count) {
        indexBroken = true
        push('geometry-index-out-of-range', `index refers to vertex ${max}, but only ${position.count} vertices exist`, { maxIndex: max, vertices: position.count })
      }
    }

    if (nonFinitePosition) return

    // World-space extent (per instance for InstancedMesh) and, for plain
    // meshes, the total triangle area.
    const instanced = (object as THREE.InstancedMesh).isInstancedMesh ? (object as THREE.InstancedMesh) : undefined
    const matrices: THREE.Matrix4[] = []
    if (instanced) {
      for (let i = 0; i < instanced.count; i++) {
        instanced.getMatrixAt(i, instanceMatrix)
        if (!finiteMatrix(instanceMatrix)) {
          push('geometry-nonfinite-transform', `instance ${i} matrix contains NaN or Infinity`, { instance: i })
          return
        }
        matrices.push(worldMatrix.multiplyMatrices(object.matrixWorld, instanceMatrix).clone())
      }
    } else matrices.push(object.matrixWorld)

    let extreme = 0
    for (const matrix of matrices) {
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i).applyMatrix4(matrix)
        extreme = Math.max(extreme, Math.abs(vertex.x), Math.abs(vertex.y), Math.abs(vertex.z))
      }
    }
    if (!Number.isFinite(extreme)) push('geometry-nonfinite-transform', 'world-space vertices become non-finite after the transform')
    else if (extreme > EXTREME_COORDINATE_M) push('geometry-extreme-coordinates', `reaches ${extreme.toExponential(2)} m from the origin`, { maxAbsCoordinateM: Number(extreme.toPrecision(4)) })

    if (instanced || indexBroken || !(object as THREE.Mesh).isMesh) return
    let area = 0
    const triangles = Math.floor((index ? index.count : position.count) / 3)
    for (let t = 0; t < triangles && area <= ZERO_AREA_M2; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3, i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1, i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2
      if (i0 >= position.count || i1 >= position.count || i2 >= position.count) continue
      a.fromBufferAttribute(position, i0).applyMatrix4(object.matrixWorld)
      b.fromBufferAttribute(position, i1).applyMatrix4(object.matrixWorld)
      c.fromBufferAttribute(position, i2).applyMatrix4(object.matrixWorld)
      area += b.sub(a).cross(c.sub(a)).length() / 2
    }
    if (triangles > 0 && area <= ZERO_AREA_M2) push('mesh-zero-world-area', `is visible but all ${triangles} triangles have zero world-space area (e.g. scale 0)`, { triangles })
  })
  return issues
}

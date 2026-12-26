/**
 * G5 — coplanar z-fighting. Finds triangles of two different solid meshes
 * that face the camera in the same direction, lie within `COPLANAR_CANDIDATE_GAP_M`
 * of each other's plane and overlap in that plane. Their summed overlap area
 * per mesh pair is compared with centimetre-scale thresholds.
 *
 * Exclusions: materials that do not write depth or use polygonOffset (contact
 * shadows, decals that already bias depth), transparent materials below
 * opacity 0.99, effect roles, back faces. When both meshes share one material
 * or the same flat colour without textures, a flicker is invisible, so the
 * pair is reported at info level instead.
 *
 * Depth precision: with a perspective depth buffer the resolvable step at
 * distance d is about d² / (near · 2^24). The report records the gap in
 * those steps so thresholds can be judged against the real camera.
 */
import * as THREE from 'three'
import { isEffectivelyVisible, readAuditExemption } from '../conventions'
import { boxesOverlap, coplanarTriangleOverlap, meshBoundsGap, type Vec3Tuple } from '../geometry-kernel'
import { makeIssue, type SceneAuditIssue } from '../report'
import { inferRole } from '../roles'
import { round, type SolidMesh } from './solid-meshes'

/** Collect pairs up to 1 mm apart (calibration samples). */
export const COPLANAR_CANDIDATE_GAP_M = 0.001
/** Report as z-fighting when the plane gap is at most 0.1 mm … */
export const COPLANAR_ZFIGHT_GAP_M = 0.0001
/** … and the same-facing overlap is at least 1 cm². */
export const COPLANAR_MIN_AREA_M2 = 1e-4
/** Smallest overlap worth sampling for calibration (0.25 cm²). */
const SAMPLE_MIN_AREA_M2 = 0.25e-4

export type CoplanarSample = {
  checkpoint: number
  a: string
  b: string
  areaCm2: number
  minGapMm: number
  depthSteps: number
  sameLook: boolean
  reported: boolean
  /** For reported pairs: whether any overlap point is visible from the camera. */
  visible?: boolean
}

function depthWritingMaterial(material: THREE.Material): boolean {
  const m = material as THREE.Material & { colorWrite?: boolean }
  if (m.visible === false || m.depthWrite === false || m.depthTest === false || m.colorWrite === false || m.polygonOffset) return false
  if (m.transparent && m.opacity < 0.99) return false
  return true
}

function materials(mesh: THREE.Mesh): THREE.Material[] {
  const m = mesh.material as THREE.Material | THREE.Material[]
  return (Array.isArray(m) ? m : [m]).filter(Boolean)
}

type Look = { uuid: string; color?: string; textured: boolean }
function lookOf(mesh: THREE.Mesh): Look[] {
  return materials(mesh).map(m => {
    const any = m as THREE.Material & { color?: THREE.Color; map?: unknown; vertexColors?: boolean }
    const textured = Boolean(any.map) || Boolean(any.vertexColors) || (m as THREE.ShaderMaterial).isShaderMaterial === true
    return { uuid: m.uuid, ...(any.color ? { color: any.color.getHexString() } : {}), textured }
  })
}

function sameLook(a: THREE.Mesh, b: THREE.Mesh): boolean {
  const la = lookOf(a), lb = lookOf(b)
  if (la.length !== 1 || lb.length !== 1) return false
  const [x, y] = [la[0]!, lb[0]!]
  if (x.uuid === y.uuid) return true
  return !x.textured && !y.textured && x.color !== undefined && x.color === y.color
}

export function auditCoplanar(
  solids: readonly SolidMesh[],
  camera: THREE.Camera,
  context: { sceneId: string; checkpoint: number },
  samples?: CoplanarSample[],
  scene?: THREE.Object3D,
): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  const raycaster = new THREE.Raycaster()
  raycaster.layers.mask = camera.layers.mask
  raycaster.camera = camera
  /** True when some overlap sample is seen from the camera without a third mesh in front. */
  const overlapVisible = (points: Vec3Tuple[], a: THREE.Object3D, b: THREE.Object3D, cam: THREE.Vector3) => {
    if (!scene) return true
    return points.some(point => {
      const target = new THREE.Vector3(...point)
      const distance = target.distanceTo(cam)
      raycaster.set(cam, target.clone().sub(cam).normalize())
      raycaster.far = Math.max(0, distance - 0.002)
      return !raycaster.intersectObject(scene, true).some(hit => {
        const mesh = hit.object as THREE.Mesh
        return mesh.isMesh && mesh !== a && mesh !== b && isEffectivelyVisible(mesh) && inferRole(mesh).role !== 'effect'
          && materials(mesh).every(depthWritingMaterial)
      })
    })
  }
  const eligible = solids.filter(solid => materials(solid.mesh).every(depthWritingMaterial))
  const cam = camera.getWorldPosition(new THREE.Vector3())
  const near = (camera as THREE.PerspectiveCamera).isPerspectiveCamera ? Math.max(1e-4, (camera as THREE.PerspectiveCamera).near) : 0.1
  const doubleSided = (mesh: THREE.Mesh) => materials(mesh).some(m => m.side === THREE.DoubleSide)

  for (let i = 0; i < eligible.length; i++) {
    for (let j = i + 1; j < eligible.length; j++) {
      const A = eligible[i]!, B = eligible[j]!
      const a = A.kernel, b = B.kernel
      if (meshBoundsGap(a, b) > COPLANAR_CANDIDATE_GAP_M) continue
      const dsA = doubleSided(A.mesh), dsB = doubleSided(B.mesh)
      let area = 0, minGap = Infinity, minDist = Infinity
      let sample: Vec3Tuple | undefined
      const pieces: { area: number; at: Vec3Tuple }[] = []
      const stack: [number, number][] = [[0, 0]]
      while (stack.length) {
        const [na, nb] = stack.pop()!
        if (!boxesOverlap(a.bvhBounds, na * 6, b.bvhBounds, nb * 6, COPLANAR_CANDIDATE_GAP_M)) continue
        const la = a.bvhLeft[na]!, lb = b.bvhLeft[nb]!
        if (la <= 0 && lb <= 0) {
          const sa = -la - 1, ca = a.bvhRight[na]!, sb = -lb - 1, cb = b.bvhRight[nb]!
          for (let x = 0; x < ca; x++) {
            const ta = a.bvhOrder[sa + x]!, pa = ta * 9
            const nax = a.normals[ta * 3]!, nay = a.normals[ta * 3 + 1]!, naz = a.normals[ta * 3 + 2]!
            const cxA = (a.positions[pa]! + a.positions[pa + 3]! + a.positions[pa + 6]!) / 3
            const cyA = (a.positions[pa + 1]! + a.positions[pa + 4]! + a.positions[pa + 7]!) / 3
            const czA = (a.positions[pa + 2]! + a.positions[pa + 5]! + a.positions[pa + 8]!) / 3
            const facingA = nax * (cam.x - cxA) + nay * (cam.y - cyA) + naz * (cam.z - czA)
            if (facingA <= 0 && !dsA) continue
            for (let y = 0; y < cb; y++) {
              const tb = b.bvhOrder[sb + y]!
              if (!boxesOverlap(a.triBounds, ta * 6, b.triBounds, tb * 6, COPLANAR_CANDIDATE_GAP_M)) continue
              const dot = nax * b.normals[tb * 3]! + nay * b.normals[tb * 3 + 1]! + naz * b.normals[tb * 3 + 2]!
              if (dot < 0.995 && !((dsA || dsB) && dot <= -0.995)) continue
              const pb = tb * 9
              const d = -(nax * a.positions[pa]! + nay * a.positions[pa + 1]! + naz * a.positions[pa + 2]!)
              const g0 = Math.abs(nax * b.positions[pb]! + nay * b.positions[pb + 1]! + naz * b.positions[pb + 2]! + d)
              const g1 = Math.abs(nax * b.positions[pb + 3]! + nay * b.positions[pb + 4]! + naz * b.positions[pb + 5]! + d)
              const g2 = Math.abs(nax * b.positions[pb + 6]! + nay * b.positions[pb + 7]! + naz * b.positions[pb + 8]! + d)
              const gap = Math.max(g0, g1, g2)
              if (gap > COPLANAR_CANDIDATE_GAP_M) continue
              const overlap = coplanarTriangleOverlap(a.positions, ta, a.normals, b.positions, tb)
              if (!overlap) continue
              area += overlap.area
              pieces.push({ area: overlap.area, at: overlap.centroid })
              minGap = Math.min(minGap, gap)
              const dist = Math.hypot(overlap.centroid[0] - cam.x, overlap.centroid[1] - cam.y, overlap.centroid[2] - cam.z)
              if (dist < minDist) { minDist = dist; sample = overlap.centroid }
            }
          }
        } else if (lb <= 0 || (la > 0 && a.bvhBounds[na * 6 + 3]! - a.bvhBounds[na * 6]! >= b.bvhBounds[nb * 6 + 3]! - b.bvhBounds[nb * 6]!)) {
          stack.push([la, nb], [a.bvhRight[na]!, nb])
        } else stack.push([na, lb], [na, b.bvhRight[nb]!])
      }
      if (area < SAMPLE_MIN_AREA_M2) continue
      const step = (minDist * minDist) / (near * 2 ** 24)
      const look = sameLook(A.mesh, B.mesh)
      const candidate = area >= COPLANAR_MIN_AREA_M2 && minGap <= COPLANAR_ZFIGHT_GAP_M
      // Up to 8 of the largest overlap pieces decide visibility.
      const visible = candidate && overlapVisible(pieces.sort((p, q) => q.area - p.area).slice(0, 8).map(p => p.at), A.mesh, B.mesh, cam)
      const reported = candidate
      samples?.push({ checkpoint: context.checkpoint, a: A.path, b: B.path, areaCm2: round(area * 1e4), minGapMm: round(minGap * 1000, 4), depthSteps: round(minGap / step, 1), sameLook: look, reported, ...(candidate ? { visible } : {}) })
      if (!reported) continue
      const code = look ? 'coplanar-overlap-same-look' : !visible ? 'coplanar-overlap-hidden' : 'coplanar-z-fighting'
      const issue = makeIssue(code, context.sceneId,
        `${A.path} ↔ ${B.path}: ${(area * 1e4).toFixed(1)} cm² of same-facing faces ${(minGap * 1000).toFixed(3)} mm apart (≈${(minGap / step).toFixed(1)} depth steps at ${minDist.toFixed(2)} m)${look ? '; same material/flat colour, so a flicker would be invisible' : !visible ? '; every sampled overlap point is covered by another mesh from this camera' : ''}`,
        { checkpoint: context.checkpoint, object: A.path, metrics: { other: B.path, areaCm2: round(area * 1e4), gapMm: round(minGap * 1000, 4), depthSteps: round(minGap / step, 1), cameraDistanceM: round(minDist), ...(sample ? { at: sample.map(v => round(v, 3)).join(',') } : {}) } })
      const reason = readAuditExemption(A.mesh, code) ?? readAuditExemption(B.mesh, code)
      if (reason) issue.exemptedBy = `userData.audit: ${reason}`
      issues.push(issue)
    }
  }
  return issues
}

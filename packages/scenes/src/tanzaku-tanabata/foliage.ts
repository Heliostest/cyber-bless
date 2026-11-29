import * as THREE from 'three'
import { createBladeLeafGeometry } from '@wbr/scene-runtime/botanical-kit'
import { applyBotanicalSurface } from '@wbr/scene-runtime/botanical-surfaces'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'

export type Vec3Tuple = readonly [number, number, number]

export type BambooCulmId = 'main' | 'left' | 'right'

export interface BambooCulmSpec {
  id: BambooCulmId
  name: string
  waypoints: readonly Vec3Tuple[]
  baseRadius: number
  tipRadius: number
  nodes: number
  nodeRidgeGain: number
  radialSegments: number
  tubularSegments: number
  color: number
  roughness: number
}

/**
 * Shared sculptural centerline definitions for the three arched sasa bamboo culms
 * in bamboo-group local coordinates. Both `scene.ts` (culm meshes) and `foliage.ts`
 * (branchlet roots) derive from these exact waypoints so every twig emerges directly
 * from its host culm with zero floating gap.
 */
export const TANZAKU_BAMBOO_CULMS: readonly BambooCulmSpec[] = [
  {
    id: 'main',
    name: 'tanzaku-bamboo-culm-main',
    // Upright basal internode coaxial with the hidden basal CylinderGeometry(0.05, 0.056, 0.5)
    // anchor at (-0.26, 0.22, -0.16), then arching gracefully across the upper hero frame.
    waypoints: [
      [-0.26, -0.032, -0.16],
      [-0.26, 0.47, -0.16],
      [-0.22, 1.15, -0.17],
      [-0.08, 1.82, -0.15],
      [0.14, 2.36, -0.12],
      [0.46, 2.65, -0.10],
      [0.78, 2.66, -0.11],
    ],
    baseRadius: 0.061,
    tipRadius: 0.017,
    nodes: 6,
    nodeRidgeGain: 1.25,
    radialSegments: 22,
    tubularSegments: 72,
    color: 0x9ad48b,
    roughness: 0.62,
  },
  {
    id: 'left',
    name: 'tanzaku-bamboo-culm-left',
    waypoints: [
      [-0.42, -0.032, -0.22],
      [-0.44, 0.58, -0.22],
      [-0.49, 1.28, -0.22],
      [-0.56, 1.90, -0.22],
      [-0.68, 2.34, -0.25],
      [-0.86, 2.49, -0.29],
    ],
    baseRadius: 0.043,
    tipRadius: 0.014,
    nodes: 5,
    nodeRidgeGain: 1.20,
    radialSegments: 18,
    tubularSegments: 60,
    color: 0x8bc981,
    roughness: 0.64,
  },
  {
    id: 'right',
    name: 'tanzaku-bamboo-culm-right',
    waypoints: [
      [0.24, -0.032, -0.06],
      [0.27, 0.54, -0.05],
      [0.33, 1.22, -0.03],
      [0.39, 1.84, 0.00],
      [0.50, 2.26, -0.01],
      [0.70, 2.42, -0.05],
    ],
    baseRadius: 0.045,
    tipRadius: 0.014,
    nodes: 5,
    nodeRidgeGain: 1.20,
    radialSegments: 18,
    tubularSegments: 60,
    color: 0xa4da94,
    roughness: 0.62,
  },
] as const

/** Exact branchlet tie coordinates for all four tanzaku cords (3 preset + 1 loose). */
export const TANZAKU_TIE_ANCHORS = {
  coral: [-0.20, 2.46, -0.08] as Vec3Tuple,
  mint: [0.25, 2.14, 0.02] as Vec3Tuple,
  marigold: [-0.50, 1.91, -0.16] as Vec3Tuple,
  sakura: [0.45, 1.93, 0.06] as Vec3Tuple,
} as const

interface SasaLeafSpec {
  /** Attachment parameter along the branchlet curve (0..1). */
  t: number
  /** World-space (bamboo-local) pointing direction of the leaf blade (+Z in canonical blade frame). */
  dir: Vec3Tuple
  /** Roll around the blade midrib axis (radians) so sunlit upper cheeks tilt cleanly toward the viewer. */
  roll: number
  /** Blade geometry variant. */
  size: 'long' | 'mid' | 'short'
  /** Shade index into the backlit emerald-gold bamboo-leaf material palette. */
  shade: 0 | 1 | 2 | 3
}

interface SasaSpraySpec {
  name: string
  /** Host culm from which this branchlet sprouts. */
  culm: BambooCulmId
  /** Approximate arc-length parameter (0..1) along the host culm where this twig joins. */
  culmT: number
  /** Remaining branchlet waypoints beyond the exact host-culm root point. */
  tailPoints: readonly Vec3Tuple[]
  rBase: number
  rTip: number
  /** Subtle bamboo-twig node swells along the branchlet (t in 0..1). */
  nodes: readonly number[]
  leaves: readonly SasaLeafSpec[]
}

const CULM_CURVES: Record<BambooCulmId, THREE.CatmullRomCurve3> = {
  main: new THREE.CatmullRomCurve3(
    TANZAKU_BAMBOO_CULMS[0]!.waypoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.5,
  ),
  left: new THREE.CatmullRomCurve3(
    TANZAKU_BAMBOO_CULMS[1]!.waypoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.5,
  ),
  right: new THREE.CatmullRomCurve3(
    TANZAKU_BAMBOO_CULMS[2]!.waypoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
    0.5,
  ),
}

/**
 * Builds a strictly closed, outward-oriented tapered sasa branchlet with subtle
 * bamboo twig nodes and a smoothly rounded closed tip cap. Uses parallel-transport
 * frames so gently arching twigs never twist.
 */
export function createSasaBranchletGeometry(
  points: readonly Vec3Tuple[],
  rBase: number,
  rTip: number,
  nodeTs: readonly number[] = [0.48],
  tubularSegments = 12,
  radialSegments = 8,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  const domeSteps = 2
  const ringCount = tubularSegments + 1 + domeSteps
  const ringStride = radialSegments + 1
  const totalVerts = 2 + ringCount * ringStride

  const centers: THREE.Vector3[] = []
  const tangents: THREE.Vector3[] = []
  const radii: number[] = []
  const vs: number[] = []

  const endPt = curve.getPoint(1)
  const endTan = curve.getTangent(1).normalize()

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments
    centers.push(curve.getPoint(t))
    tangents.push(curve.getTangent(t).normalize())
    let r = THREE.MathUtils.lerp(rBase, rTip, Math.pow(t, 0.86))
    r *= 1 + 0.16 * Math.exp(-Math.pow(t / 0.10, 2))
    for (const nt of nodeTs) {
      r *= 1 + 0.14 * Math.exp(-Math.pow((t - nt) / 0.055, 2))
    }
    radii.push(Math.max(0.0018, r))
    vs.push(t)
  }

  for (let d = 1; d <= domeSteps; d++) {
    const phi = (d / (domeSteps + 1)) * (Math.PI * 0.5)
    centers.push(endPt.clone().addScaledVector(endTan, rTip * Math.sin(phi)))
    tangents.push(endTan.clone())
    radii.push(Math.max(0.0009, rTip * Math.cos(phi)))
    vs.push(1 + 0.02 * d)
  }

  // Parallel-transport (Bishop) frames along the curve to keep normals twist-free.
  const normalsFrame: THREE.Vector3[] = []
  const binormalsFrame: THREE.Vector3[] = []
  const t0 = tangents[0]!
  const ref = Math.abs(t0.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
  let nCur = new THREE.Vector3().crossVectors(ref, t0).normalize()
  let bCur = new THREE.Vector3().crossVectors(t0, nCur).normalize()
  if (new THREE.Vector3().crossVectors(nCur, bCur).dot(t0) < 0) bCur.negate()
  normalsFrame.push(nCur.clone())
  binormalsFrame.push(bCur.clone())

  const rotQ = new THREE.Quaternion()
  for (let i = 1; i < ringCount; i++) {
    const prevT = tangents[i - 1]!
    const curT = tangents[i]!
    rotQ.setFromUnitVectors(prevT, curT)
    nCur = nCur.clone().applyQuaternion(rotQ)
    nCur.addScaledVector(curT, -nCur.dot(curT))
    if (nCur.lengthSq() < 1e-10) {
      const alt = Math.abs(curT.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
      nCur.crossVectors(alt, curT)
    }
    nCur.normalize()
    bCur = new THREE.Vector3().crossVectors(curT, nCur).normalize()
    if (new THREE.Vector3().crossVectors(nCur, bCur).dot(curT) < 0) bCur.negate()
    normalsFrame.push(nCur.clone())
    binormalsFrame.push(bCur.clone())
  }

  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)
  const indices: number[] = []

  const startPole = centers[0]!.clone().addScaledVector(t0, -rBase * 0.25)
  const endPole = endPt.clone().addScaledVector(endTan, rTip)
  positions[0] = startPole.x; positions[1] = startPole.y; positions[2] = startPole.z
  uvs[0] = 0.5; uvs[1] = 0
  positions[3] = endPole.x; positions[4] = endPole.y; positions[5] = endPole.z
  uvs[2] = 0.5; uvs[3] = 1

  for (let r = 0; r < ringCount; r++) {
    const c = centers[r]!
    const N = normalsFrame[r]!
    const B = binormalsFrame[r]!
    const rad = radii[r]!
    const vCoord = vs[r]!
    for (let j = 0; j <= radialSegments; j++) {
      const angle = j === radialSegments ? 0 : (j / radialSegments) * Math.PI * 2
      const ca = Math.cos(angle), sa = Math.sin(angle)
      const vi = 2 + r * ringStride + j
      positions[vi * 3] = c.x + rad * (N.x * ca + B.x * sa)
      positions[vi * 3 + 1] = c.y + rad * (N.y * ca + B.y * sa)
      positions[vi * 3 + 2] = c.z + rad * (N.z * ca + B.z * sa)
      uvs[vi * 2] = j / radialSegments
      uvs[vi * 2 + 1] = vCoord
    }
  }

  for (let j = 0; j < radialSegments; j++) {
    indices.push(0, 2 + j + 1, 2 + j)
  }
  for (let r = 0; r < ringCount - 1; r++) {
    const row0 = 2 + r * ringStride
    const row1 = 2 + (r + 1) * ringStride
    for (let j = 0; j < radialSegments; j++) {
      indices.push(row0 + j, row0 + j + 1, row1 + j)
      indices.push(row0 + j + 1, row1 + j + 1, row1 + j)
    }
  }
  const lastRow = 2 + (ringCount - 1) * ringStride
  for (let j = 0; j < radialSegments; j++) {
    indices.push(1, lastRow + j, lastRow + j + 1)
  }

  // Smooth area-weighted normals welded across the UV seam.
  const logicalNormal = new Float32Array((2 + ringCount * radialSegments) * 3)
  const logicalOf = (vi: number) => {
    if (vi < 2) return vi
    const rel = vi - 2
    const r = Math.floor(rel / ringStride)
    const j = rel % ringStride
    return 2 + r * radialSegments + (j === radialSegments ? 0 : j)
  }
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3()
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3()
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]!, ib = indices[i + 1]!, ic = indices[i + 2]!
    va.set(positions[ia * 3]!, positions[ia * 3 + 1]!, positions[ia * 3 + 2]!)
    vb.set(positions[ib * 3]!, positions[ib * 3 + 1]!, positions[ib * 3 + 2]!)
    vc.set(positions[ic * 3]!, positions[ic * 3 + 1]!, positions[ic * 3 + 2]!)
    e1.subVectors(vb, va)
    e2.subVectors(vc, va)
    fn.crossVectors(e1, e2)
    for (const vi of [ia, ib, ic]) {
      const li = logicalOf(vi)
      logicalNormal[li * 3] += fn.x
      logicalNormal[li * 3 + 1] += fn.y
      logicalNormal[li * 3 + 2] += fn.z
    }
  }
  for (let vi = 0; vi < totalVerts; vi++) {
    const li = logicalOf(vi)
    const nx = logicalNormal[li * 3]!, ny = logicalNormal[li * 3 + 1]!, nz = logicalNormal[li * 3 + 2]!
    const len = Math.hypot(nx, ny, nz)
    if (len > 1e-12) {
      normals[vi * 3] = nx / len
      normals[vi * 3 + 1] = ny / len
      normals[vi * 3 + 2] = nz / len
    } else {
      normals[vi * 3 + 1] = 1
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

function orientBladeQuaternion(dirTuple: Vec3Tuple, roll: number): THREE.Quaternion {
  const zAxis = new THREE.Vector3(dirTuple[0], dirTuple[1], dirTuple[2]).normalize()
  const worldUp = new THREE.Vector3(0, 1, 0)
  const xAxis = new THREE.Vector3().crossVectors(worldUp, zAxis)
  if (xAxis.lengthSq() < 1e-6) xAxis.set(1, 0, 0)
  else xAxis.normalize()
  const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize()
  const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)
  const q = new THREE.Quaternion().setFromRotationMatrix(basis)
  if (roll !== 0) {
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll))
  }
  return q
}

function createBambooLeafMaterial(
  color: number,
  veinColor: number,
  baseColor: number,
  roughness: number,
  scatterStrength: number,
  seed: number,
): THREE.MeshStandardMaterial {
  const mat = createRitualMaterial(
    {
      color,
      roughness,
      metalness: 0,
      envMapIntensity: 0.32,
      side: THREE.FrontSide,
    },
    { kind: 'leaf', strength: scatterStrength, fiber: false },
  )
  return applyBotanicalSurface(mat, {
    kind: 'leaf',
    venation: 'parallel',
    strength: 0.44,
    scale: 1.05,
    foldRidge: 0.46,
    veinColor,
    baseColor,
    seed,
  })
}

/**
 * Authored sasa branchlet & backlit golden-vein leaf sprays emerging directly from
 * the three arched bamboo culms:
 * - All 4 tanzaku hanging cords (`coral`, `mint`, `marigold`, `sakura`) tie cleanly
 *   around real arched sasa branchlets (`TANZAKU_TIE_ANCHORS`).
 * - Sunlit emerald-gold blades catch Stage 1's sculptural back-rim light along their
 *   folded parallel-vein ridges while keeping all 4 paper strip faces unobstructed.
 */
const SASA_SPRAYS: readonly SasaSpraySpec[] = [
  // 1. Main culm upper-left branchlet holding coral cord tie (-0.20, 2.46, -0.08)
  {
    name: 'tanzaku-sasa-main-coral',
    culm: 'main',
    culmT: 0.72,
    tailPoints: [
      TANZAKU_TIE_ANCHORS.coral,
      [-0.38, 2.53, -0.15],
    ],
    rBase: 0.0096,
    rTip: 0.0040,
    nodes: [0.38, 0.74],
    leaves: [
      { t: 0.72, dir: [-0.66, 0.66, -0.36], roll: -0.94, size: 'mid', shade: 0 },
      { t: 0.93, dir: [-0.94, 0.16, -0.30], roll: -0.98, size: 'long', shade: 0 },
      { t: 0.98, dir: [-0.80, -0.26, -0.54], roll: -0.84, size: 'short', shade: 1 },
    ],
  },
  // 2. Right culm left-sweeping branchlet holding mint cord tie (0.25, 2.14, 0.02)
  {
    name: 'tanzaku-sasa-right-mint',
    culm: 'right',
    culmT: 0.78,
    tailPoints: [
      TANZAKU_TIE_ANCHORS.mint,
      [0.09, 2.21, -0.07],
    ],
    rBase: 0.0094,
    rTip: 0.0040,
    nodes: [0.36, 0.74],
    leaves: [
      { t: 0.76, dir: [-0.64, 0.68, -0.36], roll: -0.92, size: 'short', shade: 0 },
      { t: 0.95, dir: [-0.88, 0.24, -0.41], roll: -0.96, size: 'mid', shade: 1 },
      { t: 0.98, dir: [-0.74, -0.22, -0.63], roll: -0.82, size: 'short', shade: 2 },
    ],
  },
  // 3. Left culm forward-arched branchlet holding marigold cord tie (-0.50, 1.91, -0.16)
  {
    name: 'tanzaku-sasa-left-marigold',
    culm: 'left',
    culmT: 0.72,
    tailPoints: [
      TANZAKU_TIE_ANCHORS.marigold,
      [-0.37, 1.96, -0.24],
    ],
    rBase: 0.0096,
    rTip: 0.0042,
    nodes: [0.40, 0.74],
    leaves: [
      { t: 0.78, dir: [0.64, 0.56, -0.52], roll: 0.88, size: 'short', shade: 1 },
      { t: 0.96, dir: [0.84, 0.08, -0.54], roll: 0.94, size: 'mid', shade: 2 },
    ],
  },
  // 4. Right culm right-forward branchlet holding loose sakura cord tie (0.45, 1.93, 0.06)
  {
    name: 'tanzaku-sasa-right-sakura',
    culm: 'right',
    culmT: 0.72,
    tailPoints: [
      TANZAKU_TIE_ANCHORS.sakura,
      [0.64, 1.99, -0.02],
    ],
    rBase: 0.0094,
    rTip: 0.0040,
    nodes: [0.38, 0.76],
    leaves: [
      { t: 0.74, dir: [0.72, 0.58, -0.38], roll: 0.94, size: 'mid', shade: 0 },
      { t: 0.94, dir: [0.94, 0.08, -0.33], roll: 0.98, size: 'long', shade: 1 },
      { t: 0.98, dir: [0.80, -0.32, -0.50], roll: 0.82, size: 'short', shade: 2 },
    ],
  },
  // 5. Left culm outward-left expressive mid cascade
  {
    name: 'tanzaku-sasa-left-mid',
    culm: 'left',
    culmT: 0.70,
    tailPoints: [
      [-0.69, 1.96, -0.24],
      [-0.84, 2.01, -0.27],
    ],
    rBase: 0.0090,
    rTip: 0.0038,
    nodes: [0.48],
    leaves: [
      { t: 0.56, dir: [-0.66, 0.64, -0.39], roll: -0.92, size: 'mid', shade: 0 },
      { t: 0.90, dir: [-0.95, 0.10, -0.29], roll: -0.98, size: 'long', shade: 1 },
      { t: 0.96, dir: [-0.84, -0.34, -0.42], roll: -0.86, size: 'mid', shade: 2 },
    ],
  },
  // 6. Left culm lower-left airy frond
  {
    name: 'tanzaku-sasa-left-low',
    culm: 'left',
    culmT: 0.50,
    tailPoints: [
      [-0.62, 1.41, -0.25],
      [-0.75, 1.44, -0.29],
    ],
    rBase: 0.0086,
    rTip: 0.0038,
    nodes: [0.52],
    leaves: [
      { t: 0.62, dir: [-0.76, 0.44, -0.48], roll: -0.88, size: 'mid', shade: 2 },
      { t: 0.94, dir: [-0.92, -0.10, -0.38], roll: -0.94, size: 'long', shade: 2 },
      { t: 0.98, dir: [-0.78, -0.42, -0.46], roll: -0.80, size: 'short', shade: 3 },
    ],
  },
  // 7. Left culm upper-left backlit crown against sky
  {
    name: 'tanzaku-sasa-left-crown',
    culm: 'left',
    culmT: 0.96,
    tailPoints: [
      [-0.95, 2.54, -0.31],
      [-1.06, 2.56, -0.34],
    ],
    rBase: 0.0082,
    rTip: 0.0035,
    nodes: [0.50],
    leaves: [
      { t: 0.55, dir: [-0.60, 0.72, -0.35], roll: -0.94, size: 'short', shade: 0 },
      { t: 0.90, dir: [-0.94, 0.22, -0.26], roll: -1.00, size: 'long', shade: 0 },
      { t: 0.97, dir: [-0.86, -0.24, -0.45], roll: -0.86, size: 'mid', shade: 1 },
    ],
  },
  // 8. Main culm lower-back depth sprig (strictly behind coral & marigold strips)
  {
    name: 'tanzaku-sasa-main-low',
    culm: 'main',
    culmT: 0.45,
    tailPoints: [
      [-0.08, 1.50, -0.24],
      [0.04, 1.54, -0.30],
    ],
    rBase: 0.0088,
    rTip: 0.0038,
    nodes: [0.52],
    leaves: [
      { t: 0.62, dir: [0.76, 0.36, -0.54], roll: 0.86, size: 'mid', shade: 3 },
      { t: 0.95, dir: [0.88, -0.10, -0.46], roll: 0.92, size: 'mid', shade: 2 },
    ],
  },
  // 9. Main culm upper-center sunlit crown arch spray
  {
    name: 'tanzaku-sasa-main-arch-mid',
    culm: 'main',
    culmT: 0.85,
    tailPoints: [
      [0.44, 2.66, -0.14],
      [0.58, 2.72, -0.18],
    ],
    rBase: 0.0088,
    rTip: 0.0036,
    nodes: [0.48],
    leaves: [
      { t: 0.52, dir: [-0.28, 0.88, -0.38], roll: -0.82, size: 'short', shade: 0 },
      { t: 0.86, dir: [0.74, 0.56, -0.37], roll: 0.96, size: 'mid', shade: 0 },
      { t: 0.96, dir: [0.94, 0.14, -0.31], roll: 1.00, size: 'long', shade: 0 },
    ],
  },
  // 10. Main culm graceful weeping tip cascade (signature arched sasa silhouette)
  {
    name: 'tanzaku-sasa-main-tip',
    culm: 'main',
    culmT: 0.99,
    tailPoints: [
      [0.90, 2.62, -0.13],
      [1.02, 2.52, -0.16],
    ],
    rBase: 0.0080,
    rTip: 0.0034,
    nodes: [0.50],
    leaves: [
      { t: 0.48, dir: [0.76, 0.52, -0.39], roll: 0.94, size: 'mid', shade: 0 },
      { t: 0.84, dir: [0.94, -0.06, -0.33], roll: 0.98, size: 'long', shade: 0 },
      { t: 0.96, dir: [0.78, -0.48, -0.40], roll: 0.86, size: 'long', shade: 1 },
    ],
  },
  // 11. Right culm lower-right airy frond (strictly behind hung sakura strip z=0.12)
  {
    name: 'tanzaku-sasa-right-low',
    culm: 'right',
    culmT: 0.55,
    tailPoints: [
      [0.49, 1.50, -0.09],
      [0.64, 1.54, -0.16],
    ],
    rBase: 0.0090,
    rTip: 0.0040,
    nodes: [0.48],
    leaves: [
      { t: 0.60, dir: [0.78, 0.44, -0.44], roll: 0.90, size: 'mid', shade: 2 },
      { t: 0.92, dir: [0.92, -0.02, -0.39], roll: 0.96, size: 'long', shade: 2 },
      { t: 0.98, dir: [0.76, -0.38, -0.52], roll: 0.80, size: 'short', shade: 3 },
    ],
  },
  // 12. Right culm upper-right backlit crown spray
  {
    name: 'tanzaku-sasa-right-crown',
    culm: 'right',
    culmT: 0.96,
    tailPoints: [
      [0.80, 2.45, -0.08],
      [0.92, 2.44, -0.13],
    ],
    rBase: 0.0084,
    rTip: 0.0036,
    nodes: [0.46],
    leaves: [
      { t: 0.58, dir: [0.62, 0.70, -0.35], roll: 0.96, size: 'short', shade: 0 },
      { t: 0.90, dir: [0.94, 0.14, -0.31], roll: 1.00, size: 'long', shade: 1 },
      { t: 0.97, dir: [0.84, -0.30, -0.45], roll: 0.86, size: 'mid', shade: 1 },
    ],
  },
]

/**
 * Adds slim tapered sasa branchlets with midrib-folded, arched, parallel-veined
 * backlit emerald-gold bamboo leaf sprays emerging directly from the arched bamboo
 * culms while leaving all four paper strip front faces completely unobstructed.
 */
export function addSasaBambooFoliage(bamboo: THREE.Group): THREE.Group {
  const foliage = new THREE.Group()
  foliage.name = 'tanzaku-sasa-foliage'

  const twigMat = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({
      color: 0x8ec97f,
      roughness: 0.66,
      clearcoat: 0.06,
      clearcoatRoughness: 0.56,
      specularIntensity: 0.22,
    }),
    { kind: 'bamboo', strength: 0.30, scale: 1.35, axis: 'y' },
  )

  // Four-step bright mint-sprout & matcha-cream cel leaf palette: zero dark olive shadow mud.
  const leafMats: readonly [
    THREE.MeshStandardMaterial,
    THREE.MeshStandardMaterial,
    THREE.MeshStandardMaterial,
    THREE.MeshStandardMaterial,
  ] = [
    createBambooLeafMaterial(0xa3de8e, 0xe7f5b8, 0x7bc472, 0.72, 0.48, 1.3),
    createBambooLeafMaterial(0x8cd17d, 0xdcf0aa, 0x6ab368, 0.72, 0.44, 3.7),
    createBambooLeafMaterial(0x7bc472, 0xcde89d, 0x5da362, 0.74, 0.38, 6.1),
    createBambooLeafMaterial(0x6ab368, 0xbfe096, 0x5da362, 0.76, 0.34, 8.9),
  ]

  const bladeGeos: Record<'long' | 'mid' | 'short', THREE.BufferGeometry> = {
    long: createBladeLeafGeometry({
      length: 0.275,
      maxWidth: 0.062,
      widthStation: 0.30,
      tip: 'acuminate',
      midribFold: 16,
      arch: 0.034,
      tipDroop: 0.038,
      thickness: 0.0028,
      widthSegments: 4,
      lengthSegments: 6,
    }),
    mid: createBladeLeafGeometry({
      length: 0.225,
      maxWidth: 0.054,
      widthStation: 0.32,
      tip: 'acuminate',
      midribFold: 16,
      arch: 0.027,
      tipDroop: 0.028,
      thickness: 0.0026,
      widthSegments: 4,
      lengthSegments: 6,
    }),
    short: createBladeLeafGeometry({
      length: 0.180,
      maxWidth: 0.046,
      widthStation: 0.34,
      tip: 'acuminate',
      midribFold: 17,
      arch: 0.021,
      tipDroop: 0.019,
      thickness: 0.0025,
      widthSegments: 4,
      lengthSegments: 5,
    }),
  }

  for (const spray of SASA_SPRAYS) {
    const sprayGroup = new THREE.Group()
    sprayGroup.name = spray.name

    const rootPt = CULM_CURVES[spray.culm].getPointAt(spray.culmT)
    const points: Vec3Tuple[] = [
      [rootPt.x, rootPt.y, rootPt.z],
      ...spray.tailPoints,
    ]

    const twigGeo = createSasaBranchletGeometry(points, spray.rBase, spray.rTip, spray.nodes)
    const twigMesh = new THREE.Mesh(twigGeo, twigMat)
    twigMesh.name = `${spray.name}-twig`
    twigMesh.castShadow = true
    twigMesh.receiveShadow = true
    twigMesh.userData.toonSurface = { outline: false, roughness: 0.66 }
    sprayGroup.add(twigMesh)

    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
    spray.leaves.forEach((leaf, idx) => {
      const anchor = curve.getPoint(leaf.t)
      const blade = new THREE.Mesh(bladeGeos[leaf.size], leafMats[leaf.shade])
      blade.name = `${spray.name}-leaf-${idx}`
      // Tuck petiole 3 mm into the branchlet so no gap shows from any angle.
      const dirVec = new THREE.Vector3(...leaf.dir).normalize()
      blade.position.copy(anchor).addScaledVector(dirVec, -0.003)
      blade.quaternion.copy(orientBladeQuaternion(leaf.dir, leaf.roll))
      blade.castShadow = true
      blade.receiveShadow = true
      blade.userData.toonSurface = { outline: false, roughness: 0.72 }
      sprayGroup.add(blade)
    })

    foliage.add(sprayGroup)
  }

  bamboo.add(foliage)
  return foliage
}

import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import * as THREE from 'three'

type PixelBuffers = {
  color: Uint8Array
  bump: Uint8Array
  size: number
}

const cachedPixels = new Map<string, PixelBuffers>()

function hash2(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

function periodicNoise(x: number, y: number, px: number, py: number, seed: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = x - xi
  const fy = y - yi
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
  const x0 = ((xi % px) + px) % px
  const x1 = (x0 + 1) % px
  const y0 = ((yi % py) + py) % py
  const y1 = (y0 + 1) % py
  const a = hash2(x0, y0, seed)
  const b = hash2(x1, y0, seed)
  const c = hash2(x0, y1, seed)
  const d = hash2(x1, y1, seed)
  return a + (b - a) * ux + (c + (d - c) * ux - (a + (b - a) * ux)) * uy
}

function makeTexture(
  source: Uint8Array,
  size: number,
  colorSpace: THREE.ColorSpace,
  repeatX = 2.0,
  repeatY = 2.0,
  clamp = false,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array(source), size, size)
  tex.colorSpace = colorSpace
  tex.wrapS = tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function bindTextureDisposal(material: THREE.Material, textures: readonly THREE.Texture[]): void {
  let released = false
  const onDispose = () => {
    if (released) return
    released = true
    material.removeEventListener('dispose', onDispose)
    for (const tex of textures) tex.dispose()
  }
  material.addEventListener('dispose', onDispose)
}

function signedVolumeIndexed(positions: Float32Array | readonly number[], indices: readonly number[]): number {
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const cross = new THREE.Vector3()
  let vol = 0
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]! * 3
    const ib = indices[i + 1]! * 3
    const ic = indices[i + 2]! * 3
    a.set(positions[ia]!, positions[ia + 1]!, positions[ia + 2]!)
    b.set(positions[ib]!, positions[ib + 1]!, positions[ib + 2]!)
    c.set(positions[ic]!, positions[ic + 1]!, positions[ic + 2]!)
    cross.crossVectors(b, c)
    vol += a.dot(cross) / 6
  }
  return vol
}

const KEY_LIGHT_DIR = new THREE.Vector3(-3, 5, 4).normalize()

// ---------------------------------------------------------------------------
// Molded fiberglass/plastic replica trunk, boughs, twigs, and fork collars
// ---------------------------------------------------------------------------

export type MoldedLimbOptions = {
  points: readonly THREE.Vector3[]
  radiusAt: (t: number, angle: number) => number
  tubularSegments?: number
  radialSegments?: number
  startCap?: 'flat' | 'dome'
  endCap?: 'flat' | 'dome'
  startDomeScale?: number
  endDomeScale?: number
  /** Vertex-color shading along limb length `t ∈ [0, 1]` and vertical normal component `ny`. */
  shadeAt?: (t: number, ny: number) => readonly [number, number, number]
}

/**
 * Builds a watertight, closed, parallel-transported curved molded-replica limb
 * (trunk, arching bough, twig, or fork collar) with smooth welded seam normals
 * and rounded dome or seated flat caps — eliminating exposed flat cylinder cuts.
 */
export function createMoldedLimbGeometry(options: MoldedLimbOptions): THREE.BufferGeometry {
  const segT = Math.max(4, Math.round(options.tubularSegments ?? 12))
  const segR = Math.max(6, Math.round(options.radialSegments ?? 10))
  const startCap = options.startCap ?? 'dome'
  const endCap = options.endCap ?? 'dome'
  const startDomeScale = options.startDomeScale ?? 0.65
  const endDomeScale = options.endDomeScale ?? 0.85

  const curve = new THREE.CatmullRomCurve3(
    options.points.map((p) => p.clone()),
    false,
    'centripetal',
    0.45,
  )

  const centers: THREE.Vector3[] = []
  const tangents: THREE.Vector3[] = []
  const normalsFrame: THREE.Vector3[] = []
  const binormals: THREE.Vector3[] = []

  for (let i = 0; i <= segT; i++) {
    const t = i / segT
    centers.push(curve.getPoint(t))
    tangents.push(curve.getTangent(t).normalize())
  }
  if (startCap === 'flat' && Math.abs(tangents[0]!.y) > 0.9) {
    tangents[0]!.set(0, Math.sign(tangents[0]!.y), 0)
  }

  const refAxis = Math.abs(tangents[0]!.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
  const n0 = new THREE.Vector3().crossVectors(tangents[0]!, refAxis).normalize()
  const b0 = new THREE.Vector3().crossVectors(tangents[0]!, n0).normalize()
  normalsFrame.push(n0)
  binormals.push(b0)

  const rotAxis = new THREE.Vector3()
  const rotQ = new THREE.Quaternion()
  for (let i = 1; i <= segT; i++) {
    const prevT = tangents[i - 1]!
    const curT = tangents[i]!
    const nextN = normalsFrame[i - 1]!.clone()
    const dot = THREE.MathUtils.clamp(prevT.dot(curT), -1, 1)
    if (dot < 0.999999) {
      rotAxis.crossVectors(prevT, curT)
      if (rotAxis.lengthSq() > 1e-12) {
        rotAxis.normalize()
        rotQ.setFromAxisAngle(rotAxis, Math.acos(dot))
        nextN.applyQuaternion(rotQ)
      }
    }
    nextN.addScaledVector(curT, -nextN.dot(curT)).normalize()
    const nextB = new THREE.Vector3().crossVectors(curT, nextN).normalize()
    normalsFrame.push(nextN)
    binormals.push(nextB)
  }

  type RingDef = {
    center: THREE.Vector3
    n: THREE.Vector3
    b: THREE.Vector3
    t: number
    vCoord: number
    scale: number
  }
  const rings: RingDef[] = []

  const rStartSample = options.radiusAt(0, 0)
  const rEndSample = options.radiusAt(1, 0)

  if (startCap === 'dome') {
    for (const frac of [0.35, 0.72]) {
      const ang = (1 - frac) * (Math.PI * 0.5)
      rings.push({
        center: centers[0]!.clone().addScaledVector(tangents[0]!, -Math.sin(ang) * rStartSample * startDomeScale),
        n: normalsFrame[0]!,
        b: binormals[0]!,
        t: 0,
        vCoord: -0.06 * (1 - frac),
        scale: Math.cos(ang),
      })
    }
  }

  for (let i = 0; i <= segT; i++) {
    const t = i / segT
    rings.push({
      center: centers[i]!,
      n: normalsFrame[i]!,
      b: binormals[i]!,
      t,
      vCoord: t,
      scale: 1,
    })
  }

  if (endCap === 'dome') {
    for (const frac of [0.72, 0.35]) {
      const ang = (1 - frac) * (Math.PI * 0.5)
      rings.push({
        center: centers[segT]!.clone().addScaledVector(tangents[segT]!, Math.sin(ang) * rEndSample * endDomeScale),
        n: normalsFrame[segT]!,
        b: binormals[segT]!,
        t: 1,
        vCoord: 1 + 0.06 * (1 - frac),
        scale: Math.cos(ang),
      })
    }
  }

  const startPole = startCap === 'dome'
    ? centers[0]!.clone().addScaledVector(tangents[0]!, -rStartSample * startDomeScale)
    : centers[0]!.clone()
  const endPole = endCap === 'dome'
    ? centers[segT]!.clone().addScaledVector(tangents[segT]!, rEndSample * endDomeScale)
    : centers[segT]!.clone()

  const ringStride = segR + 1
  const totalVerts = 2 + rings.length * ringStride
  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)
  const colors = new Float32Array(totalVerts * 3)
  const indices: number[] = []

  const shade = options.shadeAt ?? ((t: number, ny: number) => {
    const base = THREE.MathUtils.lerp(0.92, 1.03, Math.pow(t, 0.7))
    const sky = 1 + ny * 0.05
    return [base * sky, base * sky * 0.99, base * sky * 0.97] as const
  })

  positions[0] = startPole.x; positions[1] = startPole.y; positions[2] = startPole.z
  uvs[0] = 0.5; uvs[1] = 0
  const cStart = shade(0, -tangents[0]!.y)
  colors[0] = cStart[0]; colors[1] = cStart[1]; colors[2] = cStart[2]

  positions[3] = endPole.x; positions[4] = endPole.y; positions[5] = endPole.z
  uvs[2] = 0.5; uvs[3] = 1
  const cEnd = shade(1, tangents[segT]!.y)
  colors[3] = cEnd[0]; colors[4] = cEnd[1]; colors[5] = cEnd[2]

  const radialDir = new THREE.Vector3()
  const posTmp = new THREE.Vector3()

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]!
    for (let j = 0; j <= segR; j++) {
      const angle = j === segR ? 0 : (j / segR) * Math.PI * 2
      const ca = Math.cos(angle)
      const sa = Math.sin(angle)
      radialDir.set(
        ring.n.x * ca + ring.b.x * sa,
        ring.n.y * ca + ring.b.y * sa,
        ring.n.z * ca + ring.b.z * sa,
      )
      const rad = Math.max(0.002, options.radiusAt(ring.t, angle) * ring.scale)
      posTmp.copy(ring.center).addScaledVector(radialDir, rad)

      const vi = 2 + r * ringStride + j
      positions[vi * 3] = posTmp.x
      positions[vi * 3 + 1] = posTmp.y
      positions[vi * 3 + 2] = posTmp.z
      uvs[vi * 2] = j / segR
      uvs[vi * 2 + 1] = ring.vCoord
      const col = shade(ring.t, radialDir.y)
      colors[vi * 3] = col[0]
      colors[vi * 3 + 1] = col[1]
      colors[vi * 3 + 2] = col[2]
    }
  }

  for (let j = 0; j < segR; j++) {
    indices.push(0, 2 + j + 1, 2 + j)
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const row0 = 2 + r * ringStride
    const row1 = 2 + (r + 1) * ringStride
    for (let j = 0; j < segR; j++) {
      indices.push(row0 + j, row0 + j + 1, row1 + j)
      indices.push(row0 + j + 1, row1 + j + 1, row1 + j)
    }
  }
  const lastRow = 2 + (rings.length - 1) * ringStride
  for (let j = 0; j < segR; j++) {
    indices.push(1, lastRow + j, lastRow + j + 1)
  }

  if (signedVolumeIndexed(positions, indices) < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const tmp = indices[i + 1]!
      indices[i + 1] = indices[i + 2]!
      indices[i + 2] = tmp
    }
  }

  const logicalNormals = new Float32Array((2 + rings.length * segR) * 3)
  const logicalOf = (vi: number) => {
    if (vi < 2) return vi
    const rel = vi - 2
    const r = Math.floor(rel / ringStride)
    const j = rel % ringStride
    return 2 + r * segR + (j === segR ? 0 : j)
  }

  const va = new THREE.Vector3()
  const vb = new THREE.Vector3()
  const vc = new THREE.Vector3()
  const e1 = new THREE.Vector3()
  const e2 = new THREE.Vector3()
  const fn = new THREE.Vector3()

  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i]!
    const ib = indices[i + 1]!
    const ic = indices[i + 2]!
    va.set(positions[ia * 3]!, positions[ia * 3 + 1]!, positions[ia * 3 + 2]!)
    vb.set(positions[ib * 3]!, positions[ib * 3 + 1]!, positions[ib * 3 + 2]!)
    vc.set(positions[ic * 3]!, positions[ic * 3 + 1]!, positions[ic * 3 + 2]!)
    e1.subVectors(vb, va)
    e2.subVectors(vc, va)
    fn.crossVectors(e1, e2)
    for (const vi of [ia, ib, ic]) {
      const li = logicalOf(vi)
      logicalNormals[li * 3] += fn.x
      logicalNormals[li * 3 + 1] += fn.y
      logicalNormals[li * 3 + 2] += fn.z
    }
  }

  for (let vi = 0; vi < totalVerts; vi++) {
    const li = logicalOf(vi)
    const nx = logicalNormals[li * 3]!
    const ny = logicalNormals[li * 3 + 1]!
    const nz = logicalNormals[li * 3 + 2]!
    const len = Math.hypot(nx, ny, nz)
    if (len > 1e-12) {
      normals[vi * 3] = nx / len
      normals[vi * 3 + 1] = ny / len
      normals[vi * 3 + 2] = nz / len
    } else {
      normals[vi * 3 + 1] = vi === 0 ? -1 : 1
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

/**
 * Calm satin-matte cast-fiberglass replica banyan shell surface: soft isotropic
 * molded resin mottling and faint broad dimples — explicitly NOT sawn lumber
 * wood grain, NOT linear striations, and NOT photoreal flaking bark.
 */
function buildReplicaBarkPixels(): PixelBuffers {
  const key = 'lamtsuen-replica-fiberglass-shell-v3'
  const existing = cachedPixels.get(key)
  if (existing) return existing

  const size = 128
  const color = new Uint8Array(size * size * 4)
  const bump = new Uint8Array(size * size * 4)

  const hi = [186, 152, 122]
  const mid = [172, 138, 110]
  const lo = [152, 120, 96]

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      // Soft isotropic molded-fiberglass surface undulation (zero sawn wood grain).
      const swell = periodicNoise(u * 3, v * 4, 3, 4, 311)
      const dimple = periodicNoise(u * 7, v * 7, 7, 7, 419)
      const satinMicro = periodicNoise(u * 14, v * 14, 14, 14, 523)

      const h = THREE.MathUtils.clamp(swell * 0.50 + dimple * 0.34 + satinMicro * 0.16, 0, 1)
      const hiMix = THREE.MathUtils.smoothstep(h, 0.52, 0.90)
      const loMix = (1 - THREE.MathUtils.smoothstep(h, 0.12, 0.52)) * 0.72

      let r = THREE.MathUtils.lerp(mid[0]!, hi[0]!, hiMix)
      let g = THREE.MathUtils.lerp(mid[1]!, hi[1]!, hiMix)
      let b = THREE.MathUtils.lerp(mid[2]!, hi[2]!, hiMix)
      r = THREE.MathUtils.lerp(r, lo[0]!, loMix)
      g = THREE.MathUtils.lerp(g, lo[1]!, loMix)
      b = THREE.MathUtils.lerp(b, lo[2]!, loMix)

      const idx = (y * size + x) * 4
      color[idx] = THREE.MathUtils.clamp(Math.round(r), 0, 220)
      color[idx + 1] = THREE.MathUtils.clamp(Math.round(g), 0, 190)
      color[idx + 2] = THREE.MathUtils.clamp(Math.round(b), 0, 160)
      color[idx + 3] = 255

      const bh = THREE.MathUtils.clamp(Math.round(128 + (h - 0.5) * 34), 92, 166)
      bump[idx] = bump[idx + 1] = bump[idx + 2] = bh
      bump[idx + 3] = 255
    }
  }

  const buffers = { color, bump, size }
  cachedPixels.set(key, buffers)
  return buffers
}

export function createReplicaBarkMaterial(): THREE.MeshStandardMaterial {
  const pixels = buildReplicaBarkPixels()
  const map = makeTexture(pixels.color, pixels.size, THREE.SRGBColorSpace, 1.4, 1.8)
  const bump = makeTexture(pixels.bump, pixels.size, THREE.NoColorSpace, 1.4, 1.8)
  // Clean satin-matte molded fiberglass finish (modern conservation replica trunk, never lumber).
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap: bump,
    bumpScale: 0.0026,
    roughness: 0.68,
    metalness: 0,
    envMapIntensity: 0.34,
    vertexColors: true,
  })
  mat.userData.komorebiPigment = true
  bindTextureDisposal(mat, [map, bump])
  return mat
}

// ---------------------------------------------------------------------------
// Layered stylized replica banyan obtuse-oval leaf clusters & 5-leaf rosettes
// ---------------------------------------------------------------------------

function seededRandom(seed: number): () => number {
  let state = (seed | 0) ^ 0x9e3779b9
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type CrownShadingContext = {
  /** World-space position of this cluster or rosette mesh. */
  worldPos: THREE.Vector3
  /** Spread extents `(rx, ry, rz)` for cluster sprig layout or uniform scale for rosettes. */
  worldScale?: THREE.Vector3
  /** Local Euler rotation of this mesh (used to rotate global dome normals into local space). */
  worldRot?: THREE.Euler
  /** Overall crown center in world coordinates. */
  crownCenter: THREE.Vector3
  /** Overall crown ellipsoid radii `(rx, ry, rz)` for unified global-canopy normal transfer. */
  crownRadii: THREE.Vector3
  /** Optional world-space envelope `[minX, maxX, minY, maxY, minZ, maxZ]` clamping outer leaf tips. */
  envelope?: readonly [number, number, number, number, number, number]
}

export type ReplicaClusterGeometryOptions = {
  /** Deterministic archetype / seed variation (`0..3` or arbitrary integer). */
  variant?: number
  /** Deterministic cluster index seed so every bough pad has a unique natural leaf arrangement. */
  seed?: number
  /** Number of radiating banyan leaf rosettes inside this bough pad (default 6). */
  sprigCount?: number
  /** Global crown shading context so overlapping clusters unify into one lush banyan canopy. */
  crown?: CrownShadingContext
}

const DEFAULT_CROWN_ENVELOPE: readonly [number, number, number, number, number, number] = [
  -1.19, 1.19, 1.72, 2.48, -1.28, -0.66,
]

/**
 * Appends a compact, strictly watertight, closed lenticular obtuse-oval banyan leaf
 * solid (12 vertices, 20 triangles) transformed by `mat4` into the target buffers.
 */
function appendWatertightBanyanLeaf(
  length: number,
  maxWidth: number,
  arch: number,
  thickness: number,
  mat4: THREE.Matrix4,
  crown: CrownShadingContext | undefined,
  rotQ: THREE.Quaternion,
  invRotQ: THREE.Quaternion,
  sprigTint: number,
  outPos: number[],
  outNorm: number[],
  outUv: number[],
  outCol: number[],
  outIdx: number[],
): void {
  const hw = maxWidth * 0.5
  const ht = thickness * 0.5
  // 8 perimeter ring vertices + 2 center spine ridges (top & bottom) -> 12 verts, 20 closed outward tris.
  // Obtuse-oval Ficus microcarpa silhouette: full rounded belly tapering smoothly to a blunt-pointed apex.
  const y1 = arch * 0.72 + hw * 0.09
  const y2 = arch * 0.96 + hw * 0.12
  const y3 = arch * 0.48 + hw * 0.05
  const y4 = -arch * 0.34

  const localPts: [number, number, number, number, number][] = [
    [0, 0, 0, 0.5, 0.0],
    [0.74 * hw, y1, 0.28 * length, 0.88, 0.28],
    [0.95 * hw, y2, 0.60 * length, 0.98, 0.60],
    [0.54 * hw, y3, 0.87 * length, 0.77, 0.87],
    [0, y4, length, 0.5, 1.0],
    [-0.54 * hw, y3, 0.87 * length, 0.23, 0.87],
    [-0.95 * hw, y2, 0.60 * length, 0.02, 0.60],
    [-0.74 * hw, y1, 0.28 * length, 0.12, 0.28],
    // Upper center spines (indices 8, 9)
    [0, arch * 0.62 + ht * 1.15, 0.34 * length, 0.5, 0.34],
    [0, arch * 0.82 + ht, 0.68 * length, 0.5, 0.68],
    // Lower center spines (indices 10, 11)
    [0, arch * 0.62 - ht * 1.35, 0.34 * length, 0.5, 0.34],
    [0, arch * 0.82 - ht * 1.15, 0.68 * length, 0.5, 0.68],
  ]

  // Top sheet (10 tris, CCW from +Y) and bottom sheet (10 tris, CW from +Y -> outward -Y).
  const leafTris: [number, number, number][] = [
    // Upper surface (+Y outward)
    [0, 8, 1], [1, 8, 9], [1, 9, 2], [2, 9, 3], [3, 9, 4],
    [4, 9, 5], [5, 9, 6], [6, 9, 8], [6, 8, 7], [7, 8, 0],
    // Lower surface (-Y outward)
    [0, 1, 10], [1, 11, 10], [1, 2, 11], [2, 3, 11], [3, 4, 11],
    [4, 5, 11], [5, 6, 11], [6, 10, 11], [6, 7, 10], [7, 0, 10],
  ]

  const baseIdx = outPos.length / 3
  const env = crown?.envelope ?? DEFAULT_CROWN_ENVELOPE
  const transformed: THREE.Vector3[] = []
  const tmpWorld = new THREE.Vector3()
  const clampScale = crown?.worldRot ? (crown.worldScale ?? new THREE.Vector3(1, 1, 1)) : new THREE.Vector3(1, 1, 1)

  for (const [lx, ly, lz] of localPts) {
    const p = new THREE.Vector3(lx, ly, lz).applyMatrix4(mat4)
    if (crown) {
      tmpWorld.set(p.x * clampScale.x, p.y * clampScale.y, p.z * clampScale.z).applyQuaternion(rotQ).add(crown.worldPos)
      const cx = THREE.MathUtils.clamp(tmpWorld.x, env[0], env[1])
      const cy = THREE.MathUtils.clamp(tmpWorld.y, env[2], env[3])
      const cz = THREE.MathUtils.clamp(tmpWorld.z, env[4], env[5])
      if (cx !== tmpWorld.x || cy !== tmpWorld.y || cz !== tmpWorld.z) {
        tmpWorld.set(cx, cy, cz).sub(crown.worldPos).applyQuaternion(invRotQ)
        p.set(
          tmpWorld.x / Math.max(clampScale.x, 1e-4),
          tmpWorld.y / Math.max(clampScale.y, 1e-4),
          tmpWorld.z / Math.max(clampScale.z, 1e-4),
        )
      }
    }
    transformed.push(p)
  }

  // Verify outward positive volume locally before writing indices.
  const flatPts: number[] = []
  for (const p of transformed) flatPts.push(p.x, p.y, p.z)
  const flatTris: number[] = []
  for (const t of leafTris) flatTris.push(t[0], t[1], t[2])
  if (signedVolumeIndexed(flatPts, flatTris) < 0) {
    for (let i = 0; i < flatTris.length; i += 3) {
      const tmp = flatTris[i + 1]!
      flatTris[i + 1] = flatTris[i + 2]!
      flatTris[i + 2] = tmp
    }
  }

  // Compute smooth local vertex normals on this leaf.
  const accNormals = transformed.map(() => new THREE.Vector3())
  const e1 = new THREE.Vector3()
  const e2 = new THREE.Vector3()
  const fn = new THREE.Vector3()
  for (let i = 0; i < flatTris.length; i += 3) {
    const ia = flatTris[i]!
    const ib = flatTris[i + 1]!
    const ic = flatTris[i + 2]!
    e1.subVectors(transformed[ib]!, transformed[ia]!)
    e2.subVectors(transformed[ic]!, transformed[ia]!)
    fn.crossVectors(e1, e2)
    accNormals[ia]!.add(fn)
    accNormals[ib]!.add(fn)
    accNormals[ic]!.add(fn)
  }

  const pWorld = new THREE.Vector3()
  const nGlobalWorld = new THREE.Vector3()
  const nGlobalLocal = new THREE.Vector3()

  for (let i = 0; i < transformed.length; i++) {
    const p = transformed[i]!
    const n = accNormals[i]!
    if (n.lengthSq() > 1e-12) n.normalize()
    else n.set(0, 1, 0)

    const lu = localPts[i]![3]
    const lv = localPts[i]![4]
    const isUnderside = i >= 10

    if (crown) {
      pWorld.set(p.x * clampScale.x, p.y * clampScale.y, p.z * clampScale.z).applyQuaternion(rotQ).add(crown.worldPos)
      const rx = (pWorld.x - crown.crownCenter.x) / Math.max(crown.crownRadii.x, 0.1)
      const ry = (pWorld.y - crown.crownCenter.y) / Math.max(crown.crownRadii.y, 0.1)
      const rz = (pWorld.z - crown.crownCenter.z) / Math.max(crown.crownRadii.z, 0.1)
      nGlobalWorld.set(rx * 0.85, ry * 1.15 + 0.52, rz * 0.85).normalize()
      nGlobalLocal.copy(nGlobalWorld).applyQuaternion(invRotQ).normalize()

      // Strong global-crown dome blend so layered banyan leaf sprays read as soft Komorebi foliage.
      n.multiplyScalar(0.28).addScaledVector(nGlobalLocal, 0.72).normalize()

      const hGlobal = THREE.MathUtils.clamp(
        (pWorld.y - (crown.crownCenter.y - crown.crownRadii.y)) / (crown.crownRadii.y * 2),
        0,
        1,
      )
      const sunDot = THREE.MathUtils.clamp(nGlobalWorld.dot(KEY_LIGHT_DIR) * 0.5 + 0.5, 0, 1)
      const tipWarm = THREE.MathUtils.lerp(0.93, 1.07, lv) * (isUnderside ? 0.94 : 1.0)
      const shade = THREE.MathUtils.lerp(0.80, 1.06, Math.pow(hGlobal, 0.78))
        * THREE.MathUtils.lerp(0.93, 1.05, sunDot)
        * tipWarm
        * (1 + sprigTint)

      outCol.push(
        THREE.MathUtils.clamp(shade * (0.97 + 0.06 * sunDot), 0.68, 1.08),
        THREE.MathUtils.clamp(shade * (1.00 + 0.03 * sunDot), 0.74, 1.08),
        THREE.MathUtils.clamp(shade * (0.94 - 0.06 * sunDot), 0.66, 1.02),
      )
    } else {
      const tipWarm = THREE.MathUtils.lerp(0.92, 1.05, lv)
      outCol.push(tipWarm * 0.99, tipWarm * 1.02, tipWarm * 0.93)
    }

    outPos.push(p.x, p.y, p.z)
    outNorm.push(n.x, n.y, n.z)
    outUv.push(lu, lv)
  }

  for (const idx of flatTris) {
    outIdx.push(baseIdx + idx)
  }
}

/**
 * Watertight layered obtuse-oval banyan foliage-spray cluster for the modern replica
 * wishing tree (ZERO spheres or geodesic blobs). Composes 6 staggered radiating
 * banyan leaf rosettes (~32–36 sculpted obtuse-oval leaves per bough pad) in true
 * world-meter proportions with global-crown normal transfer for cohesive Komorebi lighting.
 */
export function createReplicaCanopyClusterGeometry(
  options: ReplicaClusterGeometryOptions = {},
): THREE.BufferGeometry {
  const crown = options.crown
  const spread = crown?.worldScale ?? new THREE.Vector3(0.26, 0.18, 0.20)
  const seed = (options.seed ?? (options.variant ?? 0) * 19 + 7) * 53 + (options.variant ?? 0) * 13 + 17
  const sprigCount = THREE.MathUtils.clamp(Math.round(options.sprigCount ?? 6), 4, 8)
  const rand = seededRandom(seed)

  // Clusters sit at unit scale & zero mesh rotation so leaves retain natural blade proportions.
  const clusterCrown: CrownShadingContext | undefined = crown
    ? {
        worldPos: crown.worldPos,
        crownCenter: crown.crownCenter,
        crownRadii: crown.crownRadii,
        envelope: crown.envelope ?? DEFAULT_CROWN_ENVELOPE,
      }
    : undefined

  const identityQ = new THREE.Quaternion()
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  const clusterOut = crown
    ? new THREE.Vector3(
        (crown.worldPos.x - crown.crownCenter.x) / Math.max(crown.crownRadii.x, 0.1),
        (crown.worldPos.y - crown.crownCenter.y) / Math.max(crown.crownRadii.y, 0.1) + 0.25,
        (crown.worldPos.z - crown.crownCenter.z) / Math.max(crown.crownRadii.z, 0.1),
      ).normalize()
    : new THREE.Vector3(0, 1, 0)

  const hub = new THREE.Vector3()
  const sprigDir = new THREE.Vector3()
  const leafDir = new THREE.Vector3()
  const refUp = new THREE.Vector3()
  const tangU = new THREE.Vector3()
  const tangV = new THREE.Vector3()
  const xAxis = new THREE.Vector3()
  const yAxis = new THREE.Vector3()
  const basis = new THREE.Matrix4()
  const rotQ = new THREE.Quaternion()
  const rollQ = new THREE.Quaternion()
  const mat4 = new THREE.Matrix4()
  const oneVec = new THREE.Vector3(1, 1, 1)
  const zAxis = new THREE.Vector3(0, 0, 1)

  const baseSpin = rand() * Math.PI * 2
  const avgSpread = (spread.x + spread.y + spread.z) / 3
  const bladeScale = THREE.MathUtils.clamp(avgSpread / 0.23, 0.84, 1.10)
  let leafCount = 0

  for (let s = 0; s < sprigCount; s++) {
    const isCenter = s === 0
    const az = baseSpin + (s / Math.max(1, sprigCount - 1)) * Math.PI * 2 + (rand() - 0.5) * 0.52
    const rFrac = isCenter ? 0.14 * rand() : 0.42 + rand() * 0.44
    const elev = isCenter ? 0.26 + rand() * 0.26 : -0.30 + rand() * 0.84

    // Horizontal banyan bough-pad layering: wider across X/Z, softly tiered vertically.
    hub.set(
      Math.cos(az) * Math.cos(elev) * spread.x * rFrac * 0.86,
      Math.sin(elev) * spread.y * (isCenter ? 0.42 : 0.62),
      Math.sin(az) * Math.cos(elev) * spread.z * rFrac * 0.72,
    )

    sprigDir.copy(hub)
    if (sprigDir.lengthSq() < 1e-5) sprigDir.copy(clusterOut)
    else sprigDir.normalize()
    sprigDir.lerp(clusterOut, 0.54).normalize()

    refUp.set(Math.abs(sprigDir.y) < 0.9 ? 0 : 1, Math.abs(sprigDir.y) < 0.9 ? 1 : 0, 0)
    tangU.crossVectors(refUp, sprigDir).normalize()
    tangV.crossVectors(sprigDir, tangU).normalize()

    const leavesInSprig = isCenter ? 7 : 6
    const sprigSpin = rand() * Math.PI * 2
    const sprigTint = (rand() - 0.5) * 0.065

    for (let k = 0; k < leavesInSprig; k++) {
      const isLeader = k === 0
      const fanAz = sprigSpin + (k / leavesInSprig) * Math.PI * 2 + (rand() - 0.5) * 0.34
      const fanSpread = isLeader ? 0.28 : 0.78 + rand() * 0.42
      const fanLift = isLeader ? 0.90 : 0.26 + rand() * 0.40

      leafDir
        .copy(sprigDir)
        .multiplyScalar(fanLift)
        .addScaledVector(tangU, Math.cos(fanAz) * fanSpread)
        .addScaledVector(tangV, Math.sin(fanAz) * fanSpread)
      // Gentle horizontal banyan pad fanning with subtle outer droop.
      leafDir.y = leafDir.y * 0.68 + (isCenter ? 0.14 : -0.10) + (rand() - 0.5) * 0.22
      if (leafDir.lengthSq() < 1e-6) leafDir.set(0, 1, 0)
      else leafDir.normalize()

      refUp.set(Math.abs(leafDir.y) < 0.92 ? 0 : 1, Math.abs(leafDir.y) < 0.92 ? 1 : 0, 0)
      xAxis.crossVectors(refUp, leafDir).normalize()
      yAxis.crossVectors(leafDir, xAxis).normalize()
      basis.makeBasis(xAxis, yAxis, leafDir)
      rotQ.setFromRotationMatrix(basis)
      rollQ.setFromAxisAngle(zAxis, (rand() - 0.5) * 0.64)
      rotQ.multiply(rollQ)

      const petiole = hub.clone().add(new THREE.Vector3(
        (rand() - 0.5) * 0.024,
        (rand() - 0.5) * 0.016,
        (rand() - 0.5) * 0.020,
      ))
      mat4.compose(petiole, rotQ, oneVec)

      const length = (0.146 + rand() * 0.056) * bladeScale
      const width = length * (0.65 + rand() * 0.10) // lush plump obtuse-oval Ficus microcarpa proportions
      const arch = length * (0.12 + rand() * 0.04)
      const thickness = 0.0115 * bladeScale

      appendWatertightBanyanLeaf(
        length,
        width,
        arch,
        thickness,
        mat4,
        clusterCrown,
        identityQ,
        identityQ,
        sprigTint,
        positions,
        normals,
        uvs,
        colors,
        indices,
      )
      leafCount++
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  geo.userData.canopyKind = 'banyan-leaf-spray'
  geo.userData.leafCount = leafCount
  return geo
}

/**
 * Compact watertight 5-leaf molded replica banyan rosette tuft (60 vertices, 100
 * triangles). Placed around the crown silhouette crest, side tips, and lower fringe
 * to accent the layered banyan boughs with crisp Komorebi leaf fans.
 */
export function createReplicaLeafRosetteGeometry(crown?: CrownShadingContext): THREE.BufferGeometry {
  const leafSpecs = [
    { length: 0.150, width: 0.100, arch: 0.018, yaw: 0.05, pitch: -0.18, roll: 0.02, offset: [0, 0.006, 0.012] as const },
    { length: 0.142, width: 0.095, arch: 0.016, yaw: 1.18, pitch: -0.24, roll: 0.14, offset: [0.012, 0.002, 0.005] as const },
    { length: 0.140, width: 0.095, arch: 0.016, yaw: -1.12, pitch: -0.22, roll: -0.14, offset: [-0.012, 0.002, 0.005] as const },
    { length: 0.132, width: 0.090, arch: 0.015, yaw: 2.42, pitch: -0.28, roll: 0.10, offset: [0.008, -0.004, -0.010] as const },
    { length: 0.132, width: 0.090, arch: 0.015, yaw: -2.38, pitch: -0.26, roll: -0.10, offset: [-0.008, -0.004, -0.010] as const },
  ]

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  const mat4 = new THREE.Matrix4()
  const rotQ = crown?.worldRot ? new THREE.Quaternion().setFromEuler(crown.worldRot) : new THREE.Quaternion()
  const invRotQ = rotQ.clone().invert()
  const sc = crown?.worldScale ?? new THREE.Vector3(1, 1, 1)

  for (const spec of leafSpecs) {
    mat4.makeRotationFromEuler(new THREE.Euler(spec.pitch, spec.yaw, spec.roll, 'YXZ'))
    mat4.setPosition(spec.offset[0], spec.offset[1], spec.offset[2])
    const s = (sc.x + sc.y + sc.z) / 3
    appendWatertightBanyanLeaf(
      spec.length * (crown ? 1 : s),
      spec.width * (crown ? 1 : s),
      spec.arch,
      0.013,
      mat4,
      crown,
      rotQ,
      invRotQ,
      0,
      positions,
      normals,
      uvs,
      colors,
      indices,
    )
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  geo.userData.canopyKind = 'banyan-leaf-rosette'
  geo.userData.leafCount = leafSpecs.length
  return geo
}

// ---------------------------------------------------------------------------
// Three-tier satin-matte stylized replica banyan foliage materials
// ---------------------------------------------------------------------------

type FoliageTier = 'deep' | 'mid' | 'sun'

type FoliagePalette = {
  hi: readonly [number, number, number]
  mid: readonly [number, number, number]
  lo: readonly [number, number, number]
  vein: readonly [number, number, number]
  seed: number
}

// Harmonized Komorebi satin-matte artificial banyan greens aligned per leaf blade (u=0.5 midrib, v=0..1 base->apex).
const FOLIAGE_PALETTES: Record<FoliageTier, FoliagePalette> = {
  deep: { hi: [134, 174, 96], mid: [108, 150, 82], lo: [84, 124, 68], vein: [160, 194, 118], seed: 613 },
  mid: { hi: [154, 192, 106], mid: [124, 166, 90], lo: [98, 138, 76], vein: [182, 212, 132], seed: 709 },
  sun: { hi: [176, 208, 116], mid: [144, 182, 100], lo: [114, 152, 84], vein: [204, 224, 146], seed: 823 },
}

function buildReplicaCanopyPixels(tier: FoliageTier): PixelBuffers {
  const key = `lamtsuen-replica-leafblade-${tier}-v4`
  const existing = cachedPixels.get(key)
  if (existing) return existing

  const size = 128
  const pal = FOLIAGE_PALETTES[tier]
  const color = new Uint8Array(size * size * 4)
  const bump = new Uint8Array(size * size * 4)
  const lateralOrigins = [0.16, 0.34, 0.52, 0.70]

  for (let y = 0; y < size; y++) {
    const v = y / (size - 1) // 0 = base -> 1 = obtuse rounded apex
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1) // 0 = left margin, 0.5 = midrib, 1 = right margin
      const absS = Math.abs(u - 0.5) * 2

      // Tidy molded central midrib + restrained satin lateral veins of a modern conservation replica banyan leaf.
      const midribHalfW = THREE.MathUtils.lerp(0.056, 0.020, Math.pow(v, 0.75))
      const midrib = Math.exp(-Math.pow(absS / midribHalfW, 2)) * (1 - v * 0.25)

      let lateral = 0
      for (let k = 0; k < lateralOrigins.length; k++) {
        const v0 = lateralOrigins[k]!
        const vCurve = v0 + 0.14 * absS + 0.04 * absS * absS
        const dist = Math.abs(v - vCurve)
        const veinW = THREE.MathUtils.lerp(0.024, 0.012, absS)
        const reach = (1 - THREE.MathUtils.smoothstep(absS, 0.72, 0.96)) * (1 - THREE.MathUtils.smoothstep(v, 0.80, 0.97))
        lateral = Math.max(lateral, Math.exp(-Math.pow(dist / veinW, 2)) * 0.52 * reach)
      }

      const veinMask = THREE.MathUtils.clamp(Math.max(midrib, lateral * 0.76), 0, 1)
      const satinSoft = (periodicNoise(u * 4, v * 4, 4, 4, pal.seed + 17) - 0.5) * 0.14
      const tipLift = THREE.MathUtils.smoothstep(v, 0.28, 0.96) * 0.54
      const marginLift = THREE.MathUtils.smoothstep(absS, 0.55, 0.98) * 0.16
      const baseDepth = (1 - THREE.MathUtils.smoothstep(v, 0.0, 0.34)) * 0.42
      const t = THREE.MathUtils.clamp(0.40 + tipLift + marginLift + satinSoft - baseDepth, 0, 1)

      const hiMix = THREE.MathUtils.smoothstep(t, 0.48, 0.92)
      const loMix = (1 - THREE.MathUtils.smoothstep(t, 0.12, 0.48)) * 0.72

      let r = THREE.MathUtils.lerp(pal.mid[0], pal.hi[0], hiMix)
      let g = THREE.MathUtils.lerp(pal.mid[1], pal.hi[1], hiMix)
      let b = THREE.MathUtils.lerp(pal.mid[2], pal.hi[2], hiMix)
      r = THREE.MathUtils.lerp(r, pal.lo[0], loMix)
      g = THREE.MathUtils.lerp(g, pal.lo[1], loMix)
      b = THREE.MathUtils.lerp(b, pal.lo[2], loMix)

      r = THREE.MathUtils.lerp(r, pal.vein[0], veinMask * 0.54)
      g = THREE.MathUtils.lerp(g, pal.vein[1], veinMask * 0.54)
      b = THREE.MathUtils.lerp(b, pal.vein[2], veinMask * 0.48)

      const idx = (y * size + x) * 4
      color[idx] = THREE.MathUtils.clamp(Math.round(r), 0, 212)
      color[idx + 1] = THREE.MathUtils.clamp(Math.round(g), 0, 226)
      color[idx + 2] = THREE.MathUtils.clamp(Math.round(b), 0, 152)
      color[idx + 3] = 255

      const bh = THREE.MathUtils.clamp(Math.round(124 + midrib * 54 + lateral * 28 + satinSoft * 24), 76, 200)
      bump[idx] = bump[idx + 1] = bump[idx + 2] = bh
      bump[idx + 3] = 255
    }
  }

  const buffers = { color, bump, size }
  cachedPixels.set(key, buffers)
  return buffers
}

export function createReplicaCanopyMaterials(): {
  deepLeaf: THREE.MeshStandardMaterial
  midLeaf: THREE.MeshStandardMaterial
  sunLeaf: THREE.MeshStandardMaterial
} {
  const make = (tier: FoliageTier, roughness: number) => {
    const pixels = buildReplicaCanopyPixels(tier)
    const map = makeTexture(pixels.color, pixels.size, THREE.SRGBColorSpace, 1, 1, true)
    const bump = makeTexture(pixels.bump, pixels.size, THREE.NoColorSpace, 1, 1, true)
    // Restrained satin-matte stylized artificial conservation canopy finish with soft leaf optics.
    const mat = createRitualMaterial(
      {
        color: 0xffffff,
        map,
        bumpMap: bump,
        bumpScale: 0.0036,
        roughness,
        metalness: 0,
        envMapIntensity: 0.34,
        vertexColors: true,
        side: THREE.FrontSide,
      },
      { kind: 'leaf', strength: 0.17, fiber: false },
    )
    mat.userData.treeClusterNormals = true
    mat.userData.komorebiPigment = true
    bindTextureDisposal(mat, [map, bump])
    return mat
  }

  return {
    deepLeaf: make('deep', 0.76),
    midLeaf: make('mid', 0.72),
    sunLeaf: make('sun', 0.68),
  }
}

import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import * as THREE from 'three'

type PixelBuffers = {
  color: Uint8Array
  bump: Uint8Array
  roughness: Uint8Array
  size: number
}

const cachedPixels = new Map<string, PixelBuffers>()

function hash2(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

function seededRandom(seed: number): () => number {
  let state = (seed | 0) ^ 0x9e3779b9
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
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
  repeat?: readonly [number, number],
  offset?: readonly [number, number],
  clamp = false,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array(source), size, size)
  tex.colorSpace = colorSpace
  tex.wrapS = tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping
  if (repeat) tex.repeat.set(repeat[0], repeat[1])
  if (offset) tex.offset.set(offset[0], offset[1])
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

/** Average normals across duplicate seam/pole vertices sharing identical 3D positions. */
function weldCoincidentNormals(geometry: THREE.BufferGeometry, precision = 1e4): void {
  const pos = geometry.getAttribute('position') as THREE.BufferAttribute
  const norm = geometry.getAttribute('normal') as THREE.BufferAttribute
  const accum = new Map<string, [number, number, number]>()
  const keys = new Array<string>(pos.count)

  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * precision)},${Math.round(pos.getY(i) * precision)},${Math.round(pos.getZ(i) * precision)}`
    keys[i] = key
    const entry = accum.get(key)
    const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i)
    if (entry) {
      entry[0] += nx
      entry[1] += ny
      entry[2] += nz
    } else {
      accum.set(key, [nx, ny, nz])
    }
  }

  for (let i = 0; i < pos.count; i++) {
    const entry = accum.get(keys[i]!)!
    const len = Math.hypot(entry[0], entry[1], entry[2]) || 1
    norm.setXYZ(i, entry[0] / len, entry[1] / len, entry[2] / len)
  }
  norm.needsUpdate = true
}

/** Compute signed volume of an indexed closed mesh (positive means outward FrontSide winding). */
export function computeSignedVolume(geometry: THREE.BufferGeometry): number {
  const pos = geometry.getAttribute('position') as THREE.BufferAttribute
  const idx = geometry.getIndex()
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const cross = new THREE.Vector3()
  let vol = 0
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      a.fromBufferAttribute(pos, idx.getX(i))
      b.fromBufferAttribute(pos, idx.getX(i + 1))
      c.fromBufferAttribute(pos, idx.getX(i + 2))
      cross.crossVectors(b, c)
      vol += a.dot(cross) / 6
    }
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i)
      b.fromBufferAttribute(pos, i + 1)
      c.fromBufferAttribute(pos, i + 2)
      cross.crossVectors(b, c)
      vol += a.dot(cross) / 6
    }
  }
  return vol
}

function buildOldBarkPixels(variant: 'bark' | 'highlight'): PixelBuffers {
  const key = `clootie-bark-${variant}-v2`
  const existing = cachedPixels.get(key)
  if (existing) return existing

  const size = 256
  const color = new Uint8Array(size * size * 4)
  const bump = new Uint8Array(size * size * 4)
  const roughness = new Uint8Array(size * size * 4)
  // Living weathered woodland bark anchored to warm honey-cocoa pastel tones (restrained contrast, never striped).
  const pal = variant === 'bark'
    ? { light: [188, 156, 126], mid: [170, 138, 110], warm: [178, 145, 115], dark: [132, 106, 86], lichen: [162, 174, 140], seed: 137 }
    : { light: [208, 180, 146], mid: [194, 166, 132], warm: [200, 172, 138], dark: [152, 126, 102], lichen: [178, 186, 154], seed: 251 }

  const tau = Math.PI * 2
  for (let y = 0; y < size; y++) {
    // Tube UVs map u along curve length and v around circumference.
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const meander = Math.sin(u * tau * 1.0 + 0.5) * 0.032 + (periodicNoise(u * 2, v * 4, 2, 4, pal.seed + 13) - 0.5) * 0.055
      const vw = v + meander

      const r1 = Math.sin(vw * tau * 7 + 0.8)
      const r2 = Math.sin(vw * tau * 15 + 1.9)
      const breath = 0.68 + 0.44 * periodicNoise(u * 3, v * 5, 3, 5, pal.seed + 29)
      const flutes = (0.58 * r1 + 0.42 * r2) * breath
      const streaks = (periodicNoise(u * 3, vw * 16, 3, 16, pal.seed + 53) - 0.5) * 0.72
      const warmDrift = periodicNoise(u * 3, v * 2, 3, 2, pal.seed + 71)
      const lichenMask = THREE.MathUtils.smoothstep(periodicNoise(u * 4, v * 4, 4, 4, pal.seed + 97), 0.77, 0.93) * 0.18

      const signal = THREE.MathUtils.clamp(flutes * 0.52 + streaks * 0.48, -1, 1)
      const crest = Math.max(0, signal)
      const fissure = Math.pow(Math.max(0, -signal), 1.25)

      let r = THREE.MathUtils.lerp(pal.mid[0], pal.warm[0], warmDrift * 0.50)
      let g = THREE.MathUtils.lerp(pal.mid[1], pal.warm[1], warmDrift * 0.50)
      let b = THREE.MathUtils.lerp(pal.mid[2], pal.warm[2], warmDrift * 0.50)

      r = THREE.MathUtils.lerp(r, pal.light[0], crest * 0.48)
      g = THREE.MathUtils.lerp(g, pal.light[1], crest * 0.48)
      b = THREE.MathUtils.lerp(b, pal.light[2], crest * 0.46)

      r = THREE.MathUtils.lerp(r, pal.dark[0], fissure * 0.62)
      g = THREE.MathUtils.lerp(g, pal.dark[1], fissure * 0.64)
      b = THREE.MathUtils.lerp(b, pal.dark[2], fissure * 0.66)

      r = THREE.MathUtils.lerp(r, pal.lichen[0], lichenMask)
      g = THREE.MathUtils.lerp(g, pal.lichen[1], lichenMask)
      b = THREE.MathUtils.lerp(b, pal.lichen[2], lichenMask)

      const idx = (y * size + x) * 4
      color[idx] = THREE.MathUtils.clamp(Math.round(r), 0, 225)
      color[idx + 1] = THREE.MathUtils.clamp(Math.round(g), 0, 200)
      color[idx + 2] = THREE.MathUtils.clamp(Math.round(b), 0, 170)
      color[idx + 3] = 255

      const h = THREE.MathUtils.clamp(Math.round(128 + flutes * 42 + streaks * 26), 40, 218)
      bump[idx] = bump[idx + 1] = bump[idx + 2] = h
      bump[idx + 3] = 255

      const rv = THREE.MathUtils.clamp(Math.round(236 - crest * 16 + fissure * 16), 212, 254)
      roughness[idx] = roughness[idx + 1] = roughness[idx + 2] = rv
      roughness[idx + 3] = 255
    }
  }

  const buffers = { color, bump, roughness, size }
  cachedPixels.set(key, buffers)
  return buffers
}

export function createOldTreeBarkMaterials(): {
  bark: THREE.MeshStandardMaterial
  barkHighlight: THREE.MeshStandardMaterial
} {
  const make = (variant: 'bark' | 'highlight', repeat: readonly [number, number], bumpScale: number) => {
    const pixels = buildOldBarkPixels(variant)
    const map = makeTexture(pixels.color, pixels.size, THREE.SRGBColorSpace, repeat)
    const bump = makeTexture(pixels.bump, pixels.size, THREE.NoColorSpace, repeat)
    const rough = makeTexture(pixels.roughness, pixels.size, THREE.NoColorSpace, repeat)
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map,
      bumpMap: bump,
      bumpScale,
      roughnessMap: rough,
      roughness: 0.96,
      metalness: 0,
      envMapIntensity: 0.30,
      vertexColors: true,
    })
    bindTextureDisposal(mat, [map, bump, rough])
    return mat
  }
  return {
    bark: make('bark', [3.0, 1.35], 0.0082),
    barkHighlight: make('highlight', [1.8, 1.0], 0.0064),
  }
}

/** Strictly additive vertex shading on old-tree bark tubes (root earth contact & crown canopy shadow). */
export function applyOldTreeBarkShading(geometry: THREE.BufferGeometry): void {
  const pos = geometry.getAttribute('position') as THREE.BufferAttribute
  const norm = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const ny = norm ? norm.getY(i) : 0
    // Warm earth-moss deepening near ground roots (y < 0.36) and soft canopy shade near crown throat (y > 1.72).
    const rootShade = (1 - THREE.MathUtils.smoothstep(y, 0.02, 0.36)) * 0.14
    const crownShade = THREE.MathUtils.smoothstep(y, 1.76, 2.34) * 0.12
    const underBranch = Math.max(0, -ny) * 0.08
    const shade = THREE.MathUtils.clamp(rootShade + crownShade + underBranch, 0, 0.26)
    // Slight mossy green earth-bounce tint right at ground contact.
    const earthMoss = (1 - THREE.MathUtils.smoothstep(y, 0.01, 0.20)) * 0.04
    colors[i * 3] = THREE.MathUtils.clamp(1.01 - shade * 0.85 - earthMoss * 0.6, 0.78, 1.03)
    colors[i * 3 + 1] = THREE.MathUtils.clamp(1.00 - shade * 0.88 + earthMoss * 0.35, 0.78, 1.03)
    colors[i * 3 + 2] = THREE.MathUtils.clamp(0.98 - shade * 0.92 - earthMoss * 0.4, 0.74, 1.01)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
}

export interface TaperedBranchOptions {
  tubularSegments?: number
  radialSegments?: number
  /** Gentle organic buttress fluting near `t = 0` (0..1, useful for main trunk base). */
  rootFlute?: number
  /** Subtle organic cross-section undulation (default 0.032). */
  barkIrregularity?: number
  /** Clamp vertex Y above ground so roots/flares never dip below `y = 0`. Default 0.004. */
  minY?: number
  /** Add a smoothly rounded watertight tip cap at `t = 1`. Default true. */
  roundTip?: boolean
  /** Deterministic phase offset for cross-section variation. */
  seed?: number
}

/**
 * Watertight FrontSide tapered curved trunk/bough/twig/root geometry with continuous radius
 * profile, organic cross-section variation, optional root-flare buttressing, and rounded closed tips.
 */
export function createTaperedBranchGeometry(
  points: readonly (readonly [number, number, number])[],
  radiusAt: (t: number) => number,
  options: TaperedBranchOptions = {},
): THREE.BufferGeometry {
  const tubularSegments = options.tubularSegments ?? 24
  const radialSegments = options.radialSegments ?? 10
  const rootFlute = options.rootFlute ?? 0
  const barkIrregularity = options.barkIrregularity ?? 0.032
  const minY = options.minY ?? 0.004
  const roundTip = options.roundTip ?? true
  const seed = options.seed ?? 0

  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
  )
  const frames = curve.computeFrenetFrames(tubularSegments, false)
  const cols = radialSegments + 1

  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const ringPoint = new THREE.Vector3()
  const addRing = (
    center: THREE.Vector3,
    normal: THREE.Vector3,
    binormal: THREE.Vector3,
    rBase: number,
    uCoord: number,
    fluteScale: number,
  ) => {
    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments
      const angle = v * Math.PI * 2
      const flute = fluteScale > 0
        ? 1 + fluteScale * (0.12 * Math.cos(angle * 4 + 0.45 + seed) + 0.055 * Math.sin(angle * 5 - 0.7))
        : 1
      const wobble = 1 + barkIrregularity * Math.sin(angle * 3 + uCoord * 5.2 + seed)
      const r = Math.max(0.001, rBase * flute * wobble)
      const ca = Math.cos(angle)
      const sa = Math.sin(angle)
      ringPoint
        .copy(center)
        .addScaledVector(normal, ca * r)
        .addScaledVector(binormal, sa * r)
      const clampedY = Math.max(minY, ringPoint.y)
      positions.push(ringPoint.x, clampedY, ringPoint.z)
      uvs.push(uCoord, v)
    }
  }

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments
    const center = curve.getPointAt(t)
    const fluteScale = rootFlute * Math.pow(Math.max(0, 1 - t / 0.24), 1.8)
    addRing(center, frames.normals[i]!, frames.binormals[i]!, radiusAt(t), t, fluteScale)
  }

  let ringCount = tubularSegments + 1
  const tipCenter = curve.getPointAt(1)
  const tipTangent = frames.tangents[tubularSegments]!
  const tipNormal = frames.normals[tubularSegments]!
  const tipBinormal = frames.binormals[tubularSegments]!
  const tipRadius = Math.max(0.002, radiusAt(1))

  if (roundTip) {
    // One short dome shoulder ring before closing to a rounded apex pole (no flat chopped pipe end).
    const domeCenter = tipCenter.clone().addScaledVector(tipTangent, tipRadius * 0.55)
    addRing(domeCenter, tipNormal, tipBinormal, tipRadius * 0.56, 1.02, 0)
    ringCount++
  }

  // Side quads along the tube: in right-handed Frenet frame (T, N, B),
  // (∂P/∂j) × (∂P/∂i) = +radialOutward, so (a, d, b) and (b, d, c) wind outward CCW.
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * cols + j
      const b = (i + 1) * cols + j
      const c = (i + 1) * cols + (j + 1)
      const d = i * cols + (j + 1)
      indices.push(a, d, b, b, d, c)
    }
  }

  // Start cap pole (outward normal along -T).
  const startCenter = curve.getPointAt(0)
  const startPoleIdx = positions.length / 3
  positions.push(startCenter.x, Math.max(minY, startCenter.y), startCenter.z)
  uvs.push(0, 0.5)
  for (let j = 0; j < radialSegments; j++) {
    indices.push(startPoleIdx, j + 1, j)
  }

  // End cap pole (outward normal along +T).
  const endApex = roundTip
    ? tipCenter.clone().addScaledVector(tipTangent, tipRadius * 0.92)
    : tipCenter.clone()
  const endPoleIdx = positions.length / 3
  positions.push(endApex.x, Math.max(minY, endApex.y), endApex.z)
  uvs.push(1.04, 0.5)
  const lastRingStart = (ringCount - 1) * cols
  for (let j = 0; j < radialSegments; j++) {
    indices.push(endPoleIdx, lastRingStart + j, lastRingStart + j + 1)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)

  // Guarantee outward FrontSide orientation even on degenerate/sharp curves.
  if (computeSignedVolume(geometry) < 0) {
    const idx = geometry.getIndex()!
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1)
      const c = idx.getX(i + 2)
      idx.setX(i + 1, c)
      idx.setX(i + 2, b)
    }
    idx.needsUpdate = true
  }

  geometry.computeVertexNormals()
  weldCoincidentNormals(geometry)
  applyOldTreeBarkShading(geometry)
  return geometry
}

export interface CanopyClusterOptions {
  /** Cluster center in tree-group coordinates (used to compute cohesive whole-crown normals & gradients). */
  position: readonly [number, number, number]
  /** Cluster half-extents `[rx, ry, rz]` guiding natural branching leaf-sprig spread (mesh scale stays `(1, 1, 1)`). */
  scale: readonly [number, number, number]
  /** Deterministic seed for unique organic broadleaf twig-fan arrangement. */
  seed: number
  /** Whole-crown center in tree-group coordinates for unified Komorebi canopy lighting wrap. */
  crownCenter?: readonly [number, number, number]
  /** Whole-crown vertical `[minY, maxY]` span for warm-top to cool-underside pigment ramp. */
  crownYRange?: readonly [number, number]
  /** Optional subtle warmth shift (`-0.08..+0.08`) for sunlit top vs cool underside clusters. */
  warmth?: number
  /** Approximate number of radiating mini leaf-rosette sprigs inside this bough cluster (default 6). */
  lobeCount?: number
  /** Optional world-space bounding envelope `[minX, maxX, minY, maxY, minZ, maxZ]` clamping outer leaf tips. */
  envelope?: readonly [number, number, number, number, number, number]
}

const LEAF_BASE_TRIS: readonly [number, number, number][] = [
  // Upper surface (+Y outward)
  [0, 8, 1], [1, 8, 9], [1, 9, 2], [2, 9, 3], [3, 9, 4],
  [4, 9, 5], [5, 9, 6], [6, 9, 8], [6, 8, 7], [7, 8, 0],
  // Lower surface (-Y outward)
  [0, 1, 10], [1, 11, 10], [1, 2, 11], [2, 3, 11], [3, 4, 11],
  [4, 5, 11], [5, 6, 11], [6, 10, 11], [6, 7, 10], [7, 0, 10],
]

function signedVolumeFlat(pts: readonly THREE.Vector3[], tris: readonly number[]): number {
  const cross = new THREE.Vector3()
  let vol = 0
  for (let i = 0; i < tris.length; i += 3) {
    const a = pts[tris[i]!]!
    const b = pts[tris[i + 1]!]!
    const c = pts[tris[i + 2]!]!
    cross.crossVectors(b, c)
    vol += a.dot(cross) / 6
  }
  return vol
}

/**
 * Appends one strictly watertight, closed lenticular pointed-ovate woodland broadleaf
 * blade (12 verts, 20 outward FrontSide tris) with clean blade UVs (`u = 0.5` midrib,
 * `v ∈ [0, 1]` petiole -> pointed apex) and cohesive whole-crown Komorebi normal transfer.
 */
function appendWoodlandBroadleaf(
  length: number,
  maxWidth: number,
  arch: number,
  droop: number,
  thickness: number,
  mat4: THREE.Matrix4,
  posWorld: readonly [number, number, number],
  crownCenter: readonly [number, number, number],
  crownYRange: readonly [number, number],
  sunDir: THREE.Vector3,
  warmth: number,
  sprigTint: number,
  envelope: readonly [number, number, number, number, number, number],
  outPos: number[],
  outNorm: number[],
  outUv: number[],
  outCol: number[],
  outIdx: number[],
): void {
  const hw = maxWidth * 0.5
  const ht = thickness * 0.5
  const fold = 0.14
  const y1 = arch * 0.65 + hw * fold * 0.9
  const y2 = arch * 0.94 + hw * fold * 1.25
  const y3 = arch * 0.48 + hw * fold * 0.65
  const y4 = -droop

  const localPts: readonly [number, number, number, number, number][] = [
    [0, 0, 0, 0.5, 0.0], // 0: petiole base
    [0.74 * hw, y1, 0.25 * length, 0.88, 0.25], // 1: right lower margin
    [0.98 * hw, y2, 0.48 * length, 0.99, 0.48], // 2: right widest belly
    [0.54 * hw, y3, 0.77 * length, 0.77, 0.77], // 3: right upper taper
    [0, y4, length, 0.5, 1.0], // 4: pointed ovate tip
    [-0.54 * hw, y3, 0.77 * length, 0.23, 0.77], // 5: left upper taper
    [-0.98 * hw, y2, 0.48 * length, 0.01, 0.48], // 6: left widest belly
    [-0.74 * hw, y1, 0.25 * length, 0.12, 0.25], // 7: left lower margin
    // Upper central midrib ridge (indices 8, 9)
    [0, arch * 0.54 + ht * 1.1, 0.30 * length, 0.5, 0.30],
    [0, arch * 0.78 + ht * 0.9, 0.64 * length, 0.5, 0.64],
    // Lower central midrib ridge (indices 10, 11)
    [0, arch * 0.54 - ht * 1.25, 0.30 * length, 0.5, 0.30],
    [0, arch * 0.78 - ht * 1.05, 0.64 * length, 0.5, 0.64],
  ]

  const baseIdx = outPos.length / 3
  const transformed: THREE.Vector3[] = []
  for (const [lx, ly, lz] of localPts) {
    const p = new THREE.Vector3(lx, ly, lz).applyMatrix4(mat4)
    // Keep every leaf tip cleanly inside the framed canopy envelope (never intruding on well/branch/frame edge).
    const wx = THREE.MathUtils.clamp(posWorld[0] + p.x, envelope[0], envelope[1])
    const wy = THREE.MathUtils.clamp(posWorld[1] + p.y, envelope[2], envelope[3])
    const wz = THREE.MathUtils.clamp(posWorld[2] + p.z, envelope[4], envelope[5])
    p.set(wx - posWorld[0], wy - posWorld[1], wz - posWorld[2])
    transformed.push(p)
  }

  const flatTris: number[] = []
  for (const t of LEAF_BASE_TRIS) flatTris.push(t[0], t[1], t[2])
  if (signedVolumeFlat(transformed, flatTris) < 0) {
    for (let i = 0; i < flatTris.length; i += 3) {
      const tmp = flatTris[i + 1]!
      flatTris[i + 1] = flatTris[i + 2]!
      flatTris[i + 2] = tmp
    }
  }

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

  const crownN = new THREE.Vector3()
  const dirFromCrown = new THREE.Vector3()
  const ySpan = Math.max(0.1, crownYRange[1] - crownYRange[0])

  for (let i = 0; i < transformed.length; i++) {
    const p = transformed[i]!
    const n = accNormals[i]!
    if (n.lengthSq() > 1e-12) n.normalize()
    else n.set(0, 1, 0)

    const wx = posWorld[0] + p.x
    const wy = posWorld[1] + p.y
    const wz = posWorld[2] + p.z

    // Blend local folded blade normal (28%) with whole-crown outward dome normal (72%)
    // so hundreds of crisp individual broadleaf blades share painterly Komorebi light wrap.
    crownN.set(
      (wx - crownCenter[0]) * 0.86,
      (wy - crownCenter[1]) * 1.24 + 0.34,
      (wz - crownCenter[2]) * 1.04,
    ).normalize()
    n.multiplyScalar(0.28).addScaledVector(crownN, 0.72).normalize()

    const crownH = THREE.MathUtils.clamp((wy - crownYRange[0]) / ySpan, 0, 1)
    dirFromCrown.set(wx - crownCenter[0], wy - crownCenter[1], wz - crownCenter[2])
    const radialDist = dirFromCrown.length()
    if (radialDist > 1e-4) dirFromCrown.divideScalar(radialDist)
    const sunDot = THREE.MathUtils.clamp(dirFromCrown.dot(sunDir) * 0.5 + 0.5, 0, 1)
    const outerAir = THREE.MathUtils.smoothstep(radialDist, 0.12, 0.56)

    const lu = localPts[i]![3]
    const lv = localPts[i]![4]
    const isUnderside = i >= 10

    const lightFactor = THREE.MathUtils.clamp(
      crownH * 0.50 + sunDot * 0.28 + outerAir * 0.16 + lv * 0.08 + warmth + sprigTint,
      0,
      1,
    )
    const innerAO = THREE.MathUtils.lerp(0.84, 1.03, outerAir)
    const tipWarm = THREE.MathUtils.lerp(0.93, 1.07, lv) * (isUnderside ? 0.94 : 1.0)
    const ao = innerAO * tipWarm

    const r = THREE.MathUtils.clamp(THREE.MathUtils.lerp(0.83, 1.12, Math.pow(lightFactor, 0.86)) * ao, 0.74, 1.15)
    const g = THREE.MathUtils.clamp(THREE.MathUtils.lerp(0.90, 1.11, Math.pow(lightFactor, 0.82)) * ao, 0.80, 1.13)
    const b = THREE.MathUtils.clamp(THREE.MathUtils.lerp(0.89, 0.89, Math.pow(lightFactor, 1.08)) * ao, 0.75, 0.98)

    outPos.push(p.x, p.y, p.z)
    outNorm.push(n.x, n.y, n.z)
    outUv.push(lu, lv)
    outCol.push(r, g, b)
  }

  for (const idx of flatTris) {
    outIdx.push(baseIdx + idx)
  }
}

/**
 * Watertight FrontSide layered broadleaf foliage-spray cluster geometry (ZERO spheres).
 *
 * Composes 6–7 staggered botanical twiglet rosettes (~32–42 individually arched,
 * midrib-folded pointed-ovate woodland leaves per cluster) with whole-crown outward
 * normal transfer and sunlit-crest to cool-sage-underside Komorebi shading.
 */
export function createCanopyClusterGeometry(options?: CanopyClusterOptions): THREE.BufferGeometry {
  const posWorld = options?.position ?? [0.76, 2.30, -0.22]
  const scale = options?.scale ?? [0.20, 0.14, 0.17]
  const seed = options?.seed ?? 17
  const crownCenter = options?.crownCenter ?? [0.74, 2.24, -0.21]
  const crownYRange = options?.crownYRange ?? [1.92, 2.71]
  const warmth = options?.warmth ?? 0
  const sprigCount = THREE.MathUtils.clamp(Math.round((options?.lobeCount ?? 9) * 0.84), 6, 9)
  const envelope = options?.envelope ?? ([0.055, 1.445, 1.88, 2.71, -0.58, 0.04] as const)

  const rand = seededRandom(seed * 97 + 31)
  const sunDir = new THREE.Vector3(-2.8, 4.5, 3.5).normalize()

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  const clusterOut = new THREE.Vector3(
    posWorld[0] - crownCenter[0],
    (posWorld[1] - crownCenter[1]) * 1.15 + 0.16,
    posWorld[2] - crownCenter[2],
  )
  if (clusterOut.lengthSq() < 1e-5) clusterOut.set(0, 1, 0)
  else clusterOut.normalize()

  const hubPos = new THREE.Vector3()
  const sprigOut = new THREE.Vector3()
  const leafDir = new THREE.Vector3()
  const refUp = new THREE.Vector3()
  const tangU = new THREE.Vector3()
  const tangV = new THREE.Vector3()
  const xAxis = new THREE.Vector3()
  const yAxis = new THREE.Vector3()
  const basisMat = new THREE.Matrix4()
  const rollQ = new THREE.Quaternion()
  const rotQ = new THREE.Quaternion()
  const leafMat = new THREE.Matrix4()
  const oneVec = new THREE.Vector3(1, 1, 1)
  const zAxisUnit = new THREE.Vector3(0, 0, 1)

  const baseSpin = rand() * Math.PI * 2
  const avgExt = (scale[0] + scale[1] + scale[2]) / 3
  const sizeGain = THREE.MathUtils.clamp(avgExt / 0.17, 0.78, 1.12)
  let leafCount = 0

  for (let s = 0; s < sprigCount; s++) {
    const isCenter = s === 0
    const az = baseSpin + (s / Math.max(1, sprigCount - 1)) * Math.PI * 2 + (rand() - 0.5) * 0.55
    const rFrac = isCenter ? 0.16 * rand() : 0.42 + rand() * 0.44
    const elev = isCenter ? 0.24 + rand() * 0.28 : -0.34 + rand() * 0.88

    hubPos.set(
      Math.cos(az) * Math.cos(elev) * scale[0] * rFrac,
      Math.sin(elev) * scale[1] * (isCenter ? 0.45 : 0.68),
      Math.sin(az) * Math.cos(elev) * scale[2] * rFrac,
    )

    sprigOut.copy(hubPos).normalize()
    if (sprigOut.lengthSq() < 1e-4) sprigOut.copy(clusterOut)
    sprigOut.lerp(clusterOut, 0.52).normalize()

    refUp.set(Math.abs(sprigOut.y) < 0.9 ? 0 : 1, Math.abs(sprigOut.y) < 0.9 ? 1 : 0, 0)
    tangU.crossVectors(refUp, sprigOut).normalize()
    tangV.crossVectors(sprigOut, tangU).normalize()

    const leavesInSprig = isCenter ? 7 : (s % 2 === 0 ? 6 : 6)
    const sprigSpin = rand() * Math.PI * 2
    const sprigTint = (rand() - 0.5) * 0.08

    for (let k = 0; k < leavesInSprig; k++) {
      const isLeader = k === 0
      const fanAz = sprigSpin + (k / leavesInSprig) * Math.PI * 2 + (rand() - 0.5) * 0.36
      const fanSpread = isLeader ? 0.28 : 0.76 + rand() * 0.44
      const fanLift = isLeader ? 0.92 : 0.28 + rand() * 0.42

      leafDir
        .copy(sprigOut)
        .multiplyScalar(fanLift)
        .addScaledVector(tangU, Math.cos(fanAz) * fanSpread)
        .addScaledVector(tangV, Math.sin(fanAz) * fanSpread)
      // Gentle woodland frond layering: slightly flatter horizontal spread with soft outer droop.
      leafDir.y = leafDir.y * 0.74 + (isCenter ? 0.16 : -0.10) + (rand() - 0.5) * 0.24
      if (leafDir.lengthSq() < 1e-6) leafDir.set(0, 1, 0)
      else leafDir.normalize()

      refUp.set(Math.abs(leafDir.y) < 0.92 ? 0 : 1, Math.abs(leafDir.y) < 0.92 ? 1 : 0, 0)
      xAxis.crossVectors(refUp, leafDir).normalize()
      yAxis.crossVectors(leafDir, xAxis).normalize()
      basisMat.makeBasis(xAxis, yAxis, leafDir)
      rotQ.setFromRotationMatrix(basisMat)
      const roll = (rand() - 0.5) * 0.76
      rollQ.setFromAxisAngle(zAxisUnit, roll)
      rotQ.multiply(rollQ)

      const petioleOffset = hubPos.clone().add(new THREE.Vector3(
        (rand() - 0.5) * 0.022,
        (rand() - 0.5) * 0.016,
        (rand() - 0.5) * 0.022,
      ))
      leafMat.compose(petioleOffset, rotQ, oneVec)

      const length = (0.132 + rand() * 0.058) * sizeGain
      const width = length * (0.58 + rand() * 0.12)
      const arch = length * (0.11 + rand() * 0.05)
      const droop = length * (0.08 + rand() * 0.09)
      const thickness = 0.0088 * sizeGain

      appendWoodlandBroadleaf(
        length,
        width,
        arch,
        droop,
        thickness,
        leafMat,
        posWorld,
        crownCenter,
        crownYRange,
        sunDir,
        warmth,
        sprigTint,
        envelope,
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
  geo.userData.canopyKind = 'broadleaf-spray'
  geo.userData.leafCount = leafCount
  return geo
}

type CanopyVariant = 'olive' | 'sage' | 'warmCrest'

function buildCanopyPixels(variant: CanopyVariant): PixelBuffers {
  const key = `clootie-broadleaf-${variant}-v4`
  const existing = cachedPixels.get(key)
  if (existing) return existing

  const size = 256
  const color = new Uint8Array(size * size * 4)
  const bump = new Uint8Array(size * size * 4)
  const roughness = new Uint8Array(size * size * 4)

  // Warm Komorebi woodland broadleaf palettes aligned to each blade's [u, v] (u=0.5 midrib, v=0..1 base->tip).
  const pal = variant === 'olive'
    ? { deep: [104, 146, 98], mid: [142, 182, 114], sun: [184, 214, 130], vein: [208, 226, 152], seed: 307 }
    : variant === 'sage'
      ? { deep: [94, 138, 108], mid: [130, 172, 122], sun: [170, 204, 136], vein: [196, 218, 156], seed: 431 }
      : { deep: [118, 158, 104], mid: [158, 196, 118], sun: [200, 224, 136], vein: [222, 234, 162], seed: 547 }

  const lateralOrigins = [0.12, 0.25, 0.39, 0.54, 0.69]

  for (let y = 0; y < size; y++) {
    const v = y / (size - 1) // 0 = petiole base -> 1 = pointed tip
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1) // 0 = left margin, 0.5 = midrib, 1 = right margin
      const absS = Math.abs(u - 0.5) * 2

      // Central tapering midrib + 5 pairs of soft arching pinnate woodland leaf veins.
      const midribHalfW = THREE.MathUtils.lerp(0.055, 0.018, Math.pow(v, 0.72))
      const midrib = Math.exp(-Math.pow(absS / midribHalfW, 2)) * (1 - v * 0.22)

      let lateral = 0
      for (let k = 0; k < lateralOrigins.length; k++) {
        const v0 = lateralOrigins[k]!
        const vCurve = v0 + 0.16 * absS + 0.05 * absS * absS - 0.015 * Math.sin(absS * Math.PI)
        const dist = Math.abs(v - vCurve)
        const veinW = THREE.MathUtils.lerp(0.020, 0.010, absS)
        const reach = (1 - THREE.MathUtils.smoothstep(absS, 0.76, 0.98)) * (1 - THREE.MathUtils.smoothstep(v, 0.80, 0.98))
        lateral = Math.max(lateral, Math.exp(-Math.pow(dist / veinW, 2)) * 0.68 * reach)
      }

      const veinMask = THREE.MathUtils.clamp(Math.max(midrib, lateral * 0.82), 0, 1)
      const softMottle = periodicNoise(u * 4, v * 5, 4, 5, pal.seed + 19) - 0.5
      const fineGrain = periodicNoise(u * 9, v * 11, 9, 11, pal.seed + 43) - 0.5

      const tipGlow = THREE.MathUtils.smoothstep(v, 0.32, 0.96) * 0.58
      const marginAir = THREE.MathUtils.smoothstep(absS, 0.52, 0.98) * 0.22
      const baseDepth = (1 - THREE.MathUtils.smoothstep(v, 0.0, 0.34)) * 0.44
      const sunMix = THREE.MathUtils.clamp(0.36 + tipGlow + marginAir + softMottle * 0.22 - baseDepth, 0, 1)

      let r = THREE.MathUtils.lerp(pal.deep[0], pal.mid[0], THREE.MathUtils.clamp(sunMix * 1.4, 0, 1))
      let g = THREE.MathUtils.lerp(pal.deep[1], pal.mid[1], THREE.MathUtils.clamp(sunMix * 1.4, 0, 1))
      let b = THREE.MathUtils.lerp(pal.deep[2], pal.mid[2], THREE.MathUtils.clamp(sunMix * 1.4, 0, 1))

      const hiMix = THREE.MathUtils.smoothstep(sunMix, 0.44, 0.96)
      r = THREE.MathUtils.lerp(r, pal.sun[0], hiMix * 0.74)
      g = THREE.MathUtils.lerp(g, pal.sun[1], hiMix * 0.74)
      b = THREE.MathUtils.lerp(b, pal.sun[2], hiMix * 0.68)

      r = THREE.MathUtils.lerp(r, pal.vein[0], veinMask * 0.62) + fineGrain * 5
      g = THREE.MathUtils.lerp(g, pal.vein[1], veinMask * 0.62) + fineGrain * 6
      b = THREE.MathUtils.lerp(b, pal.vein[2], veinMask * 0.56) + fineGrain * 4

      const idx = (y * size + x) * 4
      color[idx] = THREE.MathUtils.clamp(Math.round(r), 0, 224)
      color[idx + 1] = THREE.MathUtils.clamp(Math.round(g), 0, 232)
      color[idx + 2] = THREE.MathUtils.clamp(Math.round(b), 0, 174)
      color[idx + 3] = 255

      const h = THREE.MathUtils.clamp(Math.round(124 + midrib * 64 + lateral * 36 + softMottle * 12), 54, 220)
      bump[idx] = bump[idx + 1] = bump[idx + 2] = h
      bump[idx + 3] = 255

      const rv = THREE.MathUtils.clamp(Math.round(188 + veinMask * 26 - tipGlow * 14 + softMottle * 14), 156, 236)
      roughness[idx] = roughness[idx + 1] = roughness[idx + 2] = rv
      roughness[idx + 3] = 255
    }
  }

  const buffers = { color, bump, roughness, size }
  cachedPixels.set(key, buffers)
  return buffers
}

export function createCanopyMaterials(): {
  olive: THREE.MeshStandardMaterial
  sage: THREE.MeshStandardMaterial
  warmCrest: THREE.MeshStandardMaterial
} {
  const make = (variant: CanopyVariant) => {
    const pixels = buildCanopyPixels(variant)
    const map = makeTexture(pixels.color, pixels.size, THREE.SRGBColorSpace, [1, 1], undefined, true)
    const bump = makeTexture(pixels.bump, pixels.size, THREE.NoColorSpace, [1, 1], undefined, true)
    const rough = makeTexture(pixels.roughness, pixels.size, THREE.NoColorSpace, [1, 1], undefined, true)
    const mat = createRitualMaterial(
      {
        color: 0xffffff,
        map,
        bumpMap: bump,
        bumpScale: 0.0048,
        roughnessMap: rough,
        roughness: 0.78,
        metalness: 0,
        envMapIntensity: 0.30,
        vertexColors: true,
        side: THREE.FrontSide,
      },
      { kind: 'leaf', strength: 0.22, fiber: false },
    )
    // Trigger shared tree-foliage wrapped diffuse in toon-soft for soft Komorebi canopy light.
    mat.userData.treeClusterNormals = true
    mat.userData.komorebiPigment = true
    bindTextureDisposal(mat, [map, bump, rough])
    return mat
  }
  return {
    olive: make('olive'),
    sage: make('sage'),
    warmCrest: make('warmCrest'),
  }
}

export interface MossCushionOptions {
  /** Cushion extents `[rx, height, rz]` baked into geometry with base resting flush at `y = 0`. */
  scale?: readonly [number, number, number]
  /** Deterministic seed for irregular multi-mound moss silhouette. */
  seed?: number
}

/**
 * Watertight irregular multi-mound moss cushion grounded flush at `y = 0`
 * (replaces flattened macaron spheres at the root flare).
 */
export function createMossClusterGeometry(options?: MossCushionOptions): THREE.BufferGeometry {
  const scale = options?.scale ?? [0.11, 0.048, 0.085]
  const seed = options?.seed ?? 11
  const rand = seededRandom(seed * 53 + 19)

  // 4 overlapping irregular mound centers so plan-view footprint is clover/kidney-shaped, never circular.
  const mounds = Array.from({ length: 4 }, (_, k) => {
    const ang = (k / 4) * Math.PI * 2 + rand() * 0.9
    const dist = k === 0 ? 0.14 : 0.42 + rand() * 0.26
    return {
      x: Math.cos(ang) * dist,
      z: Math.sin(ang) * dist,
      h: k === 0 ? 0.98 : 0.62 + rand() * 0.34,
      w: 0.36 + rand() * 0.18,
    }
  })

  const geo = new THREE.SphereGeometry(1, 18, 12)
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  const phase = seed * 0.87

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i)
    const vy = pos.getY(i)
    const vz = pos.getZ(i)
    const len = Math.hypot(vx, vy, vz) || 1
    const nx = vx / len
    const ny = vy / len
    const nz = vz / len

    // Plan-view irregular edge contour.
    const radial = Math.hypot(nx, nz)
    const planWobble = 0.78
      + 0.14 * Math.sin(nx * 3.4 - nz * 2.8 + phase)
      + 0.08 * Math.cos(nz * 4.7 + nx * 3.1 - phase)
    const px = nx * planWobble
    const pz = nz * planWobble

    // Grounded cushion profile: bottom sits cleanly flat near y = 0; top rises into overlapping velvety hummocks.
    let yLocal: number
    if (ny <= 0) {
      yLocal = (1 + ny) * 0.045
    } else {
      let moundSum = 0
      for (const m of mounds) {
        const d2 = (px - m.x) * (px - m.x) + (pz - m.z) * (pz - m.z)
        moundSum = Math.max(moundSum, m.h * Math.exp(-d2 / m.w))
      }
      const tuft = 0.07 * Math.sin(nx * 6.2 + nz * 5.4 + phase) * (1 - radial * 0.35)
      const dome = Math.pow(ny, 0.72)
      yLocal = THREE.MathUtils.clamp(0.045 + dome * (0.42 + 0.56 * moundSum + tuft), 0.045, 1.0)
    }

    pos.setXYZ(i, px * scale[0], yLocal * scale[1], pz * scale[2])
  }
  pos.needsUpdate = true
  geo.computeVertexNormals()
  weldCoincidentNormals(geo)

  const norm = geo.getAttribute('normal') as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const nVec = new THREE.Vector3()
  const upBias = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < pos.count; i++) {
    const h = THREE.MathUtils.clamp(pos.getY(i) / Math.max(0.01, scale[1]), 0, 1)
    nVec.fromBufferAttribute(norm, i)
    if (h > 0.08) {
      nVec.lerp(upBias, 0.25).normalize()
      norm.setXYZ(i, nVec.x, nVec.y, nVec.z)
    }
    // Soft woodland earth shadow at root-ground seam -> warm sunlit pistachio-moss velvet crest.
    colors[i * 3] = THREE.MathUtils.lerp(0.78, 1.08, Math.pow(h, 0.78))
    colors[i * 3 + 1] = THREE.MathUtils.lerp(0.84, 1.09, Math.pow(h, 0.74))
    colors[i * 3 + 2] = THREE.MathUtils.lerp(0.76, 0.92, Math.pow(h, 0.95))
  }
  norm.needsUpdate = true
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geo
}

/** Velvety stylized moss pile material with soft matte wrap lighting. */
export function createMossMaterial(): THREE.MeshStandardMaterial {
  const key = 'clootie-moss-pile-v2'
  let cached = cachedPixels.get(key)
  if (!cached) {
    const size = 128
    const color = new Uint8Array(size * size * 4)
    const bump = new Uint8Array(size * size * 4)
    const roughness = new Uint8Array(size * size * 4)
    // Bright pastel pistachio-matcha moss tones anchored to the meadow & warm bark.
    const sun = [178, 206, 126] as const
    const mid = [142, 176, 110] as const
    const deep = [104, 138, 94] as const

    for (let y = 0; y < size; y++) {
      const v = y / size
      for (let x = 0; x < size; x++) {
        const u = x / size
        const clump = periodicNoise(u * 6, v * 6, 6, 6, 601)
        const pile = periodicNoise(u * 18, v * 18, 18, 18, 631)
        const mixVal = THREE.MathUtils.clamp(clump * 0.58 + pile * 0.42, 0, 1)
        const hi = THREE.MathUtils.smoothstep(mixVal, 0.50, 0.88)
        const lo = (1 - THREE.MathUtils.smoothstep(mixVal, 0.16, 0.52)) * 0.82

        let r = THREE.MathUtils.lerp(mid[0], sun[0], hi)
        let g = THREE.MathUtils.lerp(mid[1], sun[1], hi)
        let b = THREE.MathUtils.lerp(mid[2], sun[2], hi)
        r = THREE.MathUtils.lerp(r, deep[0], lo)
        g = THREE.MathUtils.lerp(g, deep[1], lo)
        b = THREE.MathUtils.lerp(b, deep[2], lo)

        const idx = (y * size + x) * 4
        color[idx] = THREE.MathUtils.clamp(Math.round(r), 0, 218)
        color[idx + 1] = THREE.MathUtils.clamp(Math.round(g), 0, 226)
        color[idx + 2] = THREE.MathUtils.clamp(Math.round(b), 0, 160)
        color[idx + 3] = 255

        const h = THREE.MathUtils.clamp(Math.round(128 + (pile - 0.5) * 56 + (clump - 0.5) * 28), 58, 204)
        bump[idx] = bump[idx + 1] = bump[idx + 2] = h
        bump[idx + 3] = 255
        roughness[idx] = roughness[idx + 1] = roughness[idx + 2] = 244
        roughness[idx + 3] = 255
      }
    }
    cached = { color, bump, roughness, size }
    cachedPixels.set(key, cached)
  }

  const map = makeTexture(cached.color, cached.size, THREE.SRGBColorSpace, [2, 2])
  const bump = makeTexture(cached.bump, cached.size, THREE.NoColorSpace, [2, 2])
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap: bump,
    bumpScale: 0.0055,
    roughness: 0.96,
    metalness: 0,
    envMapIntensity: 0.24,
    vertexColors: true,
  })
  mat.userData.treeClusterNormals = true
  mat.userData.komorebiPigment = true
  bindTextureDisposal(mat, [map, bump])
  return mat
}

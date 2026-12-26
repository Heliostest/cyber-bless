/**
 * Triangle-mesh geometry kernel for scene audits: world-space triangle
 * extraction, a per-mesh BVH, exact mesh-to-mesh surface clearance and
 * coplanar triangle overlap.
 *
 * The BVH, point/segment/triangle distance, triangle crossing test and
 * coplanar clipping are ported from scene-stickers
 * `tools/content-factory/src/scene-geometry.ts` at commit 32820f31 (same
 * maintainers). Changes: the input is a live THREE.Mesh instead of GLB bytes,
 * InstancedMesh instances are expanded, and the clipping area floor is
 * lowered from 0.01 cm² to 1 mm² for centimetre-scale ritual objects.
 */
import * as THREE from 'three'

export type Vec3Tuple = [number, number, number]

export type KernelMesh = {
  object: THREE.Mesh
  triCount: number
  /** 9 numbers per triangle, world space. */
  positions: Float64Array
  /** Unit face normal per triangle (3 numbers). */
  normals: Float64Array
  /** min xyz, max xyz per triangle. */
  triBounds: Float64Array
  bvhBounds: Float64Array
  bvhLeft: Int32Array
  bvhRight: Int32Array
  bvhOrder: Int32Array
  boundsMin: Vec3Tuple
  boundsMax: Vec3Tuple
}

/** Safety cap; larger meshes are sampled by skipping triangles evenly. */
export const MAX_TRIANGLES_PER_MESH = 200_000

export function prepareKernelMesh(mesh: THREE.Mesh): KernelMesh {
  const geometry = mesh.geometry as THREE.BufferGeometry
  const position = geometry.getAttribute('position') as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined
  const index = geometry.getIndex()
  const matrices: THREE.Matrix4[] = []
  const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : undefined
  if (instanced) {
    const local = new THREE.Matrix4()
    for (let i = 0; i < instanced.count; i++) {
      instanced.getMatrixAt(i, local)
      matrices.push(new THREE.Matrix4().multiplyMatrices(mesh.matrixWorld, local))
    }
  } else matrices.push(mesh.matrixWorld)

  const start = Math.max(0, geometry.drawRange.start)
  const available = position ? (index ? index.count : position.count) : 0
  const end = Math.min(available, start + (Number.isFinite(geometry.drawRange.count) ? geometry.drawRange.count : available))
  const localTris = Math.max(0, Math.floor((end - start) / 3))
  const wanted = localTris * matrices.length
  const stride = wanted > MAX_TRIANGLES_PER_MESH ? Math.ceil(wanted / MAX_TRIANGLES_PER_MESH) : 1
  const triCount = position ? Math.ceil(wanted / stride) : 0

  const positions = new Float64Array(triCount * 9)
  const normals = new Float64Array(triCount * 3)
  const triBounds = new Float64Array(triCount * 6)
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3()
  const min: Vec3Tuple = [Infinity, Infinity, Infinity], max: Vec3Tuple = [-Infinity, -Infinity, -Infinity]
  let t = 0
  if (position) {
    for (let k = 0; k < wanted && t < triCount; k += stride) {
      const matrix = matrices[Math.floor(k / localTris)]!
      const tri = k % localTris
      const base = start + tri * 3
      const i0 = index ? index.getX(base) : base, i1 = index ? index.getX(base + 1) : base + 1, i2 = index ? index.getX(base + 2) : base + 2
      if (i0 >= position.count || i1 >= position.count || i2 >= position.count) continue
      a.fromBufferAttribute(position, i0).applyMatrix4(matrix)
      b.fromBufferAttribute(position, i1).applyMatrix4(matrix)
      c.fromBufferAttribute(position, i2).applyMatrix4(matrix)
      if (![a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z].every(Number.isFinite)) continue
      n.subVectors(b, a).cross(e.subVectors(c, a))
      const len = n.length()
      if (len < 1e-14) continue
      n.divideScalar(len)
      const p = t * 9
      positions[p] = a.x; positions[p + 1] = a.y; positions[p + 2] = a.z
      positions[p + 3] = b.x; positions[p + 4] = b.y; positions[p + 5] = b.z
      positions[p + 6] = c.x; positions[p + 7] = c.y; positions[p + 8] = c.z
      normals[t * 3] = n.x; normals[t * 3 + 1] = n.y; normals[t * 3 + 2] = n.z
      const tb = t * 6
      for (let axis = 0; axis < 3; axis++) {
        const lo = Math.min(positions[p + axis]!, positions[p + 3 + axis]!, positions[p + 6 + axis]!)
        const hi = Math.max(positions[p + axis]!, positions[p + 3 + axis]!, positions[p + 6 + axis]!)
        triBounds[tb + axis] = lo
        triBounds[tb + 3 + axis] = hi
        if (lo < min[axis]) min[axis] = lo
        if (hi > max[axis]) max[axis] = hi
      }
      t++
    }
  }
  const used = t
  const bvh = buildBvh(used, triBounds)
  return {
    object: mesh,
    triCount: used,
    positions: positions.subarray(0, used * 9),
    normals: normals.subarray(0, used * 3),
    triBounds: triBounds.subarray(0, used * 6),
    ...bvh,
    boundsMin: min,
    boundsMax: max,
  }
}

function buildBvh(triCount: number, triBounds: Float64Array) {
  const order = new Int32Array(triCount)
  const centroids = new Float64Array(triCount * 3)
  for (let i = 0; i < triCount; i++) {
    order[i] = i
    const b = i * 6
    centroids[i * 3] = 0.5 * (triBounds[b]! + triBounds[b + 3]!)
    centroids[i * 3 + 1] = 0.5 * (triBounds[b + 1]! + triBounds[b + 4]!)
    centroids[i * 3 + 2] = 0.5 * (triBounds[b + 2]! + triBounds[b + 5]!)
  }
  const maxNodes = Math.max(1, triCount * 2)
  const bounds = new Float64Array(maxNodes * 6)
  const left = new Int32Array(maxNodes)
  const right = new Int32Array(maxNodes)
  let nodeCount = 0

  function build(start: number, end: number): number {
    const node = nodeCount++
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
    let cMinX = Infinity, cMinY = Infinity, cMinZ = Infinity, cMaxX = -Infinity, cMaxY = -Infinity, cMaxZ = -Infinity
    for (let i = start; i < end; i++) {
      const t = order[i]!, b = t * 6
      minX = Math.min(minX, triBounds[b]!); minY = Math.min(minY, triBounds[b + 1]!); minZ = Math.min(minZ, triBounds[b + 2]!)
      maxX = Math.max(maxX, triBounds[b + 3]!); maxY = Math.max(maxY, triBounds[b + 4]!); maxZ = Math.max(maxZ, triBounds[b + 5]!)
      const cx = centroids[t * 3]!, cy = centroids[t * 3 + 1]!, cz = centroids[t * 3 + 2]!
      cMinX = Math.min(cMinX, cx); cMinY = Math.min(cMinY, cy); cMinZ = Math.min(cMinZ, cz)
      cMaxX = Math.max(cMaxX, cx); cMaxY = Math.max(cMaxY, cy); cMaxZ = Math.max(cMaxZ, cz)
    }
    const nb = node * 6
    bounds[nb] = minX; bounds[nb + 1] = minY; bounds[nb + 2] = minZ
    bounds[nb + 3] = maxX; bounds[nb + 4] = maxY; bounds[nb + 5] = maxZ
    const count = end - start
    if (count <= 6) {
      left[node] = -(start + 1)
      right[node] = count
      return node
    }
    const sx = cMaxX - cMinX, sy = cMaxY - cMinY, sz = cMaxZ - cMinZ
    const axis = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2
    const span = axis === 0 ? sx : axis === 1 ? sy : sz
    let mid: number
    if (span < 1e-9) mid = start + (count >> 1)
    else {
      const split = 0.5 * (axis === 0 ? cMinX + cMaxX : axis === 1 ? cMinY + cMaxY : cMinZ + cMaxZ)
      let i = start, j = end - 1
      while (i <= j) {
        while (i <= j && centroids[order[i]! * 3 + axis]! < split) i++
        while (i <= j && centroids[order[j]! * 3 + axis]! >= split) j--
        if (i < j) { const tmp = order[i]!; order[i] = order[j]!; order[j] = tmp; i++; j-- }
      }
      mid = i === start || i === end ? start + (count >> 1) : i
    }
    left[node] = build(start, mid)
    right[node] = build(mid, end)
    return node
  }

  if (triCount > 0) build(0, triCount)
  return {
    bvhBounds: bounds.subarray(0, nodeCount * 6),
    bvhLeft: left.subarray(0, nodeCount),
    bvhRight: right.subarray(0, nodeCount),
    bvhOrder: order,
  }
}

export function boxesOverlap(a: ArrayLike<number>, ao: number, b: ArrayLike<number>, bo: number, margin = 0): boolean {
  return a[ao]! - margin <= b[bo + 3]! && a[ao + 3]! + margin >= b[bo]!
    && a[ao + 1]! - margin <= b[bo + 4]! && a[ao + 4]! + margin >= b[bo + 1]!
    && a[ao + 2]! - margin <= b[bo + 5]! && a[ao + 5]! + margin >= b[bo + 2]!
}

export function boxPairDistanceSq(a: ArrayLike<number>, ao: number, b: ArrayLike<number>, bo: number): number {
  const dx = Math.max(0, a[ao]! - b[bo + 3]!, b[bo]! - a[ao + 3]!)
  const dy = Math.max(0, a[ao + 1]! - b[bo + 4]!, b[bo + 1]! - a[ao + 4]!)
  const dz = Math.max(0, a[ao + 2]! - b[bo + 5]!, b[bo + 2]! - a[ao + 5]!)
  return dx * dx + dy * dy + dz * dz
}

export function meshBoundsGap(a: KernelMesh, b: KernelMesh): number {
  return Math.sqrt(boxPairDistanceSq([...a.boundsMin, ...a.boundsMax], 0, [...b.boundsMin, ...b.boundsMax], 0))
}

/** Exact squared distance from a point to a triangle. */
export function pointTriangleDistSq(
  px: number, py: number, pz: number,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
): number {
  const abx = bx - ax, aby = by - ay, abz = bz - az
  const acx = cx - ax, acy = cy - ay, acz = cz - az
  const apx = px - ax, apy = py - ay, apz = pz - az
  const d1 = abx * apx + aby * apy + abz * apz
  const d2 = acx * apx + acy * apy + acz * apz
  if (d1 <= 0 && d2 <= 0) return apx * apx + apy * apy + apz * apz
  const bpx = px - bx, bpy = py - by, bpz = pz - bz
  const d3 = abx * bpx + aby * bpy + abz * bpz
  const d4 = acx * bpx + acy * bpy + acz * bpz
  if (d3 >= 0 && d4 <= d3) return bpx * bpx + bpy * bpy + bpz * bpz
  const vc = d1 * d4 - d3 * d2
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3)
    const dx = px - (ax + v * abx), dy = py - (ay + v * aby), dz = pz - (az + v * abz)
    return dx * dx + dy * dy + dz * dz
  }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz
  const d5 = abx * cpx + aby * cpy + abz * cpz
  const d6 = acx * cpx + acy * cpy + acz * cpz
  if (d6 >= 0 && d5 <= d6) return cpx * cpx + cpy * cpy + cpz * cpz
  const vb = d5 * d2 - d1 * d6
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6)
    const dx = px - (ax + w * acx), dy = py - (ay + w * acy), dz = pz - (az + w * acz)
    return dx * dx + dy * dy + dz * dz
  }
  const va = d3 * d6 - d5 * d4
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6))
    const dx = px - (bx + w * (cx - bx)), dy = py - (by + w * (cy - by)), dz = pz - (bz + w * (cz - bz))
    return dx * dx + dy * dy + dz * dz
  }
  const denom = 1 / (va + vb + vc)
  const v = vb * denom, w = vc * denom
  const dx = px - (ax + abx * v + acx * w), dy = py - (ay + aby * v + acy * w), dz = pz - (az + abz * v + acz * w)
  return dx * dx + dy * dy + dz * dz
}

function segmentSegmentDistSq(
  p0x: number, p0y: number, p0z: number, p1x: number, p1y: number, p1z: number,
  q0x: number, q0y: number, q0z: number, q1x: number, q1y: number, q1z: number,
): number {
  const ux = p1x - p0x, uy = p1y - p0y, uz = p1z - p0z
  const vx = q1x - q0x, vy = q1y - q0y, vz = q1z - q0z
  const wx = p0x - q0x, wy = p0y - q0y, wz = p0z - q0z
  const a = ux * ux + uy * uy + uz * uz, b = ux * vx + uy * vy + uz * vz, c = vx * vx + vy * vy + vz * vz
  const d = ux * wx + uy * wy + uz * wz, e = vx * wx + vy * wy + vz * wz
  const D = a * c - b * b
  let sN: number, sD = D, tN: number, tD = D
  if (D < 1e-12) { sN = 0; sD = 1; tN = e; tD = c }
  else {
    sN = b * e - c * d
    tN = a * e - b * d
    if (sN < 0) { sN = 0; tN = e; tD = c }
    else if (sN > sD) { sN = sD; tN = e + b; tD = c }
  }
  if (tN < 0) {
    tN = 0
    if (-d < 0) sN = 0
    else if (-d > a) sN = sD
    else { sN = -d; sD = a }
  } else if (tN > tD) {
    tN = tD
    if (-d + b < 0) sN = 0
    else if (-d + b > a) sN = sD
    else { sN = -d + b; sD = a }
  }
  const sc = Math.abs(sN) < 1e-12 ? 0 : sN / sD
  const tc = Math.abs(tN) < 1e-12 ? 0 : tN / tD
  const dx = wx + sc * ux - tc * vx, dy = wy + sc * uy - tc * vy, dz = wz + sc * uz - tc * vz
  return dx * dx + dy * dy + dz * dz
}

function trianglesCross(pa: Float64Array, ta: number, na: Float64Array, pb: Float64Array, tb: number, nb: Float64Array): boolean {
  const nax = na[ta * 3]!, nay = na[ta * 3 + 1]!, naz = na[ta * 3 + 2]!
  const nbx = nb[tb * 3]!, nby = nb[tb * 3 + 1]!, nbz = nb[tb * 3 + 2]!
  if (Math.abs(nax * nbx + nay * nby + naz * nbz) >= 0.995) return false
  const a = ta * 9, b = tb * 9, eps = 1e-9
  const dA = -(nax * pa[a]! + nay * pa[a + 1]! + naz * pa[a + 2]!)
  const s0 = nax * pb[b]! + nay * pb[b + 1]! + naz * pb[b + 2]! + dA
  const s1 = nax * pb[b + 3]! + nay * pb[b + 4]! + naz * pb[b + 5]! + dA
  const s2 = nax * pb[b + 6]! + nay * pb[b + 7]! + naz * pb[b + 8]! + dA
  if ((s0 > eps && s1 > eps && s2 > eps) || (s0 < -eps && s1 < -eps && s2 < -eps)) return false
  const dB = -(nbx * pb[b]! + nby * pb[b + 1]! + nbz * pb[b + 2]!)
  const r0 = nbx * pa[a]! + nby * pa[a + 1]! + nbz * pa[a + 2]! + dB
  const r1 = nbx * pa[a + 3]! + nby * pa[a + 4]! + nbz * pa[a + 5]! + dB
  const r2 = nbx * pa[a + 6]! + nby * pa[a + 7]! + nbz * pa[a + 8]! + dB
  if ((r0 > eps && r1 > eps && r2 > eps) || (r0 < -eps && r1 < -eps && r2 < -eps)) return false
  // Both triangles straddle the other's plane: compare their intervals on the intersection line.
  const lx = nay * nbz - naz * nby, ly = naz * nbx - nax * nbz, lz = nax * nby - nay * nbx
  const span = (p: Float64Array, o: number, s: [number, number, number]): [number, number] | null => {
    const proj = [0, 1, 2].map(i => p[o + i * 3]! * lx + p[o + i * 3 + 1]! * ly + p[o + i * 3 + 2]! * lz)
    const ts: number[] = []
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3
      if (Math.abs(s[i]!) <= eps) ts.push(proj[i]!)
      if ((s[i]! > eps && s[j]! < -eps) || (s[i]! < -eps && s[j]! > eps)) ts.push(proj[i]! + (proj[j]! - proj[i]!) * (s[i]! / (s[i]! - s[j]!)))
    }
    return ts.length ? [Math.min(...ts), Math.max(...ts)] : null
  }
  const ia = span(pa, a, [r0, r1, r2]), ib = span(pb, b, [s0, s1, s2])
  return Boolean(ia && ib && Math.min(ia[1], ib[1]) - Math.max(ia[0], ib[0]) > 1e-12)
}

function triangleTriangleDistSq(pa: Float64Array, ta: number, na: Float64Array, pb: Float64Array, tb: number, nb: Float64Array): number {
  if (trianglesCross(pa, ta, na, pb, tb, nb)) return 0
  const a = ta * 9, b = tb * 9
  let best = Infinity
  for (let i = 0; i < 3; i++) {
    best = Math.min(best,
      pointTriangleDistSq(pa[a + i * 3]!, pa[a + i * 3 + 1]!, pa[a + i * 3 + 2]!, pb[b]!, pb[b + 1]!, pb[b + 2]!, pb[b + 3]!, pb[b + 4]!, pb[b + 5]!, pb[b + 6]!, pb[b + 7]!, pb[b + 8]!),
      pointTriangleDistSq(pb[b + i * 3]!, pb[b + i * 3 + 1]!, pb[b + i * 3 + 2]!, pa[a]!, pa[a + 1]!, pa[a + 2]!, pa[a + 3]!, pa[a + 4]!, pa[a + 5]!, pa[a + 6]!, pa[a + 7]!, pa[a + 8]!))
  }
  if (best === 0) return 0
  for (let i = 0; i < 3; i++) {
    const i2 = (i + 1) % 3
    for (let j = 0; j < 3; j++) {
      const j2 = (j + 1) % 3
      best = Math.min(best, segmentSegmentDistSq(
        pa[a + i * 3]!, pa[a + i * 3 + 1]!, pa[a + i * 3 + 2]!, pa[a + i2 * 3]!, pa[a + i2 * 3 + 1]!, pa[a + i2 * 3 + 2]!,
        pb[b + j * 3]!, pb[b + j * 3 + 1]!, pb[b + j * 3 + 2]!, pb[b + j2 * 3]!, pb[b + j2 * 3 + 1]!, pb[b + j2 * 3 + 2]!))
    }
  }
  return best
}

/** Branch-and-bound minimum surface distance; Infinity when farther than maxDist. */
export function minMeshClearance(meshA: KernelMesh, meshB: KernelMesh, maxDist: number): number {
  if (!meshA.triCount || !meshB.triCount) return Infinity
  let bestSq = maxDist * maxDist
  if (boxPairDistanceSq(meshA.bvhBounds, 0, meshB.bvhBounds, 0) > bestSq) return Infinity
  const stack: [number, number, number][] = [[0, 0, 0]]
  while (stack.length) {
    const [na, nb, lowerSq] = stack.pop()!
    if (lowerSq > bestSq) continue
    const la = meshA.bvhLeft[na]!, lb = meshB.bvhLeft[nb]!
    if (la <= 0 && lb <= 0) {
      const startA = -la - 1, countA = meshA.bvhRight[na]!, startB = -lb - 1, countB = meshB.bvhRight[nb]!
      for (let i = 0; i < countA; i++) {
        const ta = meshA.bvhOrder[startA + i]!
        for (let j = 0; j < countB; j++) {
          const tb = meshB.bvhOrder[startB + j]!
          if (boxPairDistanceSq(meshA.triBounds, ta * 6, meshB.triBounds, tb * 6) > bestSq) continue
          const dSq = triangleTriangleDistSq(meshA.positions, ta, meshA.normals, meshB.positions, tb, meshB.normals)
          if (dSq < bestSq) { bestSq = dSq; if (bestSq <= 1e-12) return 0 }
        }
      }
      continue
    }
    const splitA = lb <= 0 || (la > 0 && meshA.bvhBounds[na * 6 + 3]! - meshA.bvhBounds[na * 6]! >= meshB.bvhBounds[nb * 6 + 3]! - meshB.bvhBounds[nb * 6]!)
    const pairs: [number, number][] = splitA ? [[la, nb], [meshA.bvhRight[na]!, nb]] : [[na, lb], [na, meshB.bvhRight[nb]!]]
    const scored = pairs.map(([x, y]) => [x, y, boxPairDistanceSq(meshA.bvhBounds, x * 6, meshB.bvhBounds, y * 6)] as [number, number, number])
    scored.sort((p, q) => q[2] - p[2])
    for (const entry of scored) if (entry[2] <= bestSq) stack.push(entry)
  }
  const dist = Math.sqrt(bestSq)
  return dist <= maxDist ? dist : Infinity
}

/** Minimum distance from a world point to a mesh surface (Infinity beyond maxDist). */
export function pointMeshDistance(mesh: KernelMesh, point: Vec3Tuple, maxDist: number): number {
  if (!mesh.triCount) return Infinity
  let bestSq = maxDist * maxDist
  const box = [point[0], point[1], point[2], point[0], point[1], point[2]]
  const stack = [0]
  while (stack.length) {
    const node = stack.pop()!
    if (boxPairDistanceSq(mesh.bvhBounds, node * 6, box, 0) > bestSq) continue
    const l = mesh.bvhLeft[node]!
    if (l <= 0) {
      const start = -l - 1, count = mesh.bvhRight[node]!
      for (let i = 0; i < count; i++) {
        const t = mesh.bvhOrder[start + i]!, p = t * 9, q = mesh.positions
        bestSq = Math.min(bestSq, pointTriangleDistSq(point[0], point[1], point[2], q[p]!, q[p + 1]!, q[p + 2]!, q[p + 3]!, q[p + 4]!, q[p + 5]!, q[p + 6]!, q[p + 7]!, q[p + 8]!))
      }
    } else stack.push(l, mesh.bvhRight[node]!)
  }
  const dist = Math.sqrt(bestSq)
  return dist <= maxDist ? dist : Infinity
}

/** Area (m²) and centroid of the overlap of triangle B projected onto the plane of triangle A. */
export function coplanarTriangleOverlap(posA: Float64Array, ta: number, nrmA: Float64Array, posB: Float64Array, tb: number): { area: number; centroid: Vec3Tuple } | null {
  const nax = nrmA[ta * 3]!, nay = nrmA[ta * 3 + 1]!, naz = nrmA[ta * 3 + 2]!
  let ux: number, uy: number, uz: number
  if (Math.abs(nax) < 0.9) { const len = Math.hypot(naz, nay); ux = 0; uy = -naz / len; uz = nay / len }
  else { const len = Math.hypot(naz, nax); ux = naz / len; uy = 0; uz = -nax / len }
  const vx = nay * uz - naz * uy, vy = naz * ux - nax * uz, vz = nax * uy - nay * ux
  const pa = ta * 9, pb = tb * 9
  const ox = posA[pa]!, oy = posA[pa + 1]!, oz = posA[pa + 2]!
  const proj = (x: number, y: number, z: number): [number, number] => {
    const dx = x - ox, dy = y - oy, dz = z - oz
    return [dx * ux + dy * uy + dz * uz, dx * vx + dy * vy + dz * vz]
  }
  const clip = [proj(posA[pa]!, posA[pa + 1]!, posA[pa + 2]!), proj(posA[pa + 3]!, posA[pa + 4]!, posA[pa + 5]!), proj(posA[pa + 6]!, posA[pa + 7]!, posA[pa + 8]!)]
  const signed = (clip[1]![0] - clip[0]![0]) * (clip[2]![1] - clip[0]![1]) - (clip[1]![1] - clip[0]![1]) * (clip[2]![0] - clip[0]![0])
  if (Math.abs(signed) < 1e-14) return null
  if (signed < 0) { const tmp = clip[1]!; clip[1] = clip[2]!; clip[2] = tmp }
  let poly: [number, number][] = [proj(posB[pb]!, posB[pb + 1]!, posB[pb + 2]!), proj(posB[pb + 3]!, posB[pb + 4]!, posB[pb + 5]!), proj(posB[pb + 6]!, posB[pb + 7]!, posB[pb + 8]!)]
  for (let e = 0; e < 3; e++) {
    const [x1, y1] = clip[e]!, [x2, y2] = clip[(e + 1) % 3]!
    const ex = x2 - x1, ey = y2 - y1
    const side = (p: [number, number]) => ex * (p[1] - y1) - ey * (p[0] - x1)
    const next: [number, number][] = []
    for (let i = 0; i < poly.length; i++) {
      const cur = poly[i]!, prev = poly[(i + poly.length - 1) % poly.length]!
      const dCur = side(cur), dPrev = side(prev)
      const curIn = dCur >= -1e-12, prevIn = dPrev >= -1e-12
      if (curIn !== prevIn) { const t = dPrev / (dPrev - dCur); next.push([prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])]) }
      if (curIn) next.push(cur)
    }
    poly = next
    if (poly.length < 3) return null
  }
  let area2 = 0, cu = 0, cv = 0
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i]!, [x2, y2] = poly[(i + 1) % poly.length]!
    const cross = x1 * y2 - x2 * y1
    area2 += cross; cu += (x1 + x2) * cross; cv += (y1 + y2) * cross
  }
  const area = 0.5 * Math.abs(area2)
  if (area < 1e-6) return null // below 1 mm²
  const inv = 1 / (3 * area2)
  const mu = cu * inv, mv = cv * inv
  return { area, centroid: [ox + mu * ux + mv * vx, oy + mu * uy + mv * vy, oz + mu * uz + mv * vz] }
}

/**
 * Watertightness: after welding vertices on a 0.01 mm grid, every edge must be
 * shared by exactly two triangles. Open tubes, planes and uncapped lathes fail;
 * point-in-mesh tests are only meaningful for closed meshes.
 */
export function isClosedMesh(mesh: KernelMesh, maxOpenEdgeFraction = 0): boolean {
  if (mesh.triCount < 4) return false
  const q = (v: number) => Math.round(v * 1e5)
  const ids = new Map<string, number>()
  const id = (x: number, y: number, z: number) => {
    const key = `${q(x)},${q(y)},${q(z)}`
    let value = ids.get(key)
    if (value === undefined) { value = ids.size; ids.set(key, value) }
    return value
  }
  const edges = new Map<string, number>()
  const p = mesh.positions
  for (let t = 0; t < mesh.triCount; t++) {
    const o = t * 9
    const v = [id(p[o]!, p[o + 1]!, p[o + 2]!), id(p[o + 3]!, p[o + 4]!, p[o + 5]!), id(p[o + 6]!, p[o + 7]!, p[o + 8]!)]
    for (let i = 0; i < 3; i++) {
      const a = v[i]!, b = v[(i + 1) % 3]!
      if (a === b) continue
      const key = a < b ? `${a}_${b}` : `${b}_${a}`
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  }
  let open = 0
  for (const count of edges.values()) if (count !== 2) open++
  return edges.size > 0 && open / edges.size <= maxOpenEdgeFraction
}

/** Ray-parity point-in-mesh test along a fixed, slightly skewed direction (closed meshes only). */
export function pointInsideMesh(mesh: KernelMesh, point: Vec3Tuple): boolean {
  if (point[0] < mesh.boundsMin[0] || point[1] < mesh.boundsMin[1] || point[2] < mesh.boundsMin[2]
    || point[0] > mesh.boundsMax[0] || point[1] > mesh.boundsMax[1] || point[2] > mesh.boundsMax[2]) return false
  const dx = 0.8017837, dy = 0.5345225, dz = 0.2672612 // normalized (3, 2, 1)
  let hits = 0
  const stack = [0]
  const p = mesh.positions
  while (stack.length) {
    const node = stack.pop()!
    // Ray vs node box (slab test, ray starts inside or outside).
    const b = node * 6
    let tmin = 0, tmax = Infinity
    for (const [o, d, lo, hi] of [[point[0], dx, mesh.bvhBounds[b]!, mesh.bvhBounds[b + 3]!], [point[1], dy, mesh.bvhBounds[b + 1]!, mesh.bvhBounds[b + 4]!], [point[2], dz, mesh.bvhBounds[b + 2]!, mesh.bvhBounds[b + 5]!]] as const) {
      const t1 = (lo - o) / d, t2 = (hi - o) / d
      tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2))
    }
    if (tmax < tmin) continue
    const l = mesh.bvhLeft[node]!
    // Internal nodes store a child index (≥ 1); leaves store -(start + 1).
    if (l > 0) { stack.push(l, mesh.bvhRight[node]!); continue }
    const start = -l - 1, count = mesh.bvhRight[node]!
    for (let i = 0; i < count; i++) {
      const o = mesh.bvhOrder[start + i]! * 9
      const e1x = p[o + 3]! - p[o]!, e1y = p[o + 4]! - p[o + 1]!, e1z = p[o + 5]! - p[o + 2]!
      const e2x = p[o + 6]! - p[o]!, e2y = p[o + 7]! - p[o + 1]!, e2z = p[o + 8]! - p[o + 2]!
      const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x
      const det = e1x * hx + e1y * hy + e1z * hz
      if (Math.abs(det) < 1e-14) continue
      const inv = 1 / det
      const sx = point[0] - p[o]!, sy = point[1] - p[o + 1]!, sz = point[2] - p[o + 2]!
      const u = (sx * hx + sy * hy + sz * hz) * inv
      if (u < 0 || u > 1) continue
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x
      const v = (dx * qx + dy * qy + dz * qz) * inv
      if (v < 0 || u + v > 1) continue
      if ((e2x * qx + e2y * qy + e2z * qz) * inv > 1e-9) hits++
    }
  }
  return hits % 2 === 1
}

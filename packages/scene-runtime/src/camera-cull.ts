import * as THREE from 'three';

const SHADOW_STAGE_HALF_EXTENT = 3.05;
const DAY_SUN_DIRECTION = new THREE.Vector3(-6.2, 10.2, 5.2).normalize();

const _proj = new THREE.Matrix4();
const _viewProj = new THREE.Matrix4();
const _sphere = new THREE.Sphere();
const _corner = new THREE.Vector3();
const _invViewProj = new THREE.Matrix4();

export interface CameraCullOptions {
  /** Angular / orthographic half-extent expansion factor (default 1.16 = 16% guard band). */
  marginScale?: number;
  /** Minimum horizontal-to-vertical aspect guard so subtle horizontal camera sway never clips. */
  minAspect?: number;
}

/**
 * Returns true when `camera` has been positioned away from the world origin
 * (or is an OrthographicCamera with valid bounds). Most procedural scenes create
 * `new PerspectiveCamera(...)` at `(0,0,0)` and position it inside `start() -> resize()`.
 */
export function isCameraFramed(camera: THREE.Camera | undefined): boolean {
  if (!camera) return false;
  camera.updateMatrixWorld(true);
  const pos = _corner.setFromMatrixPosition(camera.matrixWorld);
  return pos.lengthSq() > 1e-4;
}

/**
 * Builds a slightly expanded world-space `THREE.Frustum` from a positioned PerspectiveCamera
 * or OrthographicCamera so gentle idle sway, narrow/square aspect shifts, and anti-aliased
 * silhouette edges never pop or clip at viewport borders.
 *
 * Returns `null` if the camera is undefined, unframed at `(0,0,0)`, or an unsupported type.
 */
export function computeExpandedCameraFrustum(
  camera: THREE.Camera | undefined,
  options: CameraCullOptions = {},
): THREE.Frustum | null {
  if (!camera || !isCameraFramed(camera)) return null;
  const margin = options.marginScale ?? 1.08;
  const minAspect = options.minAspect ?? 0.65;

  if (camera instanceof THREE.PerspectiveCamera) {
    const fovRad = THREE.MathUtils.degToRad(
      THREE.MathUtils.clamp(camera.fov / Math.max(camera.zoom, 0.01), 8, 150),
    );
    const tanHalfY = Math.tan(fovRad * 0.5) * margin;
    const effectiveAspect = Math.max(Number.isFinite(camera.aspect) && camera.aspect > 0 ? camera.aspect : 1, minAspect);
    const tanHalfX = tanHalfY * effectiveAspect;
    const near = Math.max(0.05, camera.near * 0.5);
    const far = Math.max(camera.far, 110);
    _proj.makePerspective(
      -tanHalfX * near,
      tanHalfX * near,
      tanHalfY * near,
      -tanHalfY * near,
      near,
      far,
    );
  } else if (camera instanceof THREE.OrthographicCamera) {
    const zoom = Math.max(camera.zoom, 0.01);
    const halfW = (Math.abs(camera.right - camera.left) * 0.5 / zoom) * margin;
    const halfH = (Math.abs(camera.top - camera.bottom) * 0.5 / zoom) * margin;
    const cx = (camera.right + camera.left) * 0.5 / zoom;
    const cy = (camera.top + camera.bottom) * 0.5 / zoom;
    const near = Math.min(camera.near, 0.05);
    const far = Math.max(camera.far, 110);
    _proj.makeOrthographic(
      cx - halfW,
      cx + halfW,
      cy + halfH,
      cy - halfH,
      near,
      far,
    );
  } else {
    return null;
  }

  _viewProj.multiplyMatrices(_proj, camera.matrixWorldInverse);
  return new THREE.Frustum().setFromProjectionMatrix(_viewProj);
}

/**
 * Compact numeric signature of a camera's pose + projection so callers can detect
 * genuine viewport resizes or inspection camera jumps while ignoring tiny idle sway.
 */
export function computeCameraViewSignature(camera: THREE.Camera | undefined): string {
  if (!camera || !isCameraFramed(camera)) return 'unframed';
  const e = camera.matrixWorld.elements;
  // Quantize position to ~0.35m and forward vector to ~0.08 rad so +/-0.08m idle breathing does not re-cull.
  const qx = Math.round(e[12]! / 0.35);
  const qy = Math.round(e[13]! / 0.35);
  const qz = Math.round(e[14]! / 0.35);
  const fx = Math.round(-e[8]! * 12);
  const fy = Math.round(-e[9]! * 12);
  const fz = Math.round(-e[10]! * 12);
  if (camera instanceof THREE.PerspectiveCamera) {
    const fov = Math.round(camera.fov);
    const aspect = Math.round((camera.aspect || 1) * 10);
    return `p:${qx},${qy},${qz}:${fx},${fy},${fz}:${fov}:${aspect}`;
  }
  if (camera instanceof THREE.OrthographicCamera) {
    const w = Math.round((camera.right - camera.left) / Math.max(camera.zoom, 0.01) * 4);
    const h = Math.round((camera.top - camera.bottom) / Math.max(camera.zoom, 0.01) * 4);
    return `o:${qx},${qy},${qz}:${fx},${fy},${fz}:${w}:${h}`;
  }
  return 'other';
}

/**
 * Tests whether a bounding sphere at `(x, y, z)` with `radius` is either:
 * 1. Inside / intersecting the expanded camera `frustum`, OR
 * 2. Capable of casting a directional daylight shadow onto the central `[-2.85, 2.85]` ritual stage.
 */
export function isSphereInCameraView(
  frustum: THREE.Frustum | null | undefined,
  x: number,
  y: number,
  z: number,
  radius: number,
  { castsStageShadow = false, groundY = 0 }: { castsStageShadow?: boolean; groundY?: number } = {},
): boolean {
  if (!frustum) return true;
  _sphere.center.set(x, y, z);
  _sphere.radius = Math.max(0.01, radius);
  if (frustum.intersectsSphere(_sphere)) return true;

  if (castsStageShadow && y + radius > groundY) {
    // Project sphere center along -DAY_SUN_DIRECTION onto y = groundY.
    const dy = Math.max(0, y - groundY);
    const t = dy / DAY_SUN_DIRECTION.y;
    const shadowX = x - DAY_SUN_DIRECTION.x * t;
    const shadowZ = z - DAY_SUN_DIRECTION.z * t;
    const shadowExtent = SHADOW_STAGE_HALF_EXTENT + radius * 1.35;
    if (Math.abs(shadowX) <= shadowExtent && Math.abs(shadowZ) <= shadowExtent) {
      return true;
    }
  }
  return false;
}

/**
 * Computes the visible world-space horizontal interval `[minX, maxX]` at a given `worldZ` plane
 * (e.g. distant mountain ridges at `z = -18..-34`), clamped to `[-halfSpanFallback, +halfSpanFallback]`.
 */
export function computeFrustumHorizontalSpanAtZ(
  camera: THREE.Camera | undefined,
  worldZ: number,
  halfSpanFallback: number,
  options: CameraCullOptions = {},
): readonly [number, number] {
  if (!camera || !isCameraFramed(camera)) {
    return [-halfSpanFallback, halfSpanFallback];
  }
  const margin = options.marginScale ?? 1.20;
  const minAspect = options.minAspect ?? 1.12;

  if (camera instanceof THREE.PerspectiveCamera) {
    const fovRad = THREE.MathUtils.degToRad(
      THREE.MathUtils.clamp(camera.fov / Math.max(camera.zoom, 0.01), 8, 150),
    );
    const tanHalfY = Math.tan(fovRad * 0.5) * margin;
    const effectiveAspect = Math.max(Number.isFinite(camera.aspect) && camera.aspect > 0 ? camera.aspect : 1, minAspect);
    const tanHalfX = tanHalfY * effectiveAspect;
    _proj.makePerspective(-tanHalfX, tanHalfX, tanHalfY, -tanHalfY, 1, 120);
  } else if (camera instanceof THREE.OrthographicCamera) {
    const zoom = Math.max(camera.zoom, 0.01);
    const halfW = (Math.abs(camera.right - camera.left) * 0.5 / zoom) * margin;
    const halfH = (Math.abs(camera.top - camera.bottom) * 0.5 / zoom) * margin;
    const cx = (camera.right + camera.left) * 0.5 / zoom;
    const cy = (camera.top + camera.bottom) * 0.5 / zoom;
    _proj.makeOrthographic(cx - halfW, cx + halfW, cy + halfH, cy - halfH, 0.1, 120);
  } else {
    return [-halfSpanFallback, halfSpanFallback];
  }

  _viewProj.multiplyMatrices(_proj, camera.matrixWorldInverse);
  _invViewProj.copy(_viewProj).invert();

  // Intersect the 4 NDC corner rays (-1/+1, -1/+1) with the plane Z = worldZ.
  let minX = Infinity;
  let maxX = -Infinity;
  const corners: readonly (readonly [number, number])[] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  const nearPt = new THREE.Vector3();
  const farPt = new THREE.Vector3();
  for (const [nx, ny] of corners) {
    nearPt.set(nx, ny, -1).applyMatrix4(_invViewProj);
    farPt.set(nx, ny, 1).applyMatrix4(_invViewProj);
    const dz = farPt.z - nearPt.z;
    if (Math.abs(dz) < 1e-5) continue;
    const t = (worldZ - nearPt.z) / dz;
    if (t < -0.05 || t > 1.25) continue;
    const ix = nearPt.x + (farPt.x - nearPt.x) * t;
    if (ix < minX) minX = ix;
    if (ix > maxX) maxX = ix;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX) || minX >= maxX) {
    return [-halfSpanFallback, halfSpanFallback];
  }
  const pad = 2.4;
  return [
    Math.max(-halfSpanFallback, minX - pad),
    Math.min(halfSpanFallback, maxX + pad),
  ];
}

// Reusable scratch outcode buffer to avoid GC churn across meshes.
let _outcodeScratch = new Uint8Array(4096);

/**
 * Exact half-space convexity triangle index filter:
 * Computes a 6-bit frustum plane outcode per vertex (`P_k(v) < -planePad`).
 * Any triangle `(i0, i1, i2)` with `(outcode[i0] & outcode[i1] & outcode[i2]) !== 0`
 * has all 3 vertices strictly outside the SAME frustum half-space plane, so by convexity
 * the entire triangle has zero intersection with the frustum (0% false-positive clipping).
 */
export function filterGeometryIndicesToFrustum(
  positions: ArrayLike<number>,
  fullIndices: Uint16Array | Uint32Array,
  frustum: THREE.Frustum | null | undefined,
  offsetX = 0,
  offsetY = 0,
  offsetZ = 0,
  planePad = 0.25,
): Uint16Array | Uint32Array {
  if (!frustum || fullIndices.length < 3) return fullIndices;

  const vertCount = Math.floor(positions.length / 3);
  if (vertCount === 0) return fullIndices;
  if (_outcodeScratch.length < vertCount) {
    _outcodeScratch = new Uint8Array(Math.max(vertCount, _outcodeScratch.length * 2));
  }
  const outcodes = _outcodeScratch;
  const planes = frustum.planes;
  const p0 = planes[0]!, p1 = planes[1]!, p2 = planes[2]!;
  const p3 = planes[3]!, p4 = planes[4]!, p5 = planes[5]!;
  const n0x = p0.normal.x, n0y = p0.normal.y, n0z = p0.normal.z, c0 = p0.constant + planePad;
  const n1x = p1.normal.x, n1y = p1.normal.y, n1z = p1.normal.z, c1 = p1.constant + planePad;
  const n2x = p2.normal.x, n2y = p2.normal.y, n2z = p2.normal.z, c2 = p2.constant + planePad;
  const n3x = p3.normal.x, n3y = p3.normal.y, n3z = p3.normal.z, c3 = p3.constant + planePad;
  const n4x = p4.normal.x, n4y = p4.normal.y, n4z = p4.normal.z, c4 = p4.constant + planePad;
  const n5x = p5.normal.x, n5y = p5.normal.y, n5z = p5.normal.z, c5 = p5.constant + planePad;

  let anyOutside = 0;
  for (let i = 0; i < vertCount; i++) {
    const base = i * 3;
    const x = positions[base]! + offsetX;
    const y = positions[base + 1]! + offsetY;
    const z = positions[base + 2]! + offsetZ;
    let code = 0;
    if (n0x * x + n0y * y + n0z * z + c0 < 0) code |= 1;
    if (n1x * x + n1y * y + n1z * z + c1 < 0) code |= 2;
    if (n2x * x + n2y * y + n2z * z + c2 < 0) code |= 4;
    if (n3x * x + n3y * y + n3z * z + c3 < 0) code |= 8;
    if (n4x * x + n4y * y + n4z * z + c4 < 0) code |= 16;
    if (n5x * x + n5y * y + n5z * z + c5 < 0) code |= 32;
    outcodes[i] = code;
    anyOutside |= code;
  }

  if (anyOutside === 0) return fullIndices;

  let keptTris = 0;
  const triCount = Math.floor(fullIndices.length / 3);
  for (let t = 0; t < triCount; t++) {
    const idx = t * 3;
    if ((outcodes[fullIndices[idx]!]! & outcodes[fullIndices[idx + 1]!]! & outcodes[fullIndices[idx + 2]!]!) === 0) {
      keptTris++;
    }
  }

  if (keptTris === triCount) return fullIndices;

  const OutCtor = fullIndices instanceof Uint16Array ? Uint16Array : Uint32Array;
  const filtered = new OutCtor(keptTris * 3);
  let write = 0;
  for (let t = 0; t < triCount; t++) {
    const idx = t * 3;
    const i0 = fullIndices[idx]!;
    const i1 = fullIndices[idx + 1]!;
    const i2 = fullIndices[idx + 2]!;
    if ((outcodes[i0]! & outcodes[i1]! & outcodes[i2]!) === 0) {
      filtered[write++] = i0;
      filtered[write++] = i1;
      filtered[write++] = i2;
    }
  }
  return filtered;
}

/**
 * Applies `filterGeometryIndicesToFrustum` onto a `THREE.BufferGeometry` while retaining
 * its full uncompressed index array on `geometry.userData.__fullIndices` so subsequent
 * viewport resizes or camera inspection jumps can re-filter losslessly in ~0.04ms.
 */
export function applyFrustumIndexCull(
  geometry: THREE.BufferGeometry,
  frustum: THREE.Frustum | null | undefined,
  offsetX = 0,
  offsetY = 0,
  offsetZ = 0,
): void {
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
  const idxAttr = geometry.getIndex();
  if (!posAttr || !idxAttr) return;

  let fullIndices = geometry.userData.__fullIndices as Uint16Array | Uint32Array | undefined;
  if (!fullIndices) {
    const arr = idxAttr.array;
    fullIndices = arr instanceof Uint16Array
      ? new Uint16Array(arr)
      : new Uint32Array(arr);
    geometry.userData.__fullIndices = fullIndices;
  }

  const nextIndices = filterGeometryIndicesToFrustum(
    posAttr.array,
    fullIndices,
    frustum,
    offsetX,
    offsetY,
    offsetZ,
  );
  if (idxAttr.array.length === nextIndices.length && idxAttr.array === nextIndices) return;
  geometry.setIndex(new THREE.BufferAttribute(nextIndices, 1));
}

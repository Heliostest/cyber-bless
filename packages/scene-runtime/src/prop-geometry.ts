import * as THREE from 'three';

export interface BakeCreviceAOOptions {
  groundY?: number;
  groundRange?: number;
  cavityCenter?: [number, number];
  cavityRadius?: number;
  cavityTopY?: number;
  strength?: number;
  tint?: THREE.ColorRepresentation;
  baseColor?: THREE.ColorRepresentation;
}

export interface ThrownVesselOptions {
  segments?: number;
  wallThickness?: number;
  footRing?: boolean;
  rolledLip?: boolean;
  bodyColor?: THREE.ColorRepresentation;
  rimColor?: THREE.ColorRepresentation;
  footColor?: THREE.ColorRepresentation;
  insideColor?: THREE.ColorRepresentation;
  creviceAO?: boolean;
}

export interface CurvedStreamOptions {
  startRadius?: number;
  endRadius?: number;
  sag?: number;
  time?: number;
  flow?: number;
}

export type PropVec3Like = THREE.Vector3 | readonly [number, number, number];

export interface OrganicBambooCulmOptions {
  height?: number;
  baseRadius?: number;
  tipRadius?: number;
  arch?: number;
  archDirection?: [number, number];
  nodes?: number;
  nodeRidgeGain?: number;
  radialSegments?: number;
  tubularSegments?: number;
  vertexColors?: boolean;
  waypoints?: THREE.Vector3[];
}

export interface CraftBoxJoineryOptions {
  width?: number;
  height?: number;
  depth?: number;
  bevelRadius?: number;
  wallThickness?: number;
  hollow?: boolean;
  part?: 'base' | 'lid' | 'solid';
  rabbetHeight?: number;
  rabbetInset?: number;
  footRecess?: number;
  footHeight?: number;
  creviceAO?: boolean;
}

export interface WhippingEndsOptions {
  start?: boolean;
  end?: boolean;
  length?: number;
  radiusScale?: number;
}

export interface NaturalDrapedCordOptions {
  points: readonly PropVec3Like[];
  radius?: number;
  sag?: number;
  floorY?: number;
  tubularSegments?: number;
  radialSegments?: number;
  plyTwist?: number;
  whippingEnds?: boolean | WhippingEndsOptions;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (Math.abs(edge1 - edge0) < 1e-8) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Deterministic vertex-color ambient occlusion baker (zero runtime shader cost).
 * Gently shades base ground contact, downward/inward concavities, and interior
 * vessel cavities toward a warm pastel mauve-apricot tint while preserving
 * existing vertex colors and preventing crushed black crevices.
 */
export function bakeCreviceAO(
  geometry: THREE.BufferGeometry,
  options: BakeCreviceAOOptions = {},
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  if (!position) return geometry;
  if (!geometry.getAttribute('normal')) {
    geometry.computeVertexNormals();
  }
  const normal = geometry.getAttribute('normal');
  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new THREE.Box3();
  const sizeY = Math.max(1e-4, box.max.y - box.min.y);

  const groundY = Number.isFinite(options.groundY) ? options.groundY! : box.min.y;
  const groundRange = Number.isFinite(options.groundRange)
    ? Math.max(1e-4, options.groundRange!)
    : Math.max(0.02, sizeY * 0.24);
  const cx = options.cavityCenter?.[0] ?? (box.min.x + box.max.x) * 0.5;
  const cz = options.cavityCenter?.[1] ?? (box.min.z + box.max.z) * 0.5;
  const hasCavityRadius = Number.isFinite(options.cavityRadius) && options.cavityRadius! > 0;
  const cavityRadius = hasCavityRadius ? options.cavityRadius! : 0;
  const cavityTopY = Number.isFinite(options.cavityTopY) ? options.cavityTopY! : box.max.y;
  const strength = Number.isFinite(options.strength) ? clamp(options.strength!, 0, 1) : 0.14;

  const tintColor = new THREE.Color(options.tint ?? 0xb59aa4);
  const existingColor = geometry.getAttribute('color');
  const baseColor =
    options.baseColor !== undefined
      ? new THREE.Color(options.baseColor)
      : existingColor
        ? null
        : new THREE.Color(0xffffff);

  const count = position.count;
  const colors = new Float32Array(count * 3);
  const cavitySpan = Math.max(1e-4, cavityTopY - groundY);

  for (let i = 0; i < count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const nx = normal ? normal.getX(i) : 0;
    const ny = normal ? normal.getY(i) : 1;
    const nz = normal ? normal.getZ(i) : 0;

    // 1. Base ground contact AO
    const hAboveGround = y - groundY;
    const nearGround = hAboveGround <= 0 ? 1 : 1 - smoothstep(0, groundRange, hAboveGround);
    const downBias = 0.58 + 0.42 * clamp(-ny * 0.65 + 0.35, 0, 1);
    const groundAO = nearGround * nearGround * downBias;

    // 2. Downward overhang / undercut AO
    const underAO = smoothstep(-0.15, -0.85, ny) * 0.46;

    // 3. Inward-facing concavity & interior vessel cavity AO
    const rx = x - cx;
    const rz = z - cz;
    const rad = Math.hypot(rx, rz);
    const radialDot = rad > 1e-5 ? (rx * nx + rz * nz) / rad : 0;
    const inwardFactor = smoothstep(-0.05, -0.75, radialDot);
    const depthNorm = clamp((cavityTopY - y) / cavitySpan, 0, 1);

    let cavityAO = 0;
    if (hasCavityRadius) {
      const insideRadial = 1 - smoothstep(cavityRadius * 0.78, cavityRadius * 1.06, rad);
      const isInteriorFloor = ny > 0.15 && y < cavityTopY - 1e-4 ? insideRadial * 0.94 : 0;
      const interiorMask = Math.max(inwardFactor, isInteriorFloor) * insideRadial;
      cavityAO = interiorMask * (0.30 + 0.70 * Math.pow(depthNorm, 0.72));
    } else if (inwardFactor > 0) {
      cavityAO = inwardFactor * 0.56 * (0.28 + 0.72 * depthNorm);
    }

    const occ = clamp(1 - (1 - groundAO) * (1 - underAO) * (1 - cavityAO), 0, 1);
    const factor = clamp(occ * strength, 0, 0.78);

    let r = existingColor ? existingColor.getX(i) : 1;
    let g = existingColor ? existingColor.getY(i) : 1;
    let b = existingColor ? existingColor.getZ(i) : 1;
    if (baseColor) {
      r *= baseColor.r;
      g *= baseColor.g;
      b *= baseColor.b;
    }

    // Clamp extreme crevice attenuation so even strong overrides never crush to near-zero black.
    colors[i * 3] = r * Math.max(0.24, lerp(1, tintColor.r, factor));
    colors[i * 3 + 1] = g * Math.max(0.24, lerp(1, tintColor.g, factor));
    colors[i * 3 + 2] = b * Math.max(0.24, lerp(1, tintColor.b, factor));
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

type VesselRow = {
  r: number;
  y: number;
  color: THREE.Color;
};

/**
 * Builds a wheel-thrown ceramic/metal/lacquer vessel from an outer [radius, y]
 * profile (bottom to top), with smooth spline contour, optional unglazed bisque
 * foot ring, rounded rolled lip, real inner wall and floor, vertex color bands,
 * welded u=0/u=1 seam normals, and automatic crevice AO baking.
 */
export function createThrownVessel(
  profile: readonly (readonly [number, number])[],
  options: ThrownVesselOptions = {},
): THREE.BufferGeometry {
  if (profile.length < 2) {
    throw new Error('createThrownVessel requires at least 2 [radius, y] profile points.');
  }

  const segments = Math.max(8, Math.round(Number.isFinite(options.segments) ? options.segments! : 32));
  const footRing = options.footRing !== false;
  const rolledLip = options.rolledLip !== false;

  const bodyColor = new THREE.Color(options.bodyColor ?? 0xe8ece6);
  const rimColor =
    options.rimColor !== undefined ? new THREE.Color(options.rimColor) : bodyColor.clone();
  const footColor = new THREE.Color(options.footColor ?? 0xd8c3a0);
  const insideColor =
    options.insideColor !== undefined
      ? new THREE.Color(options.insideColor)
      : bodyColor.clone().multiplyScalar(0.86);

  const splinePoints = profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
  const curve = new THREE.SplineCurve(splinePoints);
  const sampleCount = Math.max(12, profile.length * 4);
  const outer: [number, number][] = curve
    .getPoints(sampleCount)
    .map(p => [Math.max(0, p.x), p.y]);
  // Preserve exact endpoints from authored profile.
  outer[0] = [Math.max(0, profile[0][0]), profile[0][1]];
  outer[outer.length - 1] = [
    Math.max(0, profile[profile.length - 1][0]),
    profile[profile.length - 1][1],
  ];

  const y0 = outer[0][1];
  const r0 = outer[0][0];
  const lip = outer[outer.length - 1];
  const lipR = Math.max(0.004, lip[0]);
  const lipY = lip[1];
  const vesselHeight = Math.max(1e-3, lipY - y0);

  let maxOuterR = 0;
  for (const [r] of outer) if (r > maxOuterR) maxOuterR = r;
  const requestedTh = Number.isFinite(options.wallThickness) ? options.wallThickness! : 0.008;
  const th = clamp(requestedTh, 0.0015, Math.max(0.002, Math.min(lipR, maxOuterR) * 0.48));
  const footLift = footRing && r0 > 0.003 ? Math.min(th * 0.85, vesselHeight * 0.09) : 0;
  const footBandY = footRing
    ? y0 + Math.min(vesselHeight * 0.11, Math.max(footLift * 1.4, th * 1.25))
    : y0;

  const rows: VesselRow[] = [];
  const pushRow = (r: number, y: number, color: THREE.Color) => {
    rows.push({ r: Math.max(0, r), y, color });
  };

  // Base & optional unglazed bisque foot ring
  if (footRing && r0 > 0.003) {
    pushRow(0, y0 + footLift, footColor);
    pushRow(r0 * 0.72, y0 + footLift, footColor);
    pushRow(r0 * 0.80, y0, footColor);
    pushRow(r0, y0, footColor);
  } else {
    const baseCol = options.footColor !== undefined ? footColor : bodyColor;
    pushRow(0, y0, baseCol);
    if (r0 > 0.003) {
      pushRow(r0 * 0.88, y0, baseCol);
      pushRow(r0, y0, baseCol);
    }
  }

  // Outer wall bottom -> lip with crisp foot/glaze color split
  let passedFootBand = !footRing || y0 >= footBandY - 1e-6;
  if (passedFootBand && footRing && r0 > 0.003) {
    pushRow(r0, y0, bodyColor);
  }
  for (let i = 1; i < outer.length; i++) {
    const [rPrev, yPrev] = outer[i - 1];
    const [rCur, yCur] = outer[i];
    if (!passedFootBand && yCur >= footBandY) {
      const denom = yCur - yPrev;
      const t = Math.abs(denom) > 1e-7 ? clamp((footBandY - yPrev) / denom, 0, 1) : 1;
      const rCross = lerp(rPrev, rCur, t);
      pushRow(rCross, footBandY, footColor);
      pushRow(rCross, footBandY, bodyColor);
      passedFootBand = true;
      if (Math.abs(yCur - footBandY) > 1e-6) {
        pushRow(rCur, yCur, bodyColor);
      }
    } else {
      pushRow(rCur, yCur, passedFootBand ? bodyColor : footColor);
    }
  }

  // Rolled lip or crisp chamfered rim
  const innerLipR = Math.max(0.0025, lipR - th);
  pushRow(lipR, lipY, rimColor);
  if (rolledLip) {
    pushRow(lipR + th * 0.08, lipY + th * 0.24, rimColor);
    pushRow(lipR - th * 0.16, lipY + th * 0.52, rimColor);
    pushRow(lipR - th * 0.50, lipY + th * 0.58, rimColor);
    pushRow(lipR - th * 0.84, lipY + th * 0.48, rimColor);
    pushRow(innerLipR, lipY + th * 0.14, rimColor);
    pushRow(innerLipR, lipY + th * 0.14, insideColor);
  } else {
    pushRow(innerLipR, lipY, rimColor);
    pushRow(innerLipR, lipY, insideColor);
  }

  // Real inner wall descending to interior floor
  const interiorFloorY = Math.min(
    lipY - th * 0.65,
    y0 + footLift + th * 1.55,
  );
  let maxInnerR = innerLipR;
  let lastInnerR = innerLipR;

  for (let i = outer.length - 2; i >= 0; i--) {
    const [rOut, yOut] = outer[i];
    if (yOut <= interiorFloorY + th * 0.35) break;
    const rIn = Math.max(0.0025, rOut - th);
    if (rIn > maxInnerR) maxInnerR = rIn;
    pushRow(rIn, yOut, insideColor);
    lastInnerR = rIn;
  }

  // Soft interior cove floor closing at r = 0
  if (lastInnerR > 0.004) {
    pushRow(lastInnerR * 0.76, interiorFloorY + th * 0.18, insideColor);
    pushRow(lastInnerR * 0.45, interiorFloorY, insideColor);
  }
  pushRow(0, interiorFloorY, insideColor);

  // Arc-length UV parameterization along the profile
  const rowCount = rows.length;
  const arcLengths = new Float32Array(rowCount);
  let totalArc = 0;
  for (let i = 1; i < rowCount; i++) {
    totalArc += Math.hypot(rows[i].r - rows[i - 1].r, rows[i].y - rows[i - 1].y);
    arcLengths[i] = totalArc;
  }
  const invArc = totalArc > 1e-6 ? 1 / totalArc : 1;

  const stride = segments + 1;
  const vertexCount = rowCount * stride;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = new Float32Array(vertexCount * 3);

  for (let i = 0; i < rowCount; i++) {
    const row = rows[i];
    const v = arcLengths[i] * invArc;
    for (let j = 0; j <= segments; j++) {
      // j === segments uses angle = 0 so seam coordinates match u = 0 bit-for-bit.
      const angle = j === segments ? 0 : (j / segments) * Math.PI * 2;
      const idx = i * stride + j;
      positions[idx * 3] = Math.cos(angle) * row.r;
      positions[idx * 3 + 1] = row.y;
      positions[idx * 3 + 2] = Math.sin(angle) * row.r;
      uvs[idx * 2] = j / segments;
      uvs[idx * 2 + 1] = v;
      colors[idx * 3] = row.color.r;
      colors[idx * 3 + 1] = row.color.g;
      colors[idx * 3 + 2] = row.color.b;
    }
  }

  // Indexed manifold triangles, skipping degenerate zero-area triangles (pole caps & doubled glaze rows)
  const indices: number[] = [];
  const pushValidTri = (a: number, b: number, c: number) => {
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const ux = positions[b * 3] - ax, uy = positions[b * 3 + 1] - ay, uz = positions[b * 3 + 2] - az;
    const vx = positions[c * 3] - ax, vy = positions[c * 3 + 1] - ay, vz = positions[c * 3 + 2] - az;
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz > 1e-18) {
      indices.push(a, b, c);
    }
  };

  for (let i = 0; i < rowCount - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * stride + j;
      const b = a + stride;
      pushValidTri(a, b, a + 1);
      pushValidTri(a + 1, b, b + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const normals = geometry.getAttribute('normal').array as Float32Array;

  // Weld u=0 / u=1 seam normals across every row.
  for (let i = 0; i < rowCount; i++) {
    const a = i * stride * 3;
    const b = (i * stride + segments) * 3;
    const nx = normals[a] + normals[b];
    const ny = normals[a + 1] + normals[b + 1];
    const nz = normals[a + 2] + normals[b + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[a] = normals[b] = nx / len;
    normals[a + 1] = normals[b + 1] = ny / len;
    normals[a + 2] = normals[b + 2] = nz / len;
  }

  // Weld coincident doubled color-band rows so glaze edges stay smooth-shaded.
  for (let i = 1; i < rowCount; i++) {
    if (Math.abs(rows[i].r - rows[i - 1].r) + Math.abs(rows[i].y - rows[i - 1].y) < 1e-6) {
      for (let j = 0; j <= segments; j++) {
        const a = ((i - 1) * stride + j) * 3;
        const b = (i * stride + j) * 3;
        const nx = normals[a] + normals[b];
        const ny = normals[a + 1] + normals[b + 1];
        const nz = normals[a + 2] + normals[b + 2];
        const len = Math.hypot(nx, ny, nz) || 1;
        normals[a] = normals[b] = nx / len;
        normals[a + 1] = normals[b + 1] = ny / len;
        normals[a + 2] = normals[b + 2] = nz / len;
      }
    }
  }

  // Clean vertical normals on pole center rows (r = 0).
  for (let j = 0; j <= segments; j++) {
    const bottomIdx = j * 3;
    normals[bottomIdx] = 0;
    normals[bottomIdx + 1] = -1;
    normals[bottomIdx + 2] = 0;
    const topIdx = ((rowCount - 1) * stride + j) * 3;
    normals[topIdx] = 0;
    normals[topIdx + 1] = 1;
    normals[topIdx + 2] = 0;
  }
  geometry.getAttribute('normal').needsUpdate = true;

  if (options.creviceAO !== false) {
    bakeCreviceAO(geometry, {
      groundY: y0,
      groundRange: Math.max(0.015, vesselHeight * 0.24),
      cavityCenter: [0, 0],
      cavityRadius: Math.max(0.005, maxInnerR * 1.02),
      cavityTopY: lipY,
      strength: 0.25,
    });
  }

  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

type CurvedStreamMeta = {
  radialSegments: number;
  tubularSegments: number;
};

const _pCur = new THREE.Vector3();
const _pPrev = new THREE.Vector3();
const _pNext = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _frameN = new THREE.Vector3();
const _frameB = new THREE.Vector3();
const _vtx = new THREE.Vector3();

function evalStreamPoint(
  out: THREE.Vector3,
  start: THREE.Vector3,
  end: THREE.Vector3,
  sag: number,
  t: number,
): THREE.Vector3 {
  const arc = 4 * sag * t * (1 - t);
  out.set(
    lerp(start.x, end.x, t),
    lerp(start.y, end.y, t) + arc,
    lerp(start.z, end.z, t),
  );
  return out;
}

/**
 * Allocates a reusable indexed BufferGeometry for a gravity-curved liquid pour
 * stream. Update each frame with `updateCurvedStream()` without heap churn.
 */
export function createCurvedStreamGeometry(
  radialSegments = 12,
  tubularSegments = 20,
): THREE.BufferGeometry {
  const radSeg = Math.max(4, Math.round(Number.isFinite(radialSegments) ? radialSegments : 12));
  const tubSeg = Math.max(4, Math.round(Number.isFinite(tubularSegments) ? tubularSegments : 20));
  const stride = radSeg + 1;
  const vertexCount = (tubSeg + 1) * stride;

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  for (let i = 0; i <= tubSeg; i++) {
    const v = i / tubSeg;
    for (let j = 0; j <= radSeg; j++) {
      const idx = i * stride + j;
      uvs[idx * 2] = j / radSeg;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < tubSeg; i++) {
    for (let j = 0; j < radSeg; j++) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  normAttr.setUsage(THREE.DynamicDrawUsage);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('normal', normAttr);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.userData.curvedStream = { radialSegments: radSeg, tubularSegments: tubSeg } satisfies CurvedStreamMeta;

  updateCurvedStream(geometry, new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, 0, 0));
  return geometry;
}

/**
 * Updates a curved stream geometry in-place along a parabolic gravity trajectory
 * from `start` (spout) to `end` (vessel), with natural Bernoulli radius taper,
 * flowing sinusoidal surface shimmer, parallel-transport framing, and welded seam normals.
 */
export function updateCurvedStream(
  geometry: THREE.BufferGeometry,
  start: THREE.Vector3,
  end: THREE.Vector3,
  options: CurvedStreamOptions = {},
): void {
  const meta = geometry.userData.curvedStream as CurvedStreamMeta | undefined;
  if (!meta) {
    throw new Error('updateCurvedStream requires geometry created by createCurvedStreamGeometry().');
  }
  const { radialSegments: radSeg, tubularSegments: tubSeg } = meta;
  const stride = radSeg + 1;

  const startRadius = Number.isFinite(options.startRadius) ? Math.max(0.0005, options.startRadius!) : 0.009;
  const endRadius = Number.isFinite(options.endRadius) ? Math.max(0.0005, options.endRadius!) : 0.0045;
  const rawSag = Number.isFinite(options.sag) ? options.sag! : 0.06;
  const time = Number.isFinite(options.time) ? options.time! : 0;
  const flow = Number.isFinite(options.flow) ? clamp(options.flow!, 0, 1.5) : 1;

  const horiz = Math.hypot(end.x - start.x, end.z - start.z);
  const drop = Math.abs(start.y - end.y);
  // Prevent tangent reversal on purely vertical pours when sag exceeds drop/4.
  const sag = horiz < 1e-4 ? Math.sign(rawSag) * Math.min(Math.abs(rawSag), drop * 0.22) : rawSag;

  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const positions = posAttr.array as Float32Array;
  const normals = normAttr.array as Float32Array;

  let initializedFrame = false;
  for (let i = 0; i <= tubSeg; i++) {
    const t = i / tubSeg;
    evalStreamPoint(_pCur, start, end, sag, t);

    const t0 = Math.max(0, t - 0.5 / tubSeg);
    const t1 = Math.min(1, t + 0.5 / tubSeg);
    evalStreamPoint(_pPrev, start, end, sag, t0);
    evalStreamPoint(_pNext, start, end, sag, t1);
    _tangent.subVectors(_pNext, _pPrev);
    if (_tangent.lengthSq() < 1e-12) {
      _tangent.set(0, -1, 0);
    } else {
      _tangent.normalize();
    }

    if (!initializedFrame) {
      if (Math.abs(_tangent.z) < 0.9) {
        _frameN.set(0, 0, 1);
      } else {
        _frameN.set(1, 0, 0);
      }
      _frameN.addScaledVector(_tangent, -_frameN.dot(_tangent)).normalize();
      initializedFrame = true;
    } else {
      _frameN.addScaledVector(_tangent, -_frameN.dot(_tangent));
      if (_frameN.lengthSq() < 1e-10) {
        _frameN.set(1, 0, 0).addScaledVector(_tangent, -_tangent.x);
      }
      _frameN.normalize();
    }
    _frameB.crossVectors(_tangent, _frameN).normalize();

    const baseR = lerp(startRadius, endRadius, Math.pow(t, 0.65)) * flow;
    const midEnv = Math.sin(Math.PI * t) * Math.min(flow, 1);
    const wavePhase = t * 18.0 - time * 14.0;

    for (let j = 0; j <= radSeg; j++) {
      const theta = j === radSeg ? 0 : (j / radSeg) * Math.PI * 2;
      const cs = Math.cos(theta);
      const sn = Math.sin(theta);
      const shimmer =
        1 +
        (0.08 * Math.sin(wavePhase) + 0.04 * Math.sin(wavePhase * 1.7 + theta * 2.0)) * midEnv;
      const r = baseR * shimmer;

      _vtx
        .copy(_pCur)
        .addScaledVector(_frameN, cs * r)
        .addScaledVector(_frameB, sn * r);

      const idx = (i * stride + j) * 3;
      positions[idx] = _vtx.x;
      positions[idx + 1] = _vtx.y;
      positions[idx + 2] = _vtx.z;
    }
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();

  // Weld u=0 / u=1 seam normals along every stream ring.
  for (let i = 0; i <= tubSeg; i++) {
    const a = i * stride * 3;
    const b = (i * stride + radSeg) * 3;
    const nx = normals[a] + normals[b];
    const ny = normals[a + 1] + normals[b + 1];
    const nz = normals[a + 2] + normals[b + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[a] = normals[b] = nx / len;
    normals[a + 1] = normals[b + 1] = ny / len;
    normals[a + 2] = normals[b + 2] = nz / len;
  }

  normAttr.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

function toVec3(value: PropVec3Like): THREE.Vector3 {
  if (value instanceof THREE.Vector3) {
    return value.clone();
  }
  return new THREE.Vector3(value[0], value[1], value[2]);
}

function mergeSortedStations(base: readonly number[], extras: readonly number[], eps = 2e-4): number[] {
  const combined: number[] = [];
  for (const t of base) combined.push(clamp(t, 0, 1));
  for (const t of extras) combined.push(clamp(t, 0, 1));
  combined.sort((a, b) => a - b);
  const out: number[] = [];
  for (const t of combined) {
    if (out.length === 0 || t - out[out.length - 1]! > eps) {
      out.push(t);
    }
  }
  if (out.length === 0) return [0, 1];
  out[0] = 0;
  if (out[out.length - 1]! < 1 - eps) {
    out.push(1);
  } else {
    out[out.length - 1] = 1;
  }
  return out;
}

type ParallelFrame = {
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
  binormal: THREE.Vector3;
};

function computeParallelFrames(
  curve: THREE.Curve<THREE.Vector3>,
  ts: readonly number[],
  preferredNormal?: THREE.Vector3,
): ParallelFrame[] {
  const count = ts.length;
  const points: THREE.Vector3[] = new Array(count);
  const tangents: THREE.Vector3[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const t = ts[i]!;
    points[i] = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    if (!Number.isFinite(tan.x) || !Number.isFinite(tan.y) || !Number.isFinite(tan.z) || tan.lengthSq() < 1e-10) {
      tangents[i] = new THREE.Vector3();
    } else {
      tangents[i] = tan.normalize();
    }
  }

  for (let i = 0; i < count; i++) {
    if (tangents[i]!.lengthSq() < 1e-10) {
      const prev = points[Math.max(0, i - 1)]!;
      const next = points[Math.min(count - 1, i + 1)]!;
      tangents[i]!.subVectors(next, prev);
      if (tangents[i]!.lengthSq() < 1e-10) {
        tangents[i]!.set(0, 1, 0);
      } else {
        tangents[i]!.normalize();
      }
    }
  }

  const frames: ParallelFrame[] = new Array(count);
  const t0 = tangents[0]!;
  const n0 = preferredNormal ? preferredNormal.clone() : new THREE.Vector3(1, 0, 0);
  n0.addScaledVector(t0, -n0.dot(t0));
  if (n0.lengthSq() < 1e-8) {
    if (Math.abs(t0.x) < 0.85) n0.set(1, 0, 0);
    else n0.set(0, 0, 1);
    n0.addScaledVector(t0, -n0.dot(t0));
  }
  n0.normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  frames[0] = { point: points[0]!, tangent: t0, normal: n0, binormal: b0 };

  const rotQ = new THREE.Quaternion();
  for (let i = 1; i < count; i++) {
    const prev = frames[i - 1]!;
    const curT = tangents[i]!;
    const dot = clamp(prev.tangent.dot(curT), -1, 1);
    const curN = prev.normal.clone();
    if (dot < -0.9999) {
      curN.negate();
    } else if (dot < 0.999999) {
      rotQ.setFromUnitVectors(prev.tangent, curT);
      curN.applyQuaternion(rotQ);
    }
    curN.addScaledVector(curT, -curN.dot(curT));
    if (curN.lengthSq() < 1e-10) {
      if (Math.abs(curT.x) < 0.85) curN.set(1, 0, 0);
      else curN.set(0, 0, 1);
      curN.addScaledVector(curT, -curN.dot(curT));
    }
    curN.normalize();
    const curB = new THREE.Vector3().crossVectors(curT, curN).normalize();
    frames[i] = { point: points[i]!, tangent: curT, normal: curN, binormal: curB };
  }

  return frames;
}

function pushNonDegenerateTri(
  indices: number[],
  positions: Float32Array,
  a: number,
  b: number,
  c: number,
): void {
  const ax = positions[a * 3]!, ay = positions[a * 3 + 1]!, az = positions[a * 3 + 2]!;
  const ux = positions[b * 3]! - ax, uy = positions[b * 3 + 1]! - ay, uz = positions[b * 3 + 2]! - az;
  const vx = positions[c * 3]! - ax, vy = positions[c * 3 + 1]! - ay, vz = positions[c * 3 + 2]! - az;
  const cx = uy * vz - uz * vy;
  const cy = uz * vx - ux * vz;
  const cz = ux * vy - uy * vx;
  if (cx * cx + cy * cy + cz * cz > 1e-18) {
    indices.push(a, b, c);
  }
}

function weldSeamNormals(normals: Float32Array, rowCount: number, segments: number): void {
  const stride = segments + 1;
  for (let i = 0; i < rowCount; i++) {
    const a = i * stride * 3;
    const b = (i * stride + segments) * 3;
    const nx = normals[a]! + normals[b]!;
    const ny = normals[a + 1]! + normals[b + 1]!;
    const nz = normals[a + 2]! + normals[b + 2]!;
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[a] = normals[b] = nx / len;
    normals[a + 1] = normals[b + 1] = ny / len;
    normals[a + 2] = normals[b + 2] = nz / len;
  }
}

/**
 * Builds an organic tapered bamboo culm along a graceful gravity-arched centerline
 * (or caller-supplied waypoints), with realistic elongated mid-culm internode rhythm,
 * crisp double-ring nodal collars + sheath-scar grooves, watertight chamfered caps,
 * welded seam normals, and optional botanical vertex colors (waxy powdery bloom below
 * each node, sunlit upper internode modulation, and longitudinal fiber striations).
 */
export function createOrganicBambooCulm(
  options: OrganicBambooCulmOptions = {},
): THREE.BufferGeometry {
  const height = Math.max(0.05, Number.isFinite(options.height) ? options.height! : 2.2);
  const baseRadius = Math.max(0.002, Number.isFinite(options.baseRadius) ? options.baseRadius! : 0.054);
  const tipRadius = Math.max(0.001, Number.isFinite(options.tipRadius) ? options.tipRadius! : 0.028);
  const arch = Number.isFinite(options.arch) ? options.arch! : 0.24;
  const rawDirX = options.archDirection && Number.isFinite(options.archDirection[0]) ? options.archDirection[0] : 1;
  const rawDirZ = options.archDirection && Number.isFinite(options.archDirection[1]) ? options.archDirection[1] : 0;
  const dirLen = Math.hypot(rawDirX, rawDirZ);
  const dirX = dirLen > 1e-6 ? rawDirX / dirLen : 1;
  const dirZ = dirLen > 1e-6 ? rawDirZ / dirLen : 0;

  const nodeCount = Math.max(0, Math.round(Number.isFinite(options.nodes) ? options.nodes! : 5));
  const nodeRidgeGain = Math.max(0, Number.isFinite(options.nodeRidgeGain) ? options.nodeRidgeGain! : 1.0);
  const radialSegments = Math.max(6, Math.round(Number.isFinite(options.radialSegments) ? options.radialSegments! : 20));
  const tubularSegments = Math.max(8, Math.round(Number.isFinite(options.tubularSegments) ? options.tubularSegments! : 64));
  const useVertexColors = options.vertexColors !== false;

  let curve: THREE.Curve<THREE.Vector3>;
  if (options.waypoints !== undefined) {
    if (options.waypoints.length < 2) {
      throw new Error('createOrganicBambooCulm waypoints must contain at least 2 points.');
    }
    const pts = options.waypoints.map(p => p.clone());
    curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  } else {
    curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(dirX * arch * 0.04, height * 0.36, dirZ * arch * 0.04),
      new THREE.Vector3(dirX * arch * 0.42, height * 0.74, dirZ * arch * 0.42),
      new THREE.Vector3(dirX * arch, height, dirZ * arch),
    );
  }
  const totalLength = Math.max(0.02, curve.getLength());

  // Realistic internode rhythm: shorter near base and tip, elongating mid-culm.
  const nodeTs: number[] = [];
  let minInternodeSpan = 1;
  if (nodeCount > 0) {
    const internodeCount = nodeCount + 1;
    const weights: number[] = [];
    let weightSum = 0;
    for (let k = 0; k < internodeCount; k++) {
      const frac = (k + 0.5) / internodeCount;
      const w = 0.58 + 0.62 * Math.sin(Math.pow(frac, 0.92) * Math.PI);
      weights.push(w);
      weightSum += w;
    }
    let acc = 0;
    for (let k = 0; k < nodeCount; k++) {
      const span = weights[k]! / weightSum;
      if (span < minInternodeSpan) minInternodeSpan = span;
      acc += span;
      nodeTs.push(clamp(acc, 0.04, 0.96));
    }
    const lastSpan = weights[nodeCount]! / weightSum;
    if (lastSpan < minInternodeSpan) minInternodeSpan = lastSpan;
  }

  const avgRadius = (baseRadius + tipRadius) * 0.5;
  const nodeHalfW = clamp((avgRadius * 0.48) / totalLength, 0.0035, minInternodeSpan * 0.17);

  // Merge baseline tubular stations with tightly clustered stations around each node
  // so both double-ring ridges and the sheath-scar groove remain razor-sharp.
  const baseTs: number[] = [];
  for (let i = 0; i <= tubularSegments; i++) {
    baseTs.push(i / tubularSegments);
  }
  const extraTs: number[] = [];
  if (nodeCount > 0 && nodeRidgeGain > 1e-4) {
    const offsets = [-1.85, -1.25, -0.75, -0.34, -0.05, 0.28, 0.62, 1.05, 1.65];
    for (const ns of nodeTs) {
      for (const off of offsets) {
        const t = ns + off * nodeHalfW;
        if (t > 0.012 && t < 0.988) extraTs.push(t);
      }
    }
  }
  const wallTs = mergeSortedStations(baseTs, extraTs, Math.min(2e-4, nodeHalfW * 0.08));
  const preferredNormal = new THREE.Vector3(dirX, 0, dirZ);
  const frames = computeParallelFrames(curve, wallTs, preferredNormal);

  // Build ring specs: bottom pole -> bottom chamfer -> culm wall -> top chamfer -> top pole.
  type CulmRing = {
    center: THREE.Vector3;
    normal: THREE.Vector3;
    binormal: THREE.Vector3;
    tangent: THREE.Vector3;
    t: number;
    baseR: number;
    isPole: 'bottom' | 'top' | null;
    isCap: boolean;
  };

  const rings: CulmRing[] = [];
  const startFrame = frames[0]!;
  const endFrame = frames[frames.length - 1]!;
  const bottomChamfer = Math.min(baseRadius * 0.12, totalLength * 0.008);
  const topChamfer = Math.min(tipRadius * 0.12, totalLength * 0.008);

  // Watertight bottom cap (pole -> flat rim -> chamfer into wall)
  rings.push({
    center: startFrame.point.clone(),
    normal: startFrame.normal,
    binormal: startFrame.binormal,
    tangent: startFrame.tangent,
    t: 0,
    baseR: 0,
    isPole: 'bottom',
    isCap: true,
  });
  rings.push({
    center: startFrame.point.clone(),
    normal: startFrame.normal,
    binormal: startFrame.binormal,
    tangent: startFrame.tangent,
    t: 0,
    baseR: baseRadius * 0.88,
    isPole: null,
    isCap: true,
  });

  // Main culm wall rings
  for (let i = 0; i < wallTs.length; i++) {
    const t = wallTs[i]!;
    const frame = frames[i]!;
    const center = frame.point.clone();
    if (i === 0) {
      center.addScaledVector(frame.tangent, bottomChamfer);
    } else if (i === wallTs.length - 1) {
      center.addScaledVector(frame.tangent, -topChamfer);
    }

    // Smooth botanical taper (slightly fuller lower culm, graceful taper to tip)
    const taper = lerp(baseRadius, tipRadius, Math.pow(t, 0.88));

    // Subtle organic internode waisting + double-ring nodal collar + sheath-scar groove
    let nodeDelta = 0;
    if (nodeCount > 0 && nodeRidgeGain > 0) {
      for (const ns of nodeTs) {
        const u = (t - ns) / nodeHalfW;
        if (Math.abs(u) > 3.5) continue;
        const lowerRidge = 0.095 * Math.exp(-Math.pow((u + 0.75) / 0.55, 2));
        const scarGroove = -0.055 * Math.exp(-Math.pow((u + 0.05) / 0.36, 2));
        const upperRidge = 0.145 * Math.exp(-Math.pow((u - 0.62) / 0.50, 2));
        nodeDelta += (lowerRidge + scarGroove + upperRidge) * nodeRidgeGain;
      }
      // Subtle internode waisting between neighboring nodes
      let lowerB = 0;
      let upperB = 1;
      for (const ns of nodeTs) {
        if (ns <= t) lowerB = ns;
        else {
          upperB = ns;
          break;
        }
      }
      const uInt = clamp((t - lowerB) / Math.max(upperB - lowerB, 1e-4), 0, 1);
      nodeDelta += (0.014 - 0.022 * Math.sin(uInt * Math.PI)) * Math.min(1, nodeRidgeGain);
    }

    rings.push({
      center,
      normal: frame.normal,
      binormal: frame.binormal,
      tangent: frame.tangent,
      t,
      baseR: Math.max(0.0008, taper * (1 + nodeDelta)),
      isPole: null,
      isCap: false,
    });
  }

  // Watertight top cap (wall -> flat rim -> pole)
  rings.push({
    center: endFrame.point.clone(),
    normal: endFrame.normal,
    binormal: endFrame.binormal,
    tangent: endFrame.tangent,
    t: 1,
    baseR: tipRadius * 0.88,
    isPole: null,
    isCap: true,
  });
  rings.push({
    center: endFrame.point.clone(),
    normal: endFrame.normal,
    binormal: endFrame.binormal,
    tangent: endFrame.tangent,
    t: 1,
    baseR: 0,
    isPole: 'top',
    isCap: true,
  });

  const rowCount = rings.length;
  const stride = radialSegments + 1;
  const vertexCount = rowCount * stride;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = useVertexColors ? new Float32Array(vertexCount * 3) : null;

  const shadeTint = new THREE.Color(0xd5e4c4);
  const sunTint = new THREE.Color(0xfcfbe2);
  const bloomTint = new THREE.Color(0xf3f9e6);
  const scarTint = new THREE.Color(0x88946e);
  const cutTint = new THREE.Color(0xe6ddb6);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < rowCount; i++) {
    const ring = rings[i]!;
    const t = ring.t;

    // Internode local progress and node-band influences for vertex colors
    let lowerBound = 0;
    let upperBound = 1;
    let bloomStrength = 0;
    let scarStrength = 0;
    if (useVertexColors && !ring.isCap && nodeCount > 0) {
      for (const ns of nodeTs) {
        if (ns <= t) lowerBound = ns;
        else {
          upperBound = ns;
          break;
        }
      }
      for (const ns of nodeTs) {
        // Waxy powdery-bloom band just below each node
        const bloomCenter = ns - nodeHalfW * 2.15;
        const bloomSigma = nodeHalfW * 1.45;
        const bloomDist = (t - bloomCenter) / bloomSigma;
        if (Math.abs(bloomDist) < 3.5) {
          bloomStrength = Math.max(bloomStrength, Math.exp(-bloomDist * bloomDist));
        }
        // Subtle darker crease along the sheath-scar groove & collar
        const scarDist = (t - (ns - nodeHalfW * 0.05)) / (nodeHalfW * 0.65);
        if (Math.abs(scarDist) < 3.0) {
          scarStrength = Math.max(scarStrength, Math.exp(-scarDist * scarDist));
        }
      }
    }
    const uInt = clamp((t - lowerBound) / Math.max(upperBound - lowerBound, 1e-4), 0, 1);
    const rootShade = t < 0.07 ? lerp(0.87, 1.0, t / 0.07) : 1.0;

    for (let j = 0; j <= radialSegments; j++) {
      const theta = j === radialSegments ? 0 : (j / radialSegments) * Math.PI * 2;
      const cs = Math.cos(theta);
      const sn = Math.sin(theta);
      const idx = i * stride + j;

      positions[idx * 3] =
        ring.center.x + (ring.normal.x * cs + ring.binormal.x * sn) * ring.baseR;
      positions[idx * 3 + 1] =
        ring.center.y + (ring.normal.y * cs + ring.binormal.y * sn) * ring.baseR;
      positions[idx * 3 + 2] =
        ring.center.z + (ring.normal.z * cs + ring.binormal.z * sn) * ring.baseR;

      uvs[idx * 2] = j / radialSegments;
      uvs[idx * 2 + 1] = t;

      if (colors) {
        if (ring.isCap) {
          tmpColor.copy(cutTint);
        } else {
          tmpColor.setRGB(1, 1, 1);
          // Cool lower internode shade -> warm sunlit upper internode modulation
          if (uInt < 0.24) {
            tmpColor.lerp(shadeTint, (1 - uInt / 0.24) * 0.22);
          } else if (uInt < 0.85) {
            const sunWeight = Math.sin(((uInt - 0.24) / 0.61) * Math.PI) * (0.06 + 0.06 * t);
            tmpColor.lerp(sunTint, sunWeight);
          }
          // Subtle waxy powdery-bloom band below each node
          if (bloomStrength > 1e-4) {
            tmpColor.lerp(bloomTint, bloomStrength * 0.30);
            tmpColor.multiplyScalar(1 + bloomStrength * 0.05);
          }
          // Subtle darker sheath-scar groove
          if (scarStrength > 1e-4 && nodeRidgeGain > 0) {
            tmpColor.lerp(scarTint, scarStrength * Math.min(0.32, 0.26 * nodeRidgeGain));
          }
          // Longitudinal botanical fiber striation (exact 2*pi periodic)
          const striation =
            1 +
            0.024 * Math.sin(theta * 7 + 0.3) +
            0.015 * Math.cos(theta * 13 + 1.1) +
            0.008 * Math.sin(theta * 23 - 0.5);
          tmpColor.multiplyScalar(striation * rootShade);
        }
        colors[idx * 3] = clamp(tmpColor.r, 0, 1);
        colors[idx * 3 + 1] = clamp(tmpColor.g, 0, 1);
        colors[idx * 3 + 2] = clamp(tmpColor.b, 0, 1);
      }
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rowCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = a + stride;
      pushNonDegenerateTri(indices, positions, a, a + 1, b);
      pushNonDegenerateTri(indices, positions, a + 1, b + 1, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const normals = geometry.getAttribute('normal').array as Float32Array;
  weldSeamNormals(normals, rowCount, radialSegments);

  // Set exact axial outward normals at bottom & top pole centers.
  for (let j = 0; j <= radialSegments; j++) {
    const botIdx = j * 3;
    normals[botIdx] = -startFrame.tangent.x;
    normals[botIdx + 1] = -startFrame.tangent.y;
    normals[botIdx + 2] = -startFrame.tangent.z;

    const topIdx = ((rowCount - 1) * stride + j) * 3;
    normals[topIdx] = endFrame.tangent.x;
    normals[topIdx + 1] = endFrame.tangent.y;
    normals[topIdx + 2] = endFrame.tangent.z;
  }
  geometry.getAttribute('normal').needsUpdate = true;

  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

type BoxProfileRow = {
  hw: number;
  hd: number;
  r: number;
  y: number;
  aoMul: number;
};

/**
 * Generates a rounded-rectangle perimeter loop in CCW order when viewed from +Y
 * (+X -> -Z -> -X -> +Z -> +X) with intermediate vertices on flat sides so flat
 * walls keep dead-flat normals without corner-normal bleed.
 */
function sampleRoundedRectLoop(
  hw: number,
  hd: number,
  cornerR: number,
  cornerSegs: number,
): [number, number][] {
  const pts: [number, number][] = [];
  const r = clamp(cornerR, 0, Math.min(hw, hd));
  const cw = Math.max(0, hw - r);
  const cd = Math.max(0, hd - r);

  const corners: readonly { cx: number; cz: number; a0: number; a1: number }[] = [
    { cx: cw, cz: -cd, a0: 0, a1: Math.PI * 0.5 },
    { cx: -cw, cz: -cd, a0: Math.PI * 0.5, a1: Math.PI },
    { cx: -cw, cz: cd, a0: Math.PI, a1: Math.PI * 1.5 },
    { cx: cw, cz: cd, a0: Math.PI * 1.5, a1: Math.PI * 2 },
  ];

  const flatFracs = [0.12, 0.5, 0.88];
  for (let c = 0; c < 4; c++) {
    const corner = corners[c]!;
    for (let k = 0; k <= cornerSegs; k++) {
      const a = lerp(corner.a0, corner.a1, k / cornerSegs);
      pts.push([corner.cx + Math.cos(a) * r, corner.cz - Math.sin(a) * r]);
    }
    const nextCorner = corners[(c + 1) % 4]!;
    const p0x = corner.cx + Math.cos(corner.a1) * r;
    const p0z = corner.cz - Math.sin(corner.a1) * r;
    const p1x = nextCorner.cx + Math.cos(nextCorner.a0) * r;
    const p1z = nextCorner.cz - Math.sin(nextCorner.a0) * r;
    for (const f of flatFracs) {
      pts.push([lerp(p0x, p1x, f), lerp(p0z, p1z, f)]);
    }
  }
  return pts;
}

/**
 * Builds a handcrafted joinery wooden/lacquer box, open tray, lid, or plinth block
 * with smooth specular-catching rounded outer bevels, a stepped rabbeted lip/skirt,
 * a recessed plinth shadow groove, an optional real hollow interior well, welded
 * seam normals, and crevice AO baked across the interior cavity, rabbet step, and
 * base shadow groove.
 */
export function createCraftBoxWithJoinery(
  options: CraftBoxJoineryOptions = {},
): THREE.BufferGeometry {
  const width = Math.max(0.04, Number.isFinite(options.width) ? options.width! : 0.8);
  const height = Math.max(0.02, Number.isFinite(options.height) ? options.height! : 0.18);
  const depth = Math.max(0.04, Number.isFinite(options.depth) ? options.depth! : 0.56);
  const part = options.part ?? 'base';
  const hollow = part === 'solid' ? false : (options.hollow ?? true);
  const useCreviceAO = options.creviceAO !== false;

  const hw = width * 0.5;
  const hd = depth * 0.5;
  const minHalf = Math.min(hw, hd);

  const wall = clamp(
    Number.isFinite(options.wallThickness) ? options.wallThickness! : 0.042,
    0.004,
    minHalf * 0.45,
  );
  const bevel = clamp(
    Number.isFinite(options.bevelRadius) ? options.bevelRadius! : 0.024,
    0.001,
    Math.min(minHalf * 0.34, height * 0.28),
  );
  const outerCornerR = clamp(bevel * 1.65, 0.002, minHalf * 0.46);

  const defaultFootH = Math.min(height * 0.14, 0.022);
  const footHeight =
    part === 'lid'
      ? 0
      : clamp(
          Number.isFinite(options.footHeight) ? options.footHeight! : defaultFootH,
          0,
          height * 0.28,
        );
  const defaultFootR = Math.min(wall * 0.48, minHalf * 0.14, 0.020);
  const footRecess =
    part === 'lid' || footHeight < 1e-4
      ? 0
      : clamp(
          Number.isFinite(options.footRecess) ? options.footRecess! : defaultFootR,
          0,
          minHalf * 0.28,
        );

  const defaultRabbetH = Math.min(height * 0.18, 0.026);
  const rabbetHeight =
    part === 'solid'
      ? 0
      : clamp(
          Number.isFinite(options.rabbetHeight) ? options.rabbetHeight! : defaultRabbetH,
          0,
          Math.max(0, height - footHeight - bevel * 1.2) * 0.55,
        );
  const maxRabbetInset = hollow ? wall * 0.56 : minHalf * 0.25;
  const defaultRabbetInset = Math.min(wall * 0.48, maxRabbetInset);
  const rabbetInset =
    part === 'solid' || rabbetHeight < 1e-4
      ? 0
      : clamp(
          Number.isFinite(options.rabbetInset) ? options.rabbetInset! : defaultRabbetInset,
          0,
          maxRabbetInset,
        );

  const rows: BoxProfileRow[] = [];
  const pushRow = (rHw: number, rHd: number, rCorner: number, y: number, aoMul = 1.0) => {
    const safeHw = Math.max(0, rHw);
    const safeHd = Math.max(0, rHd);
    const minSide = Math.min(safeHw, safeHd);
    const safeR =
      minSide <= 0
        ? 0
        : clamp(rCorner, Math.min(0.0005, minSide * 0.25), minSide);
    rows.push({ hw: safeHw, hd: safeHd, r: safeR, y, aoMul });
  };
  const pushCrease = (rHw: number, rHd: number, rCorner: number, y: number, aoMul = 1.0) => {
    pushRow(rHw, rHd, rCorner, y, aoMul);
    pushRow(rHw, rHd, rCorner, y, aoMul);
  };

  const innerCornerFor = (inset: number) => Math.max(0.0015, outerCornerR - inset * 0.85);

  if (part === 'lid') {
    const hasRabbet = rabbetHeight > 1e-4 && rabbetInset > 1e-4;
    const crownRise = Math.min(height * 0.16, bevel * 0.9, Math.max(0.002, (height - rabbetHeight) * 0.24));
    const bodyTopY = height - crownRise;
    const skirtBevel = hasRabbet
      ? Math.min(bevel * 0.35, rabbetInset * 0.45, Math.max(0.001, (bodyTopY - rabbetHeight) * 0.22), height * 0.08)
      : Math.min(bevel * 0.35, wall * 0.35, bodyTopY * 0.22, height * 0.08);
    const availOuterH = Math.max(0.002, bodyTopY - (hollow ? skirtBevel : rabbetHeight + skirtBevel));
    const topBevel = Math.min(bevel, availOuterH * 0.65, wall * 0.75);

    if (hollow) {
      const innerHw = Math.max(0.004, hw - wall);
      const innerHd = Math.max(0.004, hd - wall);
      const innerR = innerCornerFor(wall);
      const rabbetHw = Math.max(innerHw + 0.002, hw - rabbetInset);
      const rabbetHd = Math.max(innerHd + 0.002, hd - rabbetInset);
      const rabbetR = innerCornerFor(rabbetInset);
      const ceilingY = clamp(
        height - Math.max(wall * 0.48, crownRise + 0.010),
        rabbetHeight + Math.min(0.006, (height - rabbetHeight) * 0.35),
        height - 0.004,
      );

      // Hollow underside: ceiling center -> inner walls -> female rabbet recess -> skirt bottom -> outer walls -> domed crown
      pushRow(0, 0, 0, ceilingY, 0.84);
      pushRow(innerHw * 0.50, innerHd * 0.50, innerR * 0.50, ceilingY, 0.83);
      pushRow(innerHw * 0.88, innerHd * 0.88, innerR * 0.88, ceilingY, 0.78);
      pushCrease(innerHw, innerHd, innerR, ceilingY, 0.75);

      if (hasRabbet) {
        pushCrease(innerHw, innerHd, innerR, rabbetHeight, 0.76);
        pushCrease(rabbetHw, rabbetHd, rabbetR, rabbetHeight, 0.78);
        pushCrease(rabbetHw, rabbetHd, rabbetR, 0, 0.84);
      } else {
        pushCrease(innerHw, innerHd, innerR, 0, 0.84);
      }

      // Skirt underside rim & subtle bottom bevel
      pushRow(hw - skirtBevel, hd - skirtBevel, Math.max(0.001, outerCornerR - skirtBevel), 0, 0.90);
      pushRow(hw, hd, outerCornerR, skirtBevel, 0.96);
    } else {
      // Solid lid with stepped bottom rabbet skirt
      const skirtHw = hasRabbet ? Math.max(0.006, hw - rabbetInset) : hw - skirtBevel;
      const skirtHd = hasRabbet ? Math.max(0.006, hd - rabbetInset) : hd - skirtBevel;
      const skirtR = hasRabbet ? innerCornerFor(rabbetInset) : Math.max(0.001, outerCornerR - skirtBevel);

      pushRow(0, 0, 0, 0, 0.84);
      pushRow(skirtHw * 0.55, skirtHd * 0.55, skirtR * 0.55, 0, 0.85);
      pushCrease(skirtHw, skirtHd, skirtR, 0, 0.84);
      if (hasRabbet) {
        pushCrease(skirtHw, skirtHd, skirtR, rabbetHeight, 0.78);
        pushCrease(hw - skirtBevel, hd - skirtBevel, Math.max(0.001, outerCornerR - skirtBevel), rabbetHeight, 0.84);
        pushRow(hw, hd, outerCornerR, rabbetHeight + skirtBevel, 0.96);
      } else {
        pushRow(hw, hd, outerCornerR, skirtBevel, 0.96);
      }
    }

    // Outer vertical wall up to beveled + subtly domed crown
    const lidWallStartY = rows[rows.length - 1]!.y;
    const bevelStartY = bodyTopY - topBevel;
    if (bevelStartY > lidWallStartY + 1e-4) {
      pushRow(hw, hd, outerCornerR, lerp(lidWallStartY, bevelStartY, 0.5), 0.99);
      pushRow(hw, hd, outerCornerR, bevelStartY, 1.0);
    }
    const bevelSteps = 3;
    for (let s = 1; s <= bevelSteps; s++) {
      const phi = (s / bevelSteps) * (Math.PI * 0.5);
      const inset = topBevel * (1 - Math.cos(phi));
      const y = bevelStartY + topBevel * Math.sin(phi);
      pushRow(hw - inset, hd - inset, Math.max(0.001, outerCornerR - inset), y, 1.0);
    }

    // Subtly domed crown sweeping to exact height at center
    const crownHw = Math.max(0.004, hw - topBevel);
    const crownHd = Math.max(0.004, hd - topBevel);
    const crownR = Math.max(0.001, outerCornerR - topBevel);
    const domeRings: readonly [number, number][] = [
      [0.72, 0.44],
      [0.42, 0.80],
      [0.18, 0.96],
    ];
    for (const [scale, riseFrac] of domeRings) {
      pushRow(crownHw * scale, crownHd * scale, crownR * scale, bodyTopY + crownRise * riseFrac, 1.0);
    }
    pushRow(0, 0, 0, height, 1.0);
  } else {
    // 'base' or 'solid'
    const hasPlinth = footHeight > 1e-4 && footRecess > 1e-4;
    const hasRabbet = part === 'base' && rabbetHeight > 1e-4 && rabbetInset > 1e-4;
    const shoulderY = hasRabbet ? height - rabbetHeight : height;
    const bodySpan = Math.max(0.004, shoulderY - footHeight);
    const bottomBevel = Math.min(
      bevel * 0.72,
      bodySpan * 0.36,
      hasPlinth ? footRecess * 0.65 : bevel * 0.72,
    );
    const topBevel = Math.min(
      bevel,
      bodySpan * 0.44,
      hasRabbet ? rabbetInset * 0.55 : bevel,
    );

    // Bottom exterior base & optional recessed plinth shadow groove
    if (hasPlinth) {
      const footHw = Math.max(0.004, hw - footRecess);
      const footHd = Math.max(0.004, hd - footRecess);
      const footR = innerCornerFor(footRecess);
      const footChamfer = Math.min(0.003, footHeight * 0.25, footRecess * 0.35);

      pushRow(0, 0, 0, 0, 0.82);
      pushRow(footHw * 0.55, footHd * 0.55, footR * 0.55, 0, 0.82);
      pushRow(footHw - footChamfer, footHd - footChamfer, Math.max(0.001, footR - footChamfer), 0, 0.80);
      pushRow(footHw, footHd, footR, footChamfer, 0.78);
      // Recessed plinth vertical riser -> crisp shadow overhang groove
      pushCrease(footHw, footHd, footR, footHeight, 0.70);
      pushRow(hw - bottomBevel, hd - bottomBevel, Math.max(0.001, outerCornerR - bottomBevel), footHeight, 0.80);
      // Smooth lower body bevel
      const lowSteps = 2;
      for (let s = 1; s <= lowSteps; s++) {
        const phi = (s / lowSteps) * (Math.PI * 0.5);
        const inset = bottomBevel * (1 - Math.sin(phi));
        const y = footHeight + bottomBevel * (1 - Math.cos(phi));
        pushRow(hw - inset, hd - inset, Math.max(0.001, outerCornerR - inset), y, lerp(0.86, 0.98, s / lowSteps));
      }
    } else {
      pushRow(0, 0, 0, 0, 0.84);
      pushRow(hw * 0.55, hd * 0.55, outerCornerR * 0.55, 0, 0.85);
      pushRow(hw - bottomBevel, hd - bottomBevel, Math.max(0.001, outerCornerR - bottomBevel), 0, 0.88);
      const lowSteps = 2;
      for (let s = 1; s <= lowSteps; s++) {
        const phi = (s / lowSteps) * (Math.PI * 0.5);
        const inset = bottomBevel * (1 - Math.sin(phi));
        const y = bottomBevel * (1 - Math.cos(phi));
        pushRow(hw - inset, hd - inset, Math.max(0.001, outerCornerR - inset), y, lerp(0.90, 0.99, s / lowSteps));
      }
    }

    // Outer main wall -> rabbeted shoulder & lip (for 'base') or smooth beveled top edge
    const outerWallStartY = rows[rows.length - 1]!.y;
    const outerTopStartY = shoulderY - topBevel;
    if (outerTopStartY > outerWallStartY + 1e-4) {
      const wallSteps = 3;
      for (let s = 1; s <= wallSteps; s++) {
        const frac = s / wallSteps;
        pushRow(hw, hd, outerCornerR, lerp(outerWallStartY, outerTopStartY, frac), lerp(0.985, 1.0, frac));
      }
    }

    const upSteps = 4;
    for (let s = 1; s <= upSteps; s++) {
      const phi = (s / upSteps) * (Math.PI * 0.5);
      const inset = topBevel * (1 - Math.cos(phi));
      const y = outerTopStartY + topBevel * Math.sin(phi);
      pushRow(hw - inset, hd - inset, Math.max(0.001, outerCornerR - inset), y, 1.0);
    }

    let lipOuterHw = hw - topBevel;
    let lipOuterHd = hd - topBevel;
    let lipOuterR = Math.max(0.001, outerCornerR - topBevel);
    const rimW = Math.max(0.002, wall - (hasRabbet ? rabbetInset : 0));

    if (hasRabbet) {
      const rabbetHw = Math.max(0.006, hw - rabbetInset);
      const rabbetHd = Math.max(0.006, hd - rabbetInset);
      const rabbetR = innerCornerFor(rabbetInset);
      const lipBevel = Math.min(bevel * 0.35, rabbetHeight * 0.32, rimW * 0.34);

      // Horizontal rabbet shoulder ledge stepping in to the raised male rabbet lip
      pushCrease(rabbetHw, rabbetHd, rabbetR, shoulderY, 0.78);
      pushRow(rabbetHw, rabbetHd, rabbetR, height - lipBevel, 0.96);
      pushRow(rabbetHw - lipBevel, rabbetHd - lipBevel, Math.max(0.001, rabbetR - lipBevel), height, 1.0);

      lipOuterHw = rabbetHw - lipBevel;
      lipOuterHd = rabbetHd - lipBevel;
      lipOuterR = Math.max(0.001, rabbetR - lipBevel);
    }

    if (hollow) {
      const innerHw = Math.max(0.004, hw - wall);
      const innerHd = Math.max(0.004, hd - wall);
      const innerR = innerCornerFor(wall);
      const innerRimBevel = Math.min(bevel * 0.30, rimW * 0.34, Math.max(0.0005, (lipOuterHw - innerHw) * 0.45));
      const floorThickness = Math.max(footHeight + 0.012, Math.min(height * 0.24, wall * 0.85));
      const floorY = clamp(floorThickness, 0.005, Math.max(0.006, shoulderY - 0.008));
      const cove = Math.min(wall * 0.22, (height - floorY) * 0.16, 0.010);

      // Top rim -> inner cavity wall -> bottom cove fillet -> interior well floor
      pushRow(innerHw + innerRimBevel, innerHd + innerRimBevel, innerR + innerRimBevel, height, 0.99);
      const innerWallTopY = height - innerRimBevel;
      const innerWallBotY = floorY + cove;
      pushRow(innerHw, innerHd, innerR, innerWallTopY, 0.94);
      if (innerWallTopY > innerWallBotY + 1e-4) {
        const innerSteps = 3;
        for (let s = 1; s <= innerSteps; s++) {
          const frac = s / innerSteps;
          pushRow(innerHw, innerHd, innerR, lerp(innerWallTopY, innerWallBotY, frac), lerp(0.94, 0.84, frac));
        }
      } else {
        pushRow(innerHw, innerHd, innerR, innerWallBotY, 0.84);
      }
      pushRow(innerHw - cove * 0.38, innerHd - cove * 0.38, Math.max(0.001, innerR - cove * 0.38), floorY + cove * 0.32, 0.78);
      pushRow(innerHw - cove, innerHd - cove, Math.max(0.001, innerR - cove), floorY, 0.78);
      pushRow(innerHw * 0.72, innerHd * 0.72, innerR * 0.72, floorY, 0.85);
      pushRow(innerHw * 0.36, innerHd * 0.36, innerR * 0.36, floorY, 0.90);
      pushRow(0, 0, 0, floorY, 0.92);
    } else {
      // Closed solid top face
      pushRow(lipOuterHw * 0.74, lipOuterHd * 0.74, lipOuterR * 0.74, height, 1.0);
      pushRow(lipOuterHw * 0.38, lipOuterHd * 0.38, lipOuterR * 0.38, height, 1.0);
      pushRow(0, 0, 0, height, 1.0);
    }
  }

  // Arc-length parameterization along vertical profile and perimeter loop
  const cornerSegs = 7;
  const refLoop = sampleRoundedRectLoop(hw, hd, outerCornerR, cornerSegs);
  const segCount = refLoop.length;
  const uCoords = new Float32Array(segCount + 1);
  let perim = 0;
  for (let j = 1; j <= segCount; j++) {
    const prev = refLoop[j - 1]!;
    const cur = refLoop[j % segCount]!;
    perim += Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    uCoords[j] = perim;
  }
  const invPerim = perim > 1e-6 ? 1 / perim : 1;
  for (let j = 0; j <= segCount; j++) uCoords[j] = uCoords[j]! * invPerim;

  const rowCount = rows.length;
  const vCoords = new Float32Array(rowCount);
  let profLen = 0;
  for (let i = 1; i < rowCount; i++) {
    const prev = rows[i - 1]!;
    const cur = rows[i]!;
    profLen += Math.hypot(cur.hw - prev.hw, cur.y - prev.y);
    vCoords[i] = profLen;
  }
  const invProf = profLen > 1e-6 ? 1 / profLen : 1;

  const stride = segCount + 1;
  const vertexCount = rowCount * stride;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = useCreviceAO ? new Float32Array(vertexCount * 3) : null;
  const warmShadowTint = new THREE.Color(0xb59aa4);

  for (let i = 0; i < rowCount; i++) {
    const row = rows[i]!;
    const v = vCoords[i]! * invProf;
    const isPole = row.hw === 0 && row.hd === 0;
    const loop = isPole ? null : sampleRoundedRectLoop(row.hw, row.hd, row.r, cornerSegs);

    const aoT = clamp(1 - row.aoMul, 0, 0.75);
    const cr = lerp(1, warmShadowTint.r, aoT);
    const cg = lerp(1, warmShadowTint.g, aoT);
    const cb = lerp(1, warmShadowTint.b, aoT);

    for (let j = 0; j <= segCount; j++) {
      const idx = i * stride + j;
      if (loop) {
        const pt = loop[j === segCount ? 0 : j]!;
        positions[idx * 3] = pt[0];
        positions[idx * 3 + 1] = row.y;
        positions[idx * 3 + 2] = pt[1];
      } else {
        positions[idx * 3] = 0;
        positions[idx * 3 + 1] = row.y;
        positions[idx * 3 + 2] = 0;
      }
      uvs[idx * 2] = uCoords[j]!;
      uvs[idx * 2 + 1] = v;
      if (colors) {
        colors[idx * 3] = cr;
        colors[idx * 3 + 1] = cg;
        colors[idx * 3 + 2] = cb;
      }
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rowCount - 1; i++) {
    for (let j = 0; j < segCount; j++) {
      const a = i * stride + j;
      const b = a + stride;
      pushNonDegenerateTri(indices, positions, a, a + 1, b);
      pushNonDegenerateTri(indices, positions, a + 1, b + 1, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const normals = geometry.getAttribute('normal').array as Float32Array;
  weldSeamNormals(normals, rowCount, segCount);

  // Clean vertical normals on bottom and top/floor pole rows.
  for (let j = 0; j <= segCount; j++) {
    const botIdx = j * 3;
    normals[botIdx] = 0;
    normals[botIdx + 1] = -1;
    normals[botIdx + 2] = 0;

    const topIdx = ((rowCount - 1) * stride + j) * 3;
    normals[topIdx] = 0;
    normals[topIdx + 1] = 1;
    normals[topIdx + 2] = 0;
  }
  geometry.getAttribute('normal').needsUpdate = true;

  if (useCreviceAO) {
    const innerDiag = Math.hypot(Math.max(0.004, hw - wall), Math.max(0.004, hd - wall));
    bakeCreviceAO(geometry, {
      groundY: 0,
      groundRange: Math.max(footHeight * 1.45, height * 0.22),
      cavityCenter: [0, 0],
      cavityRadius: hollow ? innerDiag * 1.02 : 0,
      cavityTopY: part === 'base' ? height - rabbetHeight * 0.25 : height,
      strength: 0.24,
    });
  }

  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Samples a gravity-draped natural catenary curve through waypoints with optional
 * smooth C1 settling onto a horizontal `floorY` plane (clamped at `floorY + radius`
 * so resting segments never dip below tabletops/trays or kink sharply in midair).
 */
export function sampleNaturalDrapedCurve(
  options: Pick<NaturalDrapedCordOptions, 'points' | 'radius' | 'sag' | 'floorY'>,
): THREE.CatmullRomCurve3 {
  if (!options.points || options.points.length < 2) {
    throw new Error('sampleNaturalDrapedCurve requires at least 2 waypoints.');
  }

  const radius = Math.max(0.0005, Number.isFinite(options.radius) ? options.radius! : 0.012);
  const sag = Number.isFinite(options.sag) ? options.sag! : 0.06;
  const hasFloor = options.floorY !== undefined && Number.isFinite(options.floorY);
  const minCenterY = hasFloor ? options.floorY! + radius : -Infinity;

  // Deduplicate adjacent coincident waypoints while keeping authored endpoints intact.
  const rawWaypoints: THREE.Vector3[] = [];
  for (const pt of options.points) {
    const v = toVec3(pt);
    if (hasFloor && v.y < minCenterY) {
      v.y = minCenterY;
    }
    if (rawWaypoints.length === 0 || v.distanceToSquared(rawWaypoints[rawWaypoints.length - 1]!) > 1e-10) {
      rawWaypoints.push(v);
    }
  }
  if (rawWaypoints.length < 2) {
    const origin = rawWaypoints[0] ?? new THREE.Vector3();
    rawWaypoints.push(origin.clone().add(new THREE.Vector3(1e-3, 0, 0)));
  }

  const spanCount = rawWaypoints.length - 1;
  const spanLens: number[] = new Array(spanCount);
  let maxSpanLen = 1e-5;
  for (let k = 0; k < spanCount; k++) {
    const len = rawWaypoints[k]!.distanceTo(rawWaypoints[k + 1]!);
    spanLens[k] = len;
    if (len > maxSpanLen) maxSpanLen = len;
  }

  const catenaryK = 1.6;
  const coshK = Math.cosh(catenaryK);
  const denomCosh = 1 - coshK;
  const subSteps = 8;
  const floorBand = clamp(Math.max(radius * 2.2, Math.abs(sag) * 0.35), 0.008, 0.075);

  const softClampFloor = (y: number): number => {
    if (!hasFloor) return y;
    const h = y - minCenterY;
    if (h <= -floorBand) return minCenterY;
    if (h >= floorBand) return y;
    // C1-smooth quadratic fillet tangent to y = minCenterY at h = -floorBand
    const s = h + floorBand;
    return minCenterY + (s * s) / (4 * floorBand);
  };

  const controlPts: THREE.Vector3[] = [rawWaypoints[0]!.clone()];
  for (let k = 0; k < spanCount; k++) {
    const a = rawWaypoints[k]!;
    const b = rawWaypoints[k + 1]!;
    const spanLen = spanLens[k]!;
    const horiz = Math.hypot(b.x - a.x, b.z - a.z);
    const horizFactor = horiz / Math.max(spanLen, 1e-5);
    const spanWeight = spanCount === 1 ? 1 : clamp(spanLen / maxSpanLen, 0.22, 1.0);
    const rawSpanSag = sag * horizFactor * spanWeight;
    const spanSag =
      spanCount === 1
        ? rawSpanSag
        : Math.sign(rawSpanSag) * Math.min(Math.abs(rawSpanSag), spanLen * 0.65);

    const aOnFloor = hasFloor && a.y <= minCenterY + 1e-4;
    const bOnFloor = hasFloor && b.y <= minCenterY + 1e-4;

    for (let s = 1; s < subSteps; s++) {
      const u = s / subSteps;
      const cat = (Math.cosh(catenaryK * (2 * u - 1)) - coshK) / denomCosh;
      const px = lerp(a.x, b.x, u);
      const pz = lerp(a.z, b.z, u);
      let py = lerp(a.y, b.y, u) - spanSag * cat;
      if (hasFloor) {
        // Keep floor-to-floor resting spans settled flat on the surface without cushion bounce.
        if (aOnFloor && bOnFloor && spanSag >= 0) {
          py = minCenterY;
        } else {
          py = softClampFloor(py);
        }
      }
      controlPts.push(new THREE.Vector3(px, py, pz));
    }
    controlPts.push(b.clone());
  }

  let curve = new THREE.CatmullRomCurve3(controlPts, false, 'centripetal', 0.5);

  // Guard against subtle cubic Catmull-Rom undershoot beneath floorY + radius.
  if (hasFloor) {
    const nCtrl = controlPts.length;
    const checkCount = Math.max(32, (nCtrl - 1) * 4);
    for (let iter = 0; iter < 4; iter++) {
      let dipped = false;
      for (let i = 0; i <= checkCount; i++) {
        const t = i / checkCount;
        const p = curve.getPoint(t);
        const deficit = minCenterY - p.y;
        if (deficit > 1e-5) {
          dipped = true;
          const exactIdx = t * (nCtrl - 1);
          const lo = clamp(Math.floor(exactIdx), 0, nCtrl - 1);
          const hi = clamp(Math.ceil(exactIdx), 0, nCtrl - 1);
          controlPts[lo]!.y += deficit * 1.12;
          if (hi !== lo) controlPts[hi]!.y += deficit * 1.12;
        }
      }
      if (!dipped) break;
      curve = new THREE.CatmullRomCurve3(controlPts, false, 'centripetal', 0.5);
    }
  }

  return curve;
}

/**
 * Builds a static watertight manifold cord along a natural catenary draped curve,
 * featuring optional `floorY` resting support, multi-strand helical ply twist
 * modulation, sculpted whipping-knot binding sleeves near cord ends, smooth
 * hemispherical end caps, clean arc-length UVs, and welded seam normals.
 */
export function createNaturalDrapedCord(
  options: NaturalDrapedCordOptions,
): THREE.BufferGeometry {
  if (!options.points || options.points.length < 2) {
    throw new Error('createNaturalDrapedCord requires at least 2 waypoints.');
  }

  const radius = Math.max(0.0005, Number.isFinite(options.radius) ? options.radius! : 0.012);
  const tubularSegments = Math.max(8, Math.round(Number.isFinite(options.tubularSegments) ? options.tubularSegments! : 64));
  const radialSegments = Math.max(6, Math.round(Number.isFinite(options.radialSegments) ? options.radialSegments! : 10));
  const plyTwist = Number.isFinite(options.plyTwist) ? options.plyTwist! : 18;
  const hasFloor = options.floorY !== undefined && Number.isFinite(options.floorY);
  const floorY = hasFloor ? options.floorY! : -Infinity;

  const curve = sampleNaturalDrapedCurve({
    points: options.points,
    radius,
    sag: options.sag,
    floorY: options.floorY,
  });
  const totalLength = Math.max(1e-3, curve.getLength());

  const whipOpt = options.whippingEnds;
  const whipEnabled = whipOpt !== false;
  const whipStart = typeof whipOpt === 'object' ? (whipOpt.start ?? true) : whipEnabled;
  const whipEnd = typeof whipOpt === 'object' ? (whipOpt.end ?? true) : whipEnabled;
  const whipLenWorld =
    typeof whipOpt === 'object' && Number.isFinite(whipOpt.length)
      ? Math.max(radius * 0.8, whipOpt.length!)
      : Math.min(radius * 4.0, totalLength * 0.16);
  const whipFrac = clamp(whipLenWorld / totalLength, 0.015, 0.28);
  const whipOffset = clamp((radius * 0.75) / totalLength, 0.004, 0.03);
  const whipRadiusScale =
    typeof whipOpt === 'object' && Number.isFinite(whipOpt.radiusScale)
      ? Math.max(1.0, whipOpt.radiusScale!)
      : 1.24;

  // Build sorted stations combining uniform tubular segments with dense stations over whipping collars.
  const baseTs: number[] = [];
  for (let i = 0; i <= tubularSegments; i++) {
    baseTs.push(i / tubularSegments);
  }
  const extraTs: number[] = [];
  const addWhipStations = (s0: number, s1: number) => {
    const margin = Math.min(0.015, whipFrac * 0.22);
    extraTs.push(clamp(s0 - margin, 0.001, 0.999));
    for (let k = 0; k <= 10; k++) {
      extraTs.push(clamp(lerp(s0, s1, k / 10), 0.001, 0.999));
    }
    extraTs.push(clamp(s1 + margin, 0.001, 0.999));
  };
  if (whipStart && whipOffset + whipFrac < 0.46) {
    addWhipStations(whipOffset, whipOffset + whipFrac);
  }
  if (whipEnd && 1 - whipOffset - whipFrac > 0.54) {
    addWhipStations(1 - whipOffset - whipFrac, 1 - whipOffset);
  }

  const bodyTs = mergeSortedStations(baseTs, extraTs, Math.min(2e-4, whipFrac * 0.04));
  const frames = computeParallelFrames(curve, bodyTs, new THREE.Vector3(0, 1, 0));

  const evalWhipping = (t: number): { scale: number; mask: number } => {
    let scale = 1.0;
    let mask = 0.0;
    const applyCollar = (s0: number, s1: number) => {
      const span = Math.max(1e-4, s1 - s0);
      const u = (t - s0) / span;
      if (u >= -0.25 && u <= 1.25) {
        const env = smoothstep(0, 0.14, u) * (1 - smoothstep(0.86, 1, u));
        const prePinch = Math.exp(-Math.pow((u + 0.08) / 0.08, 2));
        const postPinch = Math.exp(-Math.pow((u - 1.08) / 0.08, 2));
        const threadWraps = Math.sin(u * Math.PI * 10) * 0.045 * env;
        const collarDelta = (whipRadiusScale - 1) * env + threadWraps - 0.045 * (prePinch + postPinch) * (1 - env);
        scale += collarDelta;
        mask = Math.max(mask, env);
      }
    };
    if (whipStart && whipOffset + whipFrac < 0.46) {
      applyCollar(whipOffset, whipOffset + whipFrac);
    }
    if (whipEnd && 1 - whipOffset - whipFrac > 0.54) {
      applyCollar(1 - whipOffset - whipFrac, 1 - whipOffset);
    }
    return { scale: Math.max(0.5, scale), mask };
  };

  type CordRing = {
    center: THREE.Vector3;
    normal: THREE.Vector3;
    binormal: THREE.Vector3;
    tangent: THREE.Vector3;
    t: number;
    baseR: number;
    plyStrength: number;
    isPole: 'start' | 'end' | null;
  };

  const rings: CordRing[] = [];
  const startFrame = frames[0]!;
  const endFrame = frames[frames.length - 1]!;
  const capSegs = 4;

  // Start hemispherical cap (pole -> cord start)
  for (let k = capSegs; k >= 1; k--) {
    const phi = (k / capSegs) * (Math.PI * 0.5);
    const ringR = k === capSegs ? 0 : radius * Math.cos(phi);
    const center = startFrame.point.clone().addScaledVector(startFrame.tangent, -radius * Math.sin(phi));
    if (hasFloor && center.y < floorY + ringR) {
      center.y = floorY + ringR;
    }
    rings.push({
      center,
      normal: startFrame.normal,
      binormal: startFrame.binormal,
      tangent: startFrame.tangent,
      t: 0,
      baseR: ringR,
      plyStrength: 0,
      isPole: k === capSegs ? 'start' : null,
    });
  }

  // Main cord body rings
  const plyAmp = plyTwist !== 0 ? 0.085 : 0;
  for (let i = 0; i < bodyTs.length; i++) {
    const t = bodyTs[i]!;
    const frame = frames[i]!;
    const { scale, mask } = evalWhipping(t);
    const baseR = radius * scale;
    const endFade = smoothstep(0, 0.02, t) * (1 - smoothstep(0.98, 1, t));
    const plyStrength = plyAmp * (1 - mask) * endFade;
    const center = frame.point.clone();
    if (hasFloor) {
      const minY = floorY + baseR * (1 + plyStrength);
      if (center.y < minY) center.y = minY;
    }
    rings.push({
      center,
      normal: frame.normal,
      binormal: frame.binormal,
      tangent: frame.tangent,
      t,
      baseR,
      plyStrength,
      isPole: null,
    });
  }

  // End hemispherical cap (cord end -> pole)
  for (let k = 1; k <= capSegs; k++) {
    const phi = (k / capSegs) * (Math.PI * 0.5);
    const ringR = k === capSegs ? 0 : radius * Math.cos(phi);
    const center = endFrame.point.clone().addScaledVector(endFrame.tangent, radius * Math.sin(phi));
    if (hasFloor && center.y < floorY + ringR) {
      center.y = floorY + ringR;
    }
    rings.push({
      center,
      normal: endFrame.normal,
      binormal: endFrame.binormal,
      tangent: endFrame.tangent,
      t: 1,
      baseR: ringR,
      plyStrength: 0,
      isPole: k === capSegs ? 'end' : null,
    });
  }

  const rowCount = rings.length;
  const vCoords = new Float32Array(rowCount);
  let totalArc = 0;
  for (let i = 1; i < rowCount; i++) {
    totalArc += rings[i]!.center.distanceTo(rings[i - 1]!.center);
    vCoords[i] = totalArc;
  }
  const invArc = totalArc > 1e-6 ? 1 / totalArc : 1;

  const stride = radialSegments + 1;
  const vertexCount = rowCount * stride;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  for (let i = 0; i < rowCount; i++) {
    const ring = rings[i]!;
    const v = vCoords[i]! * invArc;
    for (let j = 0; j <= radialSegments; j++) {
      const theta = j === radialSegments ? 0 : (j / radialSegments) * Math.PI * 2;
      const cs = Math.cos(theta);
      const sn = Math.sin(theta);
      const plyWave = ring.plyStrength > 0 ? Math.cos(3 * theta + plyTwist * 2.0 * ring.t) : 0;
      const r = ring.baseR * (1 + ring.plyStrength * plyWave);

      const idx = i * stride + j;
      const vx = ring.center.x + (ring.normal.x * cs + ring.binormal.x * sn) * r;
      let vy = ring.center.y + (ring.normal.y * cs + ring.binormal.y * sn) * r;
      const vz = ring.center.z + (ring.normal.z * cs + ring.binormal.z * sn) * r;
      if (hasFloor && vy < floorY) {
        vy = floorY;
      }

      positions[idx * 3] = vx;
      positions[idx * 3 + 1] = vy;
      positions[idx * 3 + 2] = vz;
      uvs[idx * 2] = j / radialSegments;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rowCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = a + stride;
      pushNonDegenerateTri(indices, positions, a, a + 1, b);
      pushNonDegenerateTri(indices, positions, a + 1, b + 1, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const normals = geometry.getAttribute('normal').array as Float32Array;
  weldSeamNormals(normals, rowCount, radialSegments);

  // Set clean axial outward normals on hemispherical cap pole vertices.
  for (let j = 0; j <= radialSegments; j++) {
    const startIdx = j * 3;
    normals[startIdx] = -startFrame.tangent.x;
    normals[startIdx + 1] = -startFrame.tangent.y;
    normals[startIdx + 2] = -startFrame.tangent.z;

    const endIdx = ((rowCount - 1) * stride + j) * 3;
    normals[endIdx] = endFrame.tangent.x;
    normals[endIdx + 1] = endFrame.tangent.y;
    normals[endIdx + 2] = endFrame.tangent.z;
  }
  geometry.getAttribute('normal').needsUpdate = true;

  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

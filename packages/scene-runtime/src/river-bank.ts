import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { applyCraftSurface } from './craft-surfaces';
import type { EnvironmentTone } from './debug-environment-tone';
import { DELIVERY_PALETTE } from './environment-tone';
import {
  applyMotivatedGoboToStandardMaterial,
  type MotivatedGoboUniforms,
} from './motivated-gobo';

export const RIVER_BANK_Z_MIN = -36;
export const RIVER_BANK_Z_MAX = 10;
export const RIVER_BANK_OUTER_X = 7.5;
export const RIVER_BANK_TOP_OFFSET = 0.075;
export const RIVER_BANK_TOE_OFFSET = -0.36;
export const RIVER_BANK_CENTER_OFFSET = 5;

export const RIVER_PEBBLE_Z_MIN = -26;
export const RIVER_PEBBLE_Z_MAX = 3.5;

type RGB = [number, number, number];

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(a: number, b: number): number {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return value - Math.floor(value);
}

function scaleRgb(c: RGB, factor: number): RGB {
  return [
    THREE.MathUtils.clamp(c[0] * factor, 0, 1.25),
    THREE.MathUtils.clamp(c[1] * factor, 0, 1.25),
    THREE.MathUtils.clamp(c[2] * factor, 0, 1.25),
  ];
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const BANK_NOISE = createNoise2D(createSeededRandom(0x52495642));
const PEBBLE_NOISE = createNoise2D(createSeededRandom(0x5045424c));

const SUN_DIR = new THREE.Vector3(-6.2, 10.2, 5.2).normalize();

/**
 * Cross-section offsets (inward distance from grassy crest in meters, height offset from `floor` in meters).
 * - Starts flat at `floor + 0.075` so `getEnvironmentSurfaceY` and plateau grounding remain exact.
 * - Rolls over a gentle brow (`+0.072` at `0.12m` inward, staying above both river water surfaces even at max cove).
 * - Slopes organically through the moist pebble waterline (`+0.052` .. `-0.055`) and anchors at `-0.36` below
 *   the `-0.30` riverbed to eliminate any gap or dark seam along the water edge.
 */
const SLOPE_STATIONS: readonly (readonly [number, number])[] = [
  [0.00, RIVER_BANK_TOP_OFFSET],
  [0.12, 0.072],
  [0.24, 0.052],
  [0.36, 0.010],
  [0.48, -0.055],
  [0.60, -0.205],
  [0.72, RIVER_BANK_TOE_OFFSET],
];

/**
 * Positive distance `|x|` from the river channel centerline (`x = 0`) to the grassy bank plateau crest
 * on the left (`side = -1`) or right (`side = 1`) bank at longitudinal coordinate `z`.
 *
 * - Varies organically across `~2.28..2.82 m` via multi-octave simplex-noise (asymmetric left vs right).
 * - Along the left bank dock join (`z ∈ [-0.2, 1.8]`), pulls smoothly inward to `<= 2.40 m` (`x >= -2.40`)
 *   so wooden dock planking extending to `x = -2.655` meets the grassy shoulder with zero gap.
 */
export function riverBankCrestDistance(side: -1 | 1, z: number): number {
  const laneX = side < 0 ? 4.3 : 23.9;
  const laneY = side < 0 ? 11.7 : 37.1;
  const macro = BANK_NOISE(z * 0.14 + laneX, laneY) * 0.20;
  const medium = BANK_NOISE(z * 0.34 - laneY, laneX + 5.7) * 0.11;
  const detail = BANK_NOISE(z * 0.78 + laneX * 1.3, laneY + 13.1) * 0.045;
  const organic = THREE.MathUtils.clamp(2.56 + macro + medium + detail, 2.28, 2.82);

  if (side < 0) {
    const enter = THREE.MathUtils.smoothstep(z, -1.25, -0.2);
    const exit = 1 - THREE.MathUtils.smoothstep(z, 1.8, 2.85);
    const dockBlend = enter * exit;
    if (dockBlend > 0) {
      const dockShoulder = 2.36 + BANK_NOISE(z * 0.85 + 2.1, 4.7) * 0.032;
      return THREE.MathUtils.lerp(organic, dockShoulder, dockBlend);
    }
  }
  return organic;
}

/** Signed world-space X coordinate of the grassy riverbank plateau crest at `(side, z)`. */
export function riverBankShorelineX(side: -1 | 1, z: number): number {
  return side * riverBankCrestDistance(side, z);
}

/** Exact world-space Y elevation of the sloped riverbank surface at `(side, absX, z)`. */
export function sampleRiverBankY(side: -1 | 1, absX: number, z: number, floor: number): number {
  const crest = riverBankCrestDistance(side, z);
  const inward = crest - absX;
  if (inward <= 0) return floor + RIVER_BANK_TOP_OFFSET;
  const last = SLOPE_STATIONS[SLOPE_STATIONS.length - 1]!;
  if (inward >= last[0]) return floor + last[1];
  for (let i = 0; i < SLOPE_STATIONS.length - 1; i++) {
    const [d0, y0] = SLOPE_STATIONS[i]!;
    const [d1, y1] = SLOPE_STATIONS[i + 1]!;
    if (inward <= d1) {
      const t = (inward - d0) / (d1 - d0);
      return floor + y0 + (y1 - y0) * t;
    }
  }
  return floor + last[1];
}

/**
 * Returns true when world `(x, z)` lies on the flat grassy plateau of either meandering riverbank
 * (inset slightly from the sloped pebble shoreline and within the outer grass boundary).
 */
export function isOnRiverGrassBank(x: number, z: number, inset = 0.18): boolean {
  const absX = Math.abs(x);
  if (absX < 2.2 || absX >= 7.25) return false;
  const side: -1 | 1 = x < 0 ? -1 : 1;
  return absX > riverBankCrestDistance(side, z) + inset;
}

function buildBankZSamples(): number[] {
  const zs: number[] = [];
  const pushSpan = (zStart: number, zEnd: number, steps: number) => {
    const startIdx = zs.length === 0 ? 0 : 1;
    for (let i = startIdx; i <= steps; i++) {
      zs.push(THREE.MathUtils.lerp(zStart, zEnd, i / steps));
    }
  };
  pushSpan(RIVER_BANK_Z_MIN, -26, 8);
  pushSpan(-26, -14, 20);
  pushSpan(-14, 4, 60);
  pushSpan(4, RIVER_BANK_Z_MAX, 6);
  return zs;
}

/**
 * Build one organic meandering sloped grass bank mesh geometry in local space relative to
 * `mesh.position.set(side * 5, 0, 0)` so world coordinates stay exact while preserving the
 * `position.x === -5` riverbank contract.
 */
function buildSingleRiverBankGeometry(side: -1 | 1, floor: number): THREE.BufferGeometry {
  const zs = buildBankZSamples();
  const centerX = side * RIVER_BANK_CENTER_OFFSET;
  // Columns: outer skirt, outer margin, mid plateau, inner lip, plus all 7 slope stations = 11 cols.
  const cols = 4 + SLOPE_STATIONS.length;
  const rows = zs.length;

  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const z = zs[r]!;
    const crest = riverBankCrestDistance(side, z);
    const midPlateau = Math.max(crest + 1.4, 4.5);
    const innerPlateau = crest + 0.26;

    const absXs = [
      RIVER_BANK_OUTER_X + 0.04,
      RIVER_BANK_OUTER_X,
      midPlateau,
      innerPlateau,
      ...SLOPE_STATIONS.map(([inward]) => crest - inward),
    ];
    const ys = [
      floor - 0.32,
      floor + RIVER_BANK_TOP_OFFSET,
      floor + RIVER_BANK_TOP_OFFSET,
      floor + RIVER_BANK_TOP_OFFSET,
      ...SLOPE_STATIONS.map(([, dy]) => floor + dy),
    ];

    for (let c = 0; c < cols; c++) {
      const worldX = side * absXs[c]!;
      const worldY = ys[c]!;
      const vertIdx = r * cols + c;
      positions[vertIdx * 3] = worldX - centerX;
      positions[vertIdx * 3 + 1] = worldY;
      positions[vertIdx * 3 + 2] = z;
      // Align UVs identically to cozy-environment's 100x100 meadow-ground at (0, y, -12).
      uvs[vertIdx * 2] = THREE.MathUtils.clamp(worldX / 100 + 0.5, 0, 1);
      uvs[vertIdx * 2 + 1] = THREE.MathUtils.clamp(0.5 - (z + 12) / 100, 0, 1);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const v00 = r * cols + c;
      const v01 = v00 + 1;
      const v10 = v00 + cols;
      const v11 = v10 + 1;
      if (side < 0) {
        // Increasing col moves +X and increasing row moves +Z => (v00, v10, v01) faces +Y.
        indices.push(v00, v10, v01, v01, v10, v11);
      } else {
        // Increasing col moves -X and increasing row moves +Z => (v00, v01, v10) faces +Y.
        indices.push(v00, v01, v10, v01, v11, v10);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Keep flat plateau vertices strictly upright (+Y) so lighting matches meadow-ground cleanly.
  const normals = geometry.getAttribute('normal') as THREE.BufferAttribute;
  for (let r = 0; r < rows; r++) {
    for (let c = 1; c <= 3; c++) {
      normals.setXYZ(r * cols + c, 0, 1, 0);
    }
  }
  normals.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

interface PebbleBuilder {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
}

function pushRiverStone(
  b: PebbleBuilder,
  {
    cx,
    cz,
    baseY,
    radX,
    radZ,
    height,
    yaw,
    tiltX,
    tiltZ,
    segs,
    baseColor,
    mossAmount,
    seed,
  }: {
    cx: number;
    cz: number;
    baseY: number;
    radX: number;
    radZ: number;
    height: number;
    yaw: number;
    tiltX: number;
    tiltZ: number;
    segs: number;
    baseColor: RGB;
    mossAmount: number;
    seed: number;
  },
) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const mossColor: RGB = [0.84, 1.12, 0.78];

  const rings: readonly (readonly [number, number, number])[] = [
    [0.54, 0.84, 0.98],
    [0.90, 0.44, 0.90],
    [1.00, 0.00, 0.82],
  ];

  const apexCol = scaleRgb(mixRgb(baseColor, mossColor, mossAmount * 0.92), 1.07);
  const apexIdx = b.positions.length / 3;
  b.positions.push(cx, baseY + height, cz);
  const anx = -tiltX * 0.45;
  const any = 1;
  const anz = -tiltZ * 0.45;
  const aLen = Math.hypot(anx, any, anz) || 1;
  b.normals.push(anx / aLen, any / aLen, anz / aLen);
  b.colors.push(apexCol[0], apexCol[1], apexCol[2]);

  const ringStarts: number[] = [];
  for (let ri = 0; ri < rings.length; ri++) {
    const [rFrac, hFrac, shadeBase] = rings[ri]!;
    ringStarts.push(b.positions.length / 3);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const wobble = 0.84 + PEBBLE_NOISE(ca * 1.55 + seed, sa * 1.55 - seed * 0.6) * 0.24;
      const lx = ca * radX * rFrac * wobble;
      const lz = sa * radZ * rFrac * wobble;
      const rx = lx * cosY - lz * sinY;
      const rz = lx * sinY + lz * cosY;
      const slopeDrop = rx * tiltX + rz * tiltZ;
      const wy = baseY + height * hFrac + slopeDrop;

      const horizLen = Math.hypot(rx, rz) || 1;
      const outBias = ri === 0 ? 0.36 : ri === 1 ? 0.68 : 0.86;
      const upBias = ri === 0 ? 0.93 : ri === 1 ? 0.73 : 0.51;
      const nx = (rx / horizLen) * outBias - tiltX * 0.25;
      const ny = upBias;
      const nz = (rz / horizLen) * outBias - tiltZ * 0.25;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      const unx = nx / nLen;
      const uny = ny / nLen;
      const unz = nz / nLen;

      const sunDot = unx * SUN_DIR.x + uny * SUN_DIR.y + unz * SUN_DIR.z;
      const ringMoss = ri === 0 ? mossAmount * 0.75 : ri === 1 ? mossAmount * 0.28 : 0;
      const col = scaleRgb(mixRgb(baseColor, mossColor, ringMoss), shadeBase + sunDot * 0.08);

      b.positions.push(cx + rx, wy, cz + rz);
      b.normals.push(unx, uny, unz);
      b.colors.push(col[0], col[1], col[2]);
    }
  }

  // Winding is CCW when viewed from +Y.
  const firstRing = ringStarts[0]!;
  for (let s = 0; s < segs; s++) {
    const next = (s + 1) % segs;
    b.indices.push(apexIdx, firstRing + next, firstRing + s);
  }
  for (let ri = 0; ri < ringStarts.length - 1; ri++) {
    const upper = ringStarts[ri]!;
    const lower = ringStarts[ri + 1]!;
    for (let s = 0; s < segs; s++) {
      const next = (s + 1) % segs;
      b.indices.push(upper + s, upper + next, lower + s, upper + next, lower + next, lower + s);
    }
  }
}

/**
 * Build a single merged shoreline pebble shingle & mossy bank-stone geometry hugging both
 * meandering riverbanks across `z ∈ [-26, 3.5]`.
 */
function buildShorelinePebblesGeometry(floor: number): {
  geometry: THREE.BufferGeometry;
  baseColors: Float32Array;
  stoneCount: number;
} {
  const b: PebbleBuilder = { positions: [], normals: [], colors: [], indices: [] };
  // Display-calibrated multipliers around ~1.0 so Komorebi backdrop stone and night PBR stay balanced.
  const stoneTints: readonly RGB[] = [
    [1.12, 1.09, 1.04], // warm cream quartz river pebble
    [0.98, 1.02, 1.08], // soft milk-slate river pebble
    [1.08, 1.03, 0.98], // creamy sandstone cobble
    [0.95, 0.98, 1.05], // soft lavender-blue shingle stone
    [1.10, 1.06, 1.02], // sunlit pale granite pebble
  ];

  let stoneCount = 0;
  for (const side of [-1, 1] as const) {
    let z = RIVER_PEBBLE_Z_MAX - (side < 0 ? 0.14 : 0.34);
    let idx = 0;
    while (z >= RIVER_PEBBLE_Z_MIN) {
      const isForeground = z > -9.5;
      const stepZ = isForeground
        ? 0.36 + hash2(idx * 7 + side, 11) * 0.26
        : 0.78 + hash2(idx * 7 + side, 17) * 0.56;
      const inDockSpan = side < 0 && z > 0.05 && z < 1.60;
      const nearDockEdge = side < 0 && ((z > -0.45 && z <= 0.05) || (z >= 1.60 && z < 2.15));

      const crest = riverBankCrestDistance(side, z);
      // Natural cluster of 1-3 shingle pebbles along the shallow water margin.
      const clusterSize = inDockSpan ? 2 : isForeground ? (hash2(idx, side * 13 + 29) > 0.35 ? 3 : 2) : 2;
      for (let k = 0; k < clusterSize; k++) {
        const seed = idx * 19.3 + k * 7.1 + (side < 0 ? 13.7 : 91.3);
        const zOff = (hash2(seed, 3) - 0.5) * (isForeground ? 0.28 : 0.44);
        const pz = THREE.MathUtils.clamp(z + zOff, RIVER_PEBBLE_Z_MIN, RIVER_PEBBLE_Z_MAX);
        const localCrest = riverBankCrestDistance(side, pz);

        // Place across the moist shingle belt (from upper shoulder inward into shallow water).
        const isMossyBoulder = !inDockSpan && (nearDockEdge || (k === 0 && hash2(seed, 7) > 0.52));
        const inward = isMossyBoulder
          ? 0.08 + hash2(seed, 19) * 0.22
          : 0.20 + hash2(seed, 23) * 0.28;
        const absX = localCrest - inward;
        const px = side * absX;
        const surfY = sampleRiverBankY(side, absX, pz, floor);
        const surfInner = sampleRiverBankY(side, absX - 0.08, pz, floor);
        const surfOuter = sampleRiverBankY(side, absX + 0.08, pz, floor);
        // Local slope gradient dY/dX (positive on right bank, negative on left bank).
        const slopeX = THREE.MathUtils.clamp(((surfOuter - surfInner) / 0.16) * side, -0.35, 0.35);

        const farScale = isForeground ? 1.0 : 1.18;
        const radX = isMossyBoulder
          ? (0.145 + hash2(seed, 31) * 0.135) * farScale
          : (0.060 + hash2(seed, 37) * 0.082) * farScale;
        const radZ = radX * (0.76 + hash2(seed, 41) * 0.52);
        const rawHeight = isMossyBoulder
          ? 0.056 + hash2(seed, 43) * 0.052
          : 0.024 + hash2(seed, 47) * 0.028;
        // Keep dock-side pebbles low beneath dock planks while shoreline stones sit half-in/half-out of water.
        const maxTop = inDockSpan ? floor + 0.045 : floor + 0.115;
        const embed = isMossyBoulder ? 0.032 : 0.022;
        const baseY = Math.min(surfY - embed, maxTop - rawHeight);
        const height = Math.max(0.020, Math.min(rawHeight, maxTop - baseY));

        const tintIdx = Math.floor(hash2(seed, 53) * stoneTints.length);
        const toneVar = 0.94 + hash2(seed, 59) * 0.12;
        const baseColor = scaleRgb(stoneTints[tintIdx]!, toneVar);
        const mossAmount = isMossyBoulder
          ? 0.42 + hash2(seed, 61) * 0.46
          : inward < 0.28 && hash2(seed, 67) > 0.68
            ? 0.28
            : 0;

        pushRiverStone(b, {
          cx: px,
          cz: pz,
          baseY,
          radX,
          radZ,
          height,
          yaw: hash2(seed, 71) * Math.PI * 2,
          tiltX: slopeX * 0.42,
          tiltZ: (hash2(seed, 73) - 0.5) * 0.08,
          segs: isMossyBoulder ? 9 : 7,
          baseColor,
          mossAmount,
          seed,
        });
        stoneCount++;
      }

      // Add an occasional shallow half-submerged stepping pebble just inside the waterline.
      if (!inDockSpan && isForeground && hash2(idx * 11 + side, 83) > 0.42) {
        const subSeed = idx * 31.7 + (side < 0 ? 5.1 : 61.9);
        const subZ = THREE.MathUtils.clamp(z - stepZ * 0.45, RIVER_PEBBLE_Z_MIN, RIVER_PEBBLE_Z_MAX);
        const subInward = 0.36 + hash2(subSeed, 13) * 0.14;
        const subAbsX = riverBankCrestDistance(side, subZ) - subInward;
        const subSurfY = sampleRiverBankY(side, subAbsX, subZ, floor);
        const rad = 0.072 + hash2(subSeed, 29) * 0.068;
        pushRiverStone(b, {
          cx: side * subAbsX,
          cz: subZ,
          baseY: subSurfY - 0.022,
          radX: rad,
          radZ: rad * (0.78 + hash2(subSeed, 37) * 0.45),
          height: 0.028 + hash2(subSeed, 41) * 0.026,
          yaw: hash2(subSeed, 43) * Math.PI * 2,
          tiltX: side * 0.14,
          tiltZ: (hash2(subSeed, 47) - 0.5) * 0.06,
          segs: 7,
          baseColor: scaleRgb(stoneTints[Math.floor(hash2(subSeed, 53) * stoneTints.length)]!, 0.90),
          mossAmount: 0.12,
          seed: subSeed,
        });
        stoneCount++;
      }

      z -= stepZ;
      idx++;
    }
  }

  const baseColors = new Float32Array(b.colors);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(baseColors.slice(), 3));
  geometry.setIndex(b.indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, baseColors, stoneCount };
}

export interface RiverBankHandle {
  readonly leftBank: THREE.Mesh;
  readonly rightBank: THREE.Mesh;
  readonly pebbles: THREE.Mesh;
  readonly stoneCount: number;
  setTone(tone: EnvironmentTone): void;
  dispose(): void;
}

interface CachedGeomArrays {
  positions: Float32Array;
  normals: Float32Array;
  uvs?: Float32Array;
  colors?: Float32Array;
  indices: Uint16Array | Uint32Array;
  boundingBox: THREE.Box3;
  boundingSphere: THREE.Sphere;
}

interface CachedRiverBankSet {
  left: CachedGeomArrays;
  right: CachedGeomArrays;
  pebbles: CachedGeomArrays;
  baseColors: Float32Array;
  stoneCount: number;
}

const RIVER_BANK_CACHE = new Map<number, CachedRiverBankSet>();

function snapshotGeometry(geo: THREE.BufferGeometry): CachedGeomArrays {
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const col = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
  const idx = geo.getIndex()!;
  const snap: CachedGeomArrays = {
    positions: new Float32Array(pos.array),
    normals: new Float32Array(norm.array),
    uvs: uv ? new Float32Array(uv.array) : undefined,
    colors: col ? new Float32Array(col.array) : undefined,
    indices: idx.array instanceof Uint16Array ? new Uint16Array(idx.array) : new Uint32Array(idx.array),
    boundingBox: geo.boundingBox!.clone(),
    boundingSphere: geo.boundingSphere!.clone(),
  };
  geo.dispose();
  return snap;
}

function instantiateSnapshot(snap: CachedGeomArrays): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(snap.positions.slice(), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(snap.normals.slice(), 3));
  if (snap.uvs) geo.setAttribute('uv', new THREE.BufferAttribute(snap.uvs.slice(), 2));
  if (snap.colors) geo.setAttribute('color', new THREE.BufferAttribute(snap.colors.slice(), 3));
  geo.setIndex(new THREE.BufferAttribute(snap.indices.slice(), 1));
  geo.boundingBox = snap.boundingBox.clone();
  geo.boundingSphere = snap.boundingSphere.clone();
  return geo;
}

/**
 * Create two organic meandering sloped grass riverbanks plus one merged static mesh of moist
 * shoreline pebbles and mossy bank stones (`3` draw calls total, `0` per-frame CPU work).
 */
export function createRiverBanks({
  floor,
  grassMaterial,
  night,
  gobo,
}: {
  floor: number;
  grassMaterial: THREE.Material;
  night: boolean;
  gobo?: MotivatedGoboUniforms;
}): RiverBankHandle {
  let cached = RIVER_BANK_CACHE.get(floor);
  if (!cached) {
    const leftRaw = buildSingleRiverBankGeometry(-1, floor);
    const rightRaw = buildSingleRiverBankGeometry(1, floor);
    const pebblesRaw = buildShorelinePebblesGeometry(floor);
    cached = {
      left: snapshotGeometry(leftRaw),
      right: snapshotGeometry(rightRaw),
      pebbles: snapshotGeometry(pebblesRaw.geometry),
      baseColors: pebblesRaw.baseColors,
      stoneCount: pebblesRaw.stoneCount,
    };
    RIVER_BANK_CACHE.set(floor, cached);
  }
  const leftGeometry = instantiateSnapshot(cached.left);
  const rightGeometry = instantiateSnapshot(cached.right);

  const leftBank = new THREE.Mesh(leftGeometry, grassMaterial);
  leftBank.name = 'river-bank-left';
  leftBank.position.set(-RIVER_BANK_CENTER_OFFSET, 0, 0);
  leftBank.castShadow = false;
  leftBank.receiveShadow = true;
  leftBank.userData.riverBank = true;
  leftBank.userData.toonSurface = { outline: false, shading: 'smooth' };

  const rightBank = new THREE.Mesh(rightGeometry, grassMaterial);
  rightBank.name = 'river-bank-right';
  rightBank.position.set(RIVER_BANK_CENTER_OFFSET, 0, 0);
  rightBank.castShadow = false;
  rightBank.receiveShadow = true;
  rightBank.userData.riverBank = true;
  rightBank.userData.toonSurface = { outline: false, shading: 'smooth' };

  const pebblesGeometry = instantiateSnapshot(cached.pebbles);
  const { baseColors, stoneCount } = cached;
  const pebbleMaterial = new THREE.MeshStandardMaterial({
    color: night ? 0xa9a6c8 : 0xd0ccc8,
    roughness: night ? 0.76 : 0.86,
    metalness: 0,
    vertexColors: true,
  });
  pebbleMaterial.name = 'river-shoreline-pebble-material';
  pebbleMaterial.userData.environmentRole = 'stone';
  pebbleMaterial.userData.backdropRole = 'stone';
  applyCraftSurface(pebbleMaterial, { kind: 'stone', scale: 2.2, strength: 0.24 });
  if (night && gobo) {
    applyMotivatedGoboToStandardMaterial(pebbleMaterial, gobo);
  }

  const pebbles = new THREE.Mesh(pebblesGeometry, pebbleMaterial);
  pebbles.name = 'river-shoreline-pebbles';
  pebbles.castShadow = false;
  pebbles.receiveShadow = true;
  pebbles.userData.riverBank = true;
  pebbles.userData.toonSurface = { outline: false, shading: 'smooth' };

  let disposed = false;

  function setTone(tone: EnvironmentTone) {
    if (disposed) return;
    const colorAttr = pebblesGeometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (colorAttr) {
      (colorAttr.array as Float32Array).set(baseColors);
      colorAttr.needsUpdate = true;
    }
    if (night) {
      pebbleMaterial.color.setHex(
        tone === 'tiny-delivery' ? 0x9aa4be : tone === 'komorebi' ? 0xa6a4ca : 0xa9a6c8,
      );
    } else {
      pebbleMaterial.color.setHex(
        tone === 'tiny-delivery' ? DELIVERY_PALETTE.stone : tone === 'komorebi' ? 0xc8c5ce : 0xd0ccc8,
      );
    }
  }

  return {
    leftBank,
    rightBank,
    pebbles,
    stoneCount,
    setTone,
    dispose() {
      if (disposed) return;
      disposed = true;
      leftBank.removeFromParent();
      rightBank.removeFromParent();
      pebbles.removeFromParent();
      leftGeometry.dispose();
      rightGeometry.dispose();
      pebblesGeometry.dispose();
      pebbleMaterial.dispose();
    },
  };
}

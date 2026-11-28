import * as THREE from 'three';

export const DRAMATIC_STUDIO_ENV_WIDTH = 128;
export const DRAMATIC_STUDIO_ENV_HEIGHT = 64;

/** Direction vectors (world-space, unit length) for the studio light bands. */
export const DRAMATIC_STUDIO_KEY_DIR = {
  day: Object.freeze([-0.62, 0.62, 0.48] as const),
  night: Object.freeze([-0.62, 0.22, 0.75] as const),
} as const;

export const DRAMATIC_STUDIO_RIM_DIR = {
  day: Object.freeze([0.68, 0.48, -0.56] as const),
  night: Object.freeze([0.64, 0.58, -0.50] as const),
} as const;

type Vec3 = readonly [number, number, number];
type BandBasis = { dir: Vec3; u: Vec3; v: Vec3 };

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function normalize3(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** Builds a tilted tangent frame around `rawDir` for sweeping studio light bands. */
function makeBandBasis(rawDir: Vec3, tiltRad: number): BandBasis {
  const dir = normalize3(rawDir[0], rawDir[1], rawDir[2]);
  const worldUp: Vec3 = Math.abs(dir[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
  const rawRight = cross3(worldUp, dir);
  const right = normalize3(rawRight[0], rawRight[1], rawRight[2]);
  const rawUp = cross3(dir, right);
  const up = normalize3(rawUp[0], rawUp[1], rawUp[2]);
  const c = Math.cos(tiltRad);
  const s = Math.sin(tiltRad);
  const u: Vec3 = [
    c * right[0] + s * up[0],
    c * right[1] + s * up[1],
    c * right[2] + s * up[2],
  ];
  const v: Vec3 = [
    -s * right[0] + c * up[0],
    -s * right[1] + c * up[1],
    -s * right[2] + c * up[2],
  ];
  return { dir, u, v };
}

/**
 * Evaluates a soft-edged studio window / light-band profile in [0, 1], peaking at 1.0
 * along `basis.dir`. Uses smooth angular coordinates so there are zero seam artifacts.
 */
function evaluateStudioBand(
  ray: Vec3,
  basis: BandBasis,
  halfLen: number,
  halfWidth: number,
  haloLen: number,
  haloWidth: number,
  haloWeight: number,
): number {
  const fwd = dot3(ray, basis.dir);
  const along = dot3(ray, basis.u);
  const across = dot3(ray, basis.v);
  const ax = Math.atan2(along, fwd);
  const ay = Math.atan2(across, fwd);
  const winU = 1 - smoothstep(halfLen * 0.42, halfLen, Math.abs(ax));
  const winV = 1 - smoothstep(halfWidth * 0.30, halfWidth, Math.abs(ay));
  const centerGlow = Math.exp(
    -((ax / (halfLen * 0.65)) ** 2 + (ay / (halfWidth * 0.65)) ** 2),
  );
  const pane = winU * winV * (0.84 + 0.16 * centerGlow);
  const halo =
    Math.exp(-((ax / haloLen) ** 2 + (ay / haloWidth) ** 2)) *
    haloWeight *
    smoothstep(-0.10, 0.35, fwd);
  return (pane + halo) / (1 + haloWeight);
}

/**
 * Generates deterministic 128x64 linear-HDR RGBA Float32 equirectangular studio data.
 * Follows Three.js `equirectUv` convention (`flipY = false`: row 0 = nadir, top row = zenith).
 */
export function createDramaticStudioEnvData(
  night = false,
  width = DRAMATIC_STUDIO_ENV_WIDTH,
  height = DRAMATIC_STUDIO_ENV_HEIGHT,
): Float32Array<ArrayBuffer> {
  const w = Math.max(8, Math.round(width));
  const h = Math.max(4, Math.round(height));
  const data = new Float32Array(new ArrayBuffer(w * h * 4 * Float32Array.BYTES_PER_ELEMENT));

  const keyBasis = makeBandBasis(
    night ? DRAMATIC_STUDIO_KEY_DIR.night : DRAMATIC_STUDIO_KEY_DIR.day,
    night ? 0.24 : 0.48,
  );
  const rimBasis = makeBandBasis(
    night ? DRAMATIC_STUDIO_RIM_DIR.night : DRAMATIC_STUDIO_RIM_DIR.day,
    night ? -0.34 : -0.36,
  );

  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    const theta = (v - 0.5) * Math.PI;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const phi = (u - 0.5) * Math.PI * 2;
      const ray: Vec3 = [cosTheta * Math.cos(phi), sinTheta, cosTheta * Math.sin(phi)];

      let r: number;
      let g: number;
      let b: number;

      if (!night) {
        // Soft creamy milk-apricot studio surround (~0.18–0.26 linear) for gentle pastel reflections
        const upperT = Math.pow(clamp01(sinTheta), 0.72);
        const wallR = lerp(0.265, 0.205, upperT);
        const wallG = lerp(0.242, 0.198, upperT);
        const wallB = lerp(0.214, 0.192, upperT);

        if (sinTheta >= 0) {
          r = wallR;
          g = wallG;
          b = wallB;
        } else {
          // Soft butter-apricot table bounce (~0.24–0.30 linear) below the equator
          const below = clamp01(-sinTheta);
          const tableBand = smoothstep(0.02, 0.30, below) * (1 - smoothstep(0.58, 0.98, below) * 0.58);
          const keyAz = 0.5 + 0.5 * (ray[0] * keyBasis.dir[0] + ray[2] * keyBasis.dir[2]);
          const bounceBoost = 0.92 + 0.16 * keyAz;
          const tableR = 0.305 * bounceBoost;
          const tableG = 0.262 * bounceBoost;
          const tableB = 0.218 * bounceBoost;
          const nadirMix = smoothstep(0.50, 1.0, below);
          const floorR = lerp(wallR, 0.210, nadirMix);
          const floorG = lerp(wallG, 0.185, nadirMix);
          const floorB = lerp(wallB, 0.160, nadirMix);
          r = lerp(floorR, tableR, tableBand);
          g = lerp(floorG, tableG, tableBand);
          b = lerp(floorB, tableB, tableBand);
        }

        // Gentle Milky Cream Window Key Band (peak ~rgb(1.01, 0.96, 0.86) within 0.90–1.08)
        const keyBand = evaluateStudioBand(ray, keyBasis, 0.60, 0.21, 0.92, 0.40, 0.20);
        r += keyBand * 0.785;
        g += keyBand * 0.745;
        b += keyBand * 0.665;

        // Secondary Soft Sky-Celadon Pastel Rim Band on the opposite upper-back rim
        const rimBand = evaluateStudioBand(ray, rimBasis, 0.56, 0.20, 0.85, 0.36, 0.16);
        r += rimBand * 0.135;
        g += rimBand * 0.215;
        b += rimBand * 0.275;
      } else {
        // Soft lilac-lavender pastel night surround (~0.12–0.20 linear, blue-violet > red, never pitch black)
        const upperT = Math.pow(clamp01(sinTheta), 0.70);
        const wallR = lerp(0.175, 0.145, upperT);
        const wallG = lerp(0.152, 0.126, upperT);
        const wallB = lerp(0.242, 0.210, upperT);

        if (sinTheta >= 0) {
          r = wallR;
          g = wallG;
          b = wallB;
        } else {
          const below = clamp01(-sinTheta);
          const flameAz = Math.max(0, ray[0] * keyBasis.dir[0] + ray[2] * keyBasis.dir[2]);
          const tableSheen = smoothstep(0.04, 0.35, below) * (1 - smoothstep(0.65, 1.0, below)) * flameAz;
          r = lerp(wallR, 0.132, below) + tableSheen * 0.048;
          g = lerp(wallG, 0.118, below) + tableSheen * 0.034;
          b = lerp(wallB, 0.186, below) + tableSheen * 0.024;
        }

        // Low-angle Creamy Peach Warm Window Band (peak ~rgb(1.00, 0.81, 0.67) within 0.92–1.08)
        const flameBand = evaluateStudioBand(ray, keyBasis, 0.54, 0.20, 0.88, 0.38, 0.22);
        r += flameBand * 0.835;
        g += flameBand * 0.665;
        b += flameBand * 0.435;

        // Upper-right Soft Periwinkle-Lilac Moonlight Rim Band
        const moonBand = evaluateStudioBand(ray, rimBasis, 0.52, 0.19, 0.82, 0.35, 0.18);
        r += moonBand * 0.215;
        g += moonBand * 0.285;
        b += moonBand * 0.415;
      }

      const offset = (y * w + x) * 4;
      data[offset] = r;
      data[offset + 1] = g;
      data[offset + 2] = b;
      data[offset + 3] = 1.0;
    }
  }

  return data;
}

let cachedDayEnv: THREE.DataTexture | null = null;
let cachedNightEnv: THREE.DataTexture | null = null;

function buildStudioEnvTexture(night: boolean): THREE.DataTexture {
  const data = createDramaticStudioEnvData(night, DRAMATIC_STUDIO_ENV_WIDTH, DRAMATIC_STUDIO_ENV_HEIGHT);
  const texture = new THREE.DataTexture(
    data,
    DRAMATIC_STUDIO_ENV_WIDTH,
    DRAMATIC_STUDIO_ENV_HEIGHT,
    THREE.RGBAFormat,
    THREE.FloatType,
  );
  texture.name = night ? 'wbr-dramatic-studio-env-night' : 'wbr-dramatic-studio-env-day';
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  texture.userData.sharedStudioEnv = true;
  texture.userData.dramaticStudioNight = night;
  // Shared process-wide singleton: individual scene disposals must never release it.
  texture.dispose = () => {};
  return texture;
}

/**
 * Returns the shared procedural 128x64 linear-HDR studio reflection map for day or night.
 * Three.js WebGLCubeUVMaps converts it to a GPU PMREM cubeUV map once per renderer.
 */
export function getDramaticStudioEnv(night = false): THREE.DataTexture {
  if (night) {
    if (!cachedNightEnv) cachedNightEnv = buildStudioEnvTexture(true);
    return cachedNightEnv;
  }
  if (!cachedDayEnv) cachedDayEnv = buildStudioEnvTexture(false);
  return cachedDayEnv;
}

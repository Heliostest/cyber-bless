import * as THREE from 'three'
import { createNoise2D } from 'simplex-noise'

const MAX_RIPPLES = 8

export type StylizedWaterOptions<G extends THREE.BufferGeometry> = {
  /** Owned by this effect; the authored surface remains the interaction geometry. */
  geometry: G
  /** CircleGeometry faces +Z; a horizontal, already-rotated plane faces +Y. */
  normal?: 'z' | 'y'
  depth?: number
  color?: THREE.ColorRepresentation
  bedColor?: THREE.ColorRepresentation
  /** Optional shallow-edge tint for shoreline translucency. */
  shallowColor?: THREE.ColorRepresentation
  /** Optional deeper center tint for soft water-column absorption. */
  deepColor?: THREE.ColorRepresentation
  /** Warm Komorebi crest shimmer and shoreline foam tint. */
  foamColor?: THREE.ColorRepresentation
  opacity?: number
  waveScale?: number
  /** Subtle GPU vertex undulation amplitude (meters); CPU raycast geometry is never mutated. */
  waveAmplitude?: number
  causticScale?: number
  /** A sparse, narrow shoreline highlight for a circular pool. */
  radius?: number
  /** Ambient flow direction in world XZ (normalized internally). */
  flowDirection?: readonly [number, number]
  /** Ambient flow advection speed. */
  flowSpeed?: number
  /** Default radial propagation speed of interactive ripples (m/s). */
  rippleSpeed?: number
  /** Default exponential decay rate of interactive ripples (1/s). */
  rippleDamping?: number
  /** Default wavelength of interactive dispersive ripple rings (m). */
  rippleWavelength?: number
  /** Global interactive ripple intensity multiplier. */
  rippleStrength?: number
  /** Deterministic seed for CPU simplex surface sampling. */
  seed?: number
}

export type StylizedWaterSurfaceSample = {
  height: number
  slopeX: number
  slopeZ: number
  normal: THREE.Vector3
}

type RippleSlot = {
  x: number
  z: number
  birth: number
  strength: number
  maxRadius: number
  speed: number
  wavelength: number
  damping: number
  active: boolean
}

function createSeededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function finiteOr(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) ? value : fallback
}

function normalizeDir(dx: number, dz: number): [number, number] {
  const len = Math.hypot(dx, dz)
  if (!Number.isFinite(len) || len < 1e-6) return [0.924, 0.382]
  return [dx / len, dz / len]
}

const SHARED_WAVE_GLSL = /* glsl */ `
#define WBR_MAX_RIPPLES 8
uniform float wbrWaterTime;
uniform float wbrWaveScale;
uniform float wbrWaveAmp;
uniform float wbrWaterRadius;
uniform vec2 wbrFlowDir;
uniform float wbrFlowSpeed;
uniform float wbrRippleGain;
uniform float wbrWaterReduced;
uniform vec4 wbrRipples[WBR_MAX_RIPPLES];
uniform vec4 wbrRippleMeta[WBR_MAX_RIPPLES];

// Compact 2D Ashima-style simplex noise for organic flow advection without textures.
vec3 wbrMod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 wbrMod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 wbrPermute(vec3 x) { return wbrMod289(((x * 34.0) + 1.0) * x); }

float wbrSimplex2D(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = wbrMod289(i);
  vec3 p = wbrPermute(wbrPermute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// Evaluates ambient counter-drifting flow waves + simplex warp + 8 dispersive ripple packets.
// Returns vec4(slopeX, slopeZ, height, crestShimmer).
vec4 wbrWaterField(vec2 worldXZ) {
  vec2 fDir = wbrFlowDir;
  vec2 fPerp = vec2(-fDir.y, fDir.x);
  float t = wbrWaterTime;
  float flow = wbrFlowSpeed;
  vec2 p = worldXZ * wbrWaveScale;

  // Dual counter-drifting flow wave trains aligned to current + subtle cross-swell.
  vec2 kA = fDir * 2.55 + fPerp * 1.12;
  vec2 kB = fDir * -1.42 + fPerp * 3.05;
  vec2 kC = fDir * 5.20 - fPerp * 3.80;

  // Soft simplex curl-like phase warp breaks synthetic sine regularity.
  vec2 warpUv = p * 0.42 - fDir * (t * flow * 0.45);
  float nA = wbrSimplex2D(warpUv);
  float nB = wbrSimplex2D(p * 0.88 + fPerp * (t * flow * 0.32) + vec2(4.7, -2.3));
  float phaseWarp = nA * 0.58 + nB * 0.24;

  float a = dot(p, kA) - t * (0.42 + flow * 1.05) + phaseWarp * 0.65;
  float b = dot(p, kB) + t * (0.31 + flow * 0.62) - phaseWarp * 0.45;
  float c = dot(p, kC) - t * (0.68 + flow * 1.35) + nB * 0.55;

  float hAmbient = (sin(a) * 0.48 + sin(b) * 0.34 + sin(c) * 0.11 + nA * 0.26 + nB * 0.12) * wbrWaveAmp;

  vec2 slope = kA * (cos(a) * 0.020 * wbrWaveScale)
    + kB * (cos(b) * 0.014 * wbrWaveScale)
    + kC * (cos(c) * 0.0038 * wbrWaveScale);

  // Finite-difference simplex micro-slope for soft organic shimmer.
  float eps = 0.08;
  float nAx = wbrSimplex2D(warpUv + vec2(eps, 0.0)) - nA;
  float nAz = wbrSimplex2D(warpUv + vec2(0.0, eps)) - nA;
  slope += vec2(nAx, nAz) * (0.018 * wbrWaveScale / eps);

  float height = hAmbient;
  float crest = max(0.0, sin(a) * 0.5 + sin(c) * 0.35 + nB * 0.35) * 0.12;

  // Multi-source interactive dispersive ripple wave packets.
  for (int i = 0; i < WBR_MAX_RIPPLES; i++) {
    vec4 rp = wbrRipples[i];
    float strength = rp.w;
    if (strength <= 0.001) continue;
    float age = t - rp.z;
    if (age < 0.0 || age > 7.5) continue;

    vec4 meta = wbrRippleMeta[i];
    float maxRadius = meta.x;
    float speed = meta.y;
    float wavelength = meta.z;
    float damping = meta.w;

    vec2 delta = worldXZ - rp.xy;
    float dist = length(delta);
    if (dist > maxRadius) continue;

    float front = age * speed;
    float dr = dist - front;
    // Group packet broadens gently with travel time (realistic water dispersion).
    float packetW = max(wavelength * 0.88, 0.13 + age * 0.11);
    float invW2 = 1.0 / (packetW * packetW);
    float radialEnv = exp(-0.5 * dr * dr * invW2);
    float birthRamp = smoothstep(0.0, 0.075, age);
    float radiusFade = 1.0 - smoothstep(maxRadius * 0.55, maxRadius, dist);
    float spread = inversesqrt(1.0 + dist * 2.3);
    float env = strength * wbrRippleGain * birthRamp * exp(-age * damping) * radialEnv * radiusFade * spread;

    if (env <= 0.0005) continue;
    float k = 6.2831853 / max(wavelength, 0.08);
    float ph = k * dr;
    float cs = cos(ph);
    float sn = sin(ph);

    float amp = 0.020;
    height += env * amp * cs;
    float dhdR = env * amp * (-k * sn - dr * invW2 * cs);
    vec2 dir = dist > 0.0005 ? delta / dist : vec2(0.0);
    // Amplified normal slope gives crisp Komorebi specular wave rings even on flat pools.
    slope += dir * (dhdR * 2.85);
    crest += env * pow(max(0.0, cs), 2.4) * smoothstep(0.015, 0.11, dist) * 0.92;
  }

  float calm = 1.0 - wbrWaterReduced;
  return vec4(slope * mix(0.28, 1.0, calm), height * calm, crest * calm);
}
`

const WORLD_VERTEX = (normalAxis: 'y' | 'z') => /* glsl */ `
varying vec3 wbrWaterWorld;
varying vec3 wbrWaterLocal;
varying float wbrWaterCrestV;
${SHARED_WAVE_GLSL}
float wbrEdgePin(vec3 localPos) {
  if (wbrWaterRadius <= 0.0) return 1.0;
  float r = ${normalAxis === 'y' ? 'length(localPos.xz)' : 'length(localPos.xy)'} / wbrWaterRadius;
  return 1.0 - smoothstep(0.80, 0.985, r);
}
`

const WORLD_FRAGMENT = /* glsl */ `
varying vec3 wbrWaterWorld;
varying vec3 wbrWaterLocal;
varying float wbrWaterCrestV;
uniform float wbrCausticScale;
uniform vec3 wbrShallowColor;
uniform vec3 wbrDeepColor;
uniform vec3 wbrFoamColor;
${SHARED_WAVE_GLSL}

// Derivative-antialiased cel step (smoothstep + fwidth, never harsh floor() aliasing).
float wbrCelBand(float x, float edge, float minW) {
  float fw = clamp(fwidth(x) * 1.35, minW, 0.14);
  return smoothstep(edge - fw, edge + fw, x);
}

// Evaluates interactive wbrRipples as clean, rounded milky-cream cel ribbons:
// x = primary wavefront ring, y = subtle secondary outer companion ring.
vec2 wbrCelRippleRibbons(vec2 worldXZ) {
  float calm = 1.0 - wbrWaterReduced;
  if (calm <= 0.001) return vec2(0.0);
  float t = wbrWaterTime;
  float primary = 0.0;
  float secondary = 0.0;
  for (int i = 0; i < WBR_MAX_RIPPLES; i++) {
    vec4 rp = wbrRipples[i];
    float strength = rp.w;
    if (strength <= 0.001) continue;
    float age = t - rp.z;
    if (age < 0.0 || age > 7.5) continue;

    vec4 meta = wbrRippleMeta[i];
    float maxRadius = meta.x;
    float speed = meta.y;
    float wavelength = max(meta.z, 0.08);
    float damping = meta.w;

    vec2 delta = worldXZ - rp.xy;
    float dist = length(delta);
    if (dist > maxRadius) continue;

    float front = age * speed;
    float birthRamp = smoothstep(0.0, 0.075, age);
    float radiusFade = 1.0 - smoothstep(maxRadius * 0.55, maxRadius, dist);
    float spread = inversesqrt(1.0 + dist * 2.1);
    float centerClear = smoothstep(0.014, 0.075, dist);
    float env = strength * wbrRippleGain * birthRamp * exp(-age * damping) * radiusFade * spread * centerClear;
    if (env <= 0.01) continue;

    float ang = atan(delta.y, delta.x);
    float wobble = sin(ang * 5.0 + rp.z * 3.1) * wavelength * 0.032;
    float dr = dist - front + wobble;
    float aa = clamp(fwidth(dist) * 1.4, 0.004, wavelength * 0.14);

    // Primary milky-cream cel ribbon along the expanding wavefront crest.
    float ringHalfW = wavelength * 0.145;
    float mainBand = 1.0 - smoothstep(max(0.0, ringHalfW - aa), ringHalfW + aa, abs(dr));
    float envStep = smoothstep(0.04, 0.22, env);
    primary = max(primary, mainBand * envStep);

    // Subtle secondary outer companion ring ahead of the primary crest.
    float outerDr = dr - wavelength * 0.44;
    float outerHalfW = wavelength * 0.072;
    float outerBand = 1.0 - smoothstep(max(0.0, outerHalfW - aa), outerHalfW + aa, abs(outerDr));
    float outerFade = smoothstep(0.08, 0.34, env) * smoothstep(wavelength * 0.35, wavelength * 0.85, front);
    secondary = max(secondary, outerBand * outerFade * 0.48);
  }
  return vec2(primary, secondary) * calm;
}
`

const CAUSTIC_FRAGMENT = /* glsl */ `
// Lightweight procedural cel caustic ribbons and soft pastel sun-dapple bands
// (0 textures, 0 extra draw calls, derivative-antialiased smoothstep bands).
float wbrCelCaustic(vec2 world, vec2 refractedSlope) {
  vec2 p = (world + refractedSlope * 0.34) * wbrCausticScale * 0.58;
  float t = wbrWaterTime * 0.28;
  p -= wbrFlowDir * (t * wbrFlowSpeed * 0.48);
  vec2 warp = vec2(
    sin(p.y * 1.15 + p.x * 0.42 + t),
    cos(p.x * 1.08 - p.y * 0.36 - t * 0.82)
  );
  vec2 q = p + warp * 0.56;
  float rA = abs(sin(q.x * 1.45 + q.y * 0.95 + t * 0.35));
  float rB = abs(sin(q.x * 0.82 - q.y * 1.52 - t * 0.29 + 1.4));
  float ribbonField = 1.0 - min(rA, rB);
  float ribbonBand = wbrCelBand(ribbonField, 0.78, 0.045);
  float dappleBand = wbrCelBand(0.5 + 0.5 * sin(q.x * 0.68 - q.y * 0.54 + t * 0.22), 0.62, 0.06);
  float light = ribbonBand * 0.68 + dappleBand * 0.26;
  // Fade subpixel bands cleanly toward the horizon so distant beds never shimmer.
  float footprint = max(length(dFdx(p)), length(dFdy(p)));
  float distanceFade = 1.0 - smoothstep(9.0, 24.0, length(cameraPosition - wbrWaterWorld));
  return light * distanceFade * (1.0 - smoothstep(0.18, 0.52, footprint));
}
`

/**
 * A local WebGL water surface and its shallow sandy receiver. Uses the existing
 * Three lighting/fog pipeline; no textures, render targets or independent RAF.
 * Subtle vertex undulation and multi-source dispersive ripples run on the GPU
 * without ever mutating the authored CPU raycast geometry.
 */
export function createStylizedWater<G extends THREE.BufferGeometry>(options: StylizedWaterOptions<G>) {
  const normalAxis: 'y' | 'z' = options.normal === 'y' ? 'y' : 'z'
  const depth = options.depth ?? 0.22
  const baseColor = new THREE.Color(options.color ?? 0x7ecfd4)
  const shallowColor = options.shallowColor !== undefined
    ? new THREE.Color(options.shallowColor)
    : options.color === undefined
      ? new THREE.Color(0xb6ebe6)
      : baseColor.clone().lerp(new THREE.Color(0xcff4ee), 0.38)
  const deepColor = options.deepColor !== undefined
    ? new THREE.Color(options.deepColor)
    : options.color === undefined
      ? new THREE.Color(0x5aa8bc)
      : baseColor.clone().multiplyScalar(0.76)
  const foamColor = new THREE.Color(options.foamColor ?? 0xfffaf0)

  const [initFx, initFz] = normalizeDir(
    options.flowDirection?.[0] ?? 0.924,
    options.flowDirection?.[1] ?? 0.382,
  )
  const defaultFlowSpeed = Math.max(0, finiteOr(options.flowSpeed, 0.42))
  const defaultRippleSpeed = Math.max(0.1, finiteOr(options.rippleSpeed, 0.95))
  const defaultRippleDamping = Math.max(0.15, finiteOr(options.rippleDamping, 1.25))
  const defaultRippleWavelength = Math.max(0.08, finiteOr(options.rippleWavelength, 0.25))
  const defaultWaveScale = Math.max(0.05, finiteOr(options.waveScale, 1))
  const defaultWaveAmp = Math.max(0, finiteOr(options.waveAmplitude, 0.009))
  const defaultRippleGain = Math.max(0, finiteOr(options.rippleStrength, 1))
  const poolRadius = Math.max(0, finiteOr(options.radius, 0))

  const noise2D = createNoise2D(createSeededRandom(options.seed ?? 20261128))
  const clock = { value: 0 }
  const rippleVecs = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0))
  const rippleMetaVecs = Array.from(
    { length: MAX_RIPPLES },
    () => new THREE.Vector4(1.4, defaultRippleSpeed, defaultRippleWavelength, defaultRippleDamping),
  )
  const slots: RippleSlot[] = Array.from({ length: MAX_RIPPLES }, () => ({
    x: 0,
    z: 0,
    birth: -100,
    strength: 0,
    maxRadius: 1.4,
    speed: defaultRippleSpeed,
    wavelength: defaultRippleWavelength,
    damping: defaultRippleDamping,
    active: false,
  }))
  let rippleCursor = 0

  const uniforms = {
    wbrWaterTime: clock,
    wbrWaveScale: { value: defaultWaveScale },
    wbrWaveAmp: { value: defaultWaveAmp },
    wbrCausticScale: { value: finiteOr(options.causticScale, 3.6) },
    wbrWaterRadius: { value: poolRadius },
    wbrFlowDir: { value: new THREE.Vector2(initFx, initFz) },
    wbrFlowSpeed: { value: defaultFlowSpeed },
    wbrRippleGain: { value: defaultRippleGain },
    wbrWaterReduced: { value: 0 },
    wbrShallowColor: { value: shallowColor },
    wbrDeepColor: { value: deepColor },
    wbrFoamColor: { value: foamColor },
    wbrRipples: { value: rippleVecs },
    wbrRippleMeta: { value: rippleMetaVecs },
  }

  const material = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: 0.28,
    metalness: 0,
    ior: 1.333,
    clearcoat: 0.35,
    clearcoatRoughness: 0.34,
    envMapIntensity: 0.38,
    transparent: true,
    opacity: options.opacity ?? 0.48,
    depthWrite: false,
  })
  material.userData.waterRendering = true
  const bedMaterial = new THREE.MeshStandardMaterial({
    color: options.bedColor ?? 0xdcebe4,
    roughness: 0.93,
    // Keep the shader when the shared toon pass adapts opaque materials.
    transparent: true,
    opacity: 1,
    depthWrite: true,
  })

  const vertexHeader = WORLD_VERTEX(normalAxis)
  const displacementExpr = normalAxis === 'y'
    ? 'transformed.y += wbrVertField.z * wbrPin;'
    : 'transformed.z += wbrVertField.z * wbrPin;'

  for (const [target, bed] of [[material, false], [bedMaterial, true]] as const) {
    target.customProgramCacheKey = () =>
      bed
        ? `wbr-stylized-water-bed-v3-${normalAxis}`
        : `wbr-stylized-water-v3-${normalAxis}`
    target.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = vertexHeader + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        wbrWaterLocal = position;
        vec3 wbrPreWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        ${bed
          ? 'wbrWaterCrestV = 0.0; wbrWaterWorld = wbrPreWorld;'
          : `vec4 wbrVertField = wbrWaterField(wbrPreWorld.xz);
             float wbrPin = wbrEdgePin(position);
             ${displacementExpr}
             wbrWaterCrestV = wbrVertField.w * wbrPin;
             wbrWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`}
      `)
      shader.fragmentShader = WORLD_FRAGMENT + (bed ? CAUSTIC_FRAGMENT : '') + shader.fragmentShader
      if (bed) {
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec4 wbrBedField = wbrWaterField(wbrWaterWorld.xz);
          float waterCaustic = wbrCelCaustic(wbrWaterWorld.xz, wbrBedField.xy);
          float sandBand = wbrCelBand(0.5 + 0.5 * sin(wbrWaterWorld.x * 7.5 + sin(wbrWaterWorld.z * 5.2))
            * sin(wbrWaterWorld.z * 6.8 + sin(wbrWaterWorld.x * 4.6)), 0.52, 0.08);
          // Gently lift dark riverbed corners toward airy pastel aqua-mint without flattening hue.
          vec3 wbrBedLift = max(diffuseColor.rgb, wbrShallowColor * 0.42);
          diffuseColor.rgb = mix(diffuseColor.rgb, wbrBedLift, 0.24) * vec3(0.92, 0.97, 0.96) * mix(0.96, 1.03, sandBand);
          vec3 wbrCausticTint = mix(wbrShallowColor, wbrFoamColor, 0.58);
          diffuseColor.rgb = mix(diffuseColor.rgb, wbrCausticTint, waterCaustic * 0.42);
          vec2 wbrBedRipples = wbrCelRippleRibbons(wbrWaterWorld.xz);
          float rippleGlow = clamp(wbrBedRipples.x * 0.22 + wbrBedRipples.y * 0.12, 0.0, 0.26);
          diffuseColor.rgb = mix(diffuseColor.rgb, wbrFoamColor, rippleGlow);
        `).replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          vec3 wbrBedGlowTint = mix(wbrShallowColor, wbrFoamColor, 0.50);
          totalEmissiveRadiance += wbrBedGlowTint * waterCaustic * 0.09 + wbrShallowColor * 0.04;
        `)
      } else {
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          vec4 wbrColorField = wbrWaterField(wbrWaterWorld.xz);
          float broadWave = sin(dot(wbrWaterWorld.xz, wbrFlowDir * 2.35) * wbrWaveScale - wbrWaterTime * (0.42 + wbrFlowSpeed * 1.05));
          float flowContour = wbrSimplex2D(wbrWaterWorld.xz * (wbrWaveScale * 0.42) - wbrFlowDir * (wbrWaterTime * wbrFlowSpeed * 0.30));
          float slopeLight = clamp(dot(wbrColorField.xy, -wbrFlowDir) * 2.2 + wbrColorField.z * 26.0, -0.45, 0.45);
          float depthSignal = clamp(0.50 + broadWave * 0.20 + flowContour * 0.22 + slopeLight * 0.36, 0.0, 1.0);
          float wbrEdgeFoam = 0.0;
          float shallow = 0.0;
          if (wbrWaterRadius > 0.0) {
            float edge = ${normalAxis === 'y' ? 'length(wbrWaterLocal.xz)' : 'length(wbrWaterLocal.xy)'} / wbrWaterRadius;
            shallow = smoothstep(0.56, 0.98, edge);
            float ang = ${normalAxis === 'y' ? 'atan(wbrWaterLocal.z, wbrWaterLocal.x)' : 'atan(wbrWaterLocal.y, wbrWaterLocal.x)'};
            float foamWobble = sin(ang * 7.0 + wbrWaterTime * 0.24) * 0.022 + cos(ang * 4.0 - wbrWaterTime * 0.17) * 0.015;
            float edgeDist = edge + foamWobble;
            // Clean, rounded milky-cream shoreline cel ribbon + subtle inner companion band.
            float edgePrimary = wbrCelBand(edgeDist, 0.942, 0.014) * (1.0 - wbrCelBand(edgeDist, 0.996, 0.008));
            float edgeSecondary = wbrCelBand(edgeDist, 0.888, 0.016) * (1.0 - wbrCelBand(edgeDist, 0.916, 0.014)) * 0.40;
            float gapMask = wbrCelBand(sin(ang * 5.0 + wbrWaterTime * 0.18) * 0.62 + cos(ang * 3.0 - wbrWaterTime * 0.13) * 0.38, -0.22, 0.08);
            wbrEdgeFoam = clamp((edgePrimary * 0.78 + edgeSecondary * gapMask) * mix(0.68, 1.0, gapMask), 0.0, 0.85);
          } else {
            // Soft cel flow ribbons on open streams and rivers.
            float streamShallow = 0.5 + 0.5 * wbrSimplex2D(wbrWaterWorld.xz * 0.34 - wbrFlowDir * (wbrWaterTime * wbrFlowSpeed * 0.28));
            shallow = smoothstep(0.42, 0.86, streamShallow) * 0.45;
            float ribbonField = 0.5 + 0.5 * sin(dot(wbrWaterWorld.xz, wbrFlowDir * 1.9 + vec2(-wbrFlowDir.y, wbrFlowDir.x) * 0.65) * wbrWaveScale - wbrWaterTime * (0.36 + wbrFlowSpeed * 0.85) + flowContour * 1.35);
            float streamRibbon = wbrCelBand(ribbonField * (0.65 + 0.35 * streamShallow), 0.84, 0.024);
            wbrEdgeFoam = streamRibbon * 0.26 * (1.0 - wbrWaterReduced * 0.5);
          }
          // Quantize wave/depth tone into 3 smooth, fwidth-antialiased cel color bands.
          float wbrBandSignal = clamp(depthSignal * 0.78 + shallow * 0.48, 0.0, 1.0);
          float wbrCelMid = wbrCelBand(wbrBandSignal, 0.36, 0.028);
          float wbrCelHigh = wbrCelBand(wbrBandSignal, 0.68, 0.028);
          vec3 wbrCelBody = mix(wbrDeepColor, diffuseColor.rgb, mix(0.28, 1.0, wbrCelMid));
          wbrCelBody = mix(wbrCelBody, wbrShallowColor, wbrCelHigh * 0.72);
          // Stepped sky Fresnel rim + rounded milky-cream shoreline and ripple ribbons.
          vec3 wbrViewDir = normalize(vViewPosition);
          vec3 wbrWaveViewN = normalize((viewMatrix * vec4(normalize(vec3(-wbrColorField.x, 1.0, -wbrColorField.y)), 0.0)).xyz);
          float wbrFresnelRaw = pow(clamp(1.0 - abs(dot(wbrWaveViewN, wbrViewDir)), 0.0, 1.0), 2.8);
          float wbrFresnelBand = wbrCelBand(wbrFresnelRaw, 0.28, 0.06);
          diffuseColor.rgb = mix(wbrCelBody, mix(wbrShallowColor, wbrFoamColor, 0.62), wbrFresnelBand * 0.22);
          vec2 wbrRippleBands = wbrCelRippleRibbons(wbrWaterWorld.xz);
          float ambientCrest = wbrCelBand(max(wbrColorField.w, wbrWaterCrestV), 0.16, 0.025) * 0.24;
          float foamMix = clamp(max(wbrEdgeFoam, max(wbrRippleBands.x * 0.86, wbrRippleBands.y * 0.68)) + ambientCrest, 0.0, 0.88);
          diffuseColor.rgb = mix(diffuseColor.rgb, wbrFoamColor, foamMix);
          diffuseColor.a = clamp(diffuseColor.a + wbrEdgeFoam * 0.26 + wbrRippleBands.x * 0.28 + wbrRippleBands.y * 0.14 + wbrFresnelBand * 0.10, 0.0, 0.95);
        `).replace('#include <normal_fragment_maps>', `
          #include <normal_fragment_maps>
          vec2 waterSlope = wbrColorField.xy * 0.78;
          normal = normalize((viewMatrix * vec4(normalize(vec3(-waterSlope.x, 1.0, -waterSlope.y)), 0.0)).xyz);
        `).replace('#include <clearcoat_normal_fragment_maps>', `
          #include <clearcoat_normal_fragment_maps>
          #ifdef USE_CLEARCOAT
            clearcoatNormal = normal;
          #endif
        `).replace('#include <opaque_fragment>', `
          {
            // Step and soften glassy high-frequency water glare into a gentle creamy anime sheen.
            vec3 wbrLumaW = vec3(0.2126, 0.7152, 0.0722);
            vec3 wbrSpecPart = max(outgoingLight - totalDiffuse - totalEmissiveRadiance, vec3(0.0));
            float wbrSpecLuma = dot(wbrSpecPart, wbrLumaW);
            float wbrSpecFw = clamp(fwidth(wbrSpecLuma) * 1.35, 0.018, 0.09);
            float wbrSheenSoft = smoothstep(0.08 - wbrSpecFw, 0.08 + wbrSpecFw, wbrSpecLuma);
            float wbrSheenCore = smoothstep(0.26 - wbrSpecFw, 0.26 + wbrSpecFw, wbrSpecLuma);
            float wbrSheenAmt = wbrSheenSoft * 0.12 + wbrSheenCore * 0.15;
            vec3 wbrSpecChroma = wbrSpecLuma > 0.005 ? clamp(wbrSpecPart / wbrSpecLuma, vec3(0.5), vec3(1.6)) : vec3(1.0);
            vec3 wbrSheenTint = mix(wbrFoamColor, wbrFoamColor * wbrSpecChroma, 0.55);
            outgoingLight = totalDiffuse + totalEmissiveRadiance + wbrSheenTint * wbrSheenAmt;
            // Soft-knee creamy highlight shoulder keeps sunlit water luminous without harsh glare.
            float wbrWaterPeak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
            if (wbrWaterPeak > 0.84) {
              float wbrExcess = wbrWaterPeak - 0.84;
              float wbrTarget = 0.84 + 0.16 * (wbrExcess / (wbrExcess + 0.18));
              outgoingLight *= wbrTarget / wbrWaterPeak;
            }
          }
          #include <opaque_fragment>
        `)
      }
    }
  }

  const surface = new THREE.Mesh(options.geometry, material)
  surface.name = 'stylized-water-surface'
  surface.receiveShadow = true
  surface.renderOrder = 1
  surface.userData.toonSurface = { outline: false }
  const bedGeometry = options.geometry.clone()
  const bed = new THREE.Mesh(bedGeometry, bedMaterial)
  bed.name = 'stylized-water-caustic-bed'
  bed.position[normalAxis] = -depth
  bed.receiveShadow = true
  bed.renderOrder = -1
  bed.userData.toonSurface = { outline: false }
  bed.raycast = () => {} // Decoration never adds a gesture target.
  surface.add(bed)

  let disposed = false

  function syncSlotUniform(index: number) {
    const slot = slots[index]!
    rippleVecs[index]!.set(slot.x, slot.z, slot.birth, slot.active ? slot.strength : 0)
    rippleMetaVecs[index]!.set(slot.maxRadius, slot.speed, slot.wavelength, slot.damping)
  }

  function expireRipples() {
    const t = clock.value
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const slot = slots[i]!
      if (!slot.active) continue
      const age = t - slot.birth
      if (age < 0 || age > 7.5 || Math.exp(-age * slot.damping) * slot.strength < 0.004 || age * slot.speed > slot.maxRadius + slot.wavelength * 2.5) {
        slot.active = false
        slot.strength = 0
        syncSlotUniform(i)
      }
    }
  }

  function sampleSurface(x: number, z: number): StylizedWaterSurfaceSample {
    const normal = new THREE.Vector3(0, 1, 0)
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      return { height: 0, slopeX: 0, slopeZ: 0, normal }
    }
    const calm = 1 - uniforms.wbrWaterReduced.value
    if (calm <= 0.001) {
      return { height: 0, slopeX: 0, slopeZ: 0, normal }
    }

    const fx = uniforms.wbrFlowDir.value.x
    const fz = uniforms.wbrFlowDir.value.y
    const px = -fz
    const pz = fx
    const t = clock.value
    const flow = uniforms.wbrFlowSpeed.value
    const ws = uniforms.wbrWaveScale.value
    const amp = uniforms.wbrWaveAmp.value
    const sx = x * ws
    const sz = z * ws

    const kAx = fx * 2.55 + px * 1.12
    const kAz = fz * 2.55 + pz * 1.12
    const kBx = fx * -1.42 + px * 3.05
    const kBz = fz * -1.42 + pz * 3.05
    const kCx = fx * 5.20 - px * 3.80
    const kCz = fz * 5.20 - pz * 3.80

    const warpX = sx * 0.42 - fx * (t * flow * 0.45)
    const warpZ = sz * 0.42 - fz * (t * flow * 0.45)
    const nA = noise2D(warpX, warpZ)
    const nB = noise2D(sx * 0.88 + px * (t * flow * 0.32) + 4.7, sz * 0.88 + pz * (t * flow * 0.32) - 2.3)
    const phaseWarp = nA * 0.58 + nB * 0.24

    const a = sx * kAx + sz * kAz - t * (0.42 + flow * 1.05) + phaseWarp * 0.65
    const b = sx * kBx + sz * kBz + t * (0.31 + flow * 0.62) - phaseWarp * 0.45
    const c = sx * kCx + sz * kCz - t * (0.68 + flow * 1.35) + nB * 0.55

    let height = (Math.sin(a) * 0.48 + Math.sin(b) * 0.34 + Math.sin(c) * 0.11 + nA * 0.26 + nB * 0.12) * amp
    let slopeX = (kAx * Math.cos(a) * 0.020 + kBx * Math.cos(b) * 0.014 + kCx * Math.cos(c) * 0.0038) * ws
    let slopeZ = (kAz * Math.cos(a) * 0.020 + kBz * Math.cos(b) * 0.014 + kCz * Math.cos(c) * 0.0038) * ws

    const eps = 0.08
    const nAx = noise2D(warpX + eps, warpZ) - nA
    const nAz = noise2D(warpX, warpZ + eps) - nA
    slopeX += (nAx * 0.018 * ws) / eps
    slopeZ += (nAz * 0.018 * ws) / eps

    const gain = uniforms.wbrRippleGain.value
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const slot = slots[i]!
      if (!slot.active || slot.strength <= 0.001) continue
      const age = t - slot.birth
      if (age < 0 || age > 7.5) continue
      const dx = x - slot.x
      const dz = z - slot.z
      const dist = Math.hypot(dx, dz)
      if (dist > slot.maxRadius) continue

      const front = age * slot.speed
      const dr = dist - front
      const packetW = Math.max(slot.wavelength * 0.88, 0.13 + age * 0.11)
      const invW2 = 1 / (packetW * packetW)
      const radialEnv = Math.exp(-0.5 * dr * dr * invW2)
      const birthRamp = THREE.MathUtils.smoothstep(age, 0, 0.075)
      const radiusFade = 1 - THREE.MathUtils.smoothstep(dist, slot.maxRadius * 0.55, slot.maxRadius)
      const spread = 1 / Math.sqrt(1 + dist * 2.3)
      const env = slot.strength * gain * birthRamp * Math.exp(-age * slot.damping) * radialEnv * radiusFade * spread
      if (env <= 0.0005) continue

      const k = (Math.PI * 2) / Math.max(slot.wavelength, 0.08)
      const ph = k * dr
      const cs = Math.cos(ph)
      const sn = Math.sin(ph)
      const rippleAmp = 0.020
      height += env * rippleAmp * cs
      const dhdR = env * rippleAmp * (-k * sn - dr * invW2 * cs)
      if (dist > 0.0005) {
        slopeX += (dx / dist) * dhdR * 2.85
        slopeZ += (dz / dist) * dhdR * 2.85
      }
    }

    height *= calm
    slopeX *= calm
    slopeZ *= calm
    normal.set(-slopeX, 1, -slopeZ).normalize()
    return { height, slopeX, slopeZ, normal }
  }

  return {
    surface,
    bed,
    /** Seconds of animated time; reduced motion and inactive scenes hold this phase. */
    get time() { return clock.value },
    /** Count of live interactive ripple wave packets in the ring buffer. */
    get activeRippleCount() {
      let count = 0
      for (let i = 0; i < MAX_RIPPLES; i++) if (slots[i]!.active) count++
      return count
    },
    /** Queue a dispersive concentric ripple wave packet at world XZ coordinates. */
    triggerRipple(x: number, z: number, strength = 1, radius?: number) {
      if (disposed || !Number.isFinite(x) || !Number.isFinite(z)) return
      const clampedStrength = THREE.MathUtils.clamp(finiteOr(strength, 1), 0.05, 3.0)
      const fallbackRadius = poolRadius > 0 ? Math.max(poolRadius * 1.15, 0.65) : 1.8
      const clampedRadius = THREE.MathUtils.clamp(finiteOr(radius, fallbackRadius), 0.15, 6.0)

      let slotIndex = -1
      for (let i = 0; i < MAX_RIPPLES; i++) {
        if (!slots[i]!.active) {
          slotIndex = i
          break
        }
      }
      if (slotIndex === -1) {
        slotIndex = rippleCursor
        rippleCursor = (rippleCursor + 1) % MAX_RIPPLES
      }

      const slot = slots[slotIndex]!
      slot.x = x
      slot.z = z
      slot.birth = clock.value
      slot.strength = clampedStrength
      slot.maxRadius = clampedRadius
      slot.speed = defaultRippleSpeed
      slot.wavelength = defaultRippleWavelength
      slot.damping = defaultRippleDamping
      slot.active = true
      syncSlotUniform(slotIndex)
    },
    /** Adjust ambient current direction in world XZ and optional advection speed. */
    setFlowDirection(dx: number, dz: number, speed?: number) {
      if (disposed) return
      const [nx, nz] = normalizeDir(dx, dz)
      uniforms.wbrFlowDir.value.set(nx, nz)
      if (speed !== undefined && Number.isFinite(speed) && speed >= 0) {
        uniforms.wbrFlowSpeed.value = speed
      }
    },
    /** Sample live wave + active ripple height at world XZ for buoyant props. */
    sampleHeight(x: number, z: number) {
      return sampleSurface(x, z).height
    },
    /** Sample live wave + active ripple height, slope and surface normal at world XZ. */
    sampleSurface,
    /** Remove all active ripple pulses without altering water clock. */
    clearRipples() {
      for (let i = 0; i < MAX_RIPPLES; i++) {
        slots[i]!.active = false
        slots[i]!.strength = 0
        slots[i]!.birth = -100
        syncSlotUniform(i)
      }
      rippleCursor = 0
    },
    /** Reset clock and ripples cleanly to deterministic initial state. */
    reset() {
      if (disposed) return
      clock.value = 0
      uniforms.wbrWaterReduced.value = 0
      for (let i = 0; i < MAX_RIPPLES; i++) {
        slots[i]!.active = false
        slots[i]!.strength = 0
        slots[i]!.birth = -100
        syncSlotUniform(i)
      }
      rippleCursor = 0
    },
    update(dt: number, reducedMotion = false) {
      if (disposed) return
      uniforms.wbrWaterReduced.value = reducedMotion ? 1 : 0
      if (reducedMotion || !Number.isFinite(dt) || dt <= 0) return
      clock.value += Math.min(dt, 0.1)
      expireRipples()
    },
    dispose() {
      if (disposed) return
      disposed = true
      surface.removeFromParent()
      surface.remove(bed)
      options.geometry.dispose()
      bedGeometry.dispose()
      material.dispose()
      bedMaterial.dispose()
    },
  }
}

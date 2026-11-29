import * as THREE from 'three';
import type { GardenKind } from './garden-layout';
import type { CourtyardSkinId } from './courtyard-skins';

export type MotivatedGoboMode = 'eave' | 'canopy' | 'open-sky' | 'night-moon';

/** Open-sky wind scenes keep a wide sky-lit center and raking side-back sun. */
export const OPEN_SKY_WIND_SCENES: ReadonlySet<string> = new Set([
  'weifang-paper-kite',
  'paper-pinwheel',
  'japanese-koinobori',
  'tibetan-prayer-flags',
  'vietnamese-bamboo-dragonfly',
  'estonian-village-swing',
  'breton-banner',
]);

export function isOpenSkyWindScene(id: string): boolean {
  return OPEN_SKY_WIND_SCENES.has(id);
}

export interface MotivatedGoboSpec {
  readonly mode: MotivatedGoboMode;
  readonly modeIndex: 1 | 2 | 3 | 4;
  /** Soft high-key pastel shade depth (0.11..0.14 in veranda/courtyard/garden, 0.08..0.12 open-sky/table, 0.14..0.18 at night). */
  readonly shadeDepth: number;
  /** Luminance-normalized chromatic pastel shade tint in display space (milky blue/lilac/almond, never murky dark). */
  readonly shadeTint: readonly [number, number, number];
  /** Gentle sunlit focal wash in display space (<= 1.005 daylight, <= 1.0 table/night so paper stays strictly below Bloom). */
  readonly sunTint: readonly [number, number, number];
  /** World-XZ focal center and inverse half-extents: [cx, cz, 1/rx, 1/rz]. */
  readonly stageRect: readonly [number, number, number, number];
  /** [eaveCutOffset, latticeAmount, dappleScale, dappleAmount]. */
  readonly pattern: readonly [number, number, number, number];
}

export interface MotivatedGoboUniforms {
  uGoboMode: { value: number };
  uGoboStrength: { value: number };
  uGoboShadeDepth: { value: number };
  uGoboShadeTint: { value: THREE.Vector3 };
  uGoboSunTint: { value: THREE.Vector3 };
  uGoboStageRect: { value: THREE.Vector4 };
  uGoboPattern: { value: THREE.Vector4 };
  uGoboWindTime: { value: number };
}

export interface MotivatedGoboController {
  readonly spec: MotivatedGoboSpec;
  readonly uniforms: MotivatedGoboUniforms;
  setStrength(strength: number): void;
  update(windTime: number, reducedMotion: boolean): void;
}

function normalizeChromaticTint(r: number, g: number, b: number): readonly [number, number, number] {
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const inv = luma > 1e-4 ? 1 / luma : 1;
  return [r * inv, g * inv, b * inv];
}

/**
 * Resolve high-key macaron pastel gobo parameters from scene kind, regional courtyard skin, and day/night stage.
 * - Veranda / Courtyard: gentle translucent architectural eave wash + soft lattice hint (11%-14% pastel shade).
 * - Table (`crane`): ultra-gentle framing (10%) with sunTint <= 1.0 so paper folding stays crisp and strictly below Bloom.
 * - Garden: airy milk-salt sky-blue / soft lilac canopy veil (12%-14%) + softly breathing Komorebi leaf-gap pools.
 * - Open-sky wind / river / coastal daylight: broad sky-lit focal center with subtle peripheral framing (8%-12%).
 * - Night: dreamy lilac-powder-blue illustration-night framing (14%-18%) keeping the central stage neutral [1, 1, 1].
 */
export function resolveMotivatedGoboSpec({
  id,
  kind,
  skin,
  night,
  coastal = false,
}: {
  id: string;
  kind: GardenKind;
  skin: CourtyardSkinId;
  night: boolean;
  coastal?: boolean;
}): MotivatedGoboSpec {
  if (night) {
    return {
      mode: 'night-moon',
      modeIndex: 4,
      shadeDepth: 0.16,
      shadeTint: normalizeChromaticTint(0.95, 0.94, 1.09),
      sunTint: [1.0, 1.0, 1.0],
      stageRect: [0.0, 0.05, 1 / 1.55, 1 / 1.35],
      pattern: [0.0, 0.0, 1.0, 0.0],
    };
  }

  if (coastal || kind === 'river') {
    return {
      mode: 'open-sky',
      modeIndex: 3,
      shadeDepth: 0.09,
      shadeTint: normalizeChromaticTint(0.95, 0.99, 1.05),
      sunTint: [1.004, 1.0, 0.992],
      stageRect: [0.0, 0.0, 1 / 2.1, 1 / 1.8],
      pattern: [0.0, 0.0, 1.0, 0.0],
    };
  }

  if (isOpenSkyWindScene(id)) {
    return {
      mode: 'open-sky',
      modeIndex: 3,
      shadeDepth: 0.10,
      shadeTint: normalizeChromaticTint(0.95, 0.98, 1.05),
      sunTint: [1.004, 1.0, 0.990],
      stageRect: [0.0, 0.05, 1 / 1.85, 1 / 1.55],
      pattern: [0.0, 0.0, 1.0, 0.0],
    };
  }

  if (kind === 'table') {
    return {
      mode: 'eave',
      modeIndex: 1,
      shadeDepth: 0.10,
      shadeTint: normalizeChromaticTint(0.99, 0.97, 1.01),
      // Never lift paper folding tabletop above 1.0.
      sunTint: [1.0, 0.998, 0.992],
      stageRect: [0.0, 0.28, 1 / 1.65, 1 / 1.25],
      pattern: [-1.05, 0.08, 1.0, 0.0],
    };
  }

  if (kind === 'veranda' || kind === 'courtyard') {
    const isEastAsianSkin = skin === 'chinese-jiangnan' || skin === 'japanese-karesansui';
    const isWarmTerracotta = skin === 'warm-terracotta-arch';
    const shadeTint = isEastAsianSkin
      ? normalizeChromaticTint(0.94, 0.97, 1.06)
      : isWarmTerracotta
        ? normalizeChromaticTint(1.01, 0.97, 1.00)
        : kind === 'veranda'
          ? normalizeChromaticTint(0.99, 0.97, 1.03)
          : normalizeChromaticTint(0.95, 0.97, 1.05);
    const shadeDepth = isEastAsianSkin ? 0.13 : isWarmTerracotta ? 0.13 : kind === 'veranda' ? 0.12 : 0.11;
    const latticeAmount = skin !== 'none' ? 0.14 : 0.10;
    return {
      mode: 'eave',
      modeIndex: 1,
      shadeDepth,
      shadeTint,
      sunTint: [1.004, 1.0, 0.988],
      stageRect: [0.0, 0.15, 1 / 1.42, 1 / 1.05],
      pattern: [-0.72, latticeAmount, 1.0, 0.0],
    };
  }

  // Garden / bamboo forest airy pastel Komorebi canopy veil + gently breathing leaf-gap pools.
  return {
    mode: 'canopy',
    modeIndex: 2,
    shadeDepth: 0.13,
    shadeTint: normalizeChromaticTint(0.92, 0.98, 1.07),
    sunTint: [1.004, 1.0, 0.988],
    stageRect: [0.0, 0.08, 1 / 1.55, 1 / 1.18],
    pattern: [0.0, 0.0, 0.95, 0.42],
  };
}

let cachedNeutralUniforms: MotivatedGoboUniforms | undefined;

/** Shared no-op uniform block (uGoboStrength = 0) for standalone Komorebi surfaces without a stage gobo. */
export function getNeutralMotivatedGoboUniforms(): MotivatedGoboUniforms {
  if (!cachedNeutralUniforms) {
    cachedNeutralUniforms = {
      uGoboMode: { value: 0 },
      uGoboStrength: { value: 0 },
      uGoboShadeDepth: { value: 0 },
      uGoboShadeTint: { value: new THREE.Vector3(1, 1, 1) },
      uGoboSunTint: { value: new THREE.Vector3(1, 1, 1) },
      uGoboStageRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uGoboPattern: { value: new THREE.Vector4(0, 0, 1, 0) },
      uGoboWindTime: { value: 0 },
    };
  }
  return cachedNeutralUniforms;
}

export function createMotivatedGobo(options: {
  id: string;
  kind: GardenKind;
  skin: CourtyardSkinId;
  night: boolean;
  coastal?: boolean;
}): MotivatedGoboController {
  const spec = resolveMotivatedGoboSpec(options);
  const uniforms: MotivatedGoboUniforms = {
    uGoboMode: { value: spec.modeIndex },
    uGoboStrength: { value: 1 },
    uGoboShadeDepth: { value: spec.shadeDepth },
    uGoboShadeTint: { value: new THREE.Vector3(...spec.shadeTint) },
    uGoboSunTint: { value: new THREE.Vector3(...spec.sunTint) },
    uGoboStageRect: { value: new THREE.Vector4(...spec.stageRect) },
    uGoboPattern: { value: new THREE.Vector4(...spec.pattern) },
    uGoboWindTime: { value: 0 },
  };
  return {
    spec,
    uniforms,
    setStrength(strength: number) {
      uniforms.uGoboStrength.value = THREE.MathUtils.clamp(strength, 0, 1);
    },
    update(windTime: number, reducedMotion: boolean) {
      uniforms.uGoboWindTime.value = reducedMotion ? 0 : windTime;
    },
  };
}

export function bindMotivatedGoboUniforms(
  target: Record<string, THREE.IUniform>,
  uniforms: MotivatedGoboUniforms,
): void {
  target.uGoboMode = uniforms.uGoboMode;
  target.uGoboStrength = uniforms.uGoboStrength;
  target.uGoboShadeDepth = uniforms.uGoboShadeDepth;
  target.uGoboShadeTint = uniforms.uGoboShadeTint;
  target.uGoboSunTint = uniforms.uGoboSunTint;
  target.uGoboStageRect = uniforms.uGoboStageRect;
  target.uGoboPattern = uniforms.uGoboPattern;
  target.uGoboWindTime = uniforms.uGoboWindTime;
}

export const MOTIVATED_GOBO_VERTEX_PARS = 'varying vec2 vWbrGoboWorldXZ;\n';

export const MOTIVATED_GOBO_VERTEX_WORLD_XZ = /* glsl */ `
#include <begin_vertex>
vec4 wbrGoboPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wbrGoboPos = instanceMatrix * wbrGoboPos;
#endif
vWbrGoboWorldXZ = (modelMatrix * wbrGoboPos).xz;
`;

/**
 * Pure analytical world-XZ motivated gobo evaluator (~10-12 ALU ops, zero textures,
 * zero extra ShadowMaps, zero extra draw calls). Returns a display-space RGB multiplier.
 */
export const MOTIVATED_GOBO_FRAGMENT_PARS = /* glsl */ `
uniform float uGoboMode;
uniform float uGoboStrength;
uniform float uGoboShadeDepth;
uniform vec3 uGoboShadeTint;
uniform vec3 uGoboSunTint;
uniform vec4 uGoboStageRect;
uniform vec4 uGoboPattern;
uniform float uGoboWindTime;
varying vec2 vWbrGoboWorldXZ;

vec3 wbrEvalMotivatedGobo(vec2 worldXZ) {
  if (uGoboStrength <= 0.001 || uGoboMode < 0.5) return vec3(1.0);
  vec2 rel = worldXZ - uGoboStageRect.xy;
  vec2 normStage = rel * uGoboStageRect.zw;
  float stageRadial = length(normStage);
  float lit = 1.0;

  if (uGoboMode < 1.5) {
    float slash = rel.x * 0.36 + rel.y * 0.933;
    float rearLit = smoothstep(uGoboPattern.x - 0.85, uGoboPattern.x + 0.52, slash);
    float wingLit = 1.0 - smoothstep(0.88, 1.85, abs(normStage.x - normStage.y * 0.22));
    float frontLit = 1.0 - smoothstep(1.05, 2.05, normStage.y);
    float focalPool = 1.0 - smoothstep(0.72, 1.52, stageRadial);
    lit = clamp(max(rearLit * wingLit * frontLit, focalPool * 0.92), 0.0, 1.0);
    float latU = worldXZ.x * 2.35 + worldXZ.y * 0.85;
    float latV = -worldXZ.x * 0.85 + worldXZ.y * 2.35;
    float lattice = (0.5 + 0.5 * sin(latU)) * (0.5 + 0.5 * cos(latV));
    float sliver = smoothstep(0.42, 0.86, lattice) * uGoboPattern.y * (1.0 - lit);
    lit = clamp(lit + sliver, 0.0, 1.0);
  } else if (uGoboMode < 2.5) {
    float clearing = 1.0 - smoothstep(0.68, 1.62, stageRadial);
    float drift = uGoboWindTime * 0.34;
    vec2 p = worldXZ * uGoboPattern.z;
    float w1 = sin(p.x * 1.15 + p.y * 0.72 + drift) * cos(p.y * 1.08 - p.x * 0.64 - drift * 0.78);
    float w2 = sin(p.x * 1.85 - p.y * 1.42 - drift * 0.62 + 1.3) * 0.55;
    float leafGap = smoothstep(-0.42, 0.58, w1 + w2);
    float outerDapple = leafGap * uGoboPattern.w * (1.0 - smoothstep(1.35, 3.4, stageRadial) * 0.55);
    lit = clamp(clearing * (0.86 + 0.14 * leafGap) + (1.0 - clearing) * outerDapple, 0.0, 1.0);
  } else if (uGoboMode < 3.5) {
    float openPool = 1.0 - smoothstep(1.05, 2.45, stageRadial);
    float sideRake = smoothstep(-3.8, 1.8, rel.x * 0.62 - rel.y * 0.45);
    lit = clamp(max(openPool, sideRake * 0.42), 0.0, 1.0);
  } else {
    lit = 1.0 - smoothstep(0.76, 1.95, stageRadial);
  }

  vec3 shadeColor = uGoboShadeTint * (1.0 - uGoboShadeDepth);
  vec3 target = mix(shadeColor, uGoboSunTint, lit);
  if (uGoboMode < 2.5) {
    float penumbra = 4.0 * lit * (1.0 - lit);
    target += vec3(0.006, 0.003, 0.0) * penumbra;
  }
  return mix(vec3(1.0), target, uGoboStrength);
}
`;

/**
 * Attach the analytical motivated gobo onto an environment-owned MeshStandardMaterial
 * (veranda/table planks, night stone path, night garden pad, night ground).
 * Converts the display-space gobo multiplier to linear space (pow 2.2) so shading depth
 * matches Komorebi MeshPhongMaterial surfaces seamlessly, and marks komorebiSurface so
 * toon-surfaces preserves the patched material directly without cloning away the shader hook.
 */
export function applyMotivatedGoboToStandardMaterial<T extends THREE.MeshStandardMaterial>(
  material: T,
  uniforms: MotivatedGoboUniforms,
): T {
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey.bind(material);
  material.envMapIntensity = Math.min(material.envMapIntensity, 0.55);
  material.userData.motivatedGobo = true;
  material.userData.komorebiSurface = true;
  material.onBeforeCompile = (shader, renderer) => {
    prevCompile.call(material, shader, renderer);
    bindMotivatedGoboUniforms(shader.uniforms, uniforms);
    shader.vertexShader =
      MOTIVATED_GOBO_VERTEX_PARS +
      shader.vertexShader.replace('#include <begin_vertex>', MOTIVATED_GOBO_VERTEX_WORLD_XZ);
    shader.fragmentShader =
      MOTIVATED_GOBO_FRAGMENT_PARS +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        {
          vec3 wbrGoboDisplay = wbrEvalMotivatedGobo(vWbrGoboWorldXZ);
          vec3 wbrGoboLinear = pow(max(wbrGoboDisplay, vec3(0.0)), vec3(2.2));
          vec3 wbrGoboLit = max(outgoingLight - totalEmissiveRadiance, vec3(0.0));
          outgoingLight = wbrGoboLit * wbrGoboLinear + totalEmissiveRadiance;
        }
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `${prevKey()}|wbr-motivated-gobo-v1`;
  material.needsUpdate = true;
  return material;
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** CPU mirror of `wbrEvalMotivatedGobo` returning the display-space RGB multiplier at `(worldX, worldZ)`. */
export function evaluateMotivatedGobo(
  worldX: number,
  worldZ: number,
  spec: MotivatedGoboSpec,
  windTime = 0,
  strength = 1,
): [number, number, number] {
  if (strength <= 0.001) return [1, 1, 1];
  const relX = worldX - spec.stageRect[0];
  const relZ = worldZ - spec.stageRect[1];
  const normX = relX * spec.stageRect[2];
  const normZ = relZ * spec.stageRect[3];
  const stageRadial = Math.hypot(normX, normZ);
  let lit = 1;

  if (spec.modeIndex === 1) {
    const slash = relX * 0.36 + relZ * 0.933;
    const rearLit = smoothstep(spec.pattern[0] - 0.85, spec.pattern[0] + 0.52, slash);
    const wingLit = 1 - smoothstep(0.88, 1.85, Math.abs(normX - normZ * 0.22));
    const frontLit = 1 - smoothstep(1.05, 2.05, normZ);
    const focalPool = 1 - smoothstep(0.72, 1.52, stageRadial);
    lit = clamp01(Math.max(rearLit * wingLit * frontLit, focalPool * 0.92));
    const latU = worldX * 2.35 + worldZ * 0.85;
    const latV = -worldX * 0.85 + worldZ * 2.35;
    const lattice = (0.5 + 0.5 * Math.sin(latU)) * (0.5 + 0.5 * Math.cos(latV));
    const sliver = smoothstep(0.42, 0.86, lattice) * spec.pattern[1] * (1 - lit);
    lit = clamp01(lit + sliver);
  } else if (spec.modeIndex === 2) {
    const clearing = 1 - smoothstep(0.68, 1.62, stageRadial);
    const drift = windTime * 0.34;
    const px = worldX * spec.pattern[2];
    const pz = worldZ * spec.pattern[2];
    const w1 = Math.sin(px * 1.15 + pz * 0.72 + drift) * Math.cos(pz * 1.08 - px * 0.64 - drift * 0.78);
    const w2 = Math.sin(px * 1.85 - pz * 1.42 - drift * 0.62 + 1.3) * 0.55;
    const leafGap = smoothstep(-0.42, 0.58, w1 + w2);
    const outerDapple = leafGap * spec.pattern[3] * (1 - smoothstep(1.35, 3.4, stageRadial) * 0.55);
    lit = clamp01(clearing * (0.86 + 0.14 * leafGap) + (1 - clearing) * outerDapple);
  } else if (spec.modeIndex === 3) {
    const openPool = 1 - smoothstep(1.05, 2.45, stageRadial);
    const sideRake = smoothstep(-3.8, 1.8, relX * 0.62 - relZ * 0.45);
    lit = clamp01(Math.max(openPool, sideRake * 0.42));
  } else {
    lit = 1 - smoothstep(0.76, 1.95, stageRadial);
  }

  const shadeScale = 1 - spec.shadeDepth;
  const sR = spec.shadeTint[0] * shadeScale;
  const sG = spec.shadeTint[1] * shadeScale;
  const sB = spec.shadeTint[2] * shadeScale;

  let tR = sR + (spec.sunTint[0] - sR) * lit;
  let tG = sG + (spec.sunTint[1] - sG) * lit;
  let tB = sB + (spec.sunTint[2] - sB) * lit;

  if (spec.modeIndex <= 2) {
    const penumbra = 4 * lit * (1 - lit);
    tR += 0.006 * penumbra;
    tG += 0.003 * penumbra;
  }

  return [
    1 + (tR - 1) * strength,
    1 + (tG - 1) * strength,
    1 + (tB - 1) * strength,
  ];
}

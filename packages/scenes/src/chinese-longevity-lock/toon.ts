import * as THREE from 'three'

// Scene-local cel shading for the silver lock necklace, its velvet carrier, the
// gift case and the preparation stand. These are ShaderMaterials on purpose:
// the shared toon-soft adapter leaves non-standard materials as they are, so the
// authored three-tone bands, the view-dependent silver highlights and the
// outline shells survive every render style without touching the global look.
// They still receive the scene key light's real shadow map.

/** Fixed key direction, matching Stage 1 golden-hour courtyard sun (-7.8, 7.6, 5.4). */
const KEY = new THREE.Vector3(-7.8, 7.6, 5.4).normalize()

export type LockTone = { lit: THREE.ColorRepresentation; base: THREE.ColorRepresentation; shade: THREE.ColorRepresentation }
export type LockSurface = 'silver' | 'relief' | 'cord' | 'velvet' | 'wood'
export type SweepUniforms = { uSweep: THREE.IUniform<number>; uSweepGain: THREE.IUniform<number> }

const vertex = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vLocal;
#ifdef LOCK_CORD
varying vec2 vUv;
#endif
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vLocal = position;
  vNormalW = normalize(mat3(modelMatrix) * normal);
#ifdef LOCK_CORD
  vUv = uv;
#endif
}`

const fragment = /* glsl */`
uniform vec3 uLit;
uniform vec3 uBase;
uniform vec3 uShade;
uniform vec3 uKey;
uniform vec2 uBands;
#ifdef LOCK_METAL
uniform vec3 uHorizon;
uniform vec3 uNiello;
uniform float uNielloGain;
uniform vec2 uChannelBand;
uniform float uBrush;
uniform float uBend;
uniform float uHorizonGain;
uniform float uSide;
uniform vec3 uStreakBand;
uniform float uStreak;
uniform float uSpot;
uniform float uSweep;
uniform float uSweepGain;
#endif
#ifdef LOCK_CORD
uniform float uTwist;
varying vec2 vUv;
#endif
#ifdef LOCK_VELVET
uniform vec3 uSheen;
#endif
#ifdef LOCK_WOOD
uniform float uLacquer;
uniform float uWeave;
#endif
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vLocal;
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
  vec3 n = normalize(vNormalW);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - vWorld);
  float facing = max(dot(n, v), 0.0);
  vec3 ns = n;
#ifdef LOCK_METAL
  // Gentle domes shade as if a little fuller, so the bands cross the face.
  ns = normalize(vec3(n.x * uBend, n.y, n.z * uBend));
#endif
  // Half-Lambert key light, clamped into the shade band by the real cast shadow.
  float light = dot(ns, uKey) * 0.5 + 0.5;
  float shadow = getShadowMask();
  light = min(light, mix(uBands.x - 0.08, 1.0, shadow));
  // Three stylized tones with crisp short joins rather than flat grey falloff.
  vec3 color = mix(uShade, uBase, smoothstep(uBands.x - 0.03, uBands.x + 0.03, light));
  color = mix(color, uLit, smoothstep(uBands.y - 0.025, uBands.y + 0.025, light));
#ifdef LOCK_METAL
  // Luminous warm pearl-silver with cool celadon-silver horizon bounce, warm niello
  // patina nestled in concave channels/calligraphy roots, and silk-brushed sheen.
  vec3 nv = normalize((viewMatrix * vec4(ns, 0.0)).xyz);
  float horizon = 1.0 - smoothstep(uStreakBand.z - 0.035, uStreakBand.z + 0.035, nv.y);
  color = mix(color, uHorizon, horizon * uHorizonGain);
  // Subtle anisotropic silk-brushed luster across the domed face (anti-aliased at phone size).
  if (uBrush > 0.001) {
    float brushPhase = (vLocal.x * 168.0 + vLocal.z * 26.0) + sin(vLocal.z * 14.0) * 1.4;
    float bw = fwidth(brushPhase);
    float grain = sin(brushPhase) * exp(-0.45 * bw * bw);
    vec3 halfV = normalize(uKey + v);
    float anisoRibbon = pow(max(1.0 - abs(dot(normalize(vec3(1.0, 0.0, 0.16)), halfV)), 0.0), 3.0) * smoothstep(0.35, 0.85, n.y);
    color *= 1.0 + grain * 0.026 * uBrush;
    color = mix(color, uLit * vec3(1.03, 1.01, 0.96), anisoRibbon * 0.24 * uBrush * mix(0.4, 1.0, shadow));
  }
  // Warm niello / oxidized silver pooled in the ruyi border channel & concave crevices.
  if (uNielloGain > 0.001) {
    vec3 dpdx = dFdx(vWorld);
    vec3 dpdy = dFdy(vWorld);
    float span = max(length(dpdx) + length(dpdy), 1e-4);
    float concavity = -(dot(dFdx(n), dpdx) + dot(dFdy(n), dpdy)) / span;
    float crevice = smoothstep(0.05, 0.42, concavity) * smoothstep(0.18, 0.55, facing);
    float channel = 0.0;
    if (uChannelBand.y > uChannelBand.x) {
      float inY = smoothstep(uChannelBand.x - 0.006, uChannelBand.x + 0.004, vLocal.y)
        * (1.0 - smoothstep(uChannelBand.y - 0.006, uChannelBand.y + 0.005, vLocal.y));
      channel = inY * smoothstep(0.45, 0.82, n.y);
    }
    float niello = clamp(max(crevice * 0.82, channel * 0.92), 0.0, 1.0) * uNielloGain;
    color = mix(color, uNiello, niello);
  }
  // Thickness reads as an oxidized darker side wall under the lit face.
  color = mix(color, mix(uShade, uNiello, 0.45), (1.0 - smoothstep(0.30, 0.64, n.y)) * uSide);
  float streak = smoothstep(uStreakBand.x - 0.012, uStreakBand.x + 0.012, nv.y)
    * (1.0 - smoothstep(uStreakBand.y - 0.012, uStreakBand.y + 0.012, nv.y))
    * (1.0 - smoothstep(0.44, 0.62, abs(nv.x)));
  // Warm sunlit studio reflection band across the silver dome.
  vec3 warmGlint = vec3(1.06, 1.02, 0.94);
  color = mix(color, warmGlint, streak * uStreak * mix(0.38, 1.0, shadow));
  float spec = dot(ns, normalize(uKey + v));
  color = mix(color, vec3(1.12, 1.07, 0.97), smoothstep(0.968, 0.978, spec) * uSpot * shadow);
  // Subtle warm-amber golden-hour grazing rim along the silver bevel.
  float rim = pow(1.0 - facing, 2.6) * smoothstep(-0.15, 0.65, dot(n, normalize(vec3(0.54, 0.50, -0.56))));
  color += vec3(0.14, 0.11, 0.07) * rim;
  // Optional faint light travelling across the lock frame (idle / settle).
  float coord = (vLocal.x * 0.86 - vLocal.z * 0.5) * 0.62 + 0.5;
  float sweep = exp(-pow((coord - uSweep) / 0.07, 2.0)) * uSweepGain * smoothstep(0.2, 0.6, facing);
  color = mix(color, vec3(1.08, 1.04, 0.96), clamp(sweep, 0.0, 1.0));
#endif
#ifdef LOCK_CORD
  // A quiet two-ply twist that fades out before it can shimmer at phone size.
  float twist = vUv.x * uTwist + vUv.y * 2.0;
  float w = fwidth(twist);
  float ply = smoothstep(0.32, 0.5, abs(fract(twist) - 0.5));
  color *= 1.0 - 0.15 * ply * (1.0 - smoothstep(0.18, 0.4, w));
  color += vec3(0.08, 0.04, 0.02) * pow(1.0 - facing, 2.8);
#endif
#ifdef LOCK_VELVET
  // Deep silk-velvet brightens along grazing contours with a lush warm rose-gold rim sheen.
  float graze = pow(clamp(1.0 - facing, 0.0, 1.0), 2.15);
  float keyBias = 0.62 + 0.38 * light;
  color += uSheen * graze * 1.15 * keyBias;
  color += vec3(0.18, 0.09, 0.07) * pow(graze, 1.7) * smoothstep(0.25, 0.85, light) * mix(0.45, 1.0, shadow);
#endif
#ifdef LOCK_WOOD
  if (uWeave > 0.5) {
    // Serene woven raw-linen / pale bamboo presentation mat texture (anti-aliased at phone scale).
    float wx = vLocal.x * 38.0;
    float wz = vLocal.z * 38.0;
    float warp = sin(wx) * exp(-0.45 * fwidth(wx) * fwidth(wx));
    float weft = sin(wz) * exp(-0.45 * fwidth(wz) * fwidth(wz));
    float slub = sin(vLocal.x * 7.5 + sin(vLocal.z * 5.2) * 1.1) * 0.5 + 0.5;
    color *= 1.0 + (warp * 0.024 + weft * 0.024 + warp * weft * 0.018) + (slub - 0.5) * 0.028;
  } else {
    float grain = sin(vLocal.z * 31.0 + sin(vLocal.x * 4.1 + vLocal.z * 1.7) * 2.3 + vLocal.y * 9.0);
    float gw = fwidth(vLocal.z * 31.0);
    color *= 1.0 + 0.042 * grain * (1.0 - smoothstep(0.6, 1.4, gw));
    if (uLacquer > 0.001) {
      // Translucent warm urushi lacquer bevel sheen and grazing luster.
      vec3 halfV = normalize(uKey + v);
      float lacSpec = pow(max(dot(n, halfV), 0.0), 28.0) * shadow;
      float lacRim = pow(clamp(1.0 - facing, 0.0, 1.0), 3.0) * (0.45 + 0.55 * light);
      color += vec3(0.36, 0.22, 0.14) * lacSpec * uLacquer + vec3(0.16, 0.07, 0.05) * lacRim * uLacquer;
    }
  }
#endif
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function createLockToonFactory() {
  const sweep: SweepUniforms = { uSweep: { value: -1 }, uSweepGain: { value: 0 } }
  type Options = {
    bands?: [number, number]
    bend?: number
    horizonGain?: number
    side?: number
    streak?: number
    spot?: number
    streakBand?: [number, number, number]
    horizon?: THREE.ColorRepresentation
    niello?: THREE.ColorRepresentation
    nielloGain?: number
    channelBand?: [number, number]
    brush?: number
    sheen?: THREE.ColorRepresentation
    twist?: number
    lacquer?: number
    weave?: boolean
    sweep?: boolean
  }
  const create = (name: string, surface: LockSurface, tone: LockTone, options: Options = {}) => {
    const uniforms: Record<string, THREE.IUniform> = THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {
      uLit: { value: new THREE.Color(tone.lit) }, uBase: { value: new THREE.Color(tone.base) }, uShade: { value: new THREE.Color(tone.shade) },
      uKey: { value: KEY.clone() }, uBands: { value: new THREE.Vector2(...(options.bands ?? [.42, .80])) },
    }])
    const defines: Record<string, string> = {}
    if (surface === 'silver' || surface === 'relief') {
      defines.LOCK_METAL = ''
      Object.assign(uniforms, {
        uHorizon: { value: new THREE.Color(options.horizon ?? tone.base) },
        uNiello: { value: new THREE.Color(options.niello ?? 0x463e3a) },
        uNielloGain: { value: options.nielloGain ?? 0 },
        uChannelBand: { value: new THREE.Vector2(...(options.channelBand ?? [0, 0])) },
        uBrush: { value: options.brush ?? 0 },
        uBend: { value: options.bend ?? 1 },
        uHorizonGain: { value: options.horizonGain ?? .4 },
        uSide: { value: options.side ?? 0 },
        uStreakBand: { value: new THREE.Vector3(...(options.streakBand ?? [.86, .90, .61])) },
        uStreak: { value: options.streak ?? 0 },
        uSpot: { value: options.spot ?? 0 },
      })
      // The plate shares one travelling light; other parts keep theirs switched off.
      if (options.sweep) { uniforms.uSweep = sweep.uSweep; uniforms.uSweepGain = sweep.uSweepGain }
      else Object.assign(uniforms, { uSweep: { value: -1 }, uSweepGain: { value: 0 } })
    } else if (surface === 'cord') { defines.LOCK_CORD = ''; uniforms.uTwist = { value: options.twist ?? 60 } }
    else if (surface === 'velvet') { defines.LOCK_VELVET = ''; uniforms.uSheen = { value: new THREE.Color(options.sheen ?? 0x000000) } }
    else {
      defines.LOCK_WOOD = ''
      uniforms.uLacquer = { value: options.lacquer ?? 0 }
      uniforms.uWeave = { value: options.weave ? 1 : 0 }
    }
    const material = new THREE.ShaderMaterial({ name, uniforms, defines, vertexShader: vertex, fragmentShader: fragment, lights: true })
    material.userData.longevityToon = surface
    return material
  }
  return { create, sweep }
}

const shellVertex = /* glsl */`
uniform vec2 uResolution;
uniform float uWidth;
uniform vec3 uKey;
void main() {
  // A hair behind the surface, so concave notches do not show the hull through the face.
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  view.xyz += normalize(view.xyz) * 0.0024;
  vec4 clip = projectionMatrix * view;
  vec3 worldNormal = normalize(mat3(modelMatrix) * normal);
  // Subtle sunlit-side contour thinning so golden-hour bevels glow instead of heavy dark framing.
  float sunThin = mix(1.0, 0.44, smoothstep(0.18, 0.84, dot(worldNormal, uKey)));
  vec3 viewNormal = normalize(normalMatrix * normal);
  vec2 direction = (projectionMatrix * vec4(viewNormal, 0.0)).xy;
  float size = length(direction);
  direction = size > 1e-5 ? direction / size : vec2(0.0);
  // Push the back-facing hull out by a fixed number of device pixels, so the
  // line keeps its width when the camera comes close.
  clip.xy += direction * (uWidth * sunThin) * 2.0 / max(uResolution, vec2(1.0)) * clip.w;
  gl_Position = clip;
}`
const shellFragment = /* glsl */`
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** Jewelry-grade CSS-pixel contour width for lock, carrier and case outlines. */
export const LOCK_LINE_WIDTH = 1.05
const size = new THREE.Vector2()

/** An inverted-hull outline in the same hue family as its surface. It never
 * casts shadows and never takes part in picking. */
export function createOutlineShell(name: string, geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, width = LOCK_LINE_WIDTH) {
  const material = new THREE.ShaderMaterial({ name: name + '-material', side: THREE.BackSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uWidth: { value: width }, uResolution: { value: new THREE.Vector2(1, 1) }, uKey: { value: KEY.clone() } },
    vertexShader: shellVertex, fragmentShader: shellFragment })
  material.userData.longevityToon = 'outline'
  const shell = new THREE.Mesh(geometry, material)
  shell.name = name; shell.castShadow = shell.receiveShadow = false
  shell.userData.toonSurface = { outline: false }
  shell.userData.longevityOutline = true
  shell.raycast = () => {}
  shell.onBeforeRender = renderer => {
    renderer.getDrawingBufferSize(size)
    const target = renderer.getRenderTarget()
    if (target) size.set(target.width, target.height)
    material.uniforms.uResolution!.value.copy(size)
    material.uniforms.uWidth!.value = width * renderer.getPixelRatio()
  }
  return shell
}

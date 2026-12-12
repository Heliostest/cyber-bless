import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, satin } from '../craft-material-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { addContactShadow } from '../cozy-furniture'
import { createQuietEnding } from '../quiet-ending'
import * as THREE from 'three'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import {
  addStageLights,
  CEL_STYLE,
  createLampHalo,
  createSceneFeedback,
  createStepOverlay,
  createWarmStage,
  disposeTree,
  setSafeText,
} from '../procedural-kit'

type Step = 'ready' | 'rise' | 'rest' | 'done'

const STEP_ORDER: Step[] = ['ready', 'rise', 'rest']

const COPY = {
  title: '燃灯上浮',
  hintReady: '带着燃灯会的祝愿静看莲灯。点按莲灯，或向上轻推。',
  hintRise: '画面中的莲灯缓缓移向高处…',
  hintRest: '莲灯移到高处，静看灯光；点按莲灯结束。',
  pushTap: '轻推莲灯',
  restTap: '静看片刻',
  done: '莲灯静静亮着。',
  stepsAria: '步骤',
} as const

const RISE_SECONDS = 3.2
const LOW_Y = 0.45
const HIGH_Y = 2.3
/** The lanterns' paper glow; on the night stage they glow warmly without washing out hanji veins. */
const SHELL_GLOW = 0.42
const SHELL_GLOW_NIGHT = 0.74

type Lantern = {
  group: THREE.Group
  light: THREE.PointLight
  shellMat: THREE.MeshStandardMaterial
  tipMat: THREE.MeshStandardMaterial
  coreMat: THREE.MeshStandardMaterial
  /** Night stage only: the warm glow round the lantern. */
  halo: ReturnType<typeof createLampHalo> | null
}

/** Deterministic 2D hash for procedural backlit hanji fiber transmission. */
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return n - Math.floor(n)
}

function valueNoise2(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy), b = hash2(ix + 1, iy)
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1)
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy
}

/**
 * Procedural backlit hanji emissive transmission texture (works in WebGL & jsdom):
 * bright warm amber near the candle core (v = 0), fading through fibrous crinkled
 * pink-peach mid-petals with subtle radiating veins to deeper rose-tinted tips (v = 1)
 * and slightly shaded overlapping margins so layered petals never fuse into white mush.
 */
function createHanjiEmissiveMap(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4)
  for (let iy = 0; iy < size; iy++) {
    const v = iy / (size - 1) // 0 = base near flame, 1 = pointed tip
    for (let ix = 0; ix < size; ix++) {
      const u = ix / (size - 1)
      const ux = u * 2 - 1 // -1..1 across petal width

      // Warm core-to-tip candlelight falloff + soft margin darkening for petal separation.
      const baseGlow = Math.pow(1 - v, 1.35) * 0.88 + 0.12 * (1 - v * 0.65)
      const marginShade = 1 - Math.pow(Math.abs(ux), 2.4) * 0.62

      // Five fine radiating crinkled hanji veins converging toward the petal base.
      const fanU = ux / (0.42 + 0.58 * Math.pow(v, 0.7))
      const veinWave = Math.abs(Math.sin(fanU * Math.PI * 2.5))
      const vein = 0.80 + 0.20 * Math.pow(veinWave, 0.45)

      // Multi-scale organic mulberry fiber mottling illuminated from behind.
      const pulp = valueNoise2(u * 14, v * 22) * 0.55 + valueNoise2(u * 34 + 3.1, v * 48 + 1.7) * 0.45
      const fiberStreak = valueNoise2(u * 42 + v * 10, v * 12) * 0.5 + valueNoise2(u * 18 - v * 14, v * 36) * 0.5
      const paperTrans = 0.76 + pulp * 0.28 + (fiberStreak - 0.5) * 0.18

      const lum = THREE.MathUtils.clamp(baseGlow * marginShade * vein * paperTrans, 0.04, 1.0)
      // Golden-amber core glow shifting into soft lotus rose-pink toward the tips.
      const r = THREE.MathUtils.clamp(lum * (1.02 - 0.04 * v), 0, 1)
      const g = THREE.MathUtils.clamp(lum * (0.76 - 0.42 * v), 0, 1)
      const b = THREE.MathUtils.clamp(lum * (0.44 + 0.24 * v), 0, 1)

      const off = (iy * size + ix) * 4
      data[off] = Math.round(r * 255)
      data[off + 1] = Math.round(g * 255)
      data[off + 2] = Math.round(b * 255)
      data[off + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/**
 * Sculpted crinkled-hanji lotus petal: cupped inward around the lantern core,
 * gently pointed and outward-curled at the tip, with fine longitudinal paper pleats
 * and dip-dyed base-to-tip vertex color graduation.
 */
function createLotusPetalGeometry(
  maxWidth: number,
  height: number,
  cupDepth: number,
  tipCurl: number,
  tipDeepen: number,
): THREE.BufferGeometry {
  const segU = 10
  const segV = 14
  const cols = segU + 1
  const positions: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV // 0 = base, 1 = pointed tip
    const widthFactor = 0.205 * (1 - v) + Math.pow(Math.sin(Math.PI * Math.pow(v, 0.84)), 0.82)
    const halfW = maxWidth * 0.5 * Math.max(0.03, widthFactor)
    const y = height * v
    const tipPhase = Math.max(0, (v - 0.55) / 0.45)

    for (let iu = 0; iu <= segU; iu++) {
      const uUv = iu / segU
      const u = uUv * 2 - 1 // -1..1
      const x = u * halfW

      // Concave lotus cup curving around the inner glow + outward belly & curled petal tip.
      const cupZ = -cupDepth * (1 - u * u) * Math.sin(Math.PI * Math.pow(v, 0.78))
      const bellyZ = 0.032 * Math.sin(Math.PI * v) + tipCurl * tipPhase * tipPhase
      // Fine crinkled handmade hanji pleats and central midrib fold.
      const crinkle = (Math.cos(u * Math.PI * 3.0) * 0.0033 - Math.exp(-u * u * 18) * 0.005)
        * Math.sin(Math.PI * v)
      const z = cupZ + bellyZ + crinkle

      positions.push(x, y, z)
      uvs.push(uUv, v)

      // Dip-dyed hanji petal gradient: warm luminous cream-gold base -> rose-pink tips.
      const baseWarm = Math.pow(1 - v, 1.8)
      const tipTint = Math.pow(v, 1.45) * tipDeepen
      const edgeTint = Math.pow(Math.abs(u), 2.0) * 0.10
      const ribShade = (1 - Math.abs(Math.sin(u * Math.PI * 2.5))) * 0.045 * Math.sin(Math.PI * v)
      const r = THREE.MathUtils.clamp(1.0 + baseWarm * 0.08 - edgeTint * 0.4 - ribShade, 0.72, 1.1)
      const g = THREE.MathUtils.clamp(1.0 + baseWarm * 0.04 - tipTint * 0.34 - edgeTint * 0.9 - ribShade, 0.48, 1.08)
      const b = THREE.MathUtils.clamp(0.98 - baseWarm * 0.14 - tipTint * 0.24 - edgeTint * 0.7 - ribShade, 0.50, 1.05)
      colors.push(r, g, b)
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu
      indices.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Layered hanji lotus paper lantern: three blooming tiers of crinkled petals around a glowing core. */
function buildLantern(
  outerPetalGeo: THREE.BufferGeometry,
  innerPetalGeo: THREE.BufferGeometry,
  coreGeo: THREE.BufferGeometry,
  baseCupGeo: THREE.BufferGeometry,
  ribRingGeo: THREE.BufferGeometry,
  emissiveMap: THREE.DataTexture,
  color: number,
  lightIntensity: number,
  night: boolean,
): Lantern {
  const group = new THREE.Group()
  const shellMat = createRitualMaterial({
    color,
    emissive: 0xff9a96,
    emissiveMap,
    emissiveIntensity: night ? SHELL_GLOW_NIGHT : SHELL_GLOW,
    roughness: 0.95,
    vertexColors: true,
    side: THREE.DoubleSide,
  }, {
    kind: 'paper',
    strength: 0.42,
    fiber: 'paper',
    paper: {
      layout: 'sheet',
      aspect: 0.62,
      grainScale: 4.2,
      grain: 0.88,
      fibers: 0.22,
      edge: 0.42,
      highlightGuard: 0.62,
    },
  })
  const tipMat = createRitualMaterial({
    color: 0xffeee0,
    emissive: 0xffbd8a,
    emissiveMap,
    emissiveIntensity: night ? SHELL_GLOW_NIGHT * 0.82 : SHELL_GLOW * 0.72,
    roughness: 0.95,
    vertexColors: true,
    side: THREE.DoubleSide,
  }, {
    kind: 'paper',
    strength: 0.36,
    fiber: 'paper',
    paper: {
      layout: 'sheet',
      aspect: 0.58,
      grainScale: 4.4,
      grain: 0.80,
      fibers: 0.16,
      edge: 0.38,
      highlightGuard: 0.64,
    },
  })

  // Three overlapping blooming lotus tiers: outer flared ring (8), mid cupped ring (8), inner crown (6).
  const tiers = [
    { count: 8, radius: 0.095, y: 0.025, tilt: 0.92, offset: 0, geo: outerPetalGeo, mat: shellMat },
    { count: 8, radius: 0.082, y: 0.045, tilt: 0.54, offset: Math.PI / 8, geo: outerPetalGeo, mat: shellMat },
    { count: 6, radius: 0.064, y: 0.068, tilt: 0.24, offset: Math.PI / 6, geo: innerPetalGeo, mat: tipMat },
  ] as const
  for (const tier of tiers) {
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + tier.offset
      const petal = new THREE.Mesh(tier.geo, tier.mat)
      petal.position.set(Math.cos(a) * tier.radius, tier.y, Math.sin(a) * tier.radius)
      petal.rotation.set(0, -a + Math.PI / 2, 0)
      // Positive rotateX tilts the upright petal (+Y) outward toward +Z (blooming lotus cup).
      petal.rotateX(tier.tilt + .034 * Math.cos(i * 2.4 + tier.offset))
      petal.userData.toonSurface = { shading: 'smooth' }
      group.add(petal)
    }
  }

  // Opaque matte lotus calyx base cup & inner ring frame (tucked inside outer petal roots; avoids PointLight blowout).
  const baseCupMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.84),
    emissive: 0xcc6b70,
    emissiveIntensity: night ? 0.42 : 0.16,
    roughness: 0.96,
  })
  const baseCup = new THREE.Mesh(baseCupGeo, baseCupMat)
  baseCup.position.y = 0.018
  baseCup.userData.toonSurface = { shading: 'smooth' }
  group.add(baseCup)

  const ribMat = new THREE.MeshStandardMaterial({ color: 0x966e52, roughness: 0.9 })
  const ribRing = new THREE.Mesh(ribRingGeo, ribMat)
  ribRing.rotation.x = Math.PI / 2
  ribRing.position.y = 0.062
  group.add(ribRing)

  // HDR-tuned warm amber candle heart driving Night Mipmap Bloom + AgX outward through hanji petals.
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d8,
    emissive: 0xffc066,
    emissiveIntensity: night ? 1.88 : 1.12,
    roughness: 0.35,
  })
  const core = new THREE.Mesh(coreGeo, coreMat)
  core.position.y = 0.13
  core.userData.toonSurface = { outline: false }
  group.add(core)
  const light = new THREE.PointLight(0xffb66c, lightIntensity, 4.0, 1.85)
  light.position.y = 0.16
  group.add(light)
  const halo = night ? createLampHalo(0xffb268, 1.24) : null
  if (halo) {
    halo.sprite.position.y = 0.14
    group.add(halo.sprite)
  }
  finishCraft(group,
    [shellMat, `
      float tip=smoothstep(.04,.95,U.y);
      col*=mix(vec3(1.14,1.03,.89),vec3(1.25,.73,.89),tip);
      col+=vec3(.31,.102,.086)*tip+vec3(.12,.066,.022);
      col+=.051*(wash(U*vec2(32.,81.))-.5);
    `],
    [tipMat, `col+=vec3(.19,.12,.049)*(.5+U.y);`],
    [baseCupMat, satin(0x9a2936, 0xee764a, .13, .5)],
    [ribMat, satin(0xa64d28, 0xebac68, .13, .43)],
  )

  return { group, light, shellMat, tipMat, coreMat, halo }
}

export function createYeondeunghoe(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'ready'
  let disposed = false
  let started = false
  let restoring = true
  let riseT = 0

  const handles: GestureHandle[] = []
  let pushHandle: GestureHandle | null = null
  let resizeObserver: ResizeObserver | null = null
  let objectPointer: ReturnType<typeof createObjectPointer> | null = null
  const fx = createSceneFeedback(ctx)

  const ui = createStepOverlay(
    overlay,
    { title: COPY.title, stepsAria: COPY.stepsAria, action: COPY.pushTap },
    assertSafeCopy,
  )
  const { hitLayer, hintEl, actionBtn } = ui

  const setHint = (text: string) => setSafeText(hintEl, text, assertSafeCopy)

  const ending = createQuietEnding(ctx, { ui: ui, isActive: () => started && !disposed && canAct(),
    duration: 3, motion: 'bob', targets: () => [main.group], cancelInput: () => { objectPointer?.cancel() }, complete: () => completeScene(),
  })
  const syncOverlayForStep = () => {
    ui.renderDots(
      step === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(step),
      STEP_ORDER.length,
    )
    actionBtn.hidden = step === 'rise' || step === 'done'
    hitLayer.style.pointerEvents = step === 'ready' || step === 'rest' ? 'auto' : 'none'
    if (step === 'ready') {
      setHint(COPY.hintReady)
      setSafeText(actionBtn, COPY.pushTap, assertSafeCopy)
    } else if (step === 'rise') setHint(COPY.hintRise)
    else if (step === 'rest') {
      setHint(COPY.hintRest)
      setSafeText(actionBtn, COPY.restTap, assertSafeCopy)
    } else setHint(COPY.done)
    ending.sync(step === 'rest')
  }

  // Transparent over the host's stage; lotus-pink accents on the lanterns.
  // The App shows this scene on its night stage, where it takes the moonlit
  // rig and the lanterns' own glow, lights and halos carry the warmth: lit
  // lamps on a dark sky, not pale paper cut-outs.
  const night = ctx.stage === 'night'
  const glowScale = night ? 1.5 : 1
  const { renderer, scene } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
  const cameraHome = new THREE.Vector3(0, 1.5, 4.6)
  camera.position.copy(cameraHome)
  const cameraLookAt = new THREE.Vector3(0, 1.2, 0)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'yeondeunghoe', label: COPY.title,
  })
  styleRenderer.setStyle(CEL_STYLE)

  // By day, a dusk rig: amber key from the upper left, rose-lilac rim behind
  // the lanterns.
  addStageLights(scene, ctx.stage, {
    sky: 0xfff0e4,
    ground: 0xdfc2b2,
    key: 0xffd5a6,
    rim: 0xf7ceea,
    keyIntensity: 1.18,
    keyPosition: [-2, 4, 3],
  })

  const world = new THREE.Group()
  scene.add(world)

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xdcb994, roughness: 0.94, vertexColors: true })
  const plinthBaseY = Math.min(getEnvironmentSurfaceY('yeondeunghoe'), -0.04)
  /** Subtle deterministic matte tonal shading on the turned display pedestal without asserting an unverified substrate. */
  const applyPedestalTone = (geom: THREE.BufferGeometry, minY: number, maxY: number) => {
    const pos = geom.getAttribute('position')
    const colors = new Float32Array(pos.count * 3)
    const span = Math.max(1e-4, maxY - minY)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const t = THREE.MathUtils.clamp((y - minY) / span, 0, 1)
      const angle = Math.atan2(z, x)
      const band = Math.sin(t * Math.PI * 5) * 0.018 + Math.cos(angle * 3 + t * 4) * 0.010
      const shade = THREE.MathUtils.clamp(0.94 + t * 0.065 + band, 0.87, 1.04)
      colors[i * 3] = shade
      colors[i * 3 + 1] = shade * (0.992 + t * 0.008)
      colors[i * 3 + 2] = shade * (0.982 + t * 0.018)
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return geom
  }
  const plinthProfile = [
    new THREE.Vector2(0, plinthBaseY),
    new THREE.Vector2(0.505, plinthBaseY),
    new THREE.Vector2(0.525, plinthBaseY + 0.016),
    new THREE.Vector2(0.520, plinthBaseY + 0.048),
    new THREE.Vector2(0.482, plinthBaseY + 0.072),
    new THREE.Vector2(0.422, plinthBaseY + 0.135),
    new THREE.Vector2(0.415, plinthBaseY + 0.215),
    new THREE.Vector2(0.445, 0.258),
    new THREE.Vector2(0.442, 0.288),
    new THREE.Vector2(0.422, 0.304),
    new THREE.Vector2(0.398, 0.308),
    new THREE.Vector2(0, 0.308),
  ]
  const plinth = new THREE.Mesh(applyPedestalTone(new THREE.LatheGeometry(plinthProfile, 48), plinthBaseY, 0.308), plinthMat)
  plinth.name = 'lantern-pedestal'
  world.add(plinth)
  addContactShadow(world, {
    name: 'yeondeunghoe-pedestal-contact-ao',
    width: 1.24,
    depth: 1.24,
    y: plinthBaseY + 0.0018,
    shape: 'ellipse',
    opacity: 0.28,
  })
  // Turned lotus-cradle stem and recessed resting dish supporting the lantern base before it rises.
  const cradleProfile = [
    new THREE.Vector2(0, 0.304),
    new THREE.Vector2(0.132, 0.304),
    new THREE.Vector2(0.118, 0.320),
    new THREE.Vector2(0.076, 0.342),
    new THREE.Vector2(0.054, 0.376),
    new THREE.Vector2(0.068, 0.410),
    new THREE.Vector2(0.118, 0.432),
    new THREE.Vector2(0.125, 0.444),
    new THREE.Vector2(0.112, 0.448),
    new THREE.Vector2(0.095, 0.434),
    new THREE.Vector2(0.056, 0.422),
    new THREE.Vector2(0, 0.420),
  ]
  const cradle = new THREE.Mesh(applyPedestalTone(new THREE.LatheGeometry(cradleProfile, 48), 0.304, 0.448), plinthMat)
  cradle.name = 'lantern-cradle'
  world.add(cradle)
  finishCraft(world,
    [plinthMat, satin(0x9a513d, 0xf1af79, .125, .51) + `
      col*=mix(vec3(.88,.75,.75),vec3(1.08,1.02,.96),smoothstep(.03,.34,P.y));
      col+=vec3(.22,.109,.054)*smoothstep(.27,.44,P.y);
      col+=.066*(wash(P.xy*47.)-.5);
    `],
  )
  const cradleShadow = addContactShadow(world, {
    name: 'yeondeunghoe-cradle-contact-ao',
    width: 0.22,
    depth: 0.22,
    y: 0.422,
    shape: 'ellipse',
    opacity: 0.20,
  })

  const petalEmissiveMap = createHanjiEmissiveMap(128)
  const outerPetalGeo = createLotusPetalGeometry(0.165, 0.255, 0.041, 0.043, 0.95)
  const innerPetalGeo = createLotusPetalGeometry(0.135, 0.215, 0.033, 0.015, 0.55)
  const coreGeo = new THREE.SphereGeometry(0.068, 20, 16)
  const baseCupGeo = new THREE.CylinderGeometry(0.088, 0.056, 0.028, 32)
  const ribRingGeo = new THREE.TorusGeometry(0.098, 0.0055, 12, 36)

  const main = buildLantern(
    outerPetalGeo, innerPetalGeo, coreGeo, baseCupGeo, ribRingGeo,
    petalEmissiveMap, 0xffb2c4, 0.6 * glowScale, night,
  )
  main.group.position.set(0, LOW_Y, 0)
  world.add(main.group)

  // Distant companion lanterns already drifting high.
  const companions: Lantern[] = []
  const companionSpots = [
    [-1.6, 2.6, -1.8],
    [1.4, 2.9, -2.2],
    [-0.7, 3.2, -3.0],
    [2.2, 2.2, -1.2],
  ]
  companionSpots.forEach(([x, y, z], i) => {
    const l = buildLantern(
      outerPetalGeo, innerPetalGeo, coreGeo, baseCupGeo, ribRingGeo,
      petalEmissiveMap, i % 2 ? 0xffd2a4 : 0xf8b9d2, night ? 0.54 : 0.25, night,
    )
    l.group.position.set(x, y, z)
    l.group.scale.setScalar(0.75)
    world.add(l.group)
    companions.push(l)
  })

  // Big invisible hit sphere for easy mobile taps.
  const tapZone = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 12, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  tapZone.position.set(0, LOW_Y + 0.1, 0)
  world.add(tapZone)

  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()

  const resize = () => {
    const parent = canvas.parentElement
    const w = canvas.clientWidth || parent?.clientWidth || 1
    const h = canvas.clientHeight || parent?.clientHeight || 1
    renderer.setSize(w, h, false)
    styleRenderer.resize(w, h)
    camera.aspect = w / Math.max(h, 1)
    const portraitBoost = camera.aspect < 0.8 ? (0.8 - camera.aspect) * 3 : 0
    cameraHome.z = 4.6 + portraitBoost
    camera.updateProjectionMatrix()
  }

  const lanternHitTest = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect()
    pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1
    pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1
    raycaster.setFromCamera(pointerNdc, camera)
    return raycaster.intersectObject(tapZone, false).length > 0
  }

  const canAct = () => restoring || !ctx.isActive || ctx.isActive()
  const canCue = () => started && !disposed && !restoring && canAct()
  const removeCues = [
    addInteractionCue(tapZone, {
      kind: 'tap', label: '点按轻推莲灯',
      enabled: () => canCue() && step === 'ready',
    }),
    addInteractionCue(tapZone, {
      kind: 'tap', label: '点按莲灯结束静看',
      enabled: () => canCue() && step === 'rest',
    }),
  ]

  const completeScene = (fromWriting = false) => {
    if (!restoring && !ending.completing && !fromWriting) return
    if (!canAct() || step === 'done') return
    step = 'done'
    pushHandle?.setEnabled(false)
    if (!restoring) {
      fx.sound('chime', { duration: 0.85, strength: 0.42 })
      ctx.onProgress?.(3)
      if (disposed || !(canAct())) return
    }
    syncOverlayForStep()
    if (!restoring) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }

  const goRest = () => {
    if (!canAct() || step !== 'rise') return
    step = 'rest'
    riseT = 1
    if (!restoring) {
      fx.sound('chime', { duration: 0.72, strength: 0.34 })
      ctx.onProgress?.(2)
    }
    syncOverlayForStep()
  }

  const goRise = () => {
    if (!canAct() || step !== 'ready') return
    step = 'rise'
    riseT = 0
    pushHandle?.setEnabled(false)
    if (!restoring) {
      // Soft warm lantern tone + delicate hanji paper rustle as the lantern rises.
      const reduced = ctx.isReducedMotion?.() ?? false
      fx.impact({
        freqs: [523.25, 784, 1046.5],
        duration: reduced ? 0.5 : 1.4,
        gain: reduced ? 0.05 : 0.08,
        cue: 'paper',
        cueStrength: 0.48,
      })
      ctx.onProgress?.(1)
    }
    syncOverlayForStep()
    // Reduced motion: no float animation, snap straight to the resting height.
    if (!restoring && (ctx.isReducedMotion?.() ?? false)) goRest()
  }

  const onActionTap = () => {
    if (disposed || objectPointer?.isBusy()) return
    fx.prepare()
    if (step === 'ready') goRise()
    else if (step === 'rest') completeScene()
  }

  let downX = 0
  let downY = 0
  let tapMoved = false
  let gestureOwned = false
  const onHitDown = (x: number, y: number) => {
    gestureOwned = true
    tapMoved = false
    pushHandle?.setEnabled(step === 'ready')
    if (step === 'ready' || step === 'rest') fx.prepare()
    downX = x
    downY = y
  }
  const onHitUp = (x: number, y: number) => {
    gestureOwned = false
    if (step !== 'ready' && step !== 'rest') return
    const moved = Math.hypot(x - downX, y - downY)
    if (tapMoved || moved >= 12 || !lanternHitTest(x, y)) return
    if (step === 'ready') goRise()
    else completeScene()
  }
  const onHitCancel = () => {
    gestureOwned = false
    pushHandle?.setEnabled(false)
  }

  const wireGestures = () => {
    // Upward push: a vertical drag of ~40px that starts on the lantern;
    // elsewhere on the stage a swipe scrolls the page.
    objectPointer = createObjectPointer(hitLayer, {
      isActive: canCue,
      canStart: (x, y) => (step === 'ready' || step === 'rest') && lanternHitTest(x, y),
      onStart: onHitDown,
      onMove: interactionB ? (x,y) => {
        tapMoved ||= Math.hypot(x-downX,y-downY) >= 12
        if (step === 'ready' && downY-y >= 40 && Math.abs(x-downX) <= 24) goRise()
      } : undefined,
      onRelease: onHitUp,
      onCancel: onHitCancel,
    })
    if (!interactionB) pushHandle = gestures.createTilt({
      startsOn: (x, y) => gestureOwned && lanternHitTest(x, y),
      pourAngleDeg: 40,
      holdMs: 0,
      onPour: () => {
        if (!canAct() || step !== 'ready') return
        goRise()
      },
    })
    if (pushHandle) {
      pushHandle.mount(hitLayer, {})
      pushHandle.setEnabled(false)
      handles.push(pushHandle)
    }

    actionBtn.addEventListener('click', onActionTap)
  }

  syncOverlayForStep()

  const setLanternY = (y: number) => {
    main.group.position.y = y
    tapZone.position.y = y + 0.1
  }

  return {
    start() {
      if (disposed || started) return
      started = true
      resize()
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          if (!disposed) resize()
        })
        resizeObserver.observe(canvas)
      }
      wireGestures()
      if ((ctx.initialProgress ?? 0) >= 1) goRise()
      if ((ctx.initialProgress ?? 0) >= 2) goRest()
      if ((ctx.initialProgress ?? 0) >= 3) completeScene()
      restoring = false
      syncOverlayForStep()
    },
    update(dt: number) {
      if (disposed || !started) return
      if (!canAct()) objectPointer?.cancel()
      fx.update()
      pushHandle?.setEnabled(canAct() && gestureOwned && step === 'ready')
      for (const h of handles) h.update(dt)
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001
      const visualDt = reduced ? 0 : dt

      if (step === 'rise') {
        riseT = reduced ? 1 : Math.min(1, riseT + dt / RISE_SECONDS)
        if (riseT >= 1) goRest()
      }
      const eased = riseT * riseT * (3 - 2 * riseT)
      const baseY = step === 'ready' ? LOW_Y : THREE.MathUtils.lerp(LOW_Y, HIGH_Y, eased)
      setLanternY(baseY + Math.sin(t * 1.2) * (step === 'ready' ? 0.02 : 0.05))
      ;(cradleShadow.material as THREE.MeshBasicMaterial).opacity = 0.20 * (1 - eased)
      main.group.rotation.y += visualDt * 0.25
      main.group.position.x = step === 'ready' ? 0 : Math.sin(t * 0.6) * 0.08 * eased

      // Warm bloom grows as the lantern rises; calibrated for AgX + Night Mipmap Bloom without washing out petal veins.
      const glowBase = step === 'ready' ? 0.65 : 0.65 + eased * 1.35
      const pulse = step === 'rest' || step === 'done' ? Math.sin(t * 2.2) * 0.28 : 0
      const breath = reduced ? 0 : Math.sin(t * 3.1) * 0.06
      main.light.intensity = (glowBase + pulse) * glowScale
      main.coreMat.emissiveIntensity = (night ? 1.88 : 1.12) + eased * (night ? 0.55 : 0.24) + pulse * 0.22 + breath
      const shellEmissive = (night ? SHELL_GLOW_NIGHT : SHELL_GLOW) + eased * 0.20 + pulse * 0.08
      main.shellMat.emissiveIntensity = shellEmissive
      main.tipMat.emissiveIntensity = shellEmissive * 0.84
      if (main.halo) main.halo.material.opacity = 0.18 + eased * 0.40 + pulse * 0.08

      companions.forEach((l, i) => {
        const cPulse = reduced ? 0 : Math.sin(t * 1.3 + i * 1.7)
        l.coreMat.emissiveIntensity = (night ? 1.65 : 1.05) + cPulse * 0.10
        if (l.halo) l.halo.material.opacity = 0.26 + cPulse * 0.04
        const [x, y, z] = companionSpots[i]!
        l.group.position.set(x + Math.sin(t * 0.3 + i) * 0.1, y + Math.sin(t * 0.8 + i * 2) * 0.08, z)
        l.group.rotation.y += visualDt * 0.15
      })

      // Camera tilts up to follow the lantern.
      const lookY = THREE.MathUtils.lerp(1.0, 1.9, eased)
      cameraLookAt.y = lookY
      camera.position.set(
        cameraHome.x + Math.sin(t * 0.12) * 0.1,
        cameraHome.y + eased * 0.3,
        cameraHome.z,
      )
      camera.lookAt(cameraLookAt)

      ending.update(dt)
      if (disposed || !(canAct())) return
      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose()
      disposed = true
      resizeObserver?.disconnect()
      resizeObserver = null
      objectPointer?.dispose()
      actionBtn.removeEventListener('click', onActionTap)
      for (const h of handles) h.dispose()
      handles.length = 0
      fx.dispose()
      for (const removeCue of removeCues) removeCue()
      styleRenderer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      for (const l of [main, ...companions]) l.halo?.dispose()
      petalEmissiveMap.dispose()
      disposeTree(world)
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

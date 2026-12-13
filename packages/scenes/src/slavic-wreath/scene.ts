import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, satin } from '../craft-material-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createObjectPointer } from '../object-pointer'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import { createStylizedWater } from '@wbr/scene-runtime/stylized-water'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createQuietEnding } from '../quiet-ending'
import {
  addCelLights,
  CEL_STYLE,
  claimObjectTouches,
  createPointerRay,
  createSceneFeedback,
  createStepOverlay,
  createWarmStage,
  disposeTree,
  observeCanvasResize,
  portraitBoost,
  setSafeText,
  sizeStage,
} from '../procedural-kit'
import {
  createCalyxCupGeometry,
  createCornflowerFloretGeometry,
  createDaisyCenterGeometry,
  createDaisyPetalGeometry,
  createGrassyStrandGeometry,
  createPoppyPetalGeometry,
  createPoppyPodGeometry,
  createWreathBotanicalMaterial,
  createWreathLeafGeometry,
} from './botanical-craft'

type Step = 'weave' | 'place' | 'drift' | 'done'

const STEP_ORDER: Step[] = ['weave', 'place', 'drift']

const COPY = {
  title: '火边花环',
  hintWeave: '看一段乌克兰 Kupala 仲夏习俗。点按花环，把草茎与野花编成一圈。',
  hintWeaving: '草茎一圈圈交叠…',
  hintPlace: '握住花环，挪到水面的提示范围，便会轻轻落下；也可用辅助按钮。',
  hintDrift: '把此刻的心意留在心里，目送仲夏花环漂远，再点「目送远去」结束。',
  weaveTap: '编一圈',
  placeTap: '放上水面',
  driftTap: '目送远去',
  done: '仲夏花环在水面缓缓漂远。',
  wishLabel: '留一句仲夏感想',
  wishPlaceholder: '记下此刻的仲夏景象…',
  stepsAria: '步骤',
  cueWeave: '点按编花环',
  cueCarry: '把花环挪到水面',
  cueWater: '放到水面',
} as const

const WEAVE_SECONDS = 2.4
/** Share of the stems already twisted before weaving: something to tap. */
const LOOSE_STEMS = 0.3
const WREATH_R = 0.3
const HOLD_POS = new THREE.Vector3(0, 0.95, 1.1)
const WATER_POS = new THREE.Vector3(0, 0, 0.35)
const RIVER_W = 5.4
const RIVER_L = 28
const RIVER_Z = -10

/** Strand that winds around the wreath ring `turns` times: reads as woven stems. */
class WovenStrand extends THREE.Curve<THREE.Vector3> {
  private phase: number
  private turns: number
  private wrap: number
  constructor(phase: number, turns: number, wrap: number) {
    super()
    this.phase = phase
    this.turns = turns
    this.wrap = wrap
  }
  getPoint(u: number, target = new THREE.Vector3()) {
    const a = u * Math.PI * 2
    const w = a * this.turns + this.phase + .42 * Math.sin(a * 3)
    const twist = this.wrap * (1 + .13 * Math.sin(5 * a + .7))
    const r = WREATH_R + Math.cos(w) * twist
    return target.set(Math.cos(a) * r, Math.sin(w) * twist + .008 * Math.sin(a * 4), Math.sin(a) * r)
  }
}

export function createSlavicWreath(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'weave'
  let disposed = false
  let started = false
  let restoring = true
  let weaving = false
  let weaveT = 0
  let placeT = 0
  let drift = 0
  let ripple = 0
  let grabbed = false
  let entryRippled = false
  let wakeTimer = 0

  const handles: GestureHandle[] = []
  let dragHandle: GestureHandle | null = null
  let ending: ReturnType<typeof createQuietEnding> | null = null
  let stopResize = () => {}
  let stopClaim = () => {}
  const fx = createSceneFeedback(ctx)

  const ui = createStepOverlay(
    overlay,
    { title: COPY.title, stepsAria: COPY.stepsAria, action: COPY.weaveTap },
    assertSafeCopy,
  )
  const { hitLayer, hintEl, actionBtn } = ui

  const setHint = (text: string) => setSafeText(hintEl, text, assertSafeCopy)

  const syncOverlayForStep = () => {
    ui.renderDots(
      step === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(step),
      STEP_ORDER.length,
    )
    actionBtn.hidden = weaving || step === 'done'
    hitLayer.style.pointerEvents =
      (step === 'weave' && !weaving) || step === 'place' ? 'auto' : 'none'
    if (step === 'weave') {
      setHint(weaving ? COPY.hintWeaving : COPY.hintWeave)
      setSafeText(actionBtn, COPY.weaveTap, assertSafeCopy)
    } else if (step === 'place') {
      setHint(COPY.hintPlace)
      setSafeText(actionBtn, COPY.placeTap, assertSafeCopy)
    } else if (step === 'drift') {
      setHint(COPY.hintDrift)
      setSafeText(actionBtn, COPY.driftTap, assertSafeCopy)
    } else setHint(COPY.done)
    ending?.sync(started && !restoring && step === 'drift')
  }

  // Transparent over the island stage: midsummer dusk — amber key from the far
  // bonfire side, lilac rim, soft sky bounce.
  const { renderer, scene } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100)
  const cameraHome = new THREE.Vector3(0, 1.55, 3.1)
  camera.position.copy(cameraHome)
  const cameraLookAt = new THREE.Vector3(0, 0.45, -0.4)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'slavic-wreath', label: COPY.title,
  })
  styleRenderer.setStyle(CEL_STYLE)

  addCelLights(scene, {
    sky: 0xfff0e0,
    ground: 0xcdb8a0,
    key: 0xffcf98,
    rim: 0xe0d0ff,
    keyIntensity: 1.2,
    keyPosition: [-2.5, 3.5, -2],
  })

  const world = new THREE.Group()
  scene.add(world)

  // Subdivided river mesh: GPU vertex waves + dispersive ripples run without mutating CPU buffers.
  const waterGeo = new THREE.PlaneGeometry(RIVER_W, RIVER_L, 28, 56)
  waterGeo.rotateX(-Math.PI / 2)
  waterGeo.translate(0, 0, RIVER_Z)
  const waterEffect = createStylizedWater({
    geometry: waterGeo,
    normal: 'y',
    depth: 0.24,
    color: 0x76c9c4,
    shallowColor: 0xa7e2d6,
    deepColor: 0x38727c,
    bedColor: 0xb3c298,
    foamColor: 0xffe8c6,
    opacity: 0.48,
    waveScale: 1.15,
    waveAmplitude: 0.016,
    causticScale: 3.3,
    flowDirection: [0.06, -0.998],
    flowSpeed: 0.44,
    rippleSpeed: 0.92,
    rippleWavelength: 0.26,
  })
  const water = waterEffect.surface
  world.add(water)

  // Reeds along both banks.
  const reedMat = createWreathBotanicalMaterial('reed')
  const reedGeo = new THREE.ConeGeometry(0.018, 0.7, 10)
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1
    const z = 1.6 - Math.floor(i / 2) * 1.1
    for (let j = 0; j < 3; j++) {
      const reed = new THREE.Mesh(reedGeo, reedMat)
      const h = 0.7 + ((i * 7 + j * 3) % 5) * 0.08
      reed.scale.y = h / 0.7
      reed.position.set(side * (2.52 + j * 0.07), (0.35 * h) / 0.7 - 0.02, z + j * 0.09)
      reed.rotation.z = side * (0.08 + j * 0.05)
      world.add(reed)
    }
  }

  // Distant bonfire on the far left bank: mood light only, no play mechanic.
  const fire = new THREE.Group()
  fire.position.set(-3.22, 0.012, -7.5)
  world.add(fire)
  const mound = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xaab776, roughness: 0.95 }),
  )
  mound.scale.y = 0.32
  fire.add(mound)
  const logMat = new THREE.MeshStandardMaterial({ color: 0x865d45, roughness: 0.95 })
 applyCraftSurface(logMat, { kind: 'wood', strength: .35, axis: 'y' })

  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 16), logMat)
    const a = (i / 4) * Math.PI * 2
    log.position.set(Math.cos(a) * 0.1, 0.4, Math.sin(a) * 0.1)
    log.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6)
    fire.add(log)
  }
  const flameMats = [0xffba58, 0xffdb7e].map(
    (color) =>
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 1 }),
  )
  const flames: THREE.Mesh[] = []
  ;[
    [0, 0.34, 0.62],
    [0.08, 0.2, 0.42],
    [-0.08, 0.2, 0.46],
  ].forEach(([x, r, h], i) => {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, h, 16), flameMats[i ? 1 : 0])
    flame.position.set(x, 0.3 + h / 2, 0)
    flame.userData.toonSurface = { outline: false }
    fire.add(flame)
    flames.push(flame)
  })
  const fireLight = new THREE.PointLight(0xffa45e, 3, 14, 1.6)
  fireLight.position.set(0, 0.9, 0.3)
  fire.add(fireLight)

  // The wreath: three woven grassy stem strands, midrib-folded leaves and cupped wildflowers.
  const wreath = new THREE.Group()
  wreath.name = 'slavic-wreath'
  wreath.position.copy(HOLD_POS)
  wreath.rotation.x = 0.45
  world.add(wreath)
  const strands: THREE.Mesh[] = []
  ;[0x7aad55, 0x92bf68, 0x6a9a4b].forEach((color, i) => {
    const strand = new THREE.Mesh(
      createGrassyStrandGeometry(new WovenStrand((i / 3) * Math.PI * 2, 9, 0.028), 180, 0.016, 12),
      createWreathBotanicalMaterial('stem', color),
    )
    strand.name = `wreath-stem-${i}`
    wreath.add(strand)
    const dye = [0x1aaf75, 0xd2ed50, 0x91bf39][i]
    finishCraft(strand, [strand.material, satin(0x397c3b, dye, .185, .64) + `col+=.079*keyLight;`])
    strands.push(strand)
  })
  const setWeave = (k: number) => {
    for (const s of strands) {
      const total = s.geometry.index!.count
      s.geometry.setDrawRange(0, Math.floor((total * k) / 3) * 3)
    }
  }

  const leafMats = [
    createWreathBotanicalMaterial('leaf', 0x84bc5d),
    createWreathBotanicalMaterial('leaf', 0x6fa850),
  ]
  const leafGeo = createWreathLeafGeometry()
  const blooms: { obj: THREE.Object3D; at: number }[] = []
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.1
    const leaf = new THREE.Mesh(leafGeo, leafMats[i % 2])
    leaf.name = `wreath-leaf-${i}`
    const r = WREATH_R + (i % 2 ? 0.04 : -0.035)
    leaf.position.set(Math.cos(a) * r, 0.022, Math.sin(a) * r)
    leaf.rotation.set(-Math.PI / 2 + (i % 3) * 0.24 - 0.08, 0, -a + Math.PI / 2 + (i % 2 ? 0.14 : -0.14))
    wreath.add(leaf)
    blooms.push({ obj: leaf, at: 0.35 + (i / 18) * 0.3 })
  }

  const daisyPetalGeo = createDaisyPetalGeometry()
  const daisyCenterGeo = createDaisyCenterGeometry()
  const daisyCalyxGeo = createCalyxCupGeometry(0.018, 0.008, 0.011)
  const poppyOuterGeo = createPoppyPetalGeometry(0.056, 0.068, 0.015, 0.028)
  const poppyInnerGeo = createPoppyPetalGeometry(0.050, 0.060, 0.017, 0.035)
  const poppyPodGeo = createPoppyPodGeometry()
  const poppyAntherGeo = new THREE.SphereGeometry(0.0036, 12, 8)
  const cornOuterGeo = createCornflowerFloretGeometry(0.040, 0.0175)
  const cornInnerGeo = createCornflowerFloretGeometry(0.028, 0.013)
  const cornCalyxGeo = createCalyxCupGeometry(0.016, 0.007, 0.018)

  const petalWhite = createWreathBotanicalMaterial('daisy-petal')
  const centerYellow = createWreathBotanicalMaterial('daisy-center')
  const poppyRed = createWreathBotanicalMaterial('poppy-petal')
  const poppyPodMat = createWreathBotanicalMaterial('poppy-pod')
  const poppyStamenMat = new THREE.MeshStandardMaterial({ color: 0x5e4650, roughness: 0.85, side: THREE.FrontSide })
  const cornflowerBlue = createWreathBotanicalMaterial('cornflower-petal')
  const calyxMat = createWreathBotanicalMaterial('calyx')

  const daisy = () => {
    const g = new THREE.Group()
    g.name = 'wreath-daisy'
    const calyx = new THREE.Mesh(daisyCalyxGeo, calyxMat)
    calyx.position.y = -0.008
    g.add(calyx)
    const count = 11
    for (let p = 0; p < count; p++) {
      const petal = new THREE.Mesh(daisyPetalGeo, petalWhite)
      const angle = (p / count) * Math.PI * 2 + (p % 2) * 0.04
      petal.position.y = 0.002 + (p % 2) * 0.0022
      petal.rotation.set(-Math.PI / 2 + (p % 2 ? .076 : -.055), 0, angle)
      petal.scale.set(1 + .063 * Math.cos(2.4 * p), 1 + .093 * Math.sin(1.77 * p), 1)
      g.add(petal)
    }
    const center = new THREE.Mesh(daisyCenterGeo, centerYellow)
    center.position.y = 0.004
    g.add(center)
    return g
  }
  const poppy = () => {
    const g = new THREE.Group()
    g.name = 'wreath-poppy'
    const calyx = new THREE.Mesh(daisyCalyxGeo, calyxMat)
    calyx.position.y = -0.004
    g.add(calyx)
    for (let p = 0; p < 4; p++) {
      const inner = p % 2 === 1
      const petal = new THREE.Mesh(inner ? poppyInnerGeo : poppyOuterGeo, poppyRed)
      const a = (p / 4) * Math.PI * 2 + (inner ? 0.14 : -0.08)
      const r = inner ? 0.004 : 0.007
      petal.position.set(Math.sin(a) * r, inner ? 0.010 : 0.005, Math.cos(a) * r)
      petal.rotation.y = a
      petal.rotation.x = inner ? -.195 : .054
      petal.rotation.z = .069 * Math.sin(a + .62)
      g.add(petal)
    }
    const pod = new THREE.Mesh(poppyPodGeo, poppyPodMat)
    pod.position.y = 0.015
    g.add(pod)
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2
      const anther = new THREE.Mesh(poppyAntherGeo, poppyStamenMat)
      anther.position.set(Math.cos(a) * 0.0165, 0.016 + (s % 2) * 0.002, Math.sin(a) * 0.0165)
      anther.scale.set(0.85, 1.3, 0.85)
      anther.userData.toonSurface = { outline: false }
      g.add(anther)
    }
    return g
  }
  const cornflower = () => {
    const g = new THREE.Group()
    g.name = 'wreath-cornflower'
    const calyx = new THREE.Mesh(cornCalyxGeo, calyxMat)
    calyx.position.y = -0.003
    g.add(calyx)
    // Outer ring of 9 flared trumpet ray florets.
    for (let p = 0; p < 9; p++) {
      const floret = new THREE.Mesh(cornOuterGeo, cornflowerBlue)
      const a = (p / 9) * Math.PI * 2 + (p % 2) * 0.07
      floret.position.set(Math.sin(a) * 0.009, 0.015 + (p % 2) * 0.002, Math.cos(a) * 0.009)
      floret.rotation.y = a
      floret.rotation.x = -.51 + .084 * Math.sin(p * 2.4)
      floret.scale.setScalar(1 + .102 * Math.cos(1.68 * p))
      g.add(floret)
    }
    // Inner tufted crown of 6 upright florets.
    for (let p = 0; p < 6; p++) {
      const tuft = new THREE.Mesh(cornInnerGeo, cornflowerBlue)
      const a = (p / 6) * Math.PI * 2 + 0.35
      tuft.position.set(Math.sin(a) * 0.005, 0.019, Math.cos(a) * 0.005)
      tuft.rotation.y = a
      tuft.rotation.x = -1.08 - (p % 2) * 0.14
      g.add(tuft)
    }
    return g
  }
  const makers = [daisy, poppy, cornflower, daisy, cornflower, poppy, daisy, daisy, cornflower, poppy, daisy]
  makers.forEach((make, i) => {
    const flower = make()
    const a = (i / makers.length) * Math.PI * 2 + 0.25
    const r = WREATH_R + ((i * 5) % 3 - 1) * 0.02
    flower.position.set(Math.cos(a) * r, 0.032, Math.sin(a) * r)
    flower.rotation.y = i * 1.3
    // Soft outward meadow-wreath tilt so cupped blooms catch daylight naturally.
    flower.rotation.x = Math.sin(a) * 0.14
    flower.rotation.z = -Math.cos(a) * 0.14
    flower.scale.setScalar(0.9 + ((i * 3) % 4) * 0.12)
    flower.userData.size = flower.scale.x
    wreath.add(flower)
    blooms.push({ obj: flower, at: 0.6 + (i / makers.length) * 0.35 })
  })
  for (const b of blooms) if (b.obj.userData.size === undefined) b.obj.userData.size = 1

  // Expanding ripple rings when the wreath touches the water.
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xfff0d8, transparent: true, opacity: 0, depthWrite: false })
  const ripples = [0, 1, 2].map(() => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 12, 64), rippleMat)
    ring.rotation.x = Math.PI / 2
    ring.position.copy(WATER_POS).setY(0.03)
    ring.userData.toonSurface = { outline: false }
    world.add(ring)
    return ring
  })

  const wreathZone = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 12, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  world.add(wreathZone)

  finishCraft(wreath,
    [leafMats, satin(0x166640, 0x92d357, .115, .46)],
    [petalWhite, satin(0xf0b784, 0xfffbea, .12, .5)],
    [centerYellow, satin(0xe17c1b, 0xffda32, .11)],
    [poppyRed, satin(0xbd2038, 0xff6343, .105, .55)],
    [cornflowerBlue, satin(0x2047ac, 0x85c2fa, .12, .57)],
  )

  const pointer = createPointerRay(canvas, camera)
  /** Taps and drags that start on the wreath are the scene's; elsewhere the page scrolls. */
  const onWreath = (x: number, y: number) => pointer.hits(x, y, [wreathZone])
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -HOLD_POS.z)
  const hitPoint = new THREE.Vector3()
  const dragTarget = HOLD_POS.clone()
  const dragOffset = new THREE.Vector3(), placeFrom = HOLD_POS.clone()
  const moveHeldWreath = (x: number, y: number) => {
    if (!grabbed || !Number.isFinite(x) || !Number.isFinite(y)) return false
    if (!pointer.aim(x, y).ray.intersectPlane(dragPlane, hitPoint)) return false
    dragTarget.copy(hitPoint).add(dragOffset)
    world.worldToLocal(dragTarget)
    wreath.position.copy(dragTarget); wreathZone.position.copy(dragTarget)
    world.updateMatrixWorld(true)
    const rect = canvas.getBoundingClientRect(), actual = wreath.getWorldPosition(new THREE.Vector3()).project(camera)
    const target = world.localToWorld(WATER_POS.clone()).project(camera)
    return x >= rect.left && x <= rect.left + rect.width && y >= rect.top && y <= rect.top + rect.height
      && Math.hypot((actual.x - target.x) * rect.width / 2, (actual.y - target.y) * rect.height / 2) <= 22
  }

  const resize = () => {
    const aspect = sizeStage(canvas, renderer, styleRenderer, camera)
    cameraHome.z = 3.1 + portraitBoost(aspect, 3)
  }

  const canAct = () => restoring || !ctx.isActive || ctx.isActive()

  addInteractionCue(wreathZone, {
    kind: 'tap',
    label: COPY.cueWeave,
    enabled: () => started && !disposed && !restoring && canAct() &&
      step === 'weave' && !weaving,
  })
  addInteractionCue(wreathZone, {
    kind: 'drag',
    label: COPY.cueCarry,
    enabled: () => started && !disposed && !restoring && canAct() && step === 'place',
    destination: () => world.localToWorld(WATER_POS.clone()),
    targetLabel: COPY.cueWater,
  })

  const completeScene = () => {
    if (!canAct() || step === 'done') return
    if (!restoring && !ending?.completing) return
    step = 'done'
    dragHandle?.setEnabled(false)
    if (!restoring) {
      ctx.onProgress?.(3)
      if (disposed || !canAct()) return
    }
    syncOverlayForStep()
    if (!restoring && !disposed && canAct()) {
      overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    }
  }

  ending = createQuietEnding(ctx, {
    ui,
    isActive: () => started && !disposed && canAct() && !weaving,
    duration: 3,
    motion: 'glow',
    targets: () => [wreath],
    cancelInput: () => onHitCancel(),
    complete: () => completeScene(),
  })

  const goDrift = () => {
    if (!canAct() || step !== 'place') return
    placeFrom.copy(wreath.position)
    step = 'drift'
    grabbed = false
    dragHandle?.setEnabled(false)
    placeT = restoring || (ctx.isReducedMotion?.() ?? false) ? 1 : 0
    entryRippled = false
    wakeTimer = 0
    if (!restoring) {
      ripple = 1
      if (!(ctx.isReducedMotion?.() ?? false)) {
        waterEffect.triggerRipple(WATER_POS.x, WATER_POS.z, 1.32, 2.2)
      }
      // Soft water touch: low round tones with a slow fade.
      fx.impact({ freqs: [349.23, 523.25, 698.46], duration: 1.2, gain: 0.06 })
      ctx.onProgress?.(2)
    }
    syncOverlayForStep()
  }

  const goPlace = () => {
    if (!canAct() || step !== 'weave') return
    step = 'place'
    weaving = false
    weaveT = 1
    dragHandle?.setEnabled(true)
    if (!restoring) {
      fx.impact({ freqs: [784, 1174.66], duration: 0.4, gain: 0.04, type: 'triangle' })
      ctx.onProgress?.(1)
    }
    syncOverlayForStep()
  }

  const startWeave = () => {
    if (!canAct() || step !== 'weave' || weaving) return
    weaving = true
    weaveT = 0
    syncOverlayForStep()
    if (ctx.isReducedMotion?.() ?? false) goPlace()
  }

  const onActionTap = () => {
    if (disposed || interactionPointerId !== null || tapPointer?.isBusy()) return
    fx.prepare()
    if (step === 'weave') startWeave()
    else if (step === 'place') goDrift()
    else if (step === 'drift') completeScene()
  }

  let downX = 0
  let downY = 0
  let interactionPointerId: number | null = null
  let tapPointer: ReturnType<typeof createObjectPointer> | undefined
  let tapMoved = false
  const onHitDown = (e: PointerEvent) => {
    if (interactionB && step === 'weave') return
    if (!canAct() || interactionPointerId !== null || !onWreath(e.clientX, e.clientY)) return
    interactionPointerId = e.pointerId
    fx.prepare()
    downX = e.clientX
    downY = e.clientY
    if (step === 'place' && onWreath(e.clientX, e.clientY)) {
      grabbed = true
      const origin = wreath.getWorldPosition(new THREE.Vector3())
      dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), origin)
      if (pointer.aim(e.clientX, e.clientY).ray.intersectPlane(dragPlane, hitPoint)) dragOffset.copy(origin).sub(hitPoint)
    }
  }
  const onHitMove = (e: PointerEvent) => {
    if (!canAct() || e.pointerId !== interactionPointerId || step !== 'place' || !grabbed || e.buttons === 0) return
    if (moveHeldWreath(e.clientX, e.clientY)) goDrift()
  }
  const onHitUp = (e: PointerEvent) => {
    if (e.pointerId !== interactionPointerId) return
    interactionPointerId = null
    if (step !== 'weave') return
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY)
    if (moved < 12 && onWreath(e.clientX, e.clientY)) startWeave()
  }
  const onHitCancel = (e?: PointerEvent) => {
    if (e && e.pointerId !== interactionPointerId) return
    interactionPointerId = null; grabbed = false; dragTarget.copy(HOLD_POS)
    if (step === 'place') { wreath.position.copy(HOLD_POS); wreathZone.position.copy(HOLD_POS); world.updateMatrixWorld(true) }
  }
  const onInputBlur = () => onHitCancel()

  const wireGestures = () => {
    if (interactionB) tapPointer = createObjectPointer(hitLayer, {
      isActive: () => !disposed && canAct() && step === 'weave' && !weaving,
      canStart: onWreath,
      onStart(x,y) {
        downX = x
        downY = y
        tapMoved = false
        fx.prepare()
      },
      onMove(x,y) { tapMoved ||= Math.hypot(x-downX, y-downY) >= 12 },
      onRelease(x,y) { if (!tapMoved && onWreath(x,y)) startWeave() },
    })
    hitLayer.addEventListener('pointerdown', onHitDown)
    hitLayer.addEventListener('pointercancel', onHitCancel)
    hitLayer.addEventListener('lostpointercapture', onHitCancel)
    window.addEventListener('blur', onInputBlur)
    stopClaim = claimObjectTouches(hitLayer, onWreath)
    dragHandle = gestures.createDrag({
      startsOn: (x, y) => canAct() && onWreath(x, y),
      hitTest: moveHeldWreath,
      onDrop: (hit) => {
        if (step !== 'place') return
        if (hit) goDrift()
        else dragTarget.copy(HOLD_POS)
        grabbed = false
      },
    })
    dragHandle.mount(hitLayer, {})
    dragHandle.setEnabled(false)
    handles.push(dragHandle)
    hitLayer.addEventListener('pointermove', onHitMove)
    hitLayer.addEventListener('pointerup', onHitUp)
    actionBtn.addEventListener('click', onActionTap)
  }

  setWeave(LOOSE_STEMS)
  syncOverlayForStep()

  return {
    start() {
      if (disposed || started) return
      started = true
      resize()
      stopResize = observeCanvasResize(canvas, () => {
        if (!disposed) resize()
      })
      wireGestures()
      const initial = ctx.initialProgress ?? 0
      if (initial >= 1) goPlace()
      if (initial >= 2) goDrift()
      if (initial >= 3) {
        step = 'done'
        dragHandle?.setEnabled(false)
        placeT = 1
      }
      restoring = false
      syncOverlayForStep()
    },
    update(dt: number) {
      if (disposed || !started) return
      if (!canAct()) {
        tapPointer?.cancel()
        onHitCancel()
        dragHandle?.setEnabled(false)
        return
      }
      dragHandle?.setEnabled(step === 'place')
      for (const h of handles) h.update(dt)
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001
      waterEffect.update(dt, reduced || !canAct())

      // Weave: strands wind in, then leaves and flowers open one by one.
      if (weaving) {
        weaveT = Math.min(1, weaveT + dt / WEAVE_SECONDS)
        if (weaveT >= 1) goPlace()
      }
      setWeave(LOOSE_STEMS + (1 - LOOSE_STEMS) * Math.min(1, weaveT / 0.55))
      for (const b of blooms) {
        const k = THREE.MathUtils.clamp((weaveT - b.at) / 0.08, 0, 1)
        b.obj.visible = k > 0
        b.obj.scale.setScalar(Math.max(0.001, b.obj.userData.size * k * (1 + Math.sin(k * Math.PI) * 0.25)))
      }

      const follow = reduced ? 1 : 1 - Math.exp(-dt * 8)
      if (step === 'weave') {
        wreath.position.copy(HOLD_POS).setY(HOLD_POS.y + Math.sin(t * 1.1) * 0.015)
        wreath.rotation.y += reduced ? 0 : dt * (weaving ? 0.9 : 0.15)
      } else if (step === 'place') {
        wreath.position.lerp(grabbed ? dragTarget : HOLD_POS, follow)
        wreath.rotation.z = 0
      } else {
        // Settle onto the water, then drift slowly downstream riding the live river swell.
        const wasSettling = placeT < 1
        placeT = Math.min(1, placeT + dt / 1.1)
        if (wasSettling && placeT >= 1) syncOverlayForStep()
        const e = placeT * placeT * (3 - 2 * placeT)
        drift += reduced ? 0 : dt * 0.22 * e
        const z = WATER_POS.z - drift
        const x = WATER_POS.x + Math.sin(drift * 0.6) * 0.25
        const surf = waterEffect.sampleSurface(x, z)
        const floatY = surf.height + 0.022
        wreath.position.set(
          THREE.MathUtils.lerp(placeFrom.x, x, e),
          THREE.MathUtils.lerp(placeFrom.y, floatY, e),
          THREE.MathUtils.lerp(placeFrom.z, z, e),
        )
        const pitchTarget = reduced ? 0 : THREE.MathUtils.clamp(surf.slopeZ * 0.36 + Math.sin(t * 1.2) * 0.026, -0.14, 0.14)
        const rollTarget = reduced ? 0 : THREE.MathUtils.clamp(-surf.slopeX * 0.36 + Math.cos(t * 1.05) * 0.022, -0.12, 0.12)
        wreath.rotation.x = THREE.MathUtils.lerp(0.45, pitchTarget, e)
        wreath.rotation.z = THREE.MathUtils.lerp(0, rollTarget, e)
        wreath.rotation.y += reduced ? 0 : dt * 0.12
        // Well downstream: gently fade out of view by shrinking.
        wreath.scale.setScalar(THREE.MathUtils.clamp(1 - (drift - 9) / 4, 0.001, 1))
        if (!reduced && placeT >= 0.85 && wreath.scale.x > 0.12) {
          if (!entryRippled) {
            entryRippled = true
            waterEffect.triggerRipple(x, z, 0.85, 1.8)
          } else {
            wakeTimer += dt
            if (wakeTimer >= 0.38) {
              wakeTimer = 0
              waterEffect.triggerRipple(x, z, 0.46, 1.45)
            }
          }
        }
      }
      wreathZone.position.copy(wreath.position)

      ripple = Math.max(0, ripple - dt * (reduced ? 3 : 0.45))
      rippleMat.opacity = ripple * 0.55
      ripples.forEach((ring, i) => {
        const k = THREE.MathUtils.clamp(1 - ripple - i * 0.15, 0, 1)
        ring.scale.setScalar(0.3 + k * (1.1 + i * 0.3))
        ring.visible = ripple > 0.01
      })

      // Distant fire flicker.
      flames.forEach((f, i) => {
        const s = reduced ? 1 : 1 + Math.sin(t * (6 + i * 1.7) + i) * 0.1 + Math.sin(t * 11 + i * 2) * 0.05
        f.scale.set(1, s, 1)
      })
      fireLight.intensity = reduced ? 3 : 3 + Math.sin(t * 7.1) * 0.4 + Math.sin(t * 12.3) * 0.2

      camera.position.set(
        cameraHome.x + Math.sin(t * 0.12) * 0.08,
        cameraHome.y,
        cameraHome.z,
      )
      camera.lookAt(cameraLookAt)

      ending?.update(dt)
      if (disposed || !canAct()) return
      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      disposed = true
      ending?.dispose()
      stopResize()
      stopClaim()
      tapPointer?.dispose()
      hitLayer.removeEventListener('pointerdown', onHitDown)
      hitLayer.removeEventListener('pointermove', onHitMove)
      hitLayer.removeEventListener('pointerup', onHitUp)
      hitLayer.removeEventListener('pointercancel', onHitCancel)
      hitLayer.removeEventListener('lostpointercapture', onHitCancel)
      window.removeEventListener('blur', onInputBlur)
      actionBtn.removeEventListener('click', onActionTap)
      for (const h of handles) h.dispose()
      handles.length = 0
      fx.dispose()
      styleRenderer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      waterEffect.dispose()
      disposeTree(world)
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

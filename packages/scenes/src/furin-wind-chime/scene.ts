import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishFurin } from './finish'
import { createFurinPaintedFlowers } from './painted-flowers'
import { createFurinHandling } from './handling'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createQuietEnding } from '../quiet-ending'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import {
  createHangingPaperRig,
  createPaperStripSurface,
} from '@wbr/scene-runtime/paper-sheet'
import { roundedProfile } from '../rounded-profile'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import {
  addCelLights,
  CEL_STYLE,
  createSceneFeedback,
  createStepOverlay,
  createWarmStage,
  disposeTree,
  setSafeText,
} from '../procedural-kit'

type Step = 'idle' | 'ring' | 'listen' | 'done'

const STEP_ORDER: Step[] = ['idle', 'ring', 'listen']

const COPY = {
  title: '风铃一响',
  hintIdle: '为平安度夏留一刻静听。点按玻璃铃身，或向上轻拂纸条。',
  hintRing: '铃声轻响…',
  hintListen: '静听余音，点按铃身结束聆听。',
  ringTap: '拂动风铃',
  listenTap: '静听片刻',
  done: '余音已散，愿夏日平安。',
  stepsAria: '步骤',
} as const

const RING_SECONDS = 2.2
const SWING_TRIGGER_DEG = 30
const RIBBON_SEGMENTS = 4
const BELL_RADIUS = 0.26
const BELL_SWEEP = Math.PI * 0.55
const PREVIEW_SECONDS = 3.2

export function createFurinWindChime(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'idle'
  let disposed = false
  let started = false
  let restoring = true
  let preparingFeedback = false
  let ringElapsed = 0
  // Damped pendulum state for the bell (radians, rad/s).
  let swing = 0
  let swingVel = 0
  let dragSwing = 0
  // Display-only pendulum impulse, kept separate from the ritual's strike
  // and breeze so it can settle or cancel back to that exact live baseline.
  let previewElapsed = PREVIEW_SECONDS
  let previewSwing = 0
  let previewVel = 0

  const handles: GestureHandle[] = []
  let tiltHandle: GestureHandle | null = null
  let resizeObserver: ResizeObserver | null = null
  let objectPointer: ReturnType<typeof createObjectPointer> | null = null
  let handling: ReturnType<typeof createFurinHandling> | undefined
  const fx = createSceneFeedback(ctx)

  const ui = createStepOverlay(
    overlay,
    { title: COPY.title, stepsAria: COPY.stepsAria, action: COPY.ringTap },
    assertSafeCopy,
  )
  const { hitLayer, hintEl, actionBtn } = ui

  const setHint = (text: string) => setSafeText(hintEl, text, assertSafeCopy)

  const ending = createQuietEnding(ctx, { ui: ui, isActive: () => started && !disposed && canAct(),
    duration: 3, motion: 'sway', targets: () => [pivot], cancelInput: () => { objectPointer?.cancel() }, complete: () => completeScene(),
  })
  const syncOverlayForStep = () => {
    if (handling && !handling.isHung()) { handling.sync(); return }
    if (interactionB) delete hintEl.dataset.ready
    ui.actionBtn.disabled = false
    ui.actionBtn.setAttribute('aria-disabled', 'false')
    ui.renderDots(
      step === 'done' ? 5 : STEP_ORDER.indexOf(step) + 2,
      5,
    )
    actionBtn.hidden = step === 'ring' || step === 'done'
    hitLayer.style.pointerEvents = step === 'idle' || step === 'listen' ? 'auto' : 'none'
    if (step === 'idle') {
      setHint(COPY.hintIdle)
      setSafeText(actionBtn, COPY.ringTap, assertSafeCopy)
    } else if (step === 'ring') setHint(COPY.hintRing)
    else if (step === 'listen') {
      setHint(COPY.hintListen)
      setSafeText(actionBtn, COPY.listenTap, assertSafeCopy)
    } else setHint(COPY.done)
    ending.sync(step === 'listen')
  }

  // Transparent over the island stage, sun-warm key light.
  const { renderer, scene } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
  const cameraHome = new THREE.Vector3(0, 1.5, 3.4)
  camera.position.copy(cameraHome)
  const cameraLookAt = new THREE.Vector3(0, 1.45, 0)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'furin-wind-chime', label: COPY.title,
  })
  styleRenderer.setStyle(CEL_STYLE)

  // Summer afternoon: sun-warm key, cool sky-blue rim off the glass.
  addCelLights(scene, {
    sky: 0xfff4e2,
    ground: 0xdcc6a6,
    key: 0xffe2b2,
    rim: 0xc4e6ff,
    keyIntensity: 1.3,
    keyPosition: [2, 4, 3],
  })
  const glint = new THREE.PointLight(0xbfe4ff, 0, 2.5, 2)
  glint.position.set(0.3, 1.7, 0.6)
  scene.add(glint)

  const world = new THREE.Group()
  scene.add(world)

  // Wooden eave beam the chime hangs from; extend cleanly with chamfered rafters and
  // corbel end-brackets so wide-screen aspect ratios never expose raw cut box ends.
  const beamMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xdab384, roughness: 0.90 }),
    { kind: 'wood', strength: .30, axis: 'x' },
  )
  const beam = new THREE.Mesh(
    new RoundedBoxGeometry(6.8, 0.14, 0.3, 3, 0.025),
    beamMat,
  )
  beam.name = 'furin-eave'
  beam.position.set(0, 2.45, -0.1)
  world.add(beam)

  const fasciaMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xcba276, roughness: 0.88 }),
    { kind: 'wood', strength: .30, axis: 'x' },
  )
  const fascia = new THREE.Mesh(
    new RoundedBoxGeometry(7.0, 0.068, 0.42, 3, 0.018),
    fasciaMat,
  )
  fascia.name = 'furin-eave-fascia'
  fascia.position.set(0, 2.548, -0.13)
  world.add(fascia)

  const rafterMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xc2986e, roughness: 0.88 }),
    { kind: 'wood', strength: .32, axis: 'z' },
  )
  for (const [i, x] of [-2.9, -1.55, 1.55, 2.9].entries()) {
    const rafter = new THREE.Mesh(
      new RoundedBoxGeometry(0.11, 0.088, 0.56, 3, 0.018),
      rafterMat,
    )
    rafter.name = `furin-eave-rafter-${i}`
    rafter.position.set(x, 2.51, -0.17)
    world.add(rafter)
  }

  const bracketMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xba9068, roughness: 0.88 }),
    { kind: 'wood', strength: .32, axis: 'y' },
  )
  for (const [sideIdx, side] of ([-1, 1] as const).entries()) {
    const bracket = new THREE.Mesh(
      new RoundedBoxGeometry(0.12, 0.24, 0.18, 3, 0.022),
      bracketMat,
    )
    bracket.name = sideIdx === 0 ? 'furin-eave-bracket-left' : 'furin-eave-bracket-right'
    bracket.position.set(side * 1.55, 2.28, -0.15)
    world.add(bracket)

    const brace = new THREE.Mesh(
      new RoundedBoxGeometry(0.24, 0.08, 0.15, 3, 0.018),
      beamMat,
    )
    brace.name = sideIdx === 0 ? 'furin-eave-brace-left' : 'furin-eave-brace-right'
    brace.position.set(side * 1.44, 2.34, -0.14)
    brace.rotation.z = side * 0.42
    world.add(brace)

    const endCap = new THREE.Mesh(
      new RoundedBoxGeometry(0.12, 0.165, 0.34, 3, 0.024),
      bracketMat,
    )
    endCap.name = sideIdx === 0 ? 'furin-eave-end-left' : 'furin-eave-end-right'
    endCap.position.set(side * 3.42, 2.455, -0.1)
    world.add(endCap)
  }

  // Pivot at the hanging point; everything below swings with it.
  const pivot = new THREE.Group()
  pivot.name = 'furin-pivot'
  pivot.position.set(0, 2.38, 0)
  world.add(pivot)

  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.3, 12),
    new THREE.MeshStandardMaterial({ color: 0xe66b64, roughness: 0.92 }),
  )
  applyCraftSurface(cord.material, { kind: 'cord', strength: .24 })
  cord.position.y = -0.15
  pivot.add(cord)

  const bellMat = createRitualMaterial({
    color: 0xafe5fc,
    emissive: 0x8ac8e8,
    emissiveIntensity: 0.04,
    metalness: 0,
    roughness: .105,
    transmission: .82,
    depthWrite: true,
    attenuationColor: 0xdcf4ff,
    attenuationDistance: 2,
    clearcoat: .5,
    clearcoatRoughness: .22,
    side: THREE.DoubleSide,
  }, { kind: 'glass', thickness: .035, strength: .65 })
  const bell = new THREE.Mesh(
    new THREE.SphereGeometry(BELL_RADIUS, 48, 24, 0, Math.PI * 2, 0, BELL_SWEEP),
    bellMat,
  )
  bell.name = 'furin-bell'
  bell.userData.ritualFocusShell = true
  bell.position.y = -0.52
  pivot.add(bell)

  // Opaque lip and crown on the clear glass: the ink pass only outlines opaque
  // surfaces, so these give the bell a crisp drawn mouth and top.
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc6ebfa, roughness: 0.88 })
  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(BELL_RADIUS * Math.sin(BELL_SWEEP), 0.007, 14, 64),
    rimMat,
  )
  lip.scale.z = 1.38
  lip.rotation.x = Math.PI / 2
  lip.position.y = bell.position.y + BELL_RADIUS * Math.cos(BELL_SWEEP)
  pivot.add(lip)
  const crown = new THREE.Mesh(new THREE.LatheGeometry(roundedProfile([
    [0, -.012], [.042, -.009], [.046, .001], [.026, .012], [.022, .032], [.014, .035], [0, .035],
  ], .38), 32), rimMat)
  crown.position.y = bell.position.y + BELL_RADIUS
  pivot.add(crown)

  // Surface paint remains visible while the surrounding glass stays clear.
  bell.add(createFurinPaintedFlowers(BELL_RADIUS))

  // A restrained blue glass edge, as in the icon, stays legible against clouds.
  const profileMat = new THREE.LineBasicMaterial({ color: 0x348dbe, transparent: true, opacity: .72 })
  for (const side of [-1, 1]) {
    const points = Array.from({ length: 49 }, (_, i) => {
      const theta = BELL_SWEEP * i / 48, r = BELL_RADIUS + .0015
      return new THREE.Vector3(side * Math.sin(theta) * r * .995, Math.cos(theta) * r, Math.sin(theta) * r * .1)
    })
    const profile = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), profileMat)
    profile.name = side < 0 ? 'furin-glass-profile-left' : 'furin-glass-profile-right'
    bell.add(profile)
  }

  // Clapper hangs inside the bell on its own sub-pivot.
  const clapperPivot = new THREE.Group()
  clapperPivot.name = 'furin-clapper-pivot'
  clapperPivot.position.y = -0.45
  pivot.add(clapperPivot)
  const clapperStringMat = new THREE.MeshStandardMaterial({ color: 0xf8f4ec, roughness: 0.9 })
  applyCraftSurface(clapperStringMat, { kind: 'cord', strength: .24 })
  const clapperString = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.45, 12),
    clapperStringMat,
  )
  clapperString.position.y = -0.225
  clapperPivot.add(clapperString)
  const clapperMat = new THREE.MeshStandardMaterial({ color: 0xb46124, roughness: 0.78 })
  applyCraftSurface(clapperMat, { kind: 'wood', axis: 'y', scale: 1.55, strength: 0.35 })
  const clapper = new THREE.Mesh(
    new THREE.LatheGeometry(roundedProfile([
      [0, -.032], [.019, -.032], [.033, -.024], [.036, -.009], [.028, .006], [.018, .014], [.017, .032], [0, .032],
    ], .4), 28),
    clapperMat,
  )
  clapper.name = 'furin-clapper'
  clapper.position.y = -0.2
  clapperPivot.add(clapper)

  // Retain the four kinematic follow-through joints for display-motion tests and
  // swipe cue anchoring, while rendering one continuous, seamless washi tanzaku
  // strip driven by stiff Rapier hanging-paper physics (no segmented stair-step tears).
  const RIBBON_W = 0.14
  const RIBBON_H = 0.52
  const RIBBON_SEG_X = 6
  const RIBBON_SEG_Y = 16
  const RIBBON_THICKNESS = 0.0028
  const HOLE_ROW = 1
  const HOLE_COL = RIBBON_SEG_X / 2

  const ribbonJoints: THREE.Group[] = []
  let parent: THREE.Object3D = clapperPivot
  for (let i = 0; i < RIBBON_SEGMENTS; i++) {
    const joint = new THREE.Group()
    joint.name = `furin-ribbon-joint-${i}`
    joint.position.y = i === 0 ? -0.42 : -0.13
    parent.add(joint)
    ribbonJoints.push(joint)
    parent = joint
  }

  const ribbonMat = createRitualMaterial({
    color: 0xf59cb1,
    roughness: 0.94,
    side: THREE.DoubleSide,
  }, {
    kind: 'paper',
    strength: 0.28,
    fiber: 'paper',
    paper: {
      layout: 'sheet',
      aspect: RIBBON_W / RIBBON_H,
      grainScale: 6.4,
      grain: 0.74,
      fibers: 0.22,
      edge: 0.42,
      highlightGuard: 0.76,
    },
  })
  const ribbonEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xf4a086,
    roughness: 0.96,
    side: THREE.DoubleSide,
  })
  const holeBoreMat = new THREE.MeshStandardMaterial({ color: 0x68545c, roughness: 0.95 })

  const ribbonSurface = createPaperStripSurface(RIBBON_W, RIBBON_H, {
    segX: RIBBON_SEG_X,
    segY: RIBBON_SEG_Y,
    thickness: RIBBON_THICKNESS,
  })
  const ribbonMesh = new THREE.Mesh(ribbonSurface.geometry, ribbonMat)
  ribbonMesh.name = 'furin-ribbon-strip'
  ribbonMesh.position.y = -0.42
  ribbonMesh.castShadow = true
  ribbonMesh.receiveShadow = true
  clapperPivot.add(ribbonMesh)

  const ribbonEdge = new THREE.Mesh(ribbonSurface.edgeGeometry, ribbonEdgeMat)
  ribbonEdge.name = 'furin-ribbon-strip-edge'
  ribbonEdge.userData.toonSurface = { outline: false }
  ribbonMesh.add(ribbonEdge)
  finishFurin(bell, lip, crown, ribbonMesh)

  const holeAnchor = new THREE.Group()
  holeAnchor.name = 'furin-ribbon-hole'
  const holeGeo = new THREE.CircleGeometry(0.0072, 20)
  const frontBore = new THREE.Mesh(holeGeo, holeBoreMat)
  frontBore.position.z = RIBBON_THICKNESS * 0.56
  frontBore.userData.toonSurface = { outline: false }
  const backBore = new THREE.Mesh(holeGeo, holeBoreMat)
  backBore.position.z = -RIBBON_THICKNESS * 0.56
  backBore.rotation.y = Math.PI
  backBore.userData.toonSurface = { outline: false }
  const stringKnot = new THREE.Mesh(new THREE.TorusGeometry(0.0082, 0.0026, 12, 24), clapperStringMat)
  stringKnot.rotation.y = Math.PI / 2
  stringKnot.position.y = 0.006
  stringKnot.userData.toonSurface = { outline: false }
  holeAnchor.add(frontBore, backBore, stringKnot)
  ribbonMesh.add(holeAnchor)

  const _holeUpZ = new THREE.Vector3(0, 0, 1)
  const _holeNorm = new THREE.Vector3()
  const syncRibbonHole = () => {
    const pos = ribbonSurface.geometry.getAttribute('position') as THREE.BufferAttribute
    const norm = ribbonSurface.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined
    const cols = RIBBON_SEG_X + 1
    const idx = HOLE_ROW * cols + HOLE_COL
    holeAnchor.position.set(pos.getX(idx), pos.getY(idx), pos.getZ(idx))
    if (norm) {
      const nx = norm.getX(idx), ny = norm.getY(idx), nz = norm.getZ(idx)
      if (nx * nx + ny * ny + nz * nz > 1e-6) {
        holeAnchor.quaternion.setFromUnitVectors(_holeUpZ, _holeNorm.set(nx, ny, nz).normalize())
      }
    }
  }

  const paperRig = createHangingPaperRig({
    strips: [{
      surface: ribbonSurface,
      phase: 0.7,
      baseYaw: 0.28,
      curlBias: 0.92,
      breezeScale: 1.12,
    }],
    isActive: () => started && !disposed && canAct(),
    isReducedMotion: () => ctx.isReducedMotion?.() ?? false,
    settleSteps: 40,
    breezeStrength: 1.0,
  })
  syncRibbonHole()

  // Generous invisible hit target covering bell + ribbon.
  const tapZone = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.4, 0.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  tapZone.position.set(0, 1.45, 0)
  world.add(tapZone)

  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()

  const resize = () => {
    handling?.cancel()
    const parentEl = canvas.parentElement
    const w = canvas.clientWidth || parentEl?.clientWidth || 1
    const h = canvas.clientHeight || parentEl?.clientHeight || 1
    renderer.setSize(w, h, false)
    styleRenderer.resize(w, h)
    camera.aspect = w / Math.max(h, 1)
    const portraitBoost = camera.aspect < 0.8 ? (0.8 - camera.aspect) * 2.5 : 0
    cameraHome.z = 3.4 + portraitBoost
    camera.updateProjectionMatrix()
    camera.position.copy(cameraHome); camera.lookAt(cameraLookAt)
  }

  const bellHitTest = (clientX: number, clientY: number) => {
    // Include the small suspension loop while lifting, with room for a fingertip.
    const lifting = !handling?.isHung()
    tapZone.scale.y = lifting ? 1.2 : 1
    tapZone.position.copy(pivot.position).add(new THREE.Vector3(0, lifting ? -.65 : -.8, 0))
    tapZone.updateMatrixWorld(true); camera.updateMatrixWorld(true)
    const rect = canvas.getBoundingClientRect()
    pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1
    pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1
    raycaster.setFromCamera(pointerNdc, camera)
    return raycaster.intersectObject(tapZone, false).length > 0
  }

  const ping = (soft = false) => {
    const reduced = ctx.isReducedMotion?.() ?? false
    // Glass-like: bright fundamental + inharmonic partials, quick decay.
    fx.impact({
      freqs: [2093, 2960, 4186 * 1.19],
      duration: reduced || soft ? 0.6 : 1.6,
      gain: soft ? 0.04 : reduced ? 0.05 : 0.08,
    })
  }

  const strike = (strength: number) => {
    const reduced = ctx.isReducedMotion?.() ?? false
    swingVel += (reduced ? 0.4 : 2.6) * strength
    if (!reduced) paperRig.impulse(0, -strength * 4.2, strength * 1.8)
  }

  const canAct = () => !disposed && !preparingFeedback && (restoring || !ctx.isActive || ctx.isActive())
  const prepareInput = () => {
    if (!started || !canAct()) return false
    preparingFeedback = true
    try { fx.prepare() } finally { preparingFeedback = false }
    return started && canAct()
  }
  const resetPreview = () => {
    previewElapsed = PREVIEW_SECONDS
    previewSwing = 0
    previewVel = 0
  }
  const posePendulum = (reduced: boolean, t: number) => {
    // Smooth the small residual to zero over the last second, then remove it
    // exactly. Retriggers retain the current angle and cap added velocity.
    const fade = Math.min(1, Math.max(0, previewElapsed - (PREVIEW_SECONDS - 1)))
    const weight = 1 - fade * fade * (3 - 2 * fade)
    const displaySwing = swing + previewSwing * weight
    const displayVel = swingVel + previewVel * weight
    pivot.rotation.z = displaySwing
    pivot.rotation.x = displaySwing * 0.3
    clapperPivot.rotation.z = -displaySwing * 0.8
    ribbonJoints.forEach((joint, i) => {
      const flutter = reduced ? 0 : Math.sin(t * 3.2 - i * 0.9) * (0.08 + Math.abs(displayVel) * 0.06)
      joint.rotation.z = -displaySwing * 0.25 * (i + 1) * 0.5 + flutter
      joint.rotation.y = reduced ? 0 : Math.sin(t * 1.7 + i) * 0.25
    })
    const energy = Math.min(1, Math.abs(displayVel) * 0.5 + Math.abs(displaySwing))
    glint.intensity = energy * 1.2
    bellMat.emissiveIntensity = 0.04 + energy * 0.16
  }
  const canCue = () => !!handling?.isHung() && started && !disposed && !restoring && canAct() && step === 'idle'
  const removeCues = [
    addInteractionCue(bell, { kind: 'tap', label: '点按铃身', enabled: canCue, priority: 2 }),
    addInteractionCue(ribbonJoints[1]!, {
      kind: 'drag', label: '向上拂动纸条', anchor: [0, -0.065, 0],
      destination: () => ribbonJoints[1]!.localToWorld(new THREE.Vector3(0, 0.5, 0)),
      targetLabel: '向上轻拂', enabled: canCue, priority: 1,
    }),
    addInteractionCue(bell, {
      kind: 'tap', label: '点按铃身结束聆听',
      enabled: () => !!handling?.isHung() && started && !disposed && !restoring && canAct() && step === 'listen',
    }),
  ]

  const completeScene = (fromWriting = false) => {
    if (!restoring && !ending.completing && !fromWriting) return
    if (!canAct() || step === 'done') return
    step = 'done'
    tiltHandle?.setEnabled(false)
    if (!restoring) { ctx.onProgress?.(5); if (disposed || !(canAct())) return }
    syncOverlayForStep()
    if (!restoring) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }

  const goListen = () => {
    if (!canAct() || step !== 'ring') return
    step = 'listen'
    if (!restoring) ctx.onProgress?.(4)
    if (!canAct()) return
    syncOverlayForStep()
  }

  const goRing = () => {
    if (!canAct() || !handling?.isHung() || step !== 'idle') return
    step = 'ring'
    ringElapsed = 0
    dragSwing = 0
    tiltHandle?.setEnabled(false)
    if (!restoring) {
      strike(1)
      ping()
      if (!canAct()) return
      ctx.onProgress?.(3)
      if (!canAct()) return
    }
    syncOverlayForStep()
    if (!restoring && (ctx.isReducedMotion?.() ?? false)) goListen()
  }

  const onActionTap = (event: MouseEvent) => {
    if (event.detail > 1 || disposed || !handling?.isHung() || objectPointer?.isBusy()) return
    if (!prepareInput()) return
    if (step === 'idle') goRing()
    else if (step === 'listen') completeScene()
  }

  let downX = 0
  let downY = 0
  let gestureOwned = false
  let peakDrift = 0, peakCross = 0
  const onHitDown = (x: number, y: number) => {
    gestureOwned = true
    if (interactionB) peakDrift = peakCross = 0
    tiltHandle?.setEnabled(step === 'idle')
    if (!prepareInput()) { objectPointer?.cancel(); return }
    downX = x
    downY = y
  }
  const onHitCancel = () => {
    dragSwing = 0
    gestureOwned = false
    tiltHandle?.setEnabled(false)
  }
  const onHitUp = (x: number, y: number) => {
    dragSwing = 0
    gestureOwned = false
    const moved = Math.hypot(x - downX, y - downY)
    if ((interactionB && peakDrift >= 12) || moved >= 12 || !bellHitTest(x, y)) return
    if (step === 'idle') goRing()
    else if (step === 'listen') completeScene()
  }

  const wireGestures = () => {
    // Swings start on the bell; elsewhere a vertical swipe scrolls the page.
    objectPointer = createObjectPointer(hitLayer, {
      isActive: () => !!handling?.isHung() && started && !disposed && !restoring && canAct(),
      canStart: (x, y) => (step === 'idle' || step === 'listen') && bellHitTest(x, y),
      onStart: onHitDown,
      onMove: interactionB ? (x, y) => {
        peakCross = Math.max(peakCross, Math.abs(x - downX))
        peakDrift = Math.max(peakDrift, Math.hypot(x - downX, y - downY))
        if (gestureOwned && step === 'idle' && downY - y >= 30 && peakCross <= 24) goRing()
      } : undefined,
      onRelease: onHitUp,
      onCancel: onHitCancel,
    })
    tiltHandle = gestures.createTilt({
      startsOn: (x, y) => gestureOwned && bellHitTest(x, y),
      pourAngleDeg: SWING_TRIGGER_DEG,
      holdMs: 0,
      onAngle: (deg) => {
        if (!gestureOwned || !canAct() || step !== 'idle') return
        dragSwing = THREE.MathUtils.degToRad(
          THREE.MathUtils.clamp(deg, -SWING_TRIGGER_DEG, SWING_TRIGGER_DEG) * 0.5,
        )
      },
      onPour: () => {
        // B validates the upward stroke in object coordinates above. The tilt
        // helper still drives the preview and accepts either sign for A.
        if (interactionB || !canAct() || step !== 'idle') return
        goRing()
      },
    })
    tiltHandle.mount(hitLayer, {})
    tiltHandle.setEnabled(false)
    handles.push(tiltHandle)

    actionBtn.addEventListener('click', onActionTap)
  }

  handling = createFurinHandling({ interactionB, canvas, scene, camera, actor: pivot, world, ui,
    isActive: () => started && !disposed && !restoring && canAct(),
    isReducedMotion: () => !!ctx.isReducedMotion?.(), hit: bellHitTest,
    prepare: prepareInput,
    safe: assertSafeCopy, changed: syncOverlayForStep, progress: n => ctx.onProgress?.(n),
  })
  syncOverlayForStep()

  return {
    start() {
      if (disposed || started) return
      started = true
      const initial = Number.isFinite(ctx.initialProgress) ? THREE.MathUtils.clamp(Math.floor(ctx.initialProgress!), 0, 5) : 0
      handling!.start(initial)
      resize()
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          if (!disposed) resize()
        })
        resizeObserver.observe(canvas)
      }
      wireGestures()
      if (initial >= 3) goRing()
      if (initial >= 4) goListen()
      if (initial >= 5) completeScene()
      restoring = false
      if (!ctx.isReducedMotion?.()) void paperRig.start()
      syncOverlayForStep()
    },
    tapPreview() {
      if (!started || disposed || restoring || !canAct() || step !== 'done') return false
      if (ctx.isReducedMotion?.()) {
        resetPreview()
        posePendulum(true, 0)
      } else {
        previewElapsed = 0
        previewVel = Math.min(1.1, previewVel + 0.95)
        paperRig.impulse(0, -3.0, 1.5)
      }
      return true
    },
    update(dt: number) {
      if (disposed || !started) return
      handling!.update(dt)
      if (!canAct()) objectPointer?.cancel()
      tiltHandle?.setEnabled(canAct() && gestureOwned && step === 'idle')
      for (const h of handles) h.update(dt)
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001

      if (step === 'ring') {
        ringElapsed += dt
        if (reduced || ringElapsed >= RING_SECONDS) goListen()
      }

      // Pendulum: breeze sway + damped impulse from strikes.
      const breeze = reduced || !handling!.isHung()
        ? 0
        : Math.sin(t * 0.9) * (step === 'listen' || step === 'done' ? 0.05 : 0.025)
      const stiffness = 14
      const damping = reduced ? 6 : 1.4
      const target = breeze + dragSwing
      swingVel += (-(swing - target) * stiffness - swingVel * damping) * dt
      swing += swingVel * dt
      if (reduced) swing = THREE.MathUtils.clamp(swing, -0.08, 0.08)
      if (reduced || !canAct()) resetPreview()
      else if (previewElapsed < PREVIEW_SECONDS) {
        previewElapsed += Math.max(0, dt)
        if (previewElapsed >= PREVIEW_SECONDS) resetPreview()
        else {
          // Short substeps keep large host frames from amplifying a tap.
          let remaining = Math.max(0, dt)
          while (remaining > 0) {
            const h = Math.min(remaining, 1 / 60)
            previewVel += (-previewSwing * stiffness - previewVel * 3) * h
            previewSwing = THREE.MathUtils.clamp(previewSwing + previewVel * h, -0.18, 0.18)
            remaining -= h
          }
        }
      }
      // The bell carries the cord; its clapper and continuous stiff washi ribbon lag.
      posePendulum(reduced, t)
      const displayVel = swingVel + (previewElapsed < PREVIEW_SECONDS ? previewVel : 0)
      if (!reduced && Math.abs(displayVel) > 0.12) {
        paperRig.impulse(0, -displayVel * 0.45 * Math.min(dt, 0.05) * 60, Math.abs(displayVel) * 0.22 * Math.min(dt, 0.05) * 60)
      }
      paperRig.update(dt, t)
      syncRibbonHole()

      if (!handling!.isInspecting()) {
        // Separate the glass lip from the roof line only once the bell is hanging.
        const hung = handling!.isHung()
        camera.position.set(cameraHome.x + Math.sin(t * 0.12) * 0.08, hung ? 1.14 : cameraHome.y, cameraHome.z)
        camera.lookAt(0, hung ? 1.48 : cameraLookAt.y, 0)
        const zoom = hung ? 1.115 : 1
        if (camera.zoom !== zoom) {
          camera.zoom = zoom
          camera.updateProjectionMatrix()
        }
      }

      ending.update(dt)
      if (disposed || !(canAct())) return
      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose()
      disposed = true
      paperRig.dispose()
      handling?.dispose()
      resetPreview()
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
      disposeTree(world)
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

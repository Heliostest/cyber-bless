import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, burnish, satin, timber } from '../craft-material-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createQuietEnding } from '../quiet-ending'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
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
import { CLOCKWISE_FROM_ABOVE, clockwiseImpulse } from './spin-direction'

type Step = 'ready' | 'turn' | 'still' | 'done'

const STEP_ORDER: Step[] = ['ready', 'turn', 'still']

const COPY = {
  title: '廊前轻转',
  hintReady: '转筒只沿顺时针转：从右向左轻滑，或点按转筒。',
  hintReverse: '反向推不动：转筒只沿顺时针方向转动，请从右向左轻滑。',
  hintTurn: '可以继续从右向左轻滑或点按转筒；想收尾时点「结束仪式」。',
  hintSettling: '转筒渐渐慢下来…',
  hintStill: '转筒停稳了。可以点按或从右向左轻滑继续转动，也可点「结束仪式」。',
  pushTap: '轻推一下',
  settleTap: '让它慢慢停下',
  stillTap: '静立片刻',
  done: '廊前安静下来。',
  stepsAria: '步骤',
  cueTurn: '从右向左转动',
  cueStill: '点按继续转动',
} as const

const DRUM_Y = 1.3
const DRUM_R = 0.36
const DRUM_H = 1.0
/** Angular speed (rad/s) from a tap push and per radian of swipe. */
const TAP_PUSH = 4.2
const SWIPE_GAIN = 2.4
const MAX_SPEED = 7
const START_SPEED = 1.2
const STILL_SPEED = 0.08
/** Extra drag (1/s) once asked to stop: about a second from full speed to rest. */
const SETTLE_DRAG = 3
/**
 * The button turns into 让它慢慢停下 as the drum starts; it waits this long
 * first, so the second tap of a double tap does not stop it at once.
 */
const SETTLE_AFTER_SECONDS = 0.8
const REVERSE_HINT_RAD = 0.5
/** How long the refused-direction hint stays before the step's own returns. */
const REVERSE_HINT_SECONDS = 2.5

type Unit = { unit: THREE.Group; drum: THREE.Group }

export function createTibetanWheel(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'ready'
  let disposed = false
  let started = false
  let restoring = true
  // Drum speed in rad/s, always ≥ 0; the sign lives in CLOCKWISE_FROM_ABOVE.
  let speed = 0
  let lastSpinAngle = 0
  let reverseAccum = 0
  let refuseWobble = 0
  /** Seconds the refused-direction hint has left (0: the step's own hint). */
  let reverseHintT = 0
  /** Seconds since the turn began, and whether the drum was asked to stop. */
  let turnT = 0
  let settling = false
  let finishRequested = false
  let reachedStill = false

  const handles: GestureHandle[] = []
  let spinHandle: GestureHandle | null = null
  let stopResize = () => {}
  let stopClaim = () => {}
  const fx = createSceneFeedback(ctx)

  const ui = createStepOverlay(
    overlay,
    { title: COPY.title, stepsAria: COPY.stepsAria, action: COPY.pushTap },
    assertSafeCopy,
  )
  const { hitLayer, hintEl, actionBtn } = ui
  const finishButton = document.createElement('button'); finishButton.type = 'button'; finishButton.className = 'scene-wheel-finish scene-bow-tap scene-continuous-finish'
  setSafeText(finishButton, '结束仪式', assertSafeCopy); overlay.append(finishButton)
  actionBtn.dataset.gyroFallback = ''

  const setHint = (text: string) => setSafeText(hintEl, text, assertSafeCopy)

  const ending = createQuietEnding(ctx, { ui: ui, isActive: () => started && !disposed && canAct(),
    duration: 3, motion: 'glow', targets: () => [main.drum], cancelInput: () => { spinHandle?.setEnabled(false) }, complete: () => completeScene(),
  })
  const syncOverlayForStep = () => {
    ui.renderDots(
      step === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(step),
      STEP_ORDER.length,
    )
    actionBtn.hidden = step === 'done'
    finishButton.hidden = step === 'ready' || step === 'done' || step === 'still' && !finishRequested
    finishButton.disabled = !canAct() || settling
    finishButton.setAttribute('aria-disabled', String(finishButton.disabled))
    hitLayer.style.pointerEvents = step === 'done' ? 'none' : 'auto'
    // Just after the turn begins, and while the drum settles, the button waits.
    const waiting = settling
    actionBtn.disabled = waiting || !canAct()
    actionBtn.setAttribute('aria-disabled', String(waiting))
    const refused = reverseHintT > 0 && !settling && (step === 'ready' || step === 'turn')
    if (refused) hintEl.dataset.notice = 'true'
    else delete hintEl.dataset.notice
    if (step === 'ready') {
      setHint(refused ? COPY.hintReverse : COPY.hintReady)
      setSafeText(actionBtn, COPY.pushTap, assertSafeCopy)
    } else if (step === 'turn') {
      setHint(settling ? COPY.hintSettling : refused ? COPY.hintReverse : COPY.hintTurn)
      setSafeText(actionBtn, COPY.pushTap, assertSafeCopy)
    } else if (step === 'still') {
      setHint(COPY.hintStill)
      setSafeText(actionBtn, COPY.pushTap, assertSafeCopy)
    } else setHint(COPY.done)
    ending.sync(step === 'still' && !finishRequested)
  }

  // Transparent over the island stage: high-altitude sun key, cool rim, warm bounce.
  const { renderer, scene } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
  const cameraHome = new THREE.Vector3(0, 1.5, 3.5)
  camera.position.copy(cameraHome)
  const cameraLookAt = new THREE.Vector3(0, 1.3, 0)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'tibetan-wheel', label: COPY.title,
  })
  styleRenderer.setStyle(CEL_STYLE)

  addCelLights(scene, {
    sky: 0xfff5e6,
    ground: 0xdfc4a4,
    key: 0xffe2b6,
    rim: 0xdeecff,
    keyIntensity: 1.3,
    keyPosition: [2.5, 4.5, 3],
  })

  const world = new THREE.Group()
  scene.add(world)

  const beamMat = new THREE.MeshStandardMaterial({ color: 0xbc5740, roughness: 0.72 })
  const postMat = new THREE.MeshStandardMaterial({ color: 0xbc5740, roughness: 0.74 })
  const eaveMat = new THREE.MeshStandardMaterial({ color: 0x7c5340, roughness: 0.74 })
  const footMat = new THREE.MeshStandardMaterial({ color: 0x7c5340, roughness: 0.78 })
  const axleMat = new THREE.MeshStandardMaterial({ color: 0x8a755e, metalness: 0.3, roughness: 0.6 })
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xecbc62, metalness: 0.35, roughness: 0.45 })
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xd88d5a, metalness: 0.3, roughness: 0.5 })
  const lacquerMat = new THREE.MeshStandardMaterial({ color: 0xc85544, roughness: 0.62 })
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb58650, metalness: 0.3, roughness: 0.55 })
  applyCraftSurface(beamMat, { kind: 'wood', axis: 'x', scale: 1.05, strength: 0.36 })
  applyCraftSurface(postMat, { kind: 'wood', axis: 'y', scale: 1.05, strength: 0.36 })
  applyCraftSurface(eaveMat, { kind: 'wood', axis: 'x', scale: 1.25, strength: 0.54 })
  applyCraftSurface(footMat, { kind: 'wood', axis: 'z', scale: 1.15, strength: 0.44 })
  applyCraftSurface(lacquerMat, { kind: 'wood', axis: 'y', scale: 0.95, strength: 0.36 })
  applyCraftSurface(goldMat, { kind: 'metal', strength: .45 })
  applyCraftSurface(copperMat, { kind: 'metal', strength: .45 })
  applyCraftSurface(bronzeMat, { kind: 'metal', strength: .45 })
  applyCraftSurface(axleMat, { kind: 'metal', strength: .45 })

  const groundY = getEnvironmentSurfaceY('tibetan-wheel')
  const postTop = 2.325
  const postH = postTop - groundY
  const postCenterY = (groundY + postTop) / 2
  const sillH = 0.11
  const footH = 0.09
  const axleBottom = groundY + sillH * 0.5
  const axleTop = 2.25
  const axleH = axleTop - axleBottom
  const axleCenterY = (axleBottom + axleTop) / 2

  const beamGeo = new RoundedBoxGeometry(1.1, 0.12, 0.3, 3, 0.03)
  const sillGeo = new RoundedBoxGeometry(1.12, sillH, 0.28, 3, 0.022)
  const footGeo = new RoundedBoxGeometry(0.2, footH, 0.44, 3, 0.022)
  const postGeo = new RoundedBoxGeometry(0.1, postH, 0.1, 3, 0.02)
  const eaveGeo = new RoundedBoxGeometry(1.35, 0.07, 0.6, 3, 0.02)
  const axleGeo = new THREE.CylinderGeometry(0.025, 0.025, axleH, 20)
  const socketGeo = new THREE.CylinderGeometry(0.052, 0.068, 0.075, 24)
  const bandH = 0.14
  const panelH = DRUM_H - bandH * 2
  const panelCount = 16
  const panelGeos = Array.from({ length: panelCount }, (_, i) =>
    new THREE.CylinderGeometry(DRUM_R, DRUM_R, panelH, 6, 1, true, (i / panelCount) * Math.PI * 2, (Math.PI * 2) / panelCount),
  )
  const bandGeo = new THREE.CylinderGeometry(DRUM_R + 0.006, DRUM_R + 0.006, bandH, 48)
  const ringGeo = new THREE.TorusGeometry(DRUM_R + 0.012, 0.014, 14, 56)
  const capGeo = new THREE.LatheGeometry([
    [0, -.05], [DRUM_R, -.05], [DRUM_R + .01, -.044], [DRUM_R + .009, -.031],
    [.344, -.018], [.311, .008], [.275, .027], [.232, .04], [.19, .046], [.11, .05], [0, .05],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 48)
  const hubGeo = new THREE.LatheGeometry([
    [0, -.04], [.065, -.04], [.069, -.026], [.058, -.012], [.058, .012], [.069, .026], [.065, .04], [0, .04],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 24)
  const studGeo = new THREE.SphereGeometry(0.02, 16, 12)

  /**
   * Fixed corridor wheel: frame + axle stay put, only `drum` turns. Decoration
   * is plain two-tone metal panels, lacquer bands and studs — no script.
   */
  const buildUnit = (): Unit => {
    const unit = new THREE.Group()
    for (const y of [0.3, 2.3]) {
      const beam = new THREE.Mesh(beamGeo, beamMat)
      beam.name = 'tibetan-wheel-beam'
      beam.position.y = y
      unit.add(beam)
    }
    const sill = new THREE.Mesh(sillGeo, beamMat)
    sill.name = 'tibetan-wheel-sill'
    sill.position.y = groundY + sillH / 2
    unit.add(sill)
    for (const x of [-0.5, 0.5]) {
      const post = new THREE.Mesh(postGeo, postMat)
      post.name = 'tibetan-wheel-post'
      post.position.set(x, postCenterY, 0)
      unit.add(post)
      const foot = new THREE.Mesh(footGeo, footMat)
      foot.name = 'tibetan-wheel-foot'
      foot.position.set(x, groundY + footH / 2, 0)
      unit.add(foot)
    }
    const eave = new THREE.Mesh(eaveGeo, eaveMat)
    eave.name = 'tibetan-wheel-eave'
    eave.position.set(0, 2.4, 0.05)
    unit.add(eave)
    const axle = new THREE.Mesh(axleGeo, axleMat)
    axle.position.y = axleCenterY
    unit.add(axle)
    for (const [y, flip] of [
      [groundY + sillH + 0.024, false],
      [0.36 + 0.024, false],
      [2.24 - 0.024, true],
    ] as const) {
      const socket = new THREE.Mesh(socketGeo, axleMat)
      socket.name = 'tibetan-wheel-axle-socket'
      socket.position.y = y
      if (flip) socket.rotation.x = Math.PI
      unit.add(socket)
    }

    const drum = new THREE.Group()
    drum.position.y = DRUM_Y
    unit.add(drum)
    panelGeos.forEach((g, i) => drum.add(new THREE.Mesh(g, i % 2 ? copperMat : goldMat)))
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(bandGeo, lacquerMat)
      band.name = 'tibetan-wheel-band'
      band.position.y = side * (panelH / 2 + bandH / 2)
      drum.add(band)
      for (const edge of [panelH / 2, DRUM_H / 2]) {
        const ring = new THREE.Mesh(ringGeo, goldMat)
        ring.rotation.x = Math.PI / 2
        ring.position.y = side * edge
        drum.add(ring)
      }
      const cap = new THREE.Mesh(capGeo, bronzeMat)
      cap.position.y = side * (DRUM_H / 2 + 0.05)
      if (side < 0) cap.rotation.x = Math.PI
      drum.add(cap)
      const hub = new THREE.Mesh(hubGeo, goldMat)
      hub.position.y = side * (DRUM_H / 2 + 0.12)
      drum.add(hub)
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2
        const stud = new THREE.Mesh(studGeo, goldMat)
        stud.position.set(
          Math.cos(a) * (DRUM_R + 0.01),
          side * (panelH / 2 + bandH / 2),
          Math.sin(a) * (DRUM_R + 0.01),
        )
        stud.userData.toonSurface = { outline: false }
        drum.add(stud)
      }
    }
    return { unit, drum }
  }

  // Main wheel in front; two neighbours suggest the corridor row.
  const main = buildUnit()
  world.add(main.unit)
  const neighbours: Unit[] = []
  for (const x of [-1.25, 1.25]) {
    const u = buildUnit()
    u.unit.position.set(x, 0, -0.35)
    u.drum.rotation.y = x
    world.add(u.unit)
    neighbours.push(u)
  }

  const drumZone = new THREE.Mesh(
    new THREE.CylinderGeometry(DRUM_R + 0.2, DRUM_R + 0.2, DRUM_H + 0.3, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  drumZone.position.y = DRUM_Y
  world.add(drumZone)

  finishCraft(world,
    [goldMat, burnish(0xb55e14, 0xf4ae31, 0xffec8c, .72) + `
      col+=.046*(wash(P.xy*vec2(13.,156.))-.5);
    `],
    [copperMat, burnish(0x8f3b22, 0xed8546, 0xffcc78, .66)],
    [bronzeMat, burnish(0x9e451b, 0xd58532, 0xffdc71)],
    [axleMat, burnish(0x764425, 0xb68346, 0xefce83, .62)],
    [lacquerMat, satin(0x9c1526, 0xf64c2a, .16, .66)],
    [postMat, timber('y', 0xb34930, .64)],
    [[beamMat, eaveMat], timber('x', 0xac4229, .52)],
  )

  const pointer = createPointerRay(canvas, camera)
  /** Taps and swipes that start on the drum are the scene's; elsewhere the page scrolls. */
  const onDrum = (x: number, y: number) => pointer.hits(x, y, [drumZone])

  const resize = () => {
    const aspect = sizeStage(canvas, renderer, styleRenderer, camera)
    cameraHome.z = 3.5 + portraitBoost(aspect, 3.5)
  }

  const canAct = () => restoring || !ctx.isActive || ctx.isActive()

  addInteractionCue(drumZone, {
    kind: 'rotate', direction: [-1, 0],
    label: COPY.cueTurn,
    enabled: () => started && !disposed && !restoring && canAct() && step === 'ready',
  })
  addInteractionCue(drumZone, {
    kind: 'rotate', direction: [-1, 0], label: COPY.hintTurn, compact: true,
    enabled: () => started && !disposed && !restoring && canAct() && step === 'turn' && !settling,
  })
  addInteractionCue(drumZone, {
    kind: 'tap',
    label: COPY.cueStill,
    enabled: () => started && !disposed && !restoring && canAct() && step === 'still',
  })

  const completeScene = (fromWriting = false) => {
    if (!restoring && !ending.completing && !finishRequested) return
    if (!canAct() || step === 'done') return
    step = 'done'
    reverseHintT = 0
    spinHandle?.setEnabled(false)
    if (!restoring) { ctx.onProgress?.(3); if (disposed || !(canAct())) return }
    syncOverlayForStep()
    if (!restoring) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }

  const goStill = () => {
    if (!canAct() || step !== 'turn') return
    step = 'still'
    settling = false
    reverseHintT = 0
    spinHandle?.setEnabled(true)
    if (!restoring && !reachedStill) ctx.onProgress?.(2)
    else speed = 0
    reachedStill = true
    syncOverlayForStep()
  }

  const goTurn = () => {
    if (!canAct() || (step !== 'ready' && step !== 'still')) return
    const firstTurn = step === 'ready'
    step = 'turn'
    turnT = 0
    reverseHintT = 0
    if (!restoring && firstTurn) ctx.onProgress?.(1)
    else if (restoring) speed = TAP_PUSH // resumed mid-turn: let it coast down again
    syncOverlayForStep()
  }

  /**
   * Add clockwise speed; the first push that gets it going starts the turn.
   * A push the right way also answers a refused one, so its hint goes.
   */
  const push = (amount: number) => {
    if (!canAct() || step === 'done' || settling || amount <= 0) return
    const before = speed
    speed = Math.min(MAX_SPEED, speed + amount)
    if (before < START_SPEED && speed >= START_SPEED) {
      // Low, soft metal hum on the push that sets the drum turning.
      const reduced = ctx.isReducedMotion?.() ?? false
      fx.impact({ freqs: [196, 293.66, 392], duration: reduced ? 0.5 : 1.2, gain: 0.05 })
    }
    const refused = reverseHintT > 0
    reverseHintT = 0
    if ((step === 'ready' || step === 'still') && speed >= START_SPEED) goTurn()
    else if (refused) syncOverlayForStep()
  }

  /** While it turns, the button lets the drum slow to rest; then the still step begins. */
  const settle = () => {
    if (!canAct() || step === 'ready' || step === 'done' || settling) return
    if (drumPointerId !== null) return
    finishRequested = true
    if (step === 'still') { completeScene(); return }
    settling = true
    reverseHintT = 0
    syncOverlayForStep()
  }

  const onActionTap = () => {
    if (disposed) return
    fx.prepare()
    if (step !== 'done') push(TAP_PUSH)
  }

  let downX = 0
  let downY = 0
  let downOnDrum = false
  let drumPointerId: number | null = null
  let peakDrift = 0, startDistance = 0, strokeAngle = 0, pushed = false, multi = false
  const trackDrift = (e: PointerEvent) => {
    if (e.pointerId === drumPointerId) peakDrift = Math.max(peakDrift, Math.hypot(e.clientX - downX, e.clientY - downY))
  }
  const trackOverlap = (e: PointerEvent) => {
    if (drumPointerId !== null && e.pointerId !== drumPointerId) multi = true
  }
  const onHitDown = (e: PointerEvent) => {
    if (drumPointerId !== null) return
    fx.prepare()
    downX = e.clientX
    downY = e.clientY
    downOnDrum = canAct() && onDrum(e.clientX, e.clientY)
    drumPointerId = downOnDrum ? e.pointerId : null
    if (interactionB && downOnDrum) {
      peakDrift = 0
      pushed = multi = false
      strokeAngle = lastSpinAngle
      const left = drumZone.localToWorld(new THREE.Vector3(-DRUM_R, 0, 0)).project(camera)
      const right = drumZone.localToWorld(new THREE.Vector3(DRUM_R, 0, 0)).project(camera)
      const width = Math.abs(right.x - left.x) * canvas.getBoundingClientRect().width / 2
      startDistance = THREE.MathUtils.clamp(width * .4, 24, 40)
    }
    reverseAccum = 0
  }
  const onHitUp = (e: PointerEvent) => {
    if (e.pointerId !== drumPointerId) return
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY)
    const tap = interactionB ? !multi && !pushed && Math.max(peakDrift, moved) < 10 : moved < 12
    if (downOnDrum && tap && onDrum(e.clientX, e.clientY)) {
      if (step !== 'done') push(TAP_PUSH)
    }
    downOnDrum = false
    drumPointerId = null
  }
  const onHitCancel = (e?: PointerEvent) => {
    if (drumPointerId !== null && e && e.pointerId !== drumPointerId) return
    downOnDrum = false
    drumPointerId = null
  }
  const onInputBlur = () => onHitCancel()

  const wireGestures = () => {
    if (interactionB) {
      hitLayer.addEventListener('pointermove', trackDrift)
      window.addEventListener('pointerdown', trackOverlap, true)
    }
    hitLayer.addEventListener('pointerdown', onHitDown)
    hitLayer.addEventListener('pointercancel', onHitCancel)
    hitLayer.addEventListener('lostpointercapture', onHitCancel)
    window.addEventListener('blur', onInputBlur)
    stopClaim = claimObjectTouches(hitLayer, onDrum)
    spinHandle = gestures.createSpin({
      startsOn: onDrum,
      onAngle: (angle) => {
        const delta = angle - lastSpinAngle
        lastSpinAngle = angle
        if (settling) return
        const drive = clockwiseImpulse(delta)
        if (drive > 0) {
          if (interactionB) {
            if (multi || drumPointerId === null) return
            if (step === 'ready' || step === 'still') {
              // The gesture reports angle relative to layer width. Convert
              // back to net CSS pixels so a slow push cannot decay mid-drag.
              const distance = (strokeAngle - angle) * (hitLayer.clientWidth || 1) / (2 * Math.PI)
              if (distance + 1e-6 < startDistance) return
              pushed = true
              push(START_SPEED * Math.max(1, distance / startDistance))
              return
            }
            pushed = true
          }
          push(drive * SWIPE_GAIN)
          return
        }
        // Reverse drag: the drum does not follow; say so once per stroke,
        // for a moment (see REVERSE_HINT_SECONDS).
        reverseAccum += delta
        if (reverseAccum > REVERSE_HINT_RAD) {
          reverseAccum = -Infinity
          refuseWobble = 1
          reverseHintT = REVERSE_HINT_SECONDS
          syncOverlayForStep()
        }
      },
    })
    spinHandle.mount(hitLayer, {})
    handles.push(spinHandle)
    hitLayer.addEventListener('pointerup', onHitUp)
    actionBtn.addEventListener('click', onActionTap)
    finishButton.addEventListener('click', settle)
  }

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
      if (initial >= 1) goTurn()
      if (initial >= 2) goStill()
      if (initial >= 3) completeScene()
      restoring = false
      syncOverlayForStep()
    },
    update(dt: number) {
      if (disposed || !started) return
      if (!canAct()) {
        onHitCancel()
        spinHandle?.setEnabled(false)
        return
      }
      spinHandle?.setEnabled(step !== 'done' && !settling)
      for (const h of handles) h.update(dt)
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001

      // Exponential drag + light friction: the drum coasts, then settles
      // (sooner once asked to stop).
      const drag = 0.55 + (settling ? SETTLE_DRAG : 0)
      speed = Math.max(0, speed * Math.exp(-dt * drag) - dt * 0.12)
      if (reduced) speed = Math.min(speed, 1.5)
      if (step === 'turn') {
        const early = turnT < SETTLE_AFTER_SECONDS
        turnT += dt
        if (speed < STILL_SPEED) { if (finishRequested) completeScene(); else goStill() }
        else if (early && turnT >= SETTLE_AFTER_SECONDS) syncOverlayForStep()
      }
      if (reverseHintT > 0) {
        reverseHintT = Math.max(0, reverseHintT - dt)
        if (reverseHintT === 0) syncOverlayForStep()
      }
      main.drum.rotation.y += CLOCKWISE_FROM_ABOVE * speed * dt

      // Refused reverse push: a tiny shake, no rotation.
      refuseWobble = Math.max(0, refuseWobble - dt * 3)
      main.drum.position.x = reduced ? 0 : Math.sin(refuseWobble * 30) * 0.01 * refuseWobble

      camera.position.set(
        cameraHome.x + Math.sin(t * 0.12) * 0.08,
        cameraHome.y,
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
      stopResize()
      stopClaim()
      if (interactionB) {
        hitLayer.removeEventListener('pointermove', trackDrift)
        window.removeEventListener('pointerdown', trackOverlap, true)
      }
      hitLayer.removeEventListener('pointerdown', onHitDown)
      hitLayer.removeEventListener('pointerup', onHitUp)
      hitLayer.removeEventListener('pointercancel', onHitCancel)
      hitLayer.removeEventListener('lostpointercapture', onHitCancel)
      window.removeEventListener('blur', onInputBlur)
      actionBtn.removeEventListener('click', onActionTap)
      finishButton.removeEventListener('click', settle)
      for (const h of handles) h.dispose()
      handles.length = 0
      fx.dispose()
      styleRenderer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      disposeTree(world)
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

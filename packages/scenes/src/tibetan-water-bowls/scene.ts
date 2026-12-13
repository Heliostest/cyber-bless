import { isInteractionB } from '@wbr/shared/interaction-variant'
import { sceneProductCopy, sceneTemplate } from '../scene-localization'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createPosePlacement } from '../pose-placement'
import { createTouchTarget, insideCanvas } from '../touch-target'
import { addStageLights, CEL_STYLE, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'
import { createWaterBowlsModel } from './model'
import { createSurfaceRipple } from '@wbr/scene-runtime/soft-plume'

const TOTAL_STEPS = 9
// Build a template when it is used; cached modules outlive the bounded composition registry.
const actionCopy = (i: number) => i === 0 ? '提起水壶' : i < 8 ? sceneTemplate("为第{p0}碗添水", { p0: i }) : '收回水壶'
const hintCopy = (i: number) => i === 0 ? '拿住水壶，提到左边第一只供碗上方的标记处。' : i < 8
  ? sceneTemplate("拿住水壶，移到左起第{p0}只供碗上方的标记处，到位后会为这一碗添水，留出碗沿。{p1}", { p0: i, p1: sceneProductCopy(i < 7 ? '这一碗添好后，再继续下一碗。' : '七碗添好后，再收回水壶。') })
  : i === 8 ? '拿住水壶，放回供台一侧的标记处。' : '七碗清水齐整安放，愿这份供养承载利益众生的心意。'
const movingCopy = (i: number) => i === 0 ? '提起盛着清水的水壶……' : i < 8 ? sceneTemplate("细水落入第{p0}只供碗，留出碗沿……", { p0: i }) : '水壶回到供台一侧……'
const ease = (t: number) => t * t * (3 - 2 * t)

export function createTibetanWaterBowls(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  const ACTIONS = Array.from({ length: TOTAL_STEPS }, (_, i) => actionCopy(i))
  ;[...ACTIONS, ...Array.from({ length: TOTAL_STEPS + 1 }, (_, i) => hintCopy(i)), ...Array.from({ length: TOTAL_STEPS }, (_, i) => movingCopy(i))].forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at = 0
  let lifecycleVersion = 0, callbackVersion = 0, stopResize = () => {}
  let motion: { step: number; time: number; from: number; placed: boolean; sounded?: boolean; flowing?: boolean } | null = null
  let amount = 0, invalid = false
  const active = () => started && !disposed && (ctx.isActive?.() ?? true), inputActive = () => active() && !notifying
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: '清水七供', stepsAria: '清水七供步骤', action: ACTIONS[0]! }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const { scene, renderer } = createWarmStage(canvas), camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'tibetan-water-bowls', label: '清水七供' }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xf0f7f2, ground: 0xc6c0a2, key: 0xfff1d6, rim: 0xe0f5ff, keyPosition: [-3, 5, 4], keyIntensity: 2.0, rimIntensity: .8 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0004; lights.key.shadow.normalBias = .008; lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 15 })
  const model = createWaterBowlsModel(); scene.add(model.root)
  const ripple = createSurfaceRipple({ radius: .12, maxRings: 4, color: 0xeef9fb, opacity: .52, duration: .95 })
  scene.add(ripple.root)
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const phase = (step: number) => step === 0 ? 0 : step < 8 ? 1 : step === 8 ? 2 : 3
  const pose = (step: number, n: number) => { amount = n; model.pose(phase(step), phase(step) === 1 ? (step - 1 + n) / 7 : n); matrices() }
  const restore = () => pose(at, 0)
  // Each pouring target is the current bowl's prepared tilt, before its water
  // starts flowing. pose(step,1) has already advanced to the following bowl.
  const placement = createPosePlacement(canvas, camera, {
    roots: ACTIONS.map(() => model.jug), targets: ACTIONS.map(() => model.jug),
    anchors: ACTIONS.map(() => model.anchors[0]!),
    pose(step, n) { pose(step, phase(step) === 1 ? .12 * n : n) },
  }, scene)
  const tiltStart = new THREE.Vector2(), tiltAxis = new THREE.Vector2()
  let heldGuide: THREE.Vector3 | undefined
  const isTilt = (step: number) => interactionB && phase(step) === 1
  function tiltGuide(i: number) {
    if (heldGuide) return heldGuide.clone()
    const rect = canvas.getBoundingClientRect()
    const from = model.jug.localToWorld(new THREE.Vector3(...model.anchors[0]!)).project(camera)
    const goal = placement.destination(i).project(camera)
    const axis = new THREE.Vector2((goal.x-from.x)*rect.width, (from.y-goal.y)*rect.height).normalize()
    return from.set(from.x + axis.x * 40 / rect.width, from.y - axis.y * 40 / rect.height, from.z).unproject(camera)
  }
  function moveJug(x: number, y: number) {
    if (!isTilt(at)) return placement.move(x,y)
    if (!insideCanvas(canvas,x,y)) return false
    const delta = new THREE.Vector2(x,y).sub(tiltStart)
    const along = delta.dot(tiltAxis)
    const aligned = Math.abs(delta.cross(tiltAxis)) <= 12
    pose(at, aligned ? .12 * THREE.MathUtils.clamp(along / 20, 0, 1) : 0)
    return aligned && along >= 20 - 1e-6
  }
  const removeCues = ACTIONS.map((label, i) => addInteractionCue(model.jug, { kind: 'drag', destination: () => isTilt(i) ? tiltGuide(i) : placement.destination(i), targetLabel: i > 0 && i < 8 ? sceneTemplate("第{p0}碗上方", { p0: i }) : '水壶落位处', label, anchor: model.anchors[0], priority: 3, enabled: () => inputActive() && !motion && at === i }))
  const touch = createTouchTarget(canvas, camera, scene)
  const reset = () => { heldGuide = undefined; placement.cancel(); invalid = false; if (!motion && !disposed) restore() }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) { if (motion || at === TOTAL_STEPS || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); return touch.hit(x, y, model.roots[phase(at)]!, { radius: 22 }) },
    onStart(x, y) {
      if (!prepareInput()) { pointer.cancel(); return }
      invalid = false
      if (isTilt(at)) {
        tiltStart.set(x,y)
        heldGuide = tiltGuide(at)
        const from = model.jug.localToWorld(new THREE.Vector3(...model.anchors[0]!)).project(camera)
        const goal = placement.destination(at).project(camera), rect = canvas.getBoundingClientRect()
        tiltAxis.set((goal.x-from.x)*rect.width, (from.y-goal.y)*rect.height).normalize()
      } else if (!placement.begin(at, x, y)) pointer.cancel()
    },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; return }
      if (!invalid && moveJug(x, y) && pointer.finish()) commitJug()
    },
    onRelease(x, y) {
      if (!invalid && moveJug(x, y)) commitJug(); else reset()
    }, onCancel: reset,
  })
  function commitJug() {
    heldGuide = undefined
    if (!isTilt(at)) placement.capture()
    advance(true)
  }
  const sync = () => {
    if (motion || at === TOTAL_STEPS) delete ui.hintEl.dataset.ready
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at, TOTAL_STEPS); ui.actionBtn.hidden = at === TOTAL_STEPS; ui.actionBtn.disabled = !inputActive() || !!motion || at === TOTAL_STEPS
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < TOTAL_STEPS ? 'auto' : 'none'
    setSafeText(ui.actionBtn, actionCopy(Math.min(at, TOTAL_STEPS - 1)), safe); setSafeText(ui.hintEl, motion ? movingCopy(motion.step) : hintCopy(at), safe)
  }
  function withHostCallbacks(work: () => void) { notifying = true; callbackVersion = lifecycleVersion; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const version = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && version === lifecycleVersion }
  function soundWater(short = false) {
    if (!motion || phase(motion.step) !== 1) return
    // Only accepted motion observes the stream: resize/restore also call pose.
    if ((short || model.stream.visible) && !motion.sounded) {
      motion.sounded = true
      withHostCallbacks(() => {
        feedback.sound('water', { duration: short ? .12 : .8, strength: .55 })
        feedback.sound('metal', { duration: short ? .10 : .38, strength: .18 })
      })
    }
    if (!model.stream.visible && motion.flowing) feedback.stop()
    motion.flowing = model.stream.visible
  }
  function syncRipple() {
    const quiet = ctx.isReducedMotion?.() ?? false
    if (!quiet && motion && phase(motion.step) === 1 && model.stream.visible) {
      const idx = THREE.MathUtils.clamp(motion.step - 1, 0, model.waters.length - 1)
      const w = model.waters[idx]!
      w.geometry.computeBoundingBox()
      const box = w.geometry.boundingBox!
      const topY = w.position.y + box.max.y + model.root.position.y + .002
      const waterRadius = Math.max(.07, (box.max.x - box.min.x) * .5 * w.scale.x)
      ripple.root.position.set((idx - 3) * .394, topY, .2)
      ripple.root.scale.setScalar(THREE.MathUtils.clamp((waterRadius - .006) / .12, .72, 1.32))
      ripple.setContinuous(true, 0, 0)
    } else {
      ripple.setContinuous(false)
    }
  }
  function settle() {
    if (!inputActive() || !motion) return
    ripple.setContinuous(false)
    placement.cancel(); at = motion.step + 1; motion = null; restore()
    withHostCallbacks(() => {
      ctx.onProgress?.(at); if (!callbackActive()) return
      feedback.impact({ freqs: [[329.63,392,440][at-1] ?? 329.63], duration: .09, gain: .003, type: 'sine' })
      if (at === TOTAL_STEPS && callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    })
  }
  function advance(placed = false) { if (!inputActive() || (pointer.isBusy() && !placed) || motion || at === TOTAL_STEPS) return; motion = { step: at, time: 0, from: amount, placed }; sync(); if (ctx.isReducedMotion?.()) { soundWater(true); settle() } }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at === TOTAL_STEPS || !prepareInput()) return; advance() }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(0,1.2,0), direction = new THREE.Vector3(.6,4.6,7).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target);camera.updateMatrixWorld(true)
    const inverse=camera.quaternion.clone().invert(),tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let distance=3.4
    // Frame the elevated altar, Buddha, all seven bowls and complete jug paths.
    for(const x of[-1.9,1.9])for(const y of[-.012,2.5])for(const z of[-.8,1.1]){const p=new THREE.Vector3(x,y,z).sub(target).applyQuaternion(inverse);distance=Math.max(distance,p.z+Math.abs(p.x)/(tangent*aspect*.86),p.z+Math.abs(p.y)/(tangent*.86))}
    camera.position.copy(target).addScaledVector(direction,distance);camera.lookAt(target);matrices()
  }
  restore(); sync()
  return {
    start() {
      if (started || disposed) return
      started = true; const initial = ctx.initialProgress ?? 0; at = Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, TOTAL_STEPS) : 0
      restore(); resize(); stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      feedback.update()
      if (!active()) { lifecycleVersion++; pointer.cancel(); if (!suspended) { suspended = true; sync() }; return }
      if (notifying) return
      if (suspended) { suspended = false; sync() }
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      if (motion) {
        const pouring = phase(motion.step) === 1
        motion.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, motion.time + delta / (pouring ? 1 : motion.placed ? .35 : 1.2))
        const eased = ease(motion.time)
        if (motion.placed && pouring && !interactionB) {
          if (motion.time <= .2) { const entering = ease(motion.time / .2); pose(motion.step, .12 * entering); placement.settle(entering) }
          else { placement.settle(1); pose(motion.step, .12 + .88 * ease((motion.time - .2) / .8)) }
        } else { pose(motion.step, motion.from + (1 - motion.from) * eased); placement.settle(eased) }
        soundWater()
        syncRipple()
        if (motion.time === 1) settle()
      } else {
        ripple.setContinuous(false)
      }
      if (active()) { const quiet = ctx.isReducedMotion?.() ?? false; model.updateLiquid(delta, quiet); ripple.update(delta, quiet); matrices(); lights.key.shadow.normalBias = .03; style.render() }
    },
    dispose() {
      if (disposed) return
      disposed = true; lifecycleVersion++; pointer.dispose(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); ripple.dispose(); model.dispose(); disposeTree(model.root); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

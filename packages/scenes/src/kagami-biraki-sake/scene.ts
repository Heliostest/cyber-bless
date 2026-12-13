import { isInteractionB } from '@wbr/shared/interaction-variant'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createPosePlacement } from '../pose-placement'
import { createTouchTarget, insideCanvas } from '../touch-target'
import { completesDirectionalDrag, directionalAxes, updateDirectionalDragHint } from '../directional-drag'
import { addStageLights, CEL_STYLE, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'
import { createKagamiBirakiModel } from './model'
import { createSurfaceRipple } from '@wbr/scene-runtime/soft-plume'

type Checkpoint = 0 | 1 | 2 | 3
const ACTIONS = ['取起木槌', '轻叩盖缝', '收回木槌']
const HINTS = ['拿住木槌，把它移到盖缝一端上方的提示位置。','向下短拖，用木槌轻叩已经松好的盖缝。','拿住木槌，把它移回樽旁的提示位置。','樽盖已轻轻打开，把对新开始的祝愿留在此刻。']
const MOVING = ['拿起系着红白带的木槌……','轻叩盖缝，樽盖缓缓分开……','收回木槌，让祝愿停留片刻……']
const ease = (t: number) => t * t * (3 - 2 * t)

export function createKagamiBirakiSake(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  ;[...ACTIONS, ...HINTS, ...MOVING].forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at: Checkpoint = 0
  let lifecycleVersion = 0, callbackVersion = 0, stopResize = () => {}
  let motion: { step: 0 | 1 | 2; time: number; from: number; arrived?: boolean; sounded?: boolean; echoRipple?: boolean } | null = null
  let amount = 0, moved = false, invalid = false, pathTravel = 0, maxCross = 0, maxAlong = 0, minAlong = 0, backtrack = 0, along = 0
  const active = () => started && !disposed && (ctx.isActive?.() ?? true), inputActive = () => active() && !notifying
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: '开樽祝愿', stepsAria: '开樽祝愿步骤', action: ACTIONS[0]! }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const { scene, renderer } = createWarmStage(canvas), camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'kagami-biraki-sake', label: '开樽祝愿' }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xf4faf5, ground: 0xc2bc9e, key: 0xfff5e0, rim: 0xe4f7ff, keyPosition: [-3, 5, 4], keyIntensity: 1.85, rimIntensity: .76 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0004; lights.key.shadow.normalBias = .008; lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 15 })
  const model = createKagamiBirakiModel(); scene.add(model.root)
  const ripple = createSurfaceRipple({ radius: .49, maxRings: 4, color: 0xfff5d6, opacity: .56, duration: 1.8 })
  model.root.updateMatrixWorld(true)
  ripple.root.position.copy(model.cask.localToWorld(new THREE.Vector3(0, .833, 0)))
  scene.add(ripple.root)
  const placementSteps = new Set([0,2])
  const placement = createPosePlacement(canvas, camera, model, scene)
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const pose = (step: number, n: number) => { amount = n; model.pose(step,n); matrices() }
  const restore = (resetFluid = true) => { if (resetFluid) model.resetLiquid(); pose(at, 0) }
  const directions: [number, number][] = [[0,-1],[0,1],[-1,0]]
  const removeCues = model.targets.map((target, i) => addInteractionCue(target!, { kind: 'drag', ...(placementSteps.has(i) ? { destination: () => placement.destination(i), targetLabel: '当前安放位置' } : { direction: directions[i] }), label: ACTIONS[i]!, anchor: model.anchors[i], priority: 3, enabled: () => inputActive() && !motion && at === i }))
  const touch = createTouchTarget(canvas, camera, scene), down = new THREE.Vector2(), previous = new THREE.Vector2()
  const lift = new THREE.Vector2()
  function movePlacement(x: number, y: number) {
    if (placement.move(x,y)) return true
    if (!interactionB || at !== 0 || !insideCanvas(canvas,x,y)) return false
    const delta = new THREE.Vector2(x-down.x,y-down.y)
    const target = placement.destination(0).project(camera)
    const r = canvas.getBoundingClientRect()
    const goalX = r.left + (1+target.x)*r.width/2, goalY = r.top + (1-target.y)*r.height/2
    return delta.dot(lift) > lift.lengthSq() / 2 && delta.distanceTo(lift) <= 12
      && !touch.occluded(x,y,model.roots[0]!) && !touch.occluded(goalX,goalY,model.roots[0]!)
  }
  const axes = (dx: number, dy: number) => directionalAxes(directions[at]!, dx, dy)
  const reset = () => { placement.cancel(); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (!motion && !disposed) restore(); updateDirectionalDragHint(ui.hintEl, false, HINTS[at]!, safe) }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) { if (motion || at === 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); return touch.hit(x, y, model.roots[at]!, { radius: 22 }) },
    onStart(x, y) { if (!prepareInput()) { pointer.cancel(); return }; down.set(x, y); previous.copy(down); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (placementSteps.has(at)) {
        const began = placement.begin(at,x,y)
        if (interactionB && !began) { pointer.cancel(); return }
        if (interactionB && at === 0) {
          const start = model.targets[0]!.localToWorld(new THREE.Vector3(...model.anchors[0]!)).project(camera)
          const goal = placement.destination(0).project(camera), r = canvas.getBoundingClientRect()
          lift.set((goal.x-start.x)*r.width/2,(start.y-goal.y)*r.height/2)
        }
      }
    },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; return }
      if (placementSteps.has(at)) { if (!invalid && movePlacement(x,y) && pointer.finish()) { placement.capture(); advance(true) }; return }
      pathTravel += Math.hypot(x - previous.x, y - previous.y); previous.set(x, y)
      const [a, cross] = axes(x - down.x, y - down.y); along = a!; moved = true
      maxAlong = Math.max(maxAlong, along); minAlong = Math.min(minAlong, along); backtrack = Math.max(backtrack, maxAlong - along); maxCross = Math.max(maxCross, Math.abs(cross!))
      // Held movement previews the current object; cancellation restores all contents.
      pose(at, THREE.MathUtils.clamp(along / 60, 0, 1) * .20)
      updateDirectionalDragHint(ui.hintEl, !invalid && completesDirectionalDrag({ along, end: along, maxAlong, minAlong, backtrack, maxCross, cross: cross!, travel: pathTravel }), HINTS[at]!, safe)
    },
    onRelease(x, y) {
      const [end, cross] = axes(x - down.x, y - down.y), travel = pathTravel + Math.hypot(x - previous.x, y - previous.y)
      const valid = placementSteps.has(at) ? !invalid && movePlacement(x,y) : !invalid && moved && completesDirectionalDrag({ along, end: end!, maxAlong, minAlong, backtrack, maxCross, cross: cross!, travel })
      if (valid) { if (placementSteps.has(at)) placement.capture(); advance(true) } else reset()
    }, onCancel: reset,
  })
  const sync = () => {
    if (motion || at === 3) delete ui.hintEl.dataset.ready
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at, 3); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !inputActive() || !!motion || at === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 3 ? 'auto' : 'none'
    setSafeText(ui.actionBtn, ACTIONS[Math.min(at, 2)]!, safe); setSafeText(ui.hintEl, motion ? MOVING[motion.step]! : HINTS[at]!, safe)
  }
  function withHostCallbacks(work: () => void) { notifying = true; callbackVersion = lifecycleVersion; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const version = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && version === lifecycleVersion }
  function soundMallet(short = false) {
    if (!motion || motion.step !== 1) return
    const quiet = ctx.isReducedMotion?.() ?? false
    if (!motion.sounded && (short || amount >= .4)) {
      motion.sounded = true
      if (!short && !quiet) { ripple.trigger(0, .14, 1); model.strikeSake(1, false) }
      withHostCallbacks(() => {
        feedback.sound('woodTap', { duration: short ? .10 : .18, strength: .55 })
        feedback.sound('hollow', { duration: short ? .12 : .28, strength: .42 })
        feedback.sound('water', { duration: short ? .12 : .55, strength: .28 })
      })
    }
    if (!short && !quiet && motion.sounded && !motion.echoRipple && amount >= .56) {
      motion.echoRipple = true
      ripple.trigger(0, 0, .62)
      model.strikeSake(.78, true)
    }
  }
  function settle() {
    if (!inputActive() || !motion) return
    at = (motion.step + 1) as Checkpoint; motion = null; restore(false)
    withHostCallbacks(() => {
      ctx.onProgress?.(at); if (!callbackActive()) return
      feedback.impact({ freqs: [[329.63,392,440][at-1] ?? 329.63], duration: .09, gain: .003, type: 'sine' })
      if (at === 3 && callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    })
  }
  function advance(placed = false) { if (!inputActive() || (pointer.isBusy() && !placed) || motion || at === 3) return; motion = { step: at, time: 0, from: amount, arrived: placed }; sync(); if (ctx.isReducedMotion?.()) { soundMallet(true); settle() } }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return; advance() }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(-0.08,.88,.12), direction = new THREE.Vector3(2,4.8,7).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target);camera.updateMatrixWorld(true)
    const inverse=camera.quaternion.clone().invert(),tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let distance=3.4
    // Frame the cask stand, cask, supported lid halves, wooden mallet tray, and complete mallet paths.
    for(const x of[-1.52,1.18])for(const y of[-.012,2.14])for(const z of[-.95,1.50]){const p=new THREE.Vector3(x,y,z).sub(target).applyQuaternion(inverse);distance=Math.max(distance,p.z+Math.abs(p.x)/(tangent*aspect*.86),p.z+Math.abs(p.y)/(tangent*.86))}
    camera.position.copy(target).addScaledVector(direction,distance);camera.lookAt(target);matrices()
  }
  restore(); sync()
  return {
    start() {
      if (started || disposed) return
      started = true; const initial = ctx.initialProgress ?? 0; at = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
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
        motion.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, motion.time + delta / (motion.arrived ? .32 : 2.5))
        const eased=ease(motion.time)
        pose(motion.step, motion.from+(1-motion.from)*eased); placement.settle(eased); soundMallet(); if (motion.time === 1) settle()
      }
      if (active()) {
        const reducedNow = ctx.isReducedMotion?.() ?? false
        model.updateLiquid(delta, reducedNow)
        ripple.update(delta, reducedNow)
        matrices(); lights.key.shadow.normalBias = .03; style.render()
      }
    },
    dispose() {
      if (disposed) return
      disposed = true; lifecycleVersion++; pointer.dispose(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); ripple.dispose(); model.dispose(); disposeTree(model.root); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

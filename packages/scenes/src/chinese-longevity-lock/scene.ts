import { isInteractionB } from '@wbr/shared/interaction-variant'
import { createCloseInspection } from '../close-inspection'
import { insideCanvas } from '../touch-target'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createFreePlacementPointer } from '../free-placement-pointer'
import { createPosePlacement } from '../pose-placement'
import { addKeyboardPlacementInspection, setPlacementHint } from '../placement-inspection'
import { createTouchTarget } from '../touch-target'
import { completesDirectionalDrag, directionalAxes, updateDirectionalDragHint } from '../directional-drag'
import { addStageLights, CEL_STYLE, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'
import { createLongevityLockModel } from './model'

type Checkpoint = 0 | 1 | 2 | 3
const ACTIONS = ['托起银锁', '移向礼匣', '收妥寄安']
const HINTS = ["握住承板，托起锁饰到上方提示位置。","握住承板，挪到敞口礼匣上方的提示范围。","把银锁连同承板挪到礼匣内垫的提示范围，轻轻落稳。","银锁已收妥，愿孩子平安长大。"]
const MOVING = ['银锁与棉项绳随承板轻轻托起……','锁饰缓缓移向敞开的礼匣……','承板轻轻落稳，留一份平安祝愿……']
const ease = (t: number) => t * t * (3 - 2 * t)
// Product micro-motion (all off with reduced motion), on an inner carrier node only:
// a faint light across the silver face now and then while idle, and one short
// rebound of the carrier when it settles, started with the completion tone.
const IDLE_EVERY = 7, IDLE_SWEEP = 1.3, IDLE_GAIN = .24, LANDING = .34, REBOUND = .03

export function createLongevityLock(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  ;[...ACTIONS, ...HINTS, ...MOVING].forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at: Checkpoint = 0
  let lifecycleVersion = 0, callbackVersion = 0, stopResize = () => {}
  let motion: { step: 2; time: number; from: number; arrived: boolean } | null = null
  let amount = 0, moved = false, invalid = false, pathTravel = 0, maxCross = 0, maxAlong = 0, minAlong = 0, backtrack = 0, along = 0
  let inspection: ReturnType<typeof createCloseInspection> | undefined
  const active = () => started && !disposed && (ctx.isActive?.() ?? true), inputActive = () => active() && !notifying
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: '银锁寄安', stepsAria: '银锁寄安步骤', action: ACTIONS[0]! }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const { scene, renderer } = createWarmStage(canvas), camera = new THREE.PerspectiveCamera(28, 1, .08, 60)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'chinese-longevity-lock', label: '银锁寄安' }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xfff8f2, ground: 0xf0dce2, key: 0xfff2e0, rim: 0xffe4ef, keyPosition: [-6.2, 10.2, 5.2], keyIntensity: 1.18, hemiIntensity: 1.08, ambientIntensity: .34, rimIntensity: .62 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0004; lights.key.shadow.normalBias = .008; lights.key.shadow.radius = 5.2
  Object.assign(lights.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 24 })
  const model = createLongevityLockModel({ isActive: active, isReducedMotion: () => !!ctx.isReducedMotion?.() }); scene.add(model.root)
  // All three legacy pickup poses now share one destination. Let placement
  // measure the span from the restored checkpoint to that final contact.
  const placement = createPosePlacement(canvas, camera, variantB ? {
    ...model,
    anchors: model.anchors.map(() => model.anchors[2]!),
    pose: (step, n) => model.pose(n === 1 ? 2 : step, n),
  } : model, scene), spatialSteps = new Set([0,1,2])
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const pose = (step: number, n: number) => { amount = n; model.pose(step,n); matrices() }
  const restore = () => { pose(at, 0);; placement.restoreCheckpoint(at); matrices() }
  const directions: [number, number][] = [[0,-1],[1,0],[0,1]]
  const removeCues = model.targets.map((target, i) => addInteractionCue(target!, { kind: 'drag', destination: () => placement.destination(2), targetLabel: '当前安放位置', label: ACTIONS[2]!, anchor: model.anchors[2], priority: 3, enabled: () => !!inspection?.canPlace() && inputActive() && !motion && at === i }))
  const touch = createTouchTarget(canvas, camera, scene), down = new THREE.Vector2(), previous = new THREE.Vector2()
  const axes = (dx: number, dy: number) => directionalAxes(directions[at]!, dx, dy)
  let idle = 0, landing = -1
  const sweep = model.sweep
  /** Return every product micro-motion to rest. */
  const calm = () => {
    idle = 0; landing = -1
    model.motion.position.set(0, 0, 0); model.motion.quaternion.identity(); model.motion.scale.setScalar(1); model.motion.updateMatrixWorld(true)
    sweep.uSweep.value = -1; sweep.uSweepGain.value = 0
    model.calmCord()
  }
  const reset = () => { calm(); placement.cancel(); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (!motion && !disposed) restore(); updateDirectionalDragHint(ui.hintEl, false, HINTS[at === 3 ? 3 : 2]!, safe) }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const inspectRotate = (dx:number,dy:number) => { if (!invalid) placement.rotate(dx * .012, dy * .012) }
  const pointer = createFreePlacementPointer(ui.hitLayer, canvas, {
    isActive: () => inputActive() && !!inspection?.canPlace(),
    canStart(x, y) { if (motion || at === 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); return touch.hit(x,y,model.roots[at]!) },
    onStart(x, y) {
      if (!prepareInput()) { pointer.cancel(); return }
      invalid = false
      if (!placement.begin(variantB ? at : 2, x, y)) pointer.cancel()
    },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; return }
      if (!invalid && placement.move(x, y) && pointer.finish()) { placement.capture(); advance(true) }
    },
    onRelease(x, y) {
      if (!invalid && placement.move(x, y)) { placement.capture(); advance(true) }
      else if (invalid || !insideCanvas(canvas,x,y)) reset()
      else placement.release()
    },
    onRotate: inspectRotate,
    onRebase(x, y) { if (!invalid) placement.rebase(x, y) },
    onInspectEnd() { placement.release() },
    onCancel: reset,
  })
  const sync = () => {
    if (motion || at === 3) delete ui.hintEl.dataset.ready
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at === 3 ? 1 : 0, 1); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !inputActive() || !!motion || at === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 3 ? 'auto' : 'none'
    setSafeText(ui.actionBtn, ACTIONS[2]!, safe); setPlacementHint(ui.hintEl, motion ? MOVING[motion.step]! : HINTS[at === 3 ? 3 : 2]!, !motion && at < 3, safe)
    inspection?.decorate(at === 3)
  }
  inspection = createCloseInspection({ canvas, scene, camera, actor: model.actor, ui, isActive: () => inputActive() && !motion, isReducedMotion: () => !!ctx.isReducedMotion?.(), prepare: prepareInput, safe, changed: sync })
  function withHostCallbacks(work: () => void) { notifying = true; callbackVersion = lifecycleVersion; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const version = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && version === lifecycleVersion }
  function settle() {
    if (!inputActive() || !motion) return
    placement.settle(1); placement.cancel(); at = 3; motion = null; restore()
    // The rebound starts with the completion tone below.
    if (!ctx.isReducedMotion?.()) { calm(); landing = 0 }
    withHostCallbacks(() => {
      ctx.onProgress?.(at); if (!callbackActive()) return
      feedback.impact({ freqs: [[329.63,392,440][at-1] ?? 329.63], duration: .09, gain: .003, type: 'sine' })
      if (at === 3 && callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    })
  }
  function advance(placed = false) { if (!inspection?.canPlace() || !inputActive() || (pointer.isBusy() && !placed) || motion || at === 3) return; motion = { step: 2, time: 0, from: 0, arrived: placed }; sync(); if (ctx.isReducedMotion?.()) settle() }
  const action = () => {
    if (!inspection?.canPlace() || !inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return
    placement.capture(2); advance(true)
  }
  const blur = () => { lifecycleVersion++; calm(); inspection?.cancel(); pointer.cancel(); if (!motion) reset(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    calm(); inspection?.cancel()
    pointer.cancel(); if (!motion) reset()
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(-.02,.28,.05), direction = new THREE.Vector3(1.35,3.45,6.95).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target);camera.updateMatrixWorld(true)
    const inverse=camera.quaternion.clone().invert(),tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),p=new THREE.Vector3();let distance=2.9
    const fit=(box:THREE.Box3)=>{for(const x of[box.min.x,box.max.x])for(const y of[box.min.y,box.max.y])for(const z of[box.min.z,box.max.z]){p.set(x,y,z).sub(target).applyQuaternion(inverse);distance=Math.max(distance,p.z+Math.abs(p.x)/(tangent*aspect*.905),p.z+Math.abs(p.y)/(tangent*.905))}}
    // Frame the presentation mat, case, stand and the complete carrier at every placement checkpoint;
    // the scripted path is straight between them, so its ends bound it.
    fit(new THREE.Box3().setFromObject(model.mat)); fit(new THREE.Box3().setFromObject(model.box)); fit(new THREE.Box3().setFromObject(model.stand))
    const home=model.actor.position.clone(),turn=model.actor.quaternion.clone()
    model.actor.quaternion.identity()
    for(const[step,n]of[[0,0],[0,1],[1,1],[2,1]]as const){model.pose(step,n);fit(new THREE.Box3().setFromObject(model.actor))}
    model.actor.position.copy(home);model.actor.quaternion.copy(turn);model.root.updateMatrixWorld(true)
    camera.position.copy(target).addScaledVector(direction,distance);camera.lookAt(target);matrices()
    sync()
  }
  /** Idle light and settle rebound; both live on inner nodes and uniforms only. */
  function animate(delta: number) {
    if (ctx.isReducedMotion?.()) { if (landing >= 0 || idle > 0 || sweep.uSweepGain.value !== 0 || model.motion.position.lengthSq() > 0) calm(); return }
    let lift = 0
    if (landing >= 0) {
      landing += delta; const t = landing
      lift = t < .18 ? REBOUND * Math.sin(Math.PI * t / .18) : t < LANDING ? REBOUND * .3 * Math.sin(Math.PI * (t - .18) / (LANDING - .18)) : 0
      if (t >= LANDING) { landing = -1; lift = 0 }
    }
    model.motion.position.set(0, lift, 0)
    const quiet = !motion && landing < 0 && !pointer.isBusy()
    if (!quiet) { idle = 0; sweep.uSweep.value = -1; sweep.uSweepGain.value = 0; return }
    idle += delta
    const t = (idle - IDLE_EVERY) / IDLE_SWEEP
    if (t >= 1) { idle = 0; sweep.uSweep.value = -1; sweep.uSweepGain.value = 0 }
    else if (t >= 0) { sweep.uSweep.value = -.12 + 1.24 * t; sweep.uSweepGain.value = IDLE_GAIN * Math.sin(Math.PI * t) }
  }
  const stopInspection = addKeyboardPlacementInspection(ui.actionBtn,canvas,camera,model,placement,{isActive:()=>!!inspection?.canPlace()&&inputActive()&&!motion&&at < 3&&!pointer.isBusy(),step:()=>2,prepare:prepareInput,reset,rotate:(yaw,pitch)=>inspectRotate(yaw/.012,pitch/.012)})
  restore(); sync()
  return {
    start() {
      if (started || disposed) return
      started = true; const initial = ctx.initialProgress ?? 0; at = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
      restore(); resize(); if (!ctx.isReducedMotion?.()) void model.startCordPhysics()
      stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) { lifecycleVersion++; calm(); inspection?.cancel(); pointer.cancel(); if (!motion) reset(); if (!suspended) { suspended = true; sync() }; return }
      if (notifying) return
      if (suspended) { suspended = false; sync() }
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      inspection?.update(delta)
      if (motion) {
        motion.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, motion.time + delta / .42)
        const eased=ease(motion.time)
        pose(motion.step, motion.from+(1-motion.from)*eased); placement.settle(eased); matrices(); if (motion.time === 1) settle()
      }
      if (active()) { animate(delta); matrices(); if (!ctx.isReducedMotion?.()) model.stepCord(delta); matrices(); lights.key.shadow.normalBias = .03; style.render() }
      else if (landing >= 0 || idle > 0 || sweep.uSweepGain.value !== 0 || model.motion.position.lengthSq() > 0) calm()
    },
    dispose() {
      if (disposed) return
      disposed = true; lifecycleVersion++; inspection?.dispose(); pointer.dispose(); stopInspection(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); model.dispose(); disposeTree(model.root); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

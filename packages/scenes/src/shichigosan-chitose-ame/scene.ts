import { isInteractionB } from '@wbr/shared/interaction-variant'
import { createCloseInspection } from '../close-inspection'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createFreePlacementPointer } from '../free-placement-pointer'
import { createPosePlacement } from '../pose-placement'
import { addKeyboardPlacementInspection, setPlacementHint } from '../placement-inspection'
import { createTouchTarget, insideCanvas } from '../touch-target'
import { completesDirectionalDrag, directionalAxes, updateDirectionalDragHint } from '../directional-drag'
import { addStageLights, CEL_STYLE, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'
import { createChitoseAmeModel } from './model'

type Checkpoint = 0 | 1 | 2 | 3
const ACTIONS = ['提起糖袋', '递到孩子面前', '放低，让孩子接稳']
const HINTS = [
 '拿住提手，把装好的千岁饴提到提示位置。',
 '拿住提手，把糖袋移到孩子面前的提示位置。',
 '托住提手，把糖袋放低到孩子面前的提示位置，让孩子伸手接稳。',
 '孩子接住了千岁饴，愿往后的日子健康长久。',
]
const MOVING = ['提起红白千岁饴，把祝愿一起带上……', '将糖袋递到孩子面前……', '放低糖袋，孩子伸手接稳……']
const ease = (t: number) => t * t * (3 - 2 * t)

export function createChitoseAme(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  ;[...ACTIONS, ...HINTS, ...MOVING].forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at: Checkpoint = 0
  let lifecycleVersion = 0, callbackVersion = 0, stopResize = () => {}
  let motion: { step: 0 | 1 | 2; time: number; from: number; arrived?: boolean } | null = null
  let amount = 0, moved = false, invalid = false, pathTravel = 0, maxCross = 0, maxAlong = 0, minAlong = 0, backtrack = 0, along = 0
  let inspection: ReturnType<typeof createCloseInspection> | undefined
  const active = () => started && !disposed && (ctx.isActive?.() ?? true), inputActive = () => active() && !notifying
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: '千岁赠糖', stepsAria: '千岁赠糖步骤', action: ACTIONS[0]! }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const { scene, renderer } = createWarmStage(canvas), camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'shichigosan-chitose-ame', label: '千岁赠糖' }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xf2f8f1, ground: 0xb6ac88, key: 0xffefcf, rim: 0xdcf4ff, keyPosition: [-3, 5, 4], keyIntensity: 2.0, rimIntensity: .8 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0004; lights.key.shadow.normalBias = .008; lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 15 })
  const model = createChitoseAmeModel(); scene.add(model.root)
  const placement = createPosePlacement(canvas, camera, { ...model, anchors: model.anchors.map(anchor => anchor.toArray()) as [number,number,number][] }, scene)
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const pose = (step: number, n: number) => { amount = n; model.pose(step,n); matrices() }
  const restore = () => { pose(at, 0);; placement.restoreCheckpoint(at); matrices() }
  const handoff = variantB ? 1 : 2
  const carryStep = () => 2 as const
  const carrying = () => at < 3
  const directions: [number, number][] = [[0,-1],[1,0],[0,1]]
  const removeCues = model.targets.map((target, i) => addInteractionCue(target!, { kind: 'drag', destination: () => placement.destination(carryStep()), targetLabel: '当前安放位置', label: ACTIONS[variantB ? handoff : i]!, anchor: model.anchors[i]!.toArray(), priority: 3, enabled: () => !!inspection?.canPlace() && inputActive() && !motion && at < 3 && i === 2 }))
  const touch = createTouchTarget(canvas, camera, scene), down = new THREE.Vector2(), previous = new THREE.Vector2()
  const axes = (dx: number, dy: number) => directionalAxes(directions[at]!, dx, dy)
  const reset = () => { placement.cancel(); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (!motion && !disposed) restore(); updateDirectionalDragHint(ui.hintEl, false, HINTS[variantB && at < 3 ? handoff : at]!, safe) }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const inspectRotate = (dx:number,dy:number) => { if (!carrying()) return; placement.rotate(dx*.012,dy*.012);  matrices() }
  const topEdgeArrival = (x: number, y: number) => {
    if (!insideCanvas(canvas, x, y) || Math.hypot(x - down.x, y - down.y) < 16 || touch.occluded(x, y, model.bag)) return false
    matrices()
    const index = carryStep(), rect = canvas.getBoundingClientRect()
    const contact = model.targets[index]!.localToWorld(model.anchors[index]!.clone()).project(camera)
    const goal = placement.destination(index).project(camera)
    if (![contact.x, contact.y, contact.z, goal.x, goal.y, goal.z].every(Number.isFinite) || Math.abs(contact.z) > 1 || Math.abs(goal.z) > 1) return false
    const cx = rect.left + (contact.x + 1) * rect.width / 2, cy = rect.top + (1 - contact.y) * rect.height / 2
    const gx = rect.left + (goal.x + 1) * rect.width / 2, gy = rect.top + (1 - goal.y) * rect.height / 2
    return cy < rect.top && Math.hypot(cx - gx, cy - gy) <= 20
  }
  const pointer = createFreePlacementPointer(ui.hitLayer, canvas, {
    isActive: () => inputActive() && !!inspection?.canPlace(),
    canStart(x, y) { if (motion || at === 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); return touch.hit(x, y, model.roots[at]!, { radius: 22 }) },
    onStart(x, y) { if (!prepareInput()) { pointer.cancel(); return }; down.set(x, y); previous.copy(down); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (!placement.begin(carryStep(),x,y)) pointer.cancel() },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; return }
      if (!invalid && (placement.move(x,y) || topEdgeArrival(x,y)) && pointer.finish()) { placement.capture(); advance(true) };

    },
    onRelease(x, y) {
      const [end, cross] = axes(x - down.x, y - down.y), travel = pathTravel + Math.hypot(x - previous.x, y - previous.y)
      const valid = !invalid && (placement.move(x,y) || topEdgeArrival(x,y))
      if (valid) { placement.capture(); advance(true) } else if (!invalid && insideCanvas(canvas,x,y)) placement.release(); else reset()
    }, onRotate: inspectRotate,
    onRebase(x,y) { if (carrying()) placement.rebase(x,y) },
    onInspectEnd() { if (carrying()) { placement.release();  } else reset() }, onCancel: reset,
  })
  const sync = () => {
    if (motion || at === 3) delete ui.hintEl.dataset.ready
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at === 3 ? 1 : 0, 1); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !inputActive() || !!motion || at === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 3 ? 'auto' : 'none'
    setSafeText(ui.actionBtn, ACTIONS[handoff]!, safe); setPlacementHint(ui.hintEl, motion ? MOVING[motion.step]! : HINTS[at === 3 ? 3 : handoff]!, !motion && at < 3, safe)
    inspection?.decorate(at === 3)
  }
  inspection = createCloseInspection({ canvas, scene, camera, actor: model.bag, ui, isActive: () => inputActive() && !motion, isReducedMotion: () => !!ctx.isReducedMotion?.(), prepare: prepareInput, safe, changed: sync })
  function withHostCallbacks(work: () => void) { notifying = true; callbackVersion = lifecycleVersion; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const version = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && version === lifecycleVersion }
  function settle() {
    if (!inputActive() || !motion) return
    placement.settle(1); placement.cancel(); at = (motion.step + 1) as Checkpoint; motion = null; restore()
    withHostCallbacks(() => {
      ctx.onProgress?.(at); if (!callbackActive()) return
      feedback.impact({ freqs: [[329.63,392,440][at-1] ?? 329.63], duration: .09, gain: .003, type: 'sine' })
      if (at === 3 && callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    })
  }
  function advance(placed = false) { if (!inspection?.canPlace() || !inputActive() || (pointer.isBusy() && !placed) || motion || at === 3) return; motion = { step: carryStep(), time: 0, from: amount, arrived: placed }; sync(); if (ctx.isReducedMotion?.()) settle() }
  const action = () => { if (!inspection?.canPlace() || !inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return; if (carrying()) { matrices(); placement.capture(carryStep()); advance(true) } else advance() }
  const blur = () => { lifecycleVersion++; inspection?.cancel(); pointer.cancel(); if (!motion) { placement.cancel(); restore() }; sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    inspection?.cancel()
    if (!motion) { pointer.cancel(); placement.cancel(); restore() }
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(0, .95, 0), direction = new THREE.Vector3(1.6, 2.4, 7).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target); camera.updateMatrixWorld(true)
    const inverse = camera.quaternion.clone().invert(), tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), p = new THREE.Vector3(); let distance = 3.4
    const saved = amount
    const measured = new Map<THREE.Mesh, THREE.Matrix4>()
    for (const [step, n] of [0,1,2].flatMap(step=>Array.from({length:61},(_,i)=>[step,i/60])).concat([[3,0]])) {
      pose(step!, n!)
      model.subject.traverse(o => { const m = o as THREE.Mesh; if (!m.geometry) return
        // The head and clothes are rigid. Project their vertices again only when a pose moves them.
        const last = measured.get(m)
        if (last?.equals(m.matrixWorld)) return
        if (last) last.copy(m.matrixWorld)
        else measured.set(m, m.matrixWorld.clone())
        const vertices = m.geometry.getAttribute('position')
        for (let i = 0; i < vertices.count; i++) { p.fromBufferAttribute(vertices, i).applyMatrix4(m.matrixWorld).sub(target).applyQuaternion(inverse); distance = Math.max(distance, p.z + Math.abs(p.x) / (tangent * aspect * .86), p.z + Math.abs(p.y) / (tangent * .86)) }
      })
    }
    pose(at, saved); camera.position.copy(target).addScaledVector(direction, distance); camera.lookAt(target); matrices()
    sync()
  }
  const stopInspection = addKeyboardPlacementInspection(ui.actionBtn,canvas,camera,model,placement,{isActive:()=>!!inspection?.canPlace()&&inputActive()&&!motion&&at < 3&&!pointer.isBusy(),step:()=>2,prepare:prepareInput,reset,rotate:(yaw,pitch)=>inspectRotate(yaw/.012,pitch/.012)})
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
      if (!active()) { lifecycleVersion++; inspection?.cancel(); pointer.cancel(); if (!motion) { placement.cancel(); restore() }; if (!suspended) { suspended = true; sync() }; return }
      if (notifying) return
      if (suspended) { suspended = false; sync() }
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      inspection?.update(delta)
      if (motion) {
        motion.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, motion.time + delta / (motion.arrived ? .32 : .85))
        const eased=ease(motion.time)
        pose(motion.step, motion.from+(1-motion.from)*eased); placement.settle(eased); if (motion.time === 1) settle()
      }
      if (active()) { matrices(); lights.key.shadow.normalBias = .03; style.render() }
    },
    dispose() {
      if (disposed) return
      disposed = true; lifecycleVersion++; inspection?.dispose(); pointer.dispose(); stopInspection(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); disposeTree(model.root); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

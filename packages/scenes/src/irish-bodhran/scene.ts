import { isInteractionB } from '@wbr/shared/interaction-variant'
import { sceneJoin, sceneTemplate } from '../scene-localization'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createTouchTarget } from '../touch-target'
import { completesDirectionalDrag, directionalAxes, updateDirectionalDragHint } from '../directional-drag'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'
import { createBodhranModel } from './model'

type Checkpoint = 0 | 1 | 2 | 3
const ACTIONS = ['落槌轻拍', '回槌再拍', '再落槌轻拍']
const HINTS = [
 '按住右侧木槌头向下短拖，让这一端轻触鼓面，再缓缓回弹。',
 '按住左侧木槌头向上短拖，换另一端轻触鼓面，留下一记相和的节拍。',
 '按住右侧木槌头向下短拖，再留下一记节拍。',
 '两端木槌一来一回，浅色鼓面与暖木框留着日光，节拍慢慢安静下来。',
]
const MOVING = ['木槌一端轻触鼓面，缓缓回弹……', '木槌换另一端轻触鼓面，节拍相和……', '木槌轻触鼓面，再轻轻回弹……']
const FINISHING = '鼓框慢慢转过，木槌安静停下……'
const ease = (t: number) => t * t * (3 - 2 * t)

export function createIrishBodhran(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  ;[...ACTIONS, ...HINTS, ...MOVING, FINISHING].forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at: Checkpoint = 0
  let lifecycleVersion = 0, callbackVersion = 0, stopResize = () => {}, acceptedActions = 0, pointerBusy = false
  let motion: { step: 0 | 1 | 2; time: number; from: number } | null = null
  let closing: { time: number } | null = null
  let amount = 0, moved = false, invalid = false, pathTravel = 0, maxCross = 0, maxAlong = 0, minAlong = 0, backtrack = 0, along = 0
  const active = () => started && !disposed && (ctx.isActive?.() ?? true), inputActive = () => active() && !notifying && !closing
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: '鼓面轻拍', stepsAria: '框鼓步骤', action: ACTIONS[0]! }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const finishBtn = document.createElement('button'); finishBtn.type = 'button'; finishBtn.className = 'scene-bow-tap scene-continuous-finish scene-finish-ritual'
  finishBtn.style.minWidth = '44px'; finishBtn.style.minHeight = '44px'; setSafeText(finishBtn, '结束仪式', safe); overlay.append(finishBtn)
  const { scene, renderer } = createWarmStage(canvas), camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'irish-bodhran', label: '鼓面轻拍' }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xf4faf5, ground: 0xc2bc9e, key: 0xfff5e0, rim: 0xe4f7ff, keyPosition: [-3, 5, 4], keyIntensity: 1.85, rimIntensity: .76 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0004; lights.key.shadow.normalBias = .008; lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 15 })
  const model = createBodhranModel(); scene.add(model.subject)
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const pose = (step: number, n: number) => { amount = n; model.pose(step === 2 ? 0 : step,n); matrices() }
  const poseClosing = (n: number) => { model.pose(2, n); matrices() }
  const restore = () => pose(at, 0)
  const directions: [number, number][] = [[0,1],[0,-1],[0,1]]
  const targets = [model.right, model.left, model.right], roots = targets, anchors: [number, number, number][] = [[0,.025,.06],[0,.025,.06],[0,.025,.06]]
  const starts = interactionB ? targets.map((target,i) => {
    pose(i,0)
    const start = new THREE.Object3D()
    start.position.copy(target.localToWorld(new THREE.Vector3(...anchors[i]!)))
    scene.add(start)
    return start
  }) : []
  const trackEnd = (i: number) => {
    const point = starts[i]!.position.clone().project(camera)
    point.y -= directions[i]![1] * 80 / Math.max(1,canvas.getBoundingClientRect().height)
    return point.unproject(camera)
  }
  const removeCues = targets.map((target, i) => addInteractionCue(starts[i] ?? target!, { kind: 'drag', direction: directions[i], label: ACTIONS[i]!, anchor: interactionB ? undefined : anchors[i],
    destination: interactionB ? () => trackEnd(i) : undefined, priority: 3, enabled: () => inputActive() && !motion && at === i }))
  const touch = createTouchTarget(canvas, camera, scene)
  const ray = createPointerRay(canvas, camera), down = new THREE.Vector2(), previous = new THREE.Vector2()
  const nearest = (x: number, y: number) => {
    const meshes: THREE.Object3D[] = []
    scene.traverseVisible(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const materials = Array.isArray(m.material) ? m.material : [m.material]; if (materials.some(m => m.visible && (!m.transparent || m.opacity >= 1))) meshes.push(o) })
    return ray.aim(x, y).intersectObjects(meshes, false)[0]?.object
  }
  const axes = (dx: number, dy: number) => directionalAxes(directions[at]!, dx, dy)
  const reset = () => { moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (!motion && !closing && !disposed) restore(); updateDirectionalDragHint(ui.hintEl, false, HINTS[at]!, safe); if (started && !disposed) sync() }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) { if (motion || at === 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); const hit = nearest(x, y); return !!hit && (hit === roots[at] || roots[at]!.getObjectById(hit.id) === hit) || touch.hit(x, y, roots[at]!) },
    onStart(x, y) { if (!prepareInput()) { pointer.cancel(); return }; down.set(x, y); previous.copy(down); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0 },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; return }
      pathTravel += Math.hypot(x - previous.x, y - previous.y); previous.set(x, y)
      const [a, cross] = axes(x - down.x, y - down.y); along = a!; moved = true
      maxAlong = Math.max(maxAlong, along); minAlong = Math.min(minAlong, along); backtrack = Math.max(backtrack, maxAlong - along); maxCross = Math.max(maxCross, Math.abs(cross!))
      // Preview the alternating rigid tipper stroke or complete frame turn; release completes the path.
      pose(at, THREE.MathUtils.clamp(along / 60, 0, 1) * .6)
      updateDirectionalDragHint(ui.hintEl, !invalid && completesDirectionalDrag({ along, end: along, maxAlong, minAlong, backtrack, maxCross, cross: cross!, travel: pathTravel }), HINTS[at]!, safe)
    },
    onRelease(x, y) {
      const [end, cross] = axes(x - down.x, y - down.y), travel = pathTravel + Math.hypot(x - previous.x, y - previous.y)
      const valid = !invalid && moved && completesDirectionalDrag({ along, end: end!, maxAlong, minAlong, backtrack, maxCross, cross: cross!, travel })
      if (valid) advance(); else reset()
    }, onCancel: reset,
  })
  const sync = () => {
    pointerBusy = pointer.isBusy()
    if (motion || closing || at === 3) delete ui.hintEl.dataset.ready
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(Math.min(acceptedActions, 3), 3); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !inputActive() || !!motion || at === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); finishBtn.hidden = at === 3 || acceptedActions < 3; finishBtn.disabled = !inputActive() || pointer.isBusy() || !!motion || at === 3; finishBtn.setAttribute('aria-disabled', String(finishBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 3 ? 'auto' : 'none'
    if (!finishBtn.hidden && at < 3) ui.hintEl.dataset.notice = 'true'; else delete ui.hintEl.dataset.notice
    setSafeText(ui.actionBtn, ACTIONS[Math.min(at, 2)]!, safe); setSafeText(ui.hintEl, closing ? FINISHING : motion ? MOVING[motion.step]! : at === 3 ? HINTS[3]! : sceneJoin(HINTS[at]!, (acceptedActions < 3 ? sceneTemplate(" 先完成至少3次操作（{p0}/3），之后还可以继续。", { p0: acceptedActions }) : ' 可以继续操作，想停下时点「结束仪式」。')), safe)
  }
  function withHostCallbacks(work: () => void) { notifying = true; callbackVersion = lifecycleVersion; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const version = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && version === lifecycleVersion }
  function settle() {
    if (!inputActive() || !motion) return
    const playedStep = motion.step; acceptedActions++; at = (playedStep === 0 ? 1 : playedStep === 1 ? 2 : 1) as Checkpoint; motion = null; restore()
    withHostCallbacks(() => {
      if (interactionB) {
        ctx.onVariantChange?.(`bodhran-${Math.min(3,acceptedActions)}-${at}`)
        if (!callbackActive()) return
      }
      ctx.onProgress?.(acceptedActions >= 3 ? 2 : 1); if (!callbackActive()) return
      feedback.impact({ freqs: [[329.63,392,440][playedStep] ?? 329.63], duration: .09, gain: .003, type: 'sine' })

    })
  }
  function completeFinish() {
    if (!active() || !closing) return
    closing = null; at = 3; restore()
    withHostCallbacks(() => {
      ctx.onProgress?.(3); if (!callbackActive()) return
      feedback.impact({ freqs: [329.63], duration: .09, gain: .003, type: 'sine' })
      if (callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    })
  }
  function finish() {
    if (!inputActive() || pointer.isBusy() || motion || at === 3 || acceptedActions < 3) return
    closing = { time: 0 }; sync()
    if (ctx.isReducedMotion?.()) completeFinish()
  }
  function advance() { if (!inputActive() || pointer.isBusy() || motion || at === 3) return; motion = { step: at, time: 0, from: amount }; sync(); if (ctx.isReducedMotion?.()) settle() }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return; advance() }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(0, 1.04, .1), direction = new THREE.Vector3(2.5, 2.5, 6.4).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target); camera.updateMatrixWorld(true)
    const inverse = camera.quaternion.clone().invert(), tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), p = new THREE.Vector3(); let distance = 3.4
    const saved = amount
    for (const [step, n] of [0,1,2].flatMap(step=>Array.from({length:61},(_,i)=>[step,i/60])).concat(Array.from({length:21},(_,i)=>[4,i/20]), [[3,0]])) {
      if (step === 4) poseClosing(n!); else pose(step!, n!)
      model.subject.traverse(o => { const m = o as THREE.Mesh; if (!m.geometry) return; const vertices = m.geometry.getAttribute('position')
        for (let i = 0; i < vertices.count; i++) { p.fromBufferAttribute(vertices, i).applyMatrix4(m.matrixWorld).sub(target).applyQuaternion(inverse); distance = Math.max(distance, p.z + Math.abs(p.x) / (tangent * aspect * .86), p.z + Math.abs(p.y) / (tangent * .86)) }
      })
    }
    if (closing) poseClosing(ease(closing.time)); else pose(at, saved); camera.position.copy(target).addScaledVector(direction, distance); camera.lookAt(target); matrices()
  }
  restore(); sync()
  return {
    start() {
      if (started || disposed) return
      started = true; const initial = ctx.initialProgress ?? 0; at = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
      acceptedActions = at === 3 ? 3 : at === 2 ? 3 : at
      if (interactionB) {
        const saved = /^bodhran-([1-3])-([12])$/.exec(ctx.initialVariant ?? '')
        if (saved && (at === 1 && saved[1] !== '3' || at === 2 && saved[1] === '3')) {
          acceptedActions = Number(saved[1])
          at = saved[2] === '1' ? 1 : 2
        }
      }
      restore(); resize(); stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      ui.actionBtn.addEventListener('click', action); finishBtn.addEventListener('click', finish); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) { lifecycleVersion++; pointer.cancel(); if (!suspended) { suspended = true; sync() }; return }
      if (notifying) return
      if (suspended) { suspended = false; sync() }
      if (pointerBusy !== pointer.isBusy()) { pointerBusy = pointer.isBusy(); sync() }
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      if (closing) {
        closing.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, closing.time + delta / .6)
        poseClosing(ease(closing.time)); if (closing.time === 1) completeFinish()
      } else if (motion) {
        motion.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, motion.time + delta / .85)
        const eased=ease(motion.time)
        pose(motion.step, motion.from+(1-motion.from)*eased); if (motion.time === 1) settle()
      }
      if (active()) { matrices(); style.render() }
    },
    dispose() {
      if (disposed) return
      disposed = true; lifecycleVersion++; pointer.dispose(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action); finishBtn.removeEventListener('click', finish)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); disposeTree(model.subject); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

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
import { createRattleDrumModel } from './model'

type Checkpoint = 0 | 1 | 2 | 3
const ACTIONS = ['向右转动木柄', '向左回转木柄', '回正木柄']
const HINTS = [
  '按住青色握柄向右短拖，让系绳木珠绕过鼓缘，轻触两侧鼓面。',
  '按住握柄向左短拖，回转小鼓，让两枚木珠交换轻敲的鼓面。',
  '按住握柄向下短拖，回正木柄，让两枚木珠垂回鼓旁，再开始下一轮。',
  '小鼓安静下来，两枚木珠垂在鼓旁，把清脆的一刻留在心里。',
]
const MOVING = ['转动木柄，木珠绕向鼓面……', '木柄回转，两面轻响相接……', '木柄慢慢回正，木珠垂回鼓旁……']
const FINISHING = '木柄慢慢收低，木珠垂回鼓旁……'
const ease = (t: number) => t * t * (3 - 2 * t)

export function createChineseRattleDrum(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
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
  const ui = createStepOverlay(overlay, { title: '拨浪轻响', stepsAria: '摇鼓步骤', action: ACTIONS[0]! }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const finishBtn = document.createElement('button'); finishBtn.type = 'button'; finishBtn.className = 'scene-bow-tap scene-continuous-finish scene-finish-ritual'
  finishBtn.style.minWidth = '44px'; finishBtn.style.minHeight = '44px'; setSafeText(finishBtn, '结束仪式', safe); overlay.append(finishBtn)
  const { scene, renderer } = createWarmStage(canvas), camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'chinese-rattle-drum', label: '拨浪轻响' }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xf4f8f2, ground: 0xc2bc9c, key: 0xfff0d4, rim: 0xdff5ff, keyPosition: [-3, 5, 4], keyIntensity: 2.0, rimIntensity: .8 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0004; lights.key.shadow.normalBias = .008; lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .1, far: 15 })
  const model = createRattleDrumModel(); scene.add(model.subject)
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const pose = (step: number, n: number) => { amount = n; model.pose(step,n); if (step === 2) model.instrument.position.y += .12 * n; matrices() }
  const poseClosing = (n: number) => { model.pose(at === 1 ? 0 : 2, at === 1 ? 1 - n : at === 2 ? n : 1); model.instrument.position.y = -.12 * n; matrices() }
  const restore = () => pose(at, 0)
  const directions: [number, number][] = [[1,0],[-1,0],[0,1]]
  const removeCues = model.targets.map((target, i) => addInteractionCue(target!, { kind: 'drag', direction: directions[i], label: ACTIONS[i]!, anchor: model.anchors[i], priority: 3, enabled: () => inputActive() && !motion && at === i }))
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
    canStart(x, y) { if (motion || at === 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); const hit = nearest(x, y); return !!hit && (hit === model.roots[at] || model.roots[at]!.getObjectById(hit.id) === hit) || touch.hit(x, y, model.roots[at]!) },
    onStart(x, y) { if (!prepareInput()) { pointer.cancel(); return }; down.set(x, y); previous.copy(down); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0 },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; return }
      pathTravel += Math.hypot(x - previous.x, y - previous.y); previous.set(x, y)
      const [a, cross] = axes(x - down.x, y - down.y); along = a!; moved = true
      maxAlong = Math.max(maxAlong, along); minAlong = Math.min(minAlong, along); backtrack = Math.max(backtrack, maxAlong - along); maxCross = Math.max(maxCross, Math.abs(cross!))
      pose(at, THREE.MathUtils.clamp(along / 60, 0, 1))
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
    const playedStep = motion.step; acceptedActions++; at = ((playedStep + 1) % 3) as Checkpoint; motion = null; restore()
    withHostCallbacks(() => {
      if (variantB) {
        ctx.onVariantChange?.(`drum-${acceptedActions}-${at}`)
        if (!callbackActive()) return
      }
      ctx.onProgress?.(acceptedActions >= 3 ? 2 : 1); if (!callbackActive()) return
      feedback.impact({ freqs: [523.25], duration: .09, gain: .003, type: 'sine' })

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
    if (!inputActive() || pointer.isBusy() || motion || at === 3 || acceptedActions < 3 || !prepareInput()) return
    closing = { time: 0 }; sync()
    if (ctx.isReducedMotion?.()) completeFinish()
  }
  function advance() { if (!inputActive() || pointer.isBusy() || motion || at === 3) return; motion = { step: at, time: 0, from: amount }; sync(); if (ctx.isReducedMotion?.()) settle() }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return; advance() }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(0, 1.4, 0), direction = new THREE.Vector3(1.8, 1.4, 5).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target); camera.updateMatrixWorld(true)
    const inverse = camera.quaternion.clone().invert(), tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), p = new THREE.Vector3(); let distance = 3.4
    const saved = amount
    for (const [step, n] of [0,1,2].flatMap(step=>Array.from({length:21},(_,i)=>[step,i/20])).concat(Array.from({length:21},(_,i)=>[4,i/20]), [[3,0]])) {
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
      if (variantB && (at === 1 || at === 2)) {
        const saved = /^drum-([1-9]\d{0,14})-([012])$/.exec(ctx.initialVariant ?? '')
        // A legacy checkpoint 2 means a complete cycle and an unlocked Finish.
        if (at === 2) at = 0
        if (saved && (Number(saved[1]) >= 3) === (acceptedActions >= 3) && Number(saved[1]) % 3 === Number(saved[2])) {
          acceptedActions = Number(saved[1])
          at = Number(saved[2]) as Checkpoint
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
      } else if (motion) { motion.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, motion.time + delta / (variantB ? Math.max(.1, .85 * (1 - motion.from)) : .85)); pose(motion.step, THREE.MathUtils.lerp(motion.from, 1, ease(motion.time))); if (motion.time === 1) settle() }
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

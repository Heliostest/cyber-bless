import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { createSoftPlume } from '@wbr/scene-runtime/soft-plume'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createPosePlacement } from '../pose-placement'
import { createTouchTarget } from '../touch-target'
import { completesDirectionalDrag, directionalAxes, updateDirectionalDragHint } from '../directional-drag'
import { addStageLights, CEL_STYLE, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'
import { createNanakusaModel } from './model'

type Checkpoint = 0 | 1 | 2 | 3
const ACTIONS = ['入锅轻拌', '舀起温粥', '盛粥寄愿']
const HINTS = ["握住木勺，挪到锅内的提示范围，探入青粥轻拌。","握住木勺，舀起温粥，挪到碗上方的提示位置。","按住木勺向下拖，将青粥盛进碗中。","七草粥已盛好，愿你和牵挂的人安康。"]
const MOVING = ['木勺移向锅中，轻拌备好的七草粥……','米粒与青菜随木勺缓缓舀起……','温粥顺着勺口盛进碗中，木勺归回托架……']
const ease = (t: number) => t * t * (3 - 2 * t)

export function createNanakusaGayu(ctx: SceneContext): SceneInstance {
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  ;[...ACTIONS, ...HINTS, ...MOVING].forEach(safe)
  let started = false, disposed = false, focused = true, suspended = false, notifying = false, at: Checkpoint = 0
  let lifecycleVersion = 0, callbackVersion = 0, stopResize = () => {}
  let motion: { step: 0 | 1 | 2; time: number; from: number; placed?: boolean; rippleTimer?: number; lifted?: boolean } | null = null
  let amount = 0, moved = false, invalid = false, pourSoundPlayed = false, pathTravel = 0, maxCross = 0, maxAlong = 0, minAlong = 0, backtrack = 0, along = 0
  const active = () => started && !disposed && focused && (ctx.isActive?.() ?? true), inputActive = () => active() && !notifying
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: '七草祈安', stepsAria: '七草祈安步骤', action: ACTIONS[0]! }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const { scene, renderer } = createWarmStage(canvas), camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'nanakusa-gayu', label: '七草祈安' }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xeaf4ed, ground: 0xa39c74, key: 0xffedca, rim: 0xd6f3ff, keyPosition: [-3, 5, 4], keyIntensity: 2.0, rimIntensity: .8 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0004; lights.key.shadow.normalBias = .008; lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 15 })
  const model = createNanakusaModel(); scene.add(model.root)
  const potSteam = createSoftPlume({ kind: 'steam', warmColor: 0xffe8c8, height: .54, width: .30, opacity: .34, seed: 29 })
  potSteam.root.position.set(-.55, .60, -.36); scene.add(potSteam.root)
  const bowlSteam = createSoftPlume({ kind: 'steam', warmColor: 0xffe8c8, height: .34, width: .18, opacity: .30, strands: 2, wisps: 7, seed: 61 })
  bowlSteam.root.position.set(.70, .28, .62); scene.add(bowlSteam.root)
  const syncSteam = () => {
    potSteam.setIntensity(1)
    const activeBowl = at >= 2 || model.served.visible
    const bowlLevel = at >= 3 ? 1 : model.served.visible ? Math.max(.55, THREE.MathUtils.clamp((amount - .34) / .36, 0, 1)) : at === 2 ? .48 : 0
    bowlSteam.setIntensity(activeBowl ? bowlLevel : 0)
  }
  const placement = createPosePlacement(canvas, camera, model, scene), spatialSteps = new Set([0,1])
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const pose = (step: number, n: number) => { amount = n; model.pose(step,n); syncSteam(); matrices() }
  const restore = (resetFluid = true) => { pourSoundPlayed = false; if (resetFluid) model.resetLiquid(); pose(at, 0) }
  const directions: [number, number][] = [[-1,0],[0,-1],[0,1]]
  const removeCues = model.targets.map((target, i) => addInteractionCue(target!, { kind: 'drag', ...(spatialSteps.has(i) ? { destination: () => placement.destination(i), targetLabel: '挪到这里' } : { direction: directions[i] }), label: ACTIONS[i]!, anchor: model.anchors[i], priority: 3, enabled: () => inputActive() && !motion && at === i }))
  const touch = createTouchTarget(canvas, camera, scene), down = new THREE.Vector2(), previous = new THREE.Vector2()
  const axes = (dx: number, dy: number) => directionalAxes(directions[at]!, dx, dy)
  const reset = () => { placement.cancel(); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (!motion && !disposed) restore(); updateDirectionalDragHint(ui.hintEl, false, HINTS[at]!, safe) }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) { if (motion || at === 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); return touch.hit(x,y,model.roots[at]!) },
    onStart(x, y) { if (!prepareInput()) { pointer.cancel(); return }; down.set(x, y); previous.copy(down); moved = invalid = false; pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (spatialSteps.has(at) && !placement.begin(at, x, y)) pointer.cancel() },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; return }
      if (spatialSteps.has(at)) { if (!invalid && placement.move(x, y) && pointer.finish()) { placement.capture(); advance(true) }; return }
      pathTravel += Math.hypot(x - previous.x, y - previous.y); previous.set(x, y)
      const [a, cross] = axes(x - down.x, y - down.y); along = a!; moved = true
      maxAlong = Math.max(maxAlong, along); minAlong = Math.min(minAlong, along); backtrack = Math.max(backtrack, maxAlong - along); maxCross = Math.max(maxCross, Math.abs(cross!))
      // Held movement previews the current object; cancellation restores all contents.
      pose(at, THREE.MathUtils.clamp(along / 60, 0, 1) * .20)
      updateDirectionalDragHint(ui.hintEl, !invalid && completesDirectionalDrag({ along, end: along, maxAlong, minAlong, backtrack, maxCross, cross: cross!, travel: pathTravel }), HINTS[at]!, safe)
    },
    onRelease(x, y) {
      if (spatialSteps.has(at)) { if (!invalid && placement.move(x, y)) { placement.capture(); advance(true) } else reset(); return }
      const [end, cross] = axes(x - down.x, y - down.y), travel = pathTravel + Math.hypot(x - previous.x, y - previous.y)
      const valid = !invalid && moved && completesDirectionalDrag({ along, end: end!, maxAlong, minAlong, backtrack, maxCross, cross: cross!, travel })
      if (valid) advance(); else reset()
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
  function settle() {
    if (!inputActive() || !motion) return
    placement.settle(1); placement.cancel(); at = (motion.step + 1) as Checkpoint; motion = null; restore(false)
    withHostCallbacks(() => {
      ctx.onProgress?.(at); if (!callbackActive()) return
      const cue = at === 1 ? 'woodTap' : at === 2 ? 'water' : 'ceramic'
      feedback.impact({ freqs: [[329.63,392,440][at-1] ?? 329.63], duration: .09, gain: .003, type: 'sine', cue, cueStrength: .56 })
      if (at === 3 && callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    })
  }
  function advance(placed = false) { if (!inputActive() || (pointer.isBusy() && !placed) || motion || at === 3) return; pourSoundPlayed = false; motion = { step: at, time: 0, from: amount, placed }; sync(); if (ctx.isReducedMotion?.()) settle() }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return; advance() }
  const blur = () => { focused = false; lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { focused = true; if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(0,.86,.18), direction = new THREE.Vector3(1.3,4.8,7).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target);camera.updateMatrixWorld(true)
    const inverse=camera.quaternion.clone().invert(),tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let distance=3.4
    // Frame both vessels and the complete ladle and serving path.
    for(const x of[-1.70,1.70])for(const y of[0,1.90])for(const z of[-1.32,1.82]){const p=new THREE.Vector3(x,y,z).sub(target).applyQuaternion(inverse);distance=Math.max(distance,p.z+Math.abs(p.x)/(tangent*aspect*.86),p.z+Math.abs(p.y)/(tangent*.86))}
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
      if (!active()) { lifecycleVersion++; pointer.cancel(); if (!suspended) { suspended = true; sync() }; return }
      if (notifying) return
      if (suspended) { suspended = false; sync() }
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      feedback.update()
      if (motion) {
        const reducedNow = ctx.isReducedMotion?.() ?? false
        motion.time = reducedNow ? 1 : Math.min(1, motion.time + delta / (motion.placed ? .28 : 2.5))
        const eased=ease(motion.time)
        const nextAmt = motion.from+(1-motion.from)*eased
        pose(motion.step, nextAmt); placement.settle(eased); matrices()
        if (!reducedNow) {
          motion.rippleTimer = (motion.rippleTimer ?? .14) + delta
          if (motion.step === 0 && nextAmt >= .82 && motion.rippleTimer >= .12) {
            motion.rippleTimer = 0
            model.disturbPot(model.ladle.position.x + .55, model.ladle.position.z + .36, 1.35, .75)
          } else if (motion.step === 1 && nextAmt >= .12 && !motion.lifted) {
            motion.lifted = true
            model.disturbPot(0, 0, -.75, .95)
            model.disturbLadle(1.3, -.8, .72)
          } else if (motion.step === 2 && model.stream.visible) {
            if (!pourSoundPlayed) {
              pourSoundPlayed = true
              feedback.sound('water', { duration: .62, strength: .48 })
              model.disturbLadle(1.8, 0, .82)
              model.disturbBowl(0, 0, .98)
            }
            if (motion.rippleTimer >= .14) {
              motion.rippleTimer = 0
              const rx = THREE.MathUtils.clamp(model.stream.position.x - .70, -.22, .22)
              const rz = THREE.MathUtils.clamp(model.stream.position.z - .62, -.22, .22)
              model.disturbBowl(rx, rz, .68)
            }
          }
        } else if (motion.step === 2 && model.stream.visible && !pourSoundPlayed) {
          pourSoundPlayed = true
          feedback.sound('water', { duration: .62, strength: .48 })
        }
        if (motion.time === 1) settle()
      }
      if (active()) {
        const reduced = ctx.isReducedMotion?.() ?? false
        model.updateLiquid(delta, reduced)
        potSteam.update(delta, camera, { reducedMotion: reduced, scene })
        bowlSteam.update(delta, camera, { reducedMotion: reduced, scene })
        matrices(); lights.key.shadow.normalBias = .03; style.render()
      }
    },
    dispose() {
      if (disposed) return
      disposed = true; lifecycleVersion++; pointer.dispose(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); potSteam.dispose(); bowlSteam.dispose(); model.dispose(); disposeTree(model.root); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

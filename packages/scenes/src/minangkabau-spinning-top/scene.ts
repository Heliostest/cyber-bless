import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, satin, timber, woven } from '../craft-material-finishes'
import { createQuietEnding } from '../quiet-ending'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createTouchTarget, insideCanvas, projectTouchPoint } from '../touch-target'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay,
  createWarmStage, disposeTree, observeCanvasResize, portraitBoost, setSafeText, sizeStage } from '../procedural-kit'
import { createTopCordSim, TOP_AXLE, UNWIND_RELEASE_T, type CordMode } from './cord-sim'

const COPY = {
  title: '木陀轻转', pull: '把木拉珠拖到木板右侧的浅色圆点，松开棉绳，让陀螺轻转。',
  settle: '轻点陀螺顶端的木帽，让转动慢慢停稳。', quiet: '轻点木帽静看，或写一句此刻的心意后点「写好了」。',
  returning: '轻点木帽，静看木身与绳线。', done: '木陀螺已停稳，把片刻从容留给今天。', moving: '让木陀螺轻轻转动、停稳…',
  pullAction: '拉绳轻转', settleAction: '轻点木帽停稳', quietAction: '轻点木帽静看',
  context: '拉绳起转，轻点木帽停稳，静看木身与棉绳。',
} as const
const HOME = new THREE.Vector3(.38, .34, .52), TARGET = new THREE.Vector3(1.08, .34, .52)
const AXLE = TOP_AXLE
type Checkpoint = 0 | 1 | 2 | 3
type Motion = { step: 0 | 1; time: number; from: THREE.Vector3 }
const ease = (t: number) => t * t * (3 - 2 * t)

/** Original tabletop toy; the legacy module ID is retained for saved records. */
export function createMinangkabauSpinningTop(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx, safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  let checkpoint: Checkpoint = 0, started = false, disposed = false, inactiveRendered = false
  let motion: Motion | null = null, dragging = false, maxTravel = 0, spinTime = 0
  let writer: GestureHandle | null = null, stopResize = () => {}
  const returning = ctx.returning === true, active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const reduced = () => ctx.isReducedMotion?.() ?? false, feedback = createSceneFeedback(ctx)
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: COPY.pullAction }, safe)
  const context = document.createElement('div'); context.className = 'top-cultural-context'
  context.style.cssText = 'position:absolute;top:4px;left:18px;right:18px;max-width:360px;margin:auto;padding:7px 10px;border-radius:12px;background:rgba(255,247,230,.92);color:#665749;font-size:11px;line-height:1.5;pointer-events:none;'
  setSafeText(context, COPY.context, safe); overlay.append(context)
  const wishSlot = document.createElement('div'); wishSlot.className = 'scene-wish-slot'; overlay.append(wishSlot)
  const { renderer, scene } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'minangkabau-spinning-top', label: COPY.title }); style.setStyle(CEL_STYLE)
  const lights = addStageLights(scene, ctx.stage, { sky: 0xffedda, ground: 0xb4a193, key: 0xffe6c7, rim: 0xe5ddd3, keyPosition: [-3, 5, 3], keyIntensity: 1.15, rimIntensity: .4 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(512, 512)
  Object.assign(lights.key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: .1, far: 12 })
  lights.key.shadow.bias = -.0007; lights.key.shadow.normalBias = .025; lights.key.shadow.radius = 4.8
  const world = new THREE.Group(); world.name = 'homeward-top-workshop'; scene.add(world)
  const wood = new THREE.MeshStandardMaterial({ color: 0xd5b489, roughness: .78 })
  const walnut = new THREE.MeshStandardMaterial({ color: 0xa67c5c, roughness: .8 })
  const pale = new THREE.MeshStandardMaterial({ color: 0xedd5b0, roughness: .8 })
  const cotton = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xf6ebd0, roughness: .96 }), { kind: 'cord', scale: 2.2, strength: .34 })
  const sage = new THREE.MeshStandardMaterial({ color: 0x9ab5a6, roughness: .84 })
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number], name = '', parent: THREE.Object3D = world) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...position); mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  const oval = (position: [number, number, number], scale: [number, number, number], material: THREE.Material, name = '', parent = world) => {
    const mesh = add(new THREE.SphereGeometry(1, 32, 20), material, position, name, parent); mesh.scale.set(...scale); return mesh
  }
  add(new RoundedBoxGeometry(2.9, .14, 1.62, 5, .065), wood, [0, .14, 0], 'top-board')
  for (const x of [-1.05, 1.05]) add(new RoundedBoxGeometry(.23, .09, 1.2, 3, .035), walnut, [x, .045, 0], 'top-board-foot')
  for (const x of [-1.2, -.82, -.05, .7]) {
    const grain = add(new RoundedBoxGeometry(.013, .005, 1.27, 2, .002), pale, [x, .213, -.02], 'top-board-grain')
    grain.userData.toonSurface = { outline: false }
  }
  // The axial tip touches the board; all spinning geometry rotates together around that contact point.
  const rotor = new THREE.Group(); rotor.name = 'top-rotor'; rotor.position.copy(AXLE); world.add(rotor)
  const profile = [
    [0, 0], [.025, 0], [.052, .035], [.113, .116], [.29, .265], [.39, .348], [.45, .41],
    [.491, .465], [.519, .53], [.529, .58], [.528, .62], [.513, .67], [.49, .71], [.435, .755],
    [.385, .785], [.31, .814], [.22, .835], [.12, .85], [0, .85],
  ]
  const rotorWood = wood.clone()
  add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 64), rotorWood, [0, 0, 0], 'top-rounded-body', rotor)
  for (const [y, radius, material] of [[.53, .519, walnut], [.67, .513, pale], [.755, .435, sage]] as const) {
    const ring = add(new THREE.TorusGeometry(radius, .014, 14, 64), material, [0, y, 0], 'top-inlay-ring', rotor); ring.rotation.x = Math.PI / 2; ring.userData.toonSurface = { outline: false }
  }
  const spindle = [[.108, -.155], [.108, -.105], [.096, -.085], [.075, -.055], [.068, 0], [.074, .056], [.106, .105], [.11, .155]]
  add(new THREE.LatheGeometry(spindle.map(([r, y]) => new THREE.Vector2(r, y)), 32), walnut, [0, .955, 0], 'top-spindle', rotor)
  const cap = oval([0, 1.14, 0], [.17, .095, .17], pale, 'top-cap', rotor)

  const bead = oval(HOME.toArray() as [number, number, number], [.13, .13, .13], walnut, 'top-pull-bead')
  const anchor = oval(TARGET.toArray() as [number, number, number], [.10, .09, .10], pale, 'top-pull-anchor')
  add(new THREE.CylinderGeometry(.077, .087, .1, 24), pale, [TARGET.x, .255, TARGET.z], 'top-anchor-foot')

  // Continuous helical cotton coils + 2-ply cotton cord with Rapier unwind/whip/recoil dynamics.
  const cordSim = createTopCordSim(cotton, { isActive: active, isReducedMotion: reduced })
  const coils = cordSim.coilsGroup
  const cord = cordSim.mesh
  const beadKnot = cordSim.beadKnot
  world.add(coils)
  world.add(cord)
  world.add(beadKnot)

  const syncBeadKnot = () => {
    beadKnot.position.set(bead.position.x - .124, bead.position.y - .008, bead.position.z)
  }
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const currentCordMode = (): CordMode => {
    if (motion && motion.step === 0) {
      return ease(motion.time) < UNWIND_RELEASE_T ? 'unwinding' : 'released'
    }
    return checkpoint === 0 ? 'wound' : 'released'
  }
  const restorePose = (preserveLiveCord = false) => {
    bead.position.copy(checkpoint === 0 ? HOME : TARGET); bead.visible = true
    syncBeadKnot()
    cord.visible = true
    anchor.visible = checkpoint === 0
    rotor.rotation.x = rotor.rotation.z = 0
    if (checkpoint === 0) rotor.rotation.y = 0
    const mode: CordMode = checkpoint === 0 ? 'wound' : 'released'
    if (!preserveLiveCord || reduced()) {
      cordSim.snap(mode, bead.position, mode === 'released' ? 1 : 0)
    } else {
      cordSim.update(0, { mode, beadPos: bead.position, unwindProgress: 1, rotorAngleY: rotor.rotation.y })
    }
    matrices()
  }
  const cueActive = (at: number) => () => active() && !motion && checkpoint === at
  addInteractionCue(bead, { kind: 'drag', label: '拉动木珠松开棉绳', priority: 3, enabled: cueActive(0), destination: anchor, targetLabel: '木板浅色圆点' })
  addInteractionCue(cap, { kind: 'tap', label: '轻点木帽停稳', priority: 3, enabled: cueActive(1) })
  addInteractionCue(cap, { kind: 'tap', label: '轻点木帽静看', priority: 3, enabled: cueActive(2) })
  finishCraft(world,
    [rotorWood, timber('x', 0xe77b25, .69) + `
      float curl=wash(vec2(P.x*4.,97.*P.y+sin(9.*P.x)));
      col*=.67+.37*smoothstep(.13,.65,P.y)+.096*(curl-.5);
      col+=.17*pow(gloss,13.);
    `],
    [wood, timber('z', 0xdfa158, .51)],
    [walnut, timber('y', 0x974319, .74)],
    [sage, satin(0x0a5452, 0x49bc9e, .15, .89)],
    [cotton, woven(0xfff0cf, .72)],
    [pale, satin(0xebac64, 0xffedaf, .1)],
  )

  const touchTarget = createTouchTarget(canvas, camera, scene)
  const ray = createPointerRay(canvas, camera), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -HOME.y)
  const point = new THREE.Vector3(), offset = new THREE.Vector3(), down = new THREE.Vector2()
  let pullSpan = 0
  const automaticReady = (x: number, y: number) => {
    const contact = projectTouchPoint(canvas, camera, bead)
    if (interactionB && checkpoint === 0) {
      const goal = projectTouchPoint(canvas, camera, anchor)
      if (!contact || !goal) return false
      const remaining = Math.hypot(contact.x - goal.x, contact.y - goal.y)
      if (remaining > Math.min(22, pullSpan * .4) || pullSpan - remaining < 14) return false
    }
    return checkpoint === 0 && insideCanvas(canvas, x, y) && !!contact && !touchTarget.occluded(x, y, anchor, { ignore: [bead, cord, beadKnot] }) && touchTarget.hit(contact.x, contact.y, anchor, { ignore: [bead, cord, beadKnot] })
  }
  const resetDrag = () => { dragging = false; maxTravel = 0; if (!motion) restorePose() }
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: active,
    canStart(x, y) { if (motion || checkpoint === 3) return false; matrices(); return touchTarget.hit(x, y, checkpoint === 0 ? bead : cap) },
    onStart(x, y) {
      down.set(x, y); maxTravel = 0; dragging = checkpoint === 0; feedback.prepare()
      if (interactionB && dragging) {
        const start = projectTouchPoint(canvas, camera, bead), goal = projectTouchPoint(canvas, camera, anchor)
        pullSpan = start && goal ? Math.hypot(goal.x - start.x, goal.y - start.y) : 0
      }
      if (dragging && ray.aim(x, y).ray.intersectPlane(plane, point)) offset.copy(bead.position).sub(point)
    },
    onMove(x, y) {
      maxTravel = Math.max(maxTravel, Math.hypot(x - down.x, y - down.y))
      if (dragging && ray.aim(x, y).ray.intersectPlane(plane, point)) {
        bead.position.copy(point).add(offset); bead.position.x = THREE.MathUtils.clamp(bead.position.x, -.03, 1.27)
        bead.position.z = THREE.MathUtils.clamp(bead.position.z, .3, .67)
        syncBeadKnot()
        cordSim.update(0, { mode: 'wound', beadPos: bead.position, unwindProgress: 0, rotorAngleY: rotor.rotation.y })
        matrices()
        if (automaticReady(x, y) && pointer.finish()) { dragging = false; begin(true) }
      }
    },
    onRelease(x, y) {
      maxTravel = Math.max(maxTravel, Math.hypot(x - down.x, y - down.y)); matrices()
      const valid = checkpoint === 0
        ? dragging && automaticReady(x, y)
        : maxTravel < 12 && touchTarget.hit(x, y, cap) && !touchTarget.occluded(x, y, cap)
      dragging = false
      if (!valid) { resetDrag(); return }
      if (checkpoint < 2) begin(); else finish()
    }, onCancel: resetDrag,
  })
  const ending = createQuietEnding(ctx, { ui, isActive: active, duration: 3, motion: 'glow',
    targets: () => [rotor], cancelInput: () => pointer.cancel(), complete: () => finish() })
  const sync = () => {
    ui.renderDots(checkpoint, 3); ui.actionBtn.hidden = checkpoint === 3
    ui.actionBtn.disabled = !active() || !!motion || checkpoint === 3; ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled))
    wishSlot.hidden = returning || checkpoint !== 2; writer?.setEnabled(active() && checkpoint === 2 && !returning && !motion)
    ui.hitLayer.style.pointerEvents = checkpoint < 3 && !motion ? 'auto' : 'none'
    setSafeText(ui.actionBtn, checkpoint === 0 ? COPY.pullAction : checkpoint === 1 ? COPY.settleAction : COPY.quietAction, safe)
    setSafeText(ui.hintEl, motion ? COPY.moving : checkpoint === 0 ? COPY.pull : checkpoint === 1 ? COPY.settle : checkpoint === 2 ? returning ? COPY.returning : COPY.quiet : COPY.done, safe)
    ending.sync(checkpoint === 2 && !motion)
  }
  function settled() {
    if (!active() || !motion) return
    const wasPull = motion.step === 0
    checkpoint = (motion.step + 1) as Checkpoint; motion = null
    // Preserve live Rapier cord recoil/landing momentum across step 0 -> checkpoint 1!
    restorePose(wasPull && !reduced())
    sync(); ctx.onProgress?.(checkpoint)
    feedback.impact({ freqs: [392, 587.33], duration: .22, gain: .015, type: 'triangle' })
  }
  function begin(placed = false) {
    if (!active() || (pointer.isBusy() && !placed) || motion || checkpoint >= 2) return
    motion = { step: checkpoint as 0 | 1, time: 0, from: bead.position.clone() }; sync()
    if (reduced()) settled()
  }
  function finish(text = '') {
    if (!active() || pointer.isBusy() || motion || checkpoint !== 2) return
    if (!text.trim() && !ending.completing) return
    const line = text.trim(); checkpoint = 3; restorePose(true); sync()
    if (line && !returning) ctx.saveWish?.(line)
    if (disposed) return; ctx.onProgress?.(3); if (!active()) return; feedback.impact({ freqs: [392, 493.88], duration: .26, gain: .015 })
    if (!active()) return; overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }
  const action = () => { if (!active() || pointer.isBusy() || motion || checkpoint === 3) return; feedback.prepare(); if (checkpoint < 2) begin(); else finish() }
  const blur = () => { pointer.cancel(); sync() }
  const focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera)
    camera.position.set(0, 3.3, 5.4 + portraitBoost(aspect, 9)); camera.lookAt(0, .55, 0); matrices()
  }
  restorePose(); sync()
  return {
    start() {
      if (started || disposed) return
      started = true; const initial = ctx.initialProgress ?? 0
      checkpoint = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
      restorePose(); resize(); stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      cordSim.start(checkpoint === 0 ? 'wound' : 'released', bead.position)
      if (!returning) {
        writer = gestures.createWishWrite({ maxLen: 40, saves: ctx.saveWish !== undefined,
          onSubmit: text => { if (!active() || pointer.isBusy() || motion || checkpoint !== 2 || !text.trim()) return; feedback.prepare(); finish(text) } })
        writer.mount(wishSlot, {})
      }
      ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) {
        pointer.cancel(); writer?.setEnabled(false); ui.actionBtn.disabled = true; ui.actionBtn.setAttribute('aria-disabled', 'true')
        if (!inactiveRendered) { style.render(); inactiveRendered = true }; return
      }
      if (inactiveRendered) { inactiveRendered = false; sync() }
      writer?.setEnabled(checkpoint === 2 && !returning && !motion); writer?.update(dt)
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      let unwindProgress = checkpoint === 0 ? 0 : 1
      if (motion) {
        motion.time = reduced() ? 1 : Math.min(1, motion.time + delta / .75)
        const t = ease(motion.time)
        if (motion.step === 0) {
          bead.position.lerpVectors(motion.from, TARGET, t)
          syncBeadKnot()
          rotor.rotation.y += reduced() ? 0 : delta * 10
          unwindProgress = THREE.MathUtils.clamp(t / UNWIND_RELEASE_T, 0, 1)
          cord.visible = true
        } else {
          rotor.rotation.y += reduced() ? 0 : delta * 8 * (1 - t)
          rotor.rotation.x *= 1 - t; rotor.rotation.z *= 1 - t
        }
        if (motion.time === 1) settled()
      } else if (checkpoint === 1 && !reduced()) {
        spinTime += delta; rotor.rotation.y += delta * 8
        rotor.rotation.x = Math.sin(spinTime * 3) * .012; rotor.rotation.z = Math.cos(spinTime * 3) * .012
      } else { rotor.rotation.x = rotor.rotation.z = 0 }
      cordSim.update(delta, {
        mode: currentCordMode(),
        beadPos: bead.position,
        unwindProgress,
        rotorAngleY: rotor.rotation.y,
      })
      ending.update(dt)
      if (disposed || !active()) return
      style.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose()
      disposed = true; cordSim.dispose(); pointer.dispose(); stopResize(); writer?.dispose(); feedback.dispose()
      ui.actionBtn.removeEventListener('click', action); window.removeEventListener('blur', blur); window.removeEventListener('focus', focus)
      style.dispose(); disposeTree(world); Object.values(lights).forEach(light => light.dispose())
      scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

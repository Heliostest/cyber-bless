import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createCloseInspection } from '../close-inspection'
import { createObjectPointer } from '../object-pointer'
import { addInteractionCue } from '../scene-localization'
import { insideCanvas } from '../touch-target'
import { setSafeText, type StepOverlay } from '../procedural-kit'

const COPY = {
  hang: '挂起风铃',
  hint: '握住风铃上方的悬绳，拖到木檐挂钩附近，松手挂稳。',
  ready: '已对准挂钩，松手挂稳。',
  moving: '正在挂稳风铃……',
  source: '提起风铃悬绳',
  target: '木檐挂钩',
}
type Options = {
  interactionB?: boolean
  canvas: HTMLCanvasElement; scene: THREE.Scene; camera: THREE.PerspectiveCamera
  world: THREE.Group; actor: THREE.Group; ui: StepOverlay
  isActive(): boolean; isReducedMotion(): boolean; hit(x: number, y: number): boolean
  prepare(): boolean; safe(text: string): void; changed(): void; progress(n: number): void
}
/** Product handling prelude. Existing ringing/listening checkpoints begin at 2. */
export function createFurinHandling(options: Options) {
  const { canvas, scene, camera, world, actor, ui } = options
  Object.values(COPY).forEach(options.safe)
  let at = 0, disposed = false, focused = true, notifying = false, ready = false
  let motion: { from: THREE.Vector3; elapsed: number } | undefined
  const home = actor.position.clone(), loose = home.clone().add(new THREE.Vector3(-.62, -.36, .22))
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane()
  const offset = new THREE.Vector3(), intersection = new THREE.Vector3()
  const active = () => !disposed && focused && !notifying && options.isActive()
  const hook = new THREE.Group(); hook.name = 'furin-eave-hook'; hook.position.copy(home); world.add(hook)
  const brass = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xe6ca86, roughness: .46, metalness: .34 }),
    { kind: 'metal', strength: .32 },
  )
  const hookMount = new THREE.Mesh(new THREE.CylinderGeometry(.014, .018, .026, 24), brass)
  hookMount.name = 'furin-eave-hook-mount'; hookMount.position.y = .018; hook.add(hookMount)
  const hookRing = new THREE.Mesh(new THREE.TorusGeometry(.035, .007, 14, 40, Math.PI * 1.7), brass)
  hookRing.name = 'furin-eave-hook-ring'; hookRing.position.y = -.006; hook.add(hookRing)
  const loop = new THREE.Mesh(new THREE.TorusGeometry(.023, .005, 14, 40), brass)
  loop.name = 'furin-hanging-loop'; loop.position.y = -.015; actor.add(loop)
  const targetMat = new THREE.MeshBasicMaterial({ color: 0x80cdb9, transparent: true, opacity: .55, depthTest: false, depthWrite: false })
  const target = new THREE.Mesh(new THREE.TorusGeometry(.12, .008, 12, 48), targetMat)
  target.name = 'furin-hanging-target'; target.position.z = .04; hook.add(target)
  // A temporary product display rack supports the loose chime before pickup.
  const rack = new THREE.Group(); rack.name = 'furin-preparation-rack'; world.add(rack)
  const rackBaseWood = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xe0c49a, roughness: 0.80 }), { kind: 'wood', axis: 'x', scale: 1.05, strength: 0.32 })
  const rackPostWood = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xe0c49a, roughness: 0.78 }), { kind: 'wood', axis: 'y', scale: 1.65, strength: 0.32 })
  const rackArmWood = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xe0c49a, roughness: 0.78 }), { kind: 'wood', axis: 'x', scale: 1.55, strength: 0.32 })
  const groundY = getEnvironmentSurfaceY('furin-wind-chime')
  const rackBaseTop = 0.08
  const rackBaseH = rackBaseTop - groundY
  const rackPostH = loose.y - groundY
  for (const [name, size, position, mat] of [
    ['furin-rack-base', [.48, rackBaseH, .44], [loose.x - .22, (groundY + rackBaseTop) / 2, loose.z], rackBaseWood],
    ['furin-rack-post', [.045, rackPostH, .045], [loose.x - .35, (groundY + loose.y) / 2, loose.z], rackPostWood],
    ['furin-rack-arm', [.4, .045, .065], [loose.x - .18, loose.y, loose.z], rackArmWood],
  ] as const) {
    const radius = Math.min(0.015, size[0] / 4, size[1] / 4, size[2] / 4)
    const part = new THREE.Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 3, radius), mat)
    part.name = name
    part.position.fromArray(position); rack.add(part)
  }
  actor.position.copy(loose)
  const notify = (n: number) => {
    notifying = true
    try { options.progress(n) } finally { notifying = false }
    if (!disposed) options.changed()
  }
  function resetDrag() {
    ready = false
    if (!motion && at < 2) actor.position.copy(loose)
    if (!disposed) options.changed()
  }
  function point(x: number, y: number) {
    const box = canvas.getBoundingClientRect()
    ndc.set((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2)
    camera.updateMatrixWorld(true); ray.setFromCamera(ndc, camera)
    return ray.ray.intersectPlane(plane, intersection)
  }
  function align(x: number, y: number) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !point(x, y)) { ready = false; return }
    actor.position.copy(intersection).add(offset)
    actor.position.x = THREE.MathUtils.clamp(actor.position.x, -1.2, 1)
    actor.position.y = THREE.MathUtils.clamp(actor.position.y, 1.3, 2.7)
    const source = actor.position.clone().project(camera), destination = home.clone().project(camera)
    const box = canvas.getBoundingClientRect()
    ready = insideCanvas(canvas, x, y) && Math.hypot((source.x - destination.x) * box.width / 2, (source.y - destination.y) * box.height / 2) <= 28
    options.changed()
  }
  function settle() {
    if (!active() || !motion) return
    actor.position.copy(home); motion = undefined; ready = false; at = 2; rack.visible = target.visible = false
    notify(2)
  }
  function hang() {
    if (!active() || at !== 1 || motion) return
    motion = { from: actor.position.clone(), elapsed: 0 }; ready = false
    if (options.isReducedMotion()) settle()
    else options.changed()
  }
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: () => active() && at === 1 && !motion,
    canStart: options.hit,
    onStart(x, y) {
      if (!options.prepare() || !active()) { pointer.cancel(); return }
      ready = false
      camera.updateMatrixWorld(true)
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), actor.position)
      if (point(x, y)) offset.copy(actor.position).sub(intersection)
      else pointer.cancel()
    },
    onMove: align,
    onRelease(x, y) { align(x, y); if (ready) hang(); else resetDrag() },
    onCancel: resetDrag,
  })
  const inspection = createCloseInspection({ canvas, scene, camera, actor, ui, autoReturn: false,
    isActive: () => active() && at === 0, isReducedMotion: options.isReducedMotion,
    prepare: options.prepare, safe: options.safe, changed: () => {
      if (!disposed && at === 0 && inspection.canPlace()) { at = 1; notify(1) }
      else if (!disposed) options.changed()
    },
  })
  const removeCue = addInteractionCue(actor, { kind: 'drag', label: COPY.source, anchor: [0, -.15, 0], destination: hook,
    targetLabel: COPY.target, priority: 4, enabled: () => active() && at === 1 && !motion })
  const action = (event: MouseEvent) => {
    if (at !== 1) return
    event.stopImmediatePropagation()
    if (event.detail > 1 || !active() || pointer.isBusy() || motion || !options.prepare() || !active()) return
    hang()
  }
  ui.actionBtn.addEventListener('click', action)
  const blur = () => { focused = false; inspection.cancel(); pointer.cancel(); if (!motion) resetDrag() }
  const focus = () => { focused = true; if (!disposed) options.changed() }
  window.addEventListener('blur', blur); window.addEventListener('focus', focus)
  return {
    isHung: () => at >= 2 && !notifying,
    isInspecting: () => at === 0,
    start(progress: number) {
      at = Math.min(2, progress); actor.position.copy(at >= 2 ? home : loose)
      rack.visible = at < 2; inspection.decorate(at > 0); target.visible = at === 1
    },
    sync() {
      if (disposed) return
      target.visible = active() && at === 1 && !motion
      if (options.interactionB) {
        if (ready && active() && at === 1 && !motion) ui.hintEl.dataset.ready = 'true'
        else delete ui.hintEl.dataset.ready
      }
      targetMat.color.setHex(ready ? 0xf2bb6d : 0x80cdb9)
      if (at === 0) inspection.decorate(false)
      else {
        inspection.decorate(true)
        if (at === 1) {
          ui.actionBtn.hidden = false; ui.actionBtn.disabled = !active() || !!motion
          ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled))
          ui.hitLayer.style.pointerEvents = active() && !motion ? 'auto' : 'none'
          setSafeText(ui.actionBtn, COPY.hang, options.safe)
          setSafeText(ui.hintEl, motion ? COPY.moving : ready ? COPY.ready : COPY.hint, options.safe)
        }
      }
      ui.renderDots(at, 5)
    },
    update(dt: number) {
      if (disposed) return
      if (!active()) { inspection.cancel(); pointer.cancel(); return }
      inspection.update(dt)
      if (motion && active()) {
        motion.elapsed += Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
        const n = options.isReducedMotion() ? 1 : Math.min(1, motion.elapsed / .55), eased = n * n * (3 - 2 * n)
        actor.position.lerpVectors(motion.from, home, eased)
        if (n === 1) settle()
      }
    },
    cancel() { inspection.cancel(); pointer.cancel(); if (!motion && at < 2) resetDrag() },
    dispose() {
      if (disposed) return
      disposed = true; inspection.dispose(); pointer.dispose(); removeCue()
      ui.actionBtn.removeEventListener('click', action); window.removeEventListener('blur', blur); window.removeEventListener('focus', focus)
    },
  }
}

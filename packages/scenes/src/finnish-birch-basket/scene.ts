import { finishCraft, timber, woven } from '../craft-material-finishes'
import { createQuietEnding } from '../quiet-ending'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { placementHit } from '../placement-hit'
import { createTouchTarget } from '../touch-target'
import { addCraftTable } from '../cozy-furniture'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, portraitBoost, setSafeText, sizeStage } from '../procedural-kit'
import { applyBirchHandleArchUvs, createBirchBasketMaterials, writeBirchStripVertexColor } from './birch-materials'

const COPY = {
  title: '桦篮拾光', attach: '把台前弯曲的提柄拖到篮沿，装好提柄。',
  place: '提起编好的桦篮，放到右侧的灰绿垫上。', rest: '轻点篮沿，静看桦皮与谷粒的温柔色泽。',
  attaching: '提柄的两端稳稳扣入篮沿……', placing: '桦篮轻轻落在布垫上……', done: '把平常的一天，收进手作的温暖里。',
} as const
const BASKET_HOME = new THREE.Vector3(-.72, .72, -.32), BASKET_REST = new THREE.Vector3(.76, .755, -.24)
const HANDLE_HOME = new THREE.Vector3(-.86, .735, .43), HANDLE_ATTACHED = new THREE.Vector3(0, .445, 0)
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), UPRIGHT = new THREE.Quaternion()
type Checkpoint = 0 | 1 | 2 | 3
const ease = (t: number) => t * t * (3 - 2 * t)

/** Original everyday craft interpretation, not a reconstruction of a religious rite. */
export function createFinnishBirchBasket(ctx: SceneContext): SceneInstance {
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  let started = false, disposed = false, checkpoint: Checkpoint = 0, inactiveRendered = false
  let dragging = false, maxTravel = 0, stopResize = () => {}
  let transition: { step: 0 | 1; time: number; from: THREE.Vector3; rotation: THREE.Quaternion } | null = null
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const feedback = createSceneFeedback(ctx)
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: '装好提柄' }, safe)
  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'finnish-birch-basket', label: COPY.title }); style.setStyle(CEL_STYLE)
  const lights = addStageLights(scene, ctx.stage, { sky: 0xf6f0df, ground: 0x9ca99a, key: 0xffe0ae, rim: 0xd7e5d4, keyPosition: [-3, 5, 3], keyIntensity: 1.2, rimIntensity: .4 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(512, 512); lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: .1, far: 12 })
  lights.key.shadow.bias = -.0007; lights.key.shadow.normalBias = .018
  const world = new THREE.Group(); world.name = 'birch-veranda-workbench'; scene.add(world)
  const material = (color: number, roughness = .91) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: .44 })
  const { barkStrip, barkSolid, rimBark, footBark, scoopWood } = createBirchBasketMaterials()
  const linen = material(0x9eb8aa), stitch = material(0xd8e0cc), grainMat = material(0xf0d69c), darkGrain = material(0xd4b27c)
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, xyz: [number, number, number], name = '', parent: THREE.Object3D = world) => {
    const mesh = new THREE.Mesh(geo, mat); mesh.position.set(...xyz); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  const box = (w: number, h: number, d: number, mat: THREE.Material, xyz: [number, number, number], name = '', parent: THREE.Object3D = world) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(.045, h / 3, d / 3)), mat, xyz, name, parent)
  const tube = (points: THREE.Vector3[], radius: number, mat: THREE.Material, parent: THREE.Object3D, closed = false, name = '') => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), points.length * 3, radius, 12, closed), mat, [0, 0, 0], name, parent)

  // A broad, braced working bench belongs to the veranda; every loose piece rests on it.
  const bench = addCraftTable(world, { name: 'birch-bench', topName: 'birch-bench-top', width: 3.5, depth: 2.24, surfaceY: .72, thickness: .14, center: [0,0], support: 'arched', finish: 'birch' })
  const shadow = add(new THREE.PlaneGeometry(4, 3), new THREE.ShadowMaterial({ opacity: .10 }), [0, .004, 0]); shadow.rotation.x = -Math.PI / 2; shadow.castShadow = false
  // A small rear rail locates the work outdoors without crowding the craft silhouette.
  for (const x of [-1.68, 1.68]) box(.09, .75, .09, linen, [x, 1.095, -1.015])
  box(3.4, .09, .09, linen, [0, 1.38, -1.015])
  const displayMat = box(1.38, .035, 1.00, linen, [.76, .7375, -.24], 'birch-display-mat')
  const matTargets: THREE.Object3D[] = [displayMat]
  for (const x of [.12, 1.4]) for (let i = 0; i < 13; i++) { const st = box(.03, .003, .018, stitch, [x, .7565, -.65 + i * .065]); st.userData.toonSurface = { outline: false }; matTargets.push(st) }
  for (let i = 0; i < 17; i++) for (const z of [-.702, .222]) { const st = box(.034, .003, .012, stitch, [.18 + i * .072, .7565, z]); st.userData.toonSurface = { outline: false }; matTargets.push(st) }

  const basket = new THREE.Group(); basket.name = 'birch-basket'; world.add(basket)
  const bottom = new THREE.Shape(), bx = .53, bz = .315, br = .11
  bottom.moveTo(-bx + br, -bz); bottom.lineTo(bx - br, -bz); bottom.quadraticCurveTo(bx, -bz, bx, -bz + br)
  bottom.lineTo(bx, bz - br); bottom.quadraticCurveTo(bx, bz, bx - br, bz); bottom.lineTo(-bx + br, bz)
  bottom.quadraticCurveTo(-bx, bz, -bx, bz - br); bottom.lineTo(-bx, -bz + br); bottom.quadraticCurveTo(-bx, -bz, -bx + br, -bz)
  const bottomGeometry = new THREE.ExtrudeGeometry(bottom, { depth: .036, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2, curveSegments: 16 }); bottomGeometry.translate(0, 0, .003); bottomGeometry.rotateX(-Math.PI / 2)
  add(bottomGeometry, barkSolid[1], [0, 0, 0], 'birch-basket-base', basket)
  // A rounded rectangular perimeter, stretched gently outwards towards the rim.
  const segments = [1.0, Math.PI * .13 / 2, .48, Math.PI * .13 / 2, 1.0, Math.PI * .13 / 2, .48, Math.PI * .13 / 2]
  const perimeter = segments.reduce((a, b) => a + b, 0), stripCount = 28, spacing = perimeter / stripCount
  const surface = (distance: number, y: number, depth = 0) => {
    let s = ((distance % perimeter) + perimeter) % perimeter, side = 0
    while (s > segments[side] && side < 7) { s -= segments[side]; side++ }
    let x = 0, z = 0, nx = 0, nz = 0
    const theta = s / .13
    if (side === 0) { x = -.5 + s; z = .37; nz = 1 }
    if (side === 1) { x = .5 + .13 * Math.sin(theta); z = .24 + .13 * Math.cos(theta); nx = Math.sin(theta); nz = Math.cos(theta) }
    if (side === 2) { x = .63; z = .24 - s; nx = 1 }
    if (side === 3) { x = .5 + .13 * Math.cos(theta); z = -.24 - .13 * Math.sin(theta); nx = Math.cos(theta); nz = -Math.sin(theta) }
    if (side === 4) { x = .5 - s; z = -.37; nz = -1 }
    if (side === 5) { x = -.5 - .13 * Math.sin(theta); z = -.24 - .13 * Math.cos(theta); nx = -Math.sin(theta); nz = -Math.cos(theta) }
    if (side === 6) { x = -.63; z = -.24 + s; nx = -1 }
    if (side === 7) { x = -.5 - .13 * Math.cos(theta); z = .24 + .13 * Math.sin(theta); nx = -Math.cos(theta); nz = Math.sin(theta) }
    const taper = .83 + .17 * y / .46
    return new THREE.Vector3(x * taper + nx * depth, y, z * taper + nz * depth)
  }
  // Each diagonal strip has thickness. The two directions alternate over/under at crossings.
  for (const direction of [-1, 1]) for (let strip = 0; strip < stripCount; strip++) {
    const vertices: number[] = [], uvs: number[] = [], colors: number[] = [], indices: number[] = [], subdivisions = 30
    const uOffset = strip * 0.17 + (direction > 0 ? 0 : 0.37)
    for (let j = 0; j <= subdivisions; j++) {
      const t = j / subdivisions
      const y = .022 + t * .423, along = strip * spacing + direction * y
      const overWave = direction * Math.cos(2 * Math.PI * y / spacing)
      const weave = .010 * overWave
      const u = t * 2.05 + uOffset
      for (const [depthIdx, depth] of ([weave - .005, weave + .005] as const).entries()) {
        for (const across of [-.058, .058]) {
          vertices.push(...surface(along + across, y, depth).toArray())
          uvs.push(u, across < 0 ? .08 : .92)
          writeBirchStripVertexColor(colors, overWave, t, depthIdx === 0, strip * 0.73 + direction * 0.9)
        }
      }
    }
    for (let j = 0; j < subdivisions; j++) {
      const n = j * 4
      for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) indices.push(n + a, n + b, n + b + 4, n + a, n + b + 4, n + a + 4)
    }
    indices.push(0, 2, 3, 0, 3, 1)
    const n = subdivisions * 4; indices.push(n, n + 1, n + 3, n, n + 3, n + 2)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices); geometry.computeVertexNormals()
    add(geometry, barkStrip[(strip + (direction > 0 ? 0 : 1)) % barkStrip.length]!, [0, 0, 0], `birch-weave-${direction}-${strip}`, basket)
  }
  const rim = new THREE.Group(); rim.name = 'birch-rim'; basket.add(rim)
  for (const y of [.435, .474]) {
    const points = Array.from({ length: 65 }, (_, i) => surface(i / 65 * perimeter, y))
    tube(points, .024, rimBark, rim, true)
  }
  // The exposed front finishing strip is a real grip and the visible interaction anchor.
  const rimGrip = box(.34, .084, .052, barkSolid[2], [0, .465, .38], 'birch-rim-grip', rim)
  for (const x of [-.4, -.2, .2, .4]) box(.027, .06, .050, barkSolid[1], [x, .454, .373], '', rim)
  for (let i = 0; i < 24; i++) {
    const x = -.37 + (i % 6) * .136, z = -.17 + Math.floor(i / 6) * .11
    const grain = add(new THREE.SphereGeometry(1, 14, 10), i % 4 ? grainMat : darkGrain, [x, .063, z], `birch-grain-${i}`, basket)
    grain.scale.set(.039, .021, .019); grain.rotation.y = (i * 1.7) % Math.PI; grain.userData.toonSurface = { outline: false }
  }
  // Three solid swept pieces form a flat birch handle; its crest is a separate grip.
  const handle = new THREE.Group(); handle.name = 'birch-handle'; world.add(handle)
  const arch = (a: number, b: number, name: string) => {
    const shape = new THREE.Shape(), steps = 28
    const rise = (t: number) => Math.cos(t) * (1 + .18 * Math.sin(t) ** 2)
    for (let i = 0; i <= steps; i++) {
      const t = a + (b - a) * i / steps, x = .651 * Math.sin(t), y = .57 * rise(t)
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y)
    }
    for (let i = steps; i >= 0; i--) { const t = a + (b - a) * i / steps; shape.lineTo(.609 * Math.sin(t), .528 * rise(t)) }
    shape.closePath()
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: .024, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2, curveSegments: 16 }); geometry.translate(0, 0, -.012)
    const originY = name === 'birch-handle-grip' ? .549 : 0
    geometry.translate(0, -originY, 0)
    applyBirchHandleArchUvs(geometry, originY)
    return add(geometry, barkSolid[2], [0, originY, 0], name, handle)
  }
  arch(-Math.PI / 2, -.20, 'birch-handle-left'); arch(-.20, .20, 'birch-handle-grip'); arch(.20, Math.PI / 2, 'birch-handle-right')
  for (const [x, name] of [[-.63, 'left'], [.63, 'right']] as const) box(.05, .08, .03, footBark, [x, .014, 0], `birch-handle-foot-${name}`, handle)

  // A hollow wooden scoop and a few offcuts make this a working still life.
  const scoop = new THREE.Group(); scoop.name = 'birch-grain-scoop'; scoop.position.set(.76, .72, .69); scoop.rotation.y = -.18; world.add(scoop)
  const profile = [[0, 0], [.095, 0], [.12, .006], [.18, .038], [.215, .095], [.22, .125], [.212, .14], [.20, .14], [.192, .128], [.16, .055], [.08, .028], [0, .028]].map(([x, y]) => new THREE.Vector2(x, y))
  add(new THREE.LatheGeometry(profile, 48), scoopWood, [0, 0, 0], 'birch-scoop-bowl', scoop)
  box(.37, .055, .085, scoopWood, [.32, .1125, 0], 'birch-scoop-stem', scoop)
  for (let i = 0; i < 8; i++) {
    const seed = add(new THREE.SphereGeometry(1, 12, 8), grainMat, [-.07 + i % 3 * .065, .05, -.06 + Math.floor(i / 3) * .053], '', scoop); seed.scale.set(.027, .015, .015); seed.userData.toonSurface = { outline: false }
  }
  for (let i = 0; i < 3; i++) { const offcut = box(.47, .012, .055, barkSolid[i]!, [.02, .727 + i * .012, -.85]); offcut.rotation.y = -.12 + i * .09 }

  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const restore = () => {
    basket.position.copy(checkpoint >= 2 ? BASKET_REST : BASKET_HOME)
    if (checkpoint >= 1) { basket.add(handle); handle.position.copy(HANDLE_ATTACHED); handle.quaternion.copy(UPRIGHT) }
    else { world.add(handle); handle.position.copy(HANDLE_HOME); handle.quaternion.copy(FLAT) }
    matrices()
  }
  const handleGrip = handle.getObjectByName('birch-handle-grip')!
  const enabled = (at: number) => () => active() && !transition && checkpoint === at
  const seatGripGoal = () => {
    matrices()
    const goal = displayMat.getWorldPosition(new THREE.Vector3()).project(camera), grip = rimGrip.getWorldPosition(new THREE.Vector3()).project(camera), bottom = basket.getWorldPosition(new THREE.Vector3()).project(camera)
    goal.x += grip.x - bottom.x; goal.y += grip.y - bottom.y
    return goal.unproject(camera)
  }
  addInteractionCue(handleGrip, { kind: 'drag', label: '装好提柄', priority: 3, enabled: enabled(0), destination: rimGrip, targetLabel: '桦篮前沿' })
  addInteractionCue(rimGrip, { kind: 'drag', label: '安放桦篮', priority: 3, enabled: enabled(1), destination: seatGripGoal, targetLabel: '篮底落在灰绿布垫' })
  addInteractionCue(rimGrip, { kind: 'tap', label: '轻点桦篮静看', priority: 3, enabled: enabled(2) })
  finishCraft(world,
    [barkStrip, woven(0xffc55e, .33) + `
      col*=.76+.36*smoothstep(.015,.42,P.y);
      col+=.04*wash(P.xz*vec2(9.,75.));
    `],
    [barkSolid, timber('x', 0xe4a445, .54)],
    [rimBark, woven(0xffd277, .62)],
    [footBark, timber('y', 0xb5602a)],
    [scoopWood, timber('x', 0xc4782d, .63)],
    [linen, woven(0x529b86, .77, 'P.xz')],
  )

  const ray = createPointerRay(canvas, camera), touch = createTouchTarget(canvas, camera, scene), down = new THREE.Vector2(), plane = new THREE.Plane(), point = new THREE.Vector3(), offset = new THREE.Vector3()
  const moving = () => checkpoint === 0 ? handle : basket
  const rimSiblings = rim.children.filter(o => o !== rimGrip)
  const basketBody = basket.children.filter(o => o !== rim)
  const basketIgnore = [bench.root, ...matTargets]
  const dropTarget = () => checkpoint === 0 ? rimGrip : matTargets
  const dropIgnore = () => checkpoint === 0 ? [handle, ...rimSiblings, ...basketBody, bench.root] : [basket, bench.root]
  const placementReady = (x: number, y: number) => checkpoint < 2 && maxTravel > 0
    && !touch.occluded(x, y, dropTarget(), { ignore: dropIgnore() })
    && placementHit(canvas, camera, checkpoint === 0 ? handleGrip : basket, x, y, (px, py) => touch.hit(px, py, dropTarget(), { ignore: dropIgnore(), radius: 16 }))
  const reset = () => { dragging = false; maxTravel = 0; if (!transition) restore() }
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: active,
    canStart(x, y) {
      if (transition || checkpoint === 3) return false
      matrices()
      return checkpoint === 0 ? touch.hit(x, y, handle, { ignore: bench.root }) : touch.hit(x, y, basket, { ignore: basketIgnore })
    },
    onStart(x, y) { down.set(x, y); maxTravel = 0; dragging = checkpoint < 2; feedback.prepare(); const object = moving(); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), (checkpoint === 0 ? handleGrip : rimGrip).getWorldPosition(new THREE.Vector3())); if (ray.aim(x, y).ray.intersectPlane(plane, point)) offset.copy(object.position).sub(point) },
    onMove(x, y) { maxTravel = Math.max(maxTravel, Math.hypot(x - down.x, y - down.y)); if (dragging && ray.aim(x, y).ray.intersectPlane(plane, point)) moving().position.copy(point).add(offset); matrices();
      if (dragging && placementReady(x, y) && pointer.finish()) { dragging = false; advance(true) }
    },
    onRelease(x, y) {
      maxTravel = Math.max(maxTravel, Math.hypot(x - down.x, y - down.y)); matrices()
      const valid = checkpoint < 2 ? dragging && placementReady(x, y) : maxTravel < 12 && touch.hit(x, y, basket, { ignore: basketIgnore }) && !touch.occluded(x, y, basket, { ignore: basketIgnore })
      dragging = false; if (valid) advance(); else reset()
    }, onCancel: reset,
  })
  const ending = createQuietEnding(ctx, { ui, isActive: () => active(), duration: 3, motion: 'glow',
    targets: () => [basket], cancelInput: () => pointer.cancel(), complete: () => advance(),
  })
  const sync = () => {
    ui.renderDots(checkpoint, 3); ui.actionBtn.hidden = checkpoint === 3; ui.actionBtn.disabled = !active() || !!transition || checkpoint === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = checkpoint < 3 && !transition ? 'auto' : 'none'
    setSafeText(ui.actionBtn, checkpoint === 0 ? '装好提柄' : checkpoint === 1 ? '安放桦篮' : '轻点桦篮静看', safe)
    setSafeText(ui.hintEl, transition ? transition.step === 0 ? COPY.attaching : COPY.placing : checkpoint === 0 ? COPY.attach : checkpoint === 1 ? COPY.place : checkpoint === 2 ? COPY.rest : COPY.done, safe)
    ending.sync(checkpoint === 2 && !transition)
  }
  function settle() { if (!active() || !transition) return; checkpoint = (transition.step + 1) as Checkpoint; transition = null; restore(); sync(); ctx.onProgress?.(checkpoint); feedback.impact({ freqs: [349.23, 440], duration: .15, gain: .011 }) }
  function advance(arrived = false) {
    if (checkpoint === 2 && !ending.completing) return
    if (!active() || (pointer.isBusy() && !arrived) || transition || checkpoint === 3) return
    if (checkpoint === 2) { checkpoint = 3; restore(); sync(); ctx.onProgress?.(3); if (!active()) return; feedback.impact({ freqs: [349.23, 523.25], duration: .21, gain: .012 }); if (active()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true })); return }
    transition = { step: checkpoint, time: 0, from: moving().position.clone(), rotation: moving().quaternion.clone() }; sync(); if (ctx.isReducedMotion?.()) settle()
  }
  const action = () => { if (!active() || pointer.isBusy() || transition || checkpoint === 3) return; feedback.prepare(); advance() }
  const blur = () => { pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => { const aspect = sizeStage(canvas, renderer, style, camera), boost = portraitBoost(aspect, 8); camera.position.set(0, 3.5 + boost * .4, 5.8 + boost); camera.lookAt(0, .85, 0); matrices() }
  restore(); sync()
  return {
    start() { if (started || disposed) return; started = true; const initial = ctx.initialProgress ?? 0; checkpoint = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint; restore(); resize(); stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() }); ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync() },
    update(dt) {
      if (!started || disposed) return
      if (!active()) { pointer.cancel(); ui.actionBtn.disabled = true; ui.actionBtn.setAttribute('aria-disabled', 'true'); if (!inactiveRendered) { style.render(); inactiveRendered = true } return }
      if (inactiveRendered) { inactiveRendered = false; sync() }
      if (transition) {
        const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0; transition.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, transition.time + delta / .75); const t = ease(transition.time)
        if (transition.step === 0) { handle.position.lerpVectors(transition.from, basket.position.clone().add(HANDLE_ATTACHED), t); handle.quaternion.slerpQuaternions(transition.rotation, UPRIGHT, t); if (!ctx.isReducedMotion?.()) handle.position.y += Math.sin(t * Math.PI) * .18 }
        else { basket.position.lerpVectors(transition.from, BASKET_REST, t); if (!ctx.isReducedMotion?.()) basket.position.y += Math.sin(t * Math.PI) * .19 }
        if (transition.time === 1) settle()
      }
      if (!active()) return
      ending.update(dt)
      if (!active()) return
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); style.render()
    },
    dispose() { if (disposed) return; ending.dispose(); disposed = true; pointer.dispose(); stopResize(); feedback.dispose(); ui.actionBtn.removeEventListener('click', action); window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); disposeTree(world); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage') },
  }
}

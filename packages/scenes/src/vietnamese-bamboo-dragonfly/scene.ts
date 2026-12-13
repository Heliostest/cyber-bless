import { isInteractionB } from '@wbr/shared/interaction-variant'
import * as subjectFinish from '../part-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { bindSceneAttribute } from '../scene-localization'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createPosePlacement } from '../pose-placement'
import { createTouchTarget, insideCanvas } from '../touch-target'
import { completesDirectionalDrag } from '../directional-drag'
import { createBalanceMotion } from './balance-motion'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'

type XYZ = [number, number, number]
type Checkpoint = 0 | 1 | 2 | 3
const COPY = {
  title: '竹蜓点风', left: '拿住竹蜻蜓的头，移到枝尖的提示位置，让尖喙自动落稳。',
  right: '轻点或拨动任意竹翼、头部、身体和尾巴，看它绕着枝尖回摆。',
  quiet: '可以继续拨弄；不同位置和方向会带来不同的晃动。看够了，轻点「结束仪式」。',
  settling: '竹翼轻轻回摆，幅度慢慢变小，尖喙停在枝尖的同一个点。',
  done: '愿今天留一点轻盈。',
} as const
const ease = (t: number) => t * t * (3 - 2 * t)

/** Original contemporary Thach Xa public craft study with a simplified damped balance. */
export function createVietnameseBambooDragonfly(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at: Checkpoint = 0
  let lifecycleVersion = 0, callbackVersion = 0, stopResize = () => {}
  let motion: { time: number; from: number } | null = null
  let dragging = false, moved = false, maxTravel = 0, maxCross = 0, maxAlong = 0, minAlong = 0, backtrack = 0, along = 0
  const active = () => started && !disposed && (ctx.isActive?.() ?? true), inputActive = () => active() && !notifying
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, haptic: undefined, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const balance = createBalanceMotion()
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: '拿住竹蜓头，移到枝尖' }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'vietnamese-bamboo-dragonfly', label: COPY.title }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xfaf3dc, ground: 0xa4b896, key: 0xfff0cc, rim: 0xeef8e8, keyPosition: [-3, 6, 5], keyIntensity: 1.95, rimIntensity: .68 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0005; lights.key.shadow.normalBias = .014; lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2, near: .1, far: 15 })
  const world = new THREE.Group(); world.name = 'dragonfly-world'; scene.add(world)
  const subject = new THREE.Group(); subject.name = 'dragonfly-subject'; world.add(subject)
  const pivot = new THREE.Group(); pivot.name = 'dragonfly-balance-pivot'; subject.add(pivot)
  const bambooSatin = (color: number, axis: 'x' | 'y' | 'z', roughness = .58, clearcoat = .06, strength = .32) => applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat, clearcoatRoughness: .46, specularIntensity: .38 }),
    { kind: 'bamboo', strength, scale: .9, axis },
  )
  const bamboo = bambooSatin(0xe8c988, 'y', .58, .06, .32)
  const tailBamboo = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ color: 0xeacc8c, roughness: .56, clearcoat: .06, clearcoatRoughness: .44, specularIntensity: .38, vertexColors: true }),
    { kind: 'bamboo', strength: .32, scale: .9, axis: 'z' },
  )
  const beakBamboo = bambooSatin(0xf7e1a8, 'y', .64, .05, .28)
  const glintMat = new THREE.MeshStandardMaterial({ color: 0xfbf0cc, roughness: .52 })
  const node = bambooSatin(0xbd9c66, 'y', .62, .05, .30)
  const teal = bambooSatin(0x62a399, 'z', .64, .05, .18)
  const coral = bambooSatin(0xeb8a6e, 'z', .64, .05, .18)
  const ink = new THREE.MeshPhysicalMaterial({ color: 0x506860, roughness: .52, clearcoat: .08, clearcoatRoughness: .38, specularIntensity: .40 })
  const stone = new THREE.MeshStandardMaterial({ color: 0xc4cabd, roughness: .94 })
  const wingPaint = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .66, clearcoat: .06, clearcoatRoughness: .44, specularIntensity: .38 }),
    { kind: 'bamboo', strength: .26, scale: .9, axis: 'x' },
  )
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, p: XYZ, parent: THREE.Object3D = pivot) => {
    const m = new THREE.Mesh(geometry, material); m.name = name; m.position.set(...p); m.castShadow = m.receiveShadow = true; parent.add(m); return m
  }
  const marker = (name: string, p: XYZ, parent: THREE.Object3D) => { const o = new THREE.Object3D(); o.name = name; o.position.set(...p); parent.add(o); return o }
  const rod = (name: string, a: XYZ, b: XYZ, bottom: number, top: number, material: THREE.Material, parent: THREE.Object3D) => {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), direction = end.clone().sub(start)
    const m = add(name, new THREE.CylinderGeometry(top, bottom, direction.length(), 24), material, [0, 0, 0], parent)
    m.position.copy(start).lerp(end, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()); return m
  }
  const sphere = new THREE.SphereGeometry(1, 32, 22)
  const foot = add('dragonfly-stone-foot', sphere, stone, [-.08, .10, .02], subject); foot.scale.set(.42, .14, .31); foot.rotation.y = -.28
  // A slightly bent bamboo upright is the sole support; its top ends in one point.
  rod('dragonfly-support-lower', [-.08, .19, .02], [-.045, .91, .065], .044, .034, bamboo, subject)
  rod('dragonfly-support-upper', [-.045, .91, .065], [0, 1.58, .10], .034, 0, bamboo, subject)
  for (const [i, y] of [.41, .91, 1.22].entries()) {
    const t = (y - .19) / 1.39, ring = add(`dragonfly-support-node-${i}`, new THREE.TorusGeometry(.033 - .01 * t, .006, 12, 32), node, [-.08 * (1 - t), y, .02 + .08 * t], subject)
    ring.rotation.x = Math.PI / 2; ring.rotation.z = -.05
  }
  marker('dragonfly-support-tip', [0, 1.58, .10], subject)
  marker('dragonfly-beak-contact', [0, 0, 0], pivot)
  const beak = rod('dragonfly-beak', [0, 0, 0], [0, .125, -.065], 0, .055, beakBamboo, pivot)
  const head = add('dragonfly-head', new THREE.SphereGeometry(.145, 28, 20), coral, [0, .145, -.067]); head.scale.set(1, .77, 1)
  const headParts: THREE.Object3D[] = [head, beak]
  for (const side of [-1, 1]) {
    const eye = add(`dragonfly-eye-${side < 0 ? 'left' : 'right'}`, sphere, ink, [side * .105, .205, .015]); eye.scale.set(.052, .048, .050)
    const glint = add(`dragonfly-eye-glint-${side}`, sphere, glintMat, [side * .11, .226, .052]); glint.scale.setScalar(.013); glint.userData.toonSurface = { outline: false }
    headParts.push(eye, glint)
  }
  const thorax = add('dragonfly-thorax', sphere, teal, [0, .155, -.34]); thorax.scale.set(.104, .066, .25)
  const tailPositions: number[] = [], tailIndices: number[] = [], rings = 30, sides = 18
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, radius = .066 * (1 - t) + .006
    for (let j = 0; j < sides; j++) { const a = j / sides * Math.PI * 2; tailPositions.push(Math.cos(a) * radius, .158 + .035 * t + Math.sin(a) * radius * .57, -.39 - 1.19 * t) }
    if (i > 0) for (let j = 0; j < sides; j++) { const a = (i - 1) * sides + j, b = (i - 1) * sides + (j + 1) % sides, c = i * sides + j, d = i * sides + (j + 1) % sides; tailIndices.push(a, c, b, b, c, d) }
  }
  tailPositions.push(0, .193, -1.585); const tipIndex = tailPositions.length / 3 - 1
  for (let j = 0; j < sides; j++) tailIndices.push(rings * sides + j, tipIndex, rings * sides + (j + 1) % sides)
  tailPositions.push(0, .158, -.39); const baseIndex = tailPositions.length / 3 - 1
  for (let j = 0; j < sides; j++) tailIndices.push(baseIndex, j, (j + 1) % sides)
  const tailGeometry = new THREE.BufferGeometry(); tailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(tailPositions, 3)); tailGeometry.setIndex(tailIndices); tailGeometry.computeVertexNormals()
  {
    const tp = tailGeometry.getAttribute('position'), tc = new Float32Array(tp.count * 3)
    for (let i = 0; i < tp.count; i++) {
      const px = tp.getX(i), py = tp.getY(i), pz = tp.getZ(i)
      const along = THREE.MathUtils.clamp((-pz - .39) / 1.19, 0, 1)
      const angle = Math.atan2(py - (.158 + .035 * along), px)
      const tone = (.95 + .07 * along) * (1 + .022 * Math.sin(angle * 7))
      tc[i * 3] = Math.min(1, tone); tc[i * 3 + 1] = Math.min(1, tone * .99); tc[i * 3 + 2] = Math.min(1, tone * .95)
    }
    tailGeometry.setAttribute('color', new THREE.BufferAttribute(tc, 3))
  }
  add('dragonfly-tail', tailGeometry, tailBamboo, [0, 0, 0])
  for (let i = 0; i < 7; i++) {
    const t = .1 + i * .11, radius = .066 * (1 - t) + .007, band = add(`dragonfly-tail-painted-band-${i}`, new THREE.TorusGeometry(radius, .005, 12, 32), i % 2 ? coral : teal, [0, .158 + .035 * t, -.39 - 1.19 * t]); band.scale.y = .57; band.userData.toonSurface = { outline: false }
  }
  // Four solid bent strips: their long tips sweep forward and below the beak pivot.
  // Paint is stored in the surface colours, so it cannot intercept the object's cue.
  const wing = (side: number, front: boolean) => {
    const positions: number[] = [], colors: number[] = [], indices: number[] = [], steps = 48, across = 8
    const base = new THREE.Color(front ? 0x62b8b0 : 0xeb9274), dark = new THREE.Color(front ? 0x4d8c8f : 0xd4725c), gold = new THREE.Color(0xfae094), raw = new THREE.Color(0xe4c27c), rawTip = new THREE.Color(0xf0d698), rawShade = new THREE.Color()
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i <= steps; i++) {
      const t = i / steps, x = .075 + (front ? 1.525 : 1.30) * t, z = (front ? -.31 : -.61) + (front ? 1.18 : .88) * t - (front ? .045 : .073) * Math.sin(Math.PI * t), y = .15 - (front ? .50 : .48) * t ** 1.5
      // The visible outer bamboo carries more material, like a carved balancing toy.
      const width = .018 + (front ? .15 : .13) * Math.sin(Math.PI * t) ** .65 * (.55 + .8 * t), thickness = .016 + .092 * t ** 3
      for (let j = 0; j <= across; j++) {
        const cross = j / across * 2 - 1
        const edgeThickness = thickness * (1 - .41 * cross ** 4)
        positions.push(side * (x - cross * width * .36), y + (layer ? -edgeThickness / 2 : edgeThickness / 2) + (1 - cross * cross) * (.009 + .009 * Math.sin(Math.PI*t)), z + cross * width)
        let color = layer ? rawShade.copy(raw).lerp(rawTip, t * .65).multiplyScalar(.97 + .03 * Math.cos(cross * 7)) : Math.abs(cross) > .82 ? gold : t > .88 ? dark : base
        if (!layer && Math.abs(cross) < .60 && [.25, .49, .73].some(center => ((t - center) / .043) ** 2 + (cross / .54) ** 2 < 1)) color = gold
        if (!layer && Math.abs(cross) < .16 && t > .12 && t < .83) color = dark
        colors.push(color.r, color.g, color.b)
      }
    }
    const row = across + 1, layerSize = (steps + 1) * row
    const tri = (a: number, b: number, c: number) => side > 0 ? indices.push(a, b, c) : indices.push(a, c, b)
    for (let i = 0; i < steps; i++) for (let j = 0; j < across; j++) {
      const a = i * row + j, b = a + 1, c = a + row, d = c + 1
      tri(a, b, c); tri(b, d, c); tri(a + layerSize, c + layerSize, b + layerSize); tri(b + layerSize, c + layerSize, d + layerSize)
    }
    for (let i = 0; i < steps; i++) for (const j of [0, across]) {
      const a = i * row + j, b = a + row, c = a + layerSize, d = b + layerSize
      if (j === 0) { tri(a, b, c); tri(b, d, c) } else { tri(a, c, b); tri(b, c, d) }
    }
    for (const i of [0, steps]) for (let j = 0; j < across; j++) {
      const a = i * row + j, b = a + 1, c = a + layerSize, d = b + layerSize
      if (i === 0) { tri(a, c, b); tri(b, c, d) } else { tri(a, b, c); tri(b, d, c) }
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geometry.setIndex(indices); geometry.computeVertexNormals()
    return add(`dragonfly-wing-${front ? 'front' : 'rear'}-${side > 0 ? 'right' : 'left'}`, geometry, wingPaint, [0, 0, 0])
  }
  let rightWing!: THREE.Mesh
  for (const side of [-1, 1]) { const front = wing(side, true); if (side > 0) rightWing = front; wing(side, false) }
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  let placement = 0
  const setPose = () => {
    // Keep the chest and tail above the upright before moving back onto it.
    pivot.position.set(-.28 * (1 - placement), 1.58 - .08 * (1 - placement), .10 + .95 * (1 - placement))
    pivot.rotation.set(balance.angle.x, balance.angle.y, balance.angle.z); matrices()
  }
  const carried = createPosePlacement(canvas,camera,{pose(_step,n){placement=n;setPose()},roots:[pivot],targets:[head],anchors:[[0,.035,.13]]},scene)
  const restore = () => { balance.reset(); placement = at === 0 ? 0 : 1; setPose() }
  const enabled = (step: number) => () => inputActive() && !motion && at === step
  const removeCues = [
    addInteractionCue(head, { kind: 'drag', destination: () => carried.destination(0), targetLabel: '枝尖支点', label: '拿住竹蜓头，移到枝尖', anchor: [0, .035, .13], priority: 3, enabled: enabled(0) }),
    addInteractionCue(rightWing, { kind: 'drag', direction: [1, 0], label: '轻拨任意竹翼或身体，可反复拨弄', anchor: [1.18, -.14, .545], priority: 3, enabled: () => inputActive() && !motion && (at === 1 || at === 2) }),
  ]
  const ray = createPointerRay(canvas, camera), touch = createTouchTarget(canvas, camera, scene), down = new THREE.Vector2()
  const nonHeadPivot = pivot.children.filter(o => !headParts.includes(o))
  const grabPoint = new THREE.Vector3(), grabWorld = new THREE.Vector3(), grabAngle = new THREE.Vector3(), dragOrigin = new THREE.Vector3(), grabVelocity = new THREE.Vector3(), hand = new THREE.Vector3(), grabPlane = new THREE.Plane(), lastPointer = new THREE.Vector2(), grabInverse = new THREE.Quaternion()
  let lastMoveTime = 0
  const belongs = (object: THREE.Object3D | undefined, target: THREE.Object3D) => { for (let p = object; p; p = p.parent ?? undefined) if (p === target) return true; return false }
  const nearestHit = (x: number, y: number) => {
    const meshes: THREE.Object3D[] = []
    scene.traverseVisible(o => { const mesh = o as THREE.Mesh; if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      if (materials.some(m => m.visible && (!m.transparent || m.opacity >= 1))) meshes.push(o)
    })
    const direct = ray.aim(x, y).intersectObjects(meshes, false)[0]
    if (!interactionB || at === 0 || belongs(direct?.object, pivot)) return direct
    if (!insideCanvas(canvas, x, y) || touch.occluded(x, y, pivot)) return undefined
    // Search from the finger outwards. Retain an actual visible contact for
    // the lever arm, and keep foreground objects in every depth test.
    const depth = (p: THREE.Vector3) => p.clone().applyMatrix4(camera.matrixWorldInverse).z
    for (const radius of [4, 8, 12, 15, 18]) {
      for (let i = 0; i < 16; i++) {
        const px = x + radius * Math.cos(i * Math.PI / 8), py = y + radius * Math.sin(i * Math.PI / 8)
        if (!insideCanvas(canvas, px, py)) continue
        const hit = ray.aim(px, py).intersectObjects(meshes, false)[0]
        if (hit && belongs(hit.object, pivot) && (!direct || depth(direct.point) <= depth(hit.point) + .002)) return hit
      }
    }
    return undefined
  }
  const reset = () => {
    if (at === 0) carried.cancel()
    const held = dragging; dragging = moved = false; maxTravel = maxCross = maxAlong = minAlong = backtrack = along = 0
    if (!motion && !disposed) {
      if (at === 0) restore()
      else if (held) { balance.angle.copy(grabAngle); balance.velocity.copy(grabVelocity); setPose() }
    }
  }
  const dragBalance = (x: number, y: number) => {
    if (lastPointer.distanceToSquared(new THREE.Vector2(x, y)) < .001) return
    if (ray.aim(x, y).ray.intersectPlane(grabPlane, hand)) {
      const now = performance.now(), displacement = hand.clone().sub(grabWorld).applyQuaternion(grabInverse)
      if (ctx.isReducedMotion?.()) displacement.multiplyScalar(.25)
      balance.drag(dragOrigin, grabPoint, displacement, THREE.MathUtils.clamp((now - lastMoveTime) / 1000, 1 / 120, .1))
      lastMoveTime = now; lastPointer.set(x, y); setPose()
    }
  }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) {
      if (motion || at === 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false
      matrices()
      const hit = nearestHit(x, y)?.object
      return at === 0
        ? (!!hit && headParts.some(part => belongs(hit, part))) || touch.hit(x, y, headParts, { ignore: nonHeadPivot })
        : belongs(hit, pivot)
    },
    onStart(x, y) {
      if (!prepareInput()) { pointer.cancel(); return }
      down.set(x, y); dragging = true; moved = false; maxTravel = maxCross = maxAlong = minAlong = backtrack = along = 0
      if (at === 0) carried.begin(0,x,y)
      if (at > 0) {
        const hit = nearestHit(x, y); if (!hit || !belongs(hit.object, pivot)) { pointer.cancel(); return }
        grabWorld.copy(hit.point); grabPoint.copy(pivot.worldToLocal(hit.point.clone())); grabAngle.copy(balance.angle); grabVelocity.copy(balance.velocity)
        dragOrigin.copy(balance.angle)
        grabInverse.copy(pivot.quaternion).invert()
        grabPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), grabWorld)
        if (interactionB) ray.aim(x, y).ray.intersectPlane(grabPlane, grabWorld)
        lastPointer.set(x, y); lastMoveTime = performance.now()
      }
    },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { pointer.cancel(); return }
      if (at === 0) { if (carried.move(x,y) && pointer.finish()) { carried.capture(); dragging=false; advance(true) }; return }
      const dx = x - down.x, dy = y - down.y
      along = dx; maxAlong = Math.max(maxAlong, along); minAlong = Math.min(minAlong, along); backtrack = Math.max(backtrack, maxAlong - along)
      maxTravel = Math.max(maxTravel, Math.hypot(dx, dy)); maxCross = Math.max(maxCross, Math.abs(dy)); moved ||= maxTravel > 0
      if (dragging && (!interactionB || insideCanvas(canvas, x, y))) dragBalance(x,y)
    },
    onRelease(x, y) {
      const dx = x - down.x, dy = y - down.y, end = at === 0 ? -dy : dx
      const valid = (!interactionB || insideCanvas(canvas, x, y)) && Number.isFinite(x) && Number.isFinite(y) && dragging && (at === 0 ? carried.move(x,y) : true)
      if (!valid) { reset(); return }
      if (at > 0) {
        dragBalance(x, y)
        maxTravel = Math.max(maxTravel, Math.hypot(dx, dy))
        if (maxTravel < 3) balance.impulse(grabPoint, new THREE.Vector3(0, -.9, 0).applyQuaternion(grabInverse))
        else balance.velocity.multiplyScalar(Math.exp(-Math.max(0, (performance.now() - lastMoveTime) / 1000 - .1) * 12))
        dragging = false; poke(); return
      }
      dragging = false; carried.capture(); advance(true)
    }, onCancel: reset,
  })
  const sync = () => {
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at, 3); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !inputActive() || !!motion || at === 3
    ui.actionBtn.classList.toggle('scene-dragonfly-finish', at === 2)
    if (!ui.actionBtn.hidden && at === 2) ui.hintEl.dataset.notice = 'true'; else delete ui.hintEl.dataset.notice
    bindSceneAttribute(ui.actionBtn, "title", at === 2 ? '结束仪式' : '辅助操作：也可以直接操作场景里的物品')
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 3 ? 'auto' : 'none'
    setSafeText(ui.actionBtn, at === 0 ? '拿住竹蜓头，移到枝尖' : at === 1 ? '轻拨竹蜻蜓' : '结束仪式', safe)
    setSafeText(ui.hintEl, motion ? COPY.settling : at === 0 ? COPY.left : at === 1 ? COPY.right : at === 2 ? COPY.quiet : COPY.done, safe)
  }
  function withHostCallbacks(work: () => void) { notifying = true; callbackVersion = lifecycleVersion; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const version = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && version === lifecycleVersion }
  const sound = () => feedback.impact({ freqs: [659.25], duration: .11, gain: .003, type: 'sine' })
  function poke() {
    if (!inputActive() || motion || (at !== 1 && at !== 2)) return
    if (ctx.isReducedMotion?.()) balance.reset()
    withHostCallbacks(() => {
      if (at === 1) { at = 2; ctx.onProgress?.(2) }
      if (!callbackActive()) return
      ctx.haptic?.(maxTravel > 20 ? 'medium' : 'light'); if (callbackActive()) sound()
    })
  }
  function settle() {
    if (!inputActive() || !motion) return
    at = 1; motion = null; restore()
    withHostCallbacks(() => { ctx.onProgress?.(at); if (!callbackActive()) return; ctx.haptic?.('light'); if (callbackActive()) sound() })
  }
  function advance(placed = false) {
    if (!inputActive() || (pointer.isBusy() && !placed) || motion || at === 3) return
    if (at === 2) {
      at = 3; restore(); withHostCallbacks(() => { ctx.onProgress?.(3); if (!callbackActive()) return; ctx.haptic?.('light'); if (!callbackActive()) return; sound(); if (callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true })) }); return
    }
    if (at !== 0) return
    motion = { time: 0, from: placement }; sync(); if (ctx.isReducedMotion?.()) settle()
  }
  const action = () => {
    if (!inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return
    if (at === 1) { balance.impulse(new THREE.Vector3(1.18, -.14, .545), new THREE.Vector3(0, -.9, 0)); maxTravel = 0; poke() }
    else advance()
  }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(0, 1.08, .20), direction = new THREE.Vector3(.04, .94, 1.25).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target); camera.updateMatrixWorld(true)
    const inverse = camera.quaternion.clone().invert(), tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), p = new THREE.Vector3(), saved = { placement, angle: balance.angle.clone() }; let distance = 3.9
    // Include simultaneous roll, pitch and yaw limits, not just one recorded sway.
    const poses: [number, number, number, number][] = [[0, 0, 0, 0], [.5, 0, 0, 0]]
    for (const x of [-.24, 0, .24]) for (const y of [-.34, 0, .34]) for (const z of [-.24, 0, .24]) poses.push([1, x, y, z])
    for (const sample of poses) {
      placement = sample[0]; balance.angle.set(sample[1], sample[2], sample[3]); setPose()
      subject.traverse(o => { const m = o as THREE.Mesh; if (!m.geometry) return
        const vertices = m.geometry.getAttribute('position')
        for (let i = 0; i < vertices.count; i++) {
          p.fromBufferAttribute(vertices, i).applyMatrix4(m.matrixWorld).sub(target).applyQuaternion(inverse)
          distance = Math.max(distance, p.z + Math.abs(p.x) / (tangent * aspect * .88), p.z + Math.abs(p.y) / (tangent * .88))
        }
      })
    }
    placement = saved.placement; balance.angle.copy(saved.angle); setPose(); camera.position.copy(target).addScaledVector(direction, distance); camera.lookAt(target); matrices()
    if (dragging && at > 0 && pointer.isBusy()) {
      dragOrigin.copy(balance.angle); grabInverse.copy(pivot.quaternion).invert()
      grabPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), pivot.localToWorld(grabPoint.clone()))
      ray.aim(lastPointer.x, lastPointer.y).ray.intersectPlane(grabPlane, grabWorld)
    }
  }
  restore(); sync()
  subjectFinish.apply(subject, 'vietnamese-bamboo-dragonfly-surface', [
    [wingPaint, `
      float span=smoothstep(.08,1.47,abs(P.x));
      vec3 shade=mix(vec3(.52,.65,.82),vec3(1.14,1.1,.86),span);
      col=mix(vec3(L),col,1.32)*shade;
      col+=.15*ribbon(span-.71,.042);
      col+=.095*(wash(vec2(P.x*6.,(P.z-.71*abs(P.x))*117.))-.5)+.22*pow(gloss,6.);
    `],
    [tailBamboo, subjectFinish.timber('z', 0x975b2a, 0xffde83)],
    [[coral, teal], subjectFinish.polish],
    [stone, subjectFinish.mineral(0x597675, 0xe4edce)],
    [bamboo, subjectFinish.timber('y', 0x976a29, 0xffdc85)],
  ])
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
      if (motion) {
        motion.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, motion.time + delta / .95)
        placement = THREE.MathUtils.lerp(motion.from, 1, ease(motion.time)); setPose(); carried.settle(ease(motion.time))
        if (motion.time === 1) settle()
      }
      if (!motion && at > 0 && at < 3 && !dragging) { balance.step(delta); setPose() }
      if (active()) { matrices(); style.render() }
    },
    dispose() {
      if (disposed) return
      disposed = true; lifecycleVersion++; pointer.dispose(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); disposeTree(world); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, satin, timber, woven } from '../craft-material-finishes'
import { placementHit } from '../placement-hit'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { createCraftMaterial } from '@wbr/scene-runtime/craft-surfaces'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import {
  addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay,
  createWarmStage, disposeTree, observeCanvasResize, portraitBoost, setSafeText, sizeStage,
} from '../procedural-kit'
import { createObjectPointer } from '../object-pointer'
import { createTouchTarget } from '../touch-target'
import { createWoodGrainTexture, projectCylinderWoodUVs, projectWoodUVs, type WoodGrainOptions } from './wood-grain'

const COPY = {
  title: '木牌记愿', flip: '翻到背面', blank: '先留白', acknowledge: '留一份感谢', hang: '挂上木牌',
  front: '按住木牌，向左或向右轻拖，翻到背面。',
  write: '把短愿留在心里，点「先留白」，再把木牌挂好。',
  return: '静看走过的一段路，再轻点木牌，把感谢留在这里。',
  ready: '把木牌拖到横梁中央的挂点。',
  hanging: '木牌轻轻落在横梁下…',
  done: '木牌已经挂好，心意留在了这里。',
} as const
const HELD = new THREE.Vector3(0.35, 0.8, 0.62)
const HANG_ANCHOR = new THREE.Vector3(0, 0.8, 0)
const HANG_POINT = new THREE.Vector3(0, 1.84, 0.09)
const HUNG = HANG_POINT.clone().sub(HANG_ANCHOR)

function plaqueShape() {
  const shape = new THREE.Shape()
  shape.moveTo(-.65, -.5); shape.lineTo(.65, -.5)
  shape.quadraticCurveTo(.7, -.5, .7, -.45); shape.lineTo(.7, .235)
  shape.quadraticCurveTo(.7, .26, .676, .272); shape.lineTo(.026, .587)
  shape.quadraticCurveTo(0, .6, -.026, .587); shape.lineTo(-.676, .272)
  shape.quadraticCurveTo(-.7, .26, -.7, .235); shape.lineTo(-.7, -.45)
  shape.quadraticCurveTo(-.7, -.5, -.65, -.5); shape.closePath()
  for (const x of [-0.32, 0.32]) {
    const hole = new THREE.Path()
    hole.absarc(x, 0.28, 0.043, 0, Math.PI * 2, true)
    shape.holes.push(hole)
  }
  return shape
}
function tube(points: readonly (readonly [number, number, number])[], radius: number, material: THREE.Material) {
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 32, radius, 6, false), material)
}
function leafGeometry() {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0); shape.bezierCurveTo(-0.02, 0.1, 0.02, 0.23, 0.13, 0.27)
  shape.bezierCurveTo(0.17, 0.16, 0.1, 0.02, 0, 0)
  return new THREE.ShapeGeometry(shape, 16)
}

export function createEmaVotivePlaque(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  const returning = ctx.returning === true
  let step = 0, started = false, disposed = false
  let saved = false, dragging = false, hanging = false, hangT = 0
  let turnT = 1, turnFrom = 0, backAngle = Math.PI, angleTarget = 0
  let downX = 0, downY = 0, clock = 0
  const hangFrom = HELD.clone(), dragOffset = new THREE.Vector3()
  let writer: GestureHandle | null = null
  let stopResize = () => {}
  const canAct = () => started && !disposed && (ctx.isActive?.() ?? true)
  const reduced = () => ctx.isReducedMotion?.() ?? false
  const feedback = createSceneFeedback(ctx)
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: COPY.flip }, safe)
  const wishSlot = document.createElement('div'); wishSlot.className = 'scene-wish-slot'; overlay.append(wishSlot)

  const { scene, renderer } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40)
  const home = new THREE.Vector3(0.12, 1.68, 4.55), look = new THREE.Vector3(0, 1.1, 0)
  camera.position.copy(home); camera.lookAt(look)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'ema-votive-plaque', label: COPY.title })
  style.setStyle(CEL_STYLE)
  const lights = addStageLights(scene, ctx.stage, { sky: 0xfff4e3, ground: 0xc4ad8e, key: 0xffe6c1, rim: 0xd8ede0 })
  const world = new THREE.Group(); scene.add(world)
  const material = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.91 })
  const woodTextures: THREE.DataTexture[] = []
  const woodMat = (
    color: number,
    roughness: number,
    axis: 'x' | 'y' | 'z',
    scale: number,
    strength: number,
    grainOpts: WoodGrainOptions,
    offsetU = 0,
    offsetV = 0,
  ) => {
    const map = createWoodGrainTexture(grainOpts, offsetU, offsetV)
    woodTextures.push(map)
    return createCraftMaterial({ color, roughness, map }, { kind: 'wood', axis, strength, scale })
  }
  const wood = woodMat(0xddb47b, 0.74, 'x', 0.56, 0.16, {
    seed: 13, rings: 5.4, drift: 0.085, arch: 0.072, contrast: 0.145, wash: 0.044,
    knots: [
      { u: 0.81, v: 0.53, rx: 0.056, ry: 0.030, pull: 0.76, depth: 0.82 },
      { u: 0.17, v: 0.23, rx: 0.048, ry: 0.026, pull: 0.72, depth: 0.74 },
    ],
  })
  const neighborWoodLeft = woodMat(0xdfb880, 0.75, 'x', 0.44, 0.18, {
    seed: 21, rings: 4.8, drift: 0.082, arch: 0.062, contrast: 0.16, wash: 0.046,
    knots: [{ u: 0.28, v: 0.62, rx: 0.068, ry: 0.038, pull: 0.74, depth: 0.8 }],
  }, 0.14, 0.08)
  const neighborWoodRight = woodMat(0xcfa76f, 0.77, 'x', 0.34, 0.2, {
    seed: 29, rings: 5.8, drift: 0.088, arch: 0.066, contrast: 0.165, wash: 0.048,
    knots: [{ u: 0.73, v: 0.34, rx: 0.064, ry: 0.036, pull: 0.72, depth: 0.78 }],
  }, -0.22, 0.31)
  const beamUpper = woodMat(0xbe8753, 0.75, 'x', 0.6, 0.2, {
    seed: 37, rings: 5.6, drift: 0.09, arch: 0.07, contrast: 0.17, wash: 0.05,
    knots: [
      { u: 0.36, v: 0.52, rx: 0.054, ry: 0.032, pull: 0.78, depth: 0.88 },
      { u: 0.78, v: 0.44, rx: 0.048, ry: 0.028, pull: 0.72, depth: 0.78 },
    ],
  })
  const beamLower = woodMat(0xab7645, 0.78, 'x', 0.74, 0.22, {
    seed: 43, rings: 6.4, drift: 0.082, arch: 0.064, contrast: 0.165, wash: 0.048,
    knots: [{ u: 0.22, v: 0.48, rx: 0.056, ry: 0.032, pull: 0.76, depth: 0.84 }],
  })
  const postTimberLeft = woodMat(0xb9824f, 0.76, 'y', 0.62, 0.2, {
    seed: 53, rings: 5.8, drift: 0.086, arch: 0.065, contrast: 0.17, wash: 0.05,
    knots: [{ u: 0.38, v: 0.52, rx: 0.056, ry: 0.034, pull: 0.76, depth: 0.86 }],
  })
  const postTimberRight = woodMat(0xad7746, 0.78, 'y', 0.78, 0.22, {
    seed: 61, rings: 6.6, drift: 0.084, arch: 0.06, contrast: 0.165, wash: 0.046,
    knots: [{ u: 0.71, v: 0.46, rx: 0.052, ry: 0.032, pull: 0.74, depth: 0.82 }],
  })
  const footWoodLeft = woodMat(0xa3724a, 0.8, 'z', 0.68, 0.2, {
    seed: 71, rings: 6.2, drift: 0.08, arch: 0.055, contrast: 0.16, wash: 0.044,
    knots: [{ u: 0.62, v: 0.48, rx: 0.062, ry: 0.036, pull: 0.72, depth: 0.8 }],
  })
  const footWoodRight = woodMat(0x956640, 0.82, 'z', 0.82, 0.22, {
    seed: 79, rings: 6.8, drift: 0.076, arch: 0.052, contrast: 0.155, wash: 0.042,
  }, 0.28, 0.44)
  const pegWood = woodMat(0x9d6d46, 0.78, 'y', 0.86, 0.22, {
    seed: 89, rings: 6.0, drift: 0.07, arch: 0.045, contrast: 0.145, wash: 0.038,
  })
  const ropeMat = createCraftMaterial({ color: 0xe5d9b8 }, { kind: 'cord' }), green = material(0x84ab88), coral = material(0xd99077)
  const cream = material(0xf3ddb3), gold = material(0xd4ae63), ink = material(0x776951)
  const add = (geometry: THREE.BufferGeometry, mat: THREE.Material, position: [number, number, number], parent: THREE.Object3D = world) => {
    const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(...position); parent.add(mesh); return mesh
  }
  const paint = (mesh: THREE.Mesh) => { mesh.userData.toonSurface = { outline: false }; return mesh }
  const groundY = getEnvironmentSurfaceY('ema-votive-plaque')
  const footTop = 0.09
  const footH = footTop - groundY
  const footY = (groundY + footTop) / 2
  const rack = new THREE.Group(); rack.name = 'ema-rack'; world.add(rack)
  for (const x of [-1.08, 1.08]) {
    const isLeft = x < 0
    const postGeo = projectWoodUVs(new RoundedBoxGeometry(0.18, 2.16, 0.23, 3, 0.04), 'y', isLeft ? 0.45 : 0.48, isLeft ? 1.35 : 1.45, isLeft ? 0.5 : 0.22, isLeft ? 0.5 : 0.34)
    add(postGeo, isLeft ? postTimberLeft : postTimberRight, [x, 1.08, -0.2], rack).name = 'ema-rack-post'
    const footGeo = projectWoodUVs(new RoundedBoxGeometry(0.35, footH, 0.68, 3, 0.035), 'z', isLeft ? 1.3 : 1.45, isLeft ? 1.6 : 1.75, isLeft ? 0.5 : 0.24, 0.5)
    add(footGeo, isLeft ? footWoodLeft : footWoodRight, [x, footY, -0.14], rack).name = 'ema-rack-foot'
  }
  for (const y of [0.64, 1.87]) {
    const isUpper = y > 1
    const beamGeo = projectWoodUVs(new RoundedBoxGeometry(2.38, 0.17, 0.23, 3, 0.04), 'x', isUpper ? 0.42 : 0.46, isUpper ? 1.65 : 1.75, isUpper ? 0.5 : 0.18, isUpper ? 0.5 : 0.62)
    add(beamGeo, isUpper ? beamUpper : beamLower, [0, y, -0.11], rack).name = 'ema-rack-beam'
  }
  for (const [idx, x] of ([-0.82, 0, 0.82] as const).entries()) {
    const pegGeo = projectCylinderWoodUVs(new THREE.CylinderGeometry(0.027, 0.029, 0.16, 12), Math.PI * 2 * 0.028, 0.16, 2.5, 4.0, idx * 0.31, idx * 0.23)
    const peg = add(pegGeo, pegWood, [x, 1.84, 0.06], rack)
    peg.name = 'ema-rack-peg'
    peg.rotation.x = Math.PI / 2
  }
  const target = add(new THREE.SphereGeometry(0.18, 16, 12), new THREE.MeshBasicMaterial({ visible: false }), [0, 1.84, 0.09], rack)
  target.name = 'ema-hang-target'
  const guide = add(new THREE.TorusGeometry(0.12, 0.008, 6, 36), new THREE.MeshBasicMaterial({ color: 0xb4cbbb, transparent: true, opacity: 0.65, depthWrite: false }), [0, 1.84, 0.155], rack)
  guide.userData.toonSurface = { outline: false }

  const suspension = new THREE.Group(); suspension.name = 'ema-suspension'; world.add(suspension)
  const plaque = new THREE.Group(); plaque.name = 'ema-plaque'; plaque.position.copy(HELD); suspension.add(plaque)
  // Preserve the face-turning origin before hanging; only the hung assembly pivots at the rope.
  function suspend() {
    suspension.position.copy(HANG_POINT); suspension.rotation.set(0, 0, 0)
    plaque.position.copy(HANG_ANCHOR).negate(); plaque.rotation.set(0, backAngle, 0)
  }
  const bodyGeometry = new THREE.ExtrudeGeometry(plaqueShape(), { depth: 0.1, bevelEnabled: true,
    bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 24, steps: 1 })
  bodyGeometry.translate(0, 0, -0.05)
  projectWoodUVs(bodyGeometry, 'x', 0.68, 0.85, 0.5, 0.46)
  const body = add(bodyGeometry, wood, [0, 0, 0], plaque); body.name = 'ema-plaque-body'
  addInteractionCue(body, {
    kind: 'rotate', direction: [1, 0], label: '左右拖木牌翻面', priority: 2,
    enabled: () => canAct() && !hanging && turnT >= 1 && step === 0,
  })
  addInteractionCue(body, {
    kind: 'drag', label: '拖木牌到挂点', priority: 2,
    enabled: () => canAct() && !hanging && turnT >= 1 && step === 2,
    destination: target, targetLabel: '横梁挂点',
  })
  addInteractionCue(body, {
    kind: 'tap', label: '轻点木牌致谢', priority: 2,
    enabled: () => canAct() && !hanging && turnT >= 1 && returning && step === 1,
  })
  const rope = tube([[-0.32, 0.28, 0.076], [-0.33, 0.5, 0.08], [-0.12, 0.76, 0.015],
    [0, 0.8, 0], [0.12, 0.76, 0.015], [0.33, 0.5, 0.08], [0.32, 0.28, 0.076]], 0.018, ropeMat)
  rope.name = 'ema-rope'; plaque.add(rope)
  for (const x of [-0.32, 0.32]) {
    const knot = add(new THREE.SphereGeometry(0.027, 10, 8), ropeMat, [x, 0.267, 0.085], plaque)
    knot.scale.set(1, 0.75, 0.65)
  }
  const painting = new THREE.Group(); painting.name = 'ema-front-painting'; plaque.add(painting)
  painting.add(paint(tube([[-0.42, -0.36, 0.065], [-0.27, -0.12, 0.065], [0.02, 0.08, 0.065], [0.22, 0.28, 0.065]], 0.009, green)))
  const leaf = leafGeometry()
  for (const [x, y, angle] of [[-0.31, -0.2, 0.5], [-0.07, -0.02, -1.45], [0.06, 0.12, -0.4], [-0.29, -0.2, -1.55]]) {
    const mesh = paint(add(leaf, green, [x, y, 0.066], painting)); mesh.rotation.z = angle
  }
  for (const [cx, cy, scale, mat] of [[-0.22, 0.07, 1, coral], [0.31, -0.22, 0.64, cream]] as const) {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2
      const petalGeo = new THREE.CircleGeometry(.093 * scale, 24)
      const pos = petalGeo.getAttribute('position')
      for (let j = 1; j < pos.count; j++) {
        const t = pos.getX(j) / (.093 * scale)
        pos.setY(j, pos.getY(j) * (.86 + .32 * t))
      }
      const petal = paint(add(petalGeo, mat,
        [cx + Math.cos(a) * 0.084 * scale, cy + Math.sin(a) * 0.084 * scale, 0.067], painting))
      petal.scale.set(1, 0.85, 1); petal.rotation.z = a
    }
    paint(add(new THREE.CircleGeometry(0.049 * scale, 24), gold, [cx, cy, 0.07], painting))
  }
  // A few shallow grain lines continue across the wood; the flower has no sacred lettering.
  const grain = new THREE.MeshStandardMaterial({ color: 0xb18e65, transparent: true, opacity: 0.12, roughness: 1 })
  for (const z of [-0.064, 0.064]) {
    const sign = z > 0 ? 1 : -1
    for (const [y, a, b] of [[-0.39, 0.014, -0.008], [-0.28, -0.01, 0.013], [-0.03, 0.012, -0.011], [0.16, -0.009, 0.014]] as const) {
      plaque.add(paint(tube([[-0.6, y, z], [-0.21, y + a * sign, z], [0.25, y + b * sign, z], [0.6, y, z]], 0.0018, grain)))
    }
  }
  const written = new THREE.Group(); written.name = 'ema-written-lines'; written.visible = false; plaque.add(written)
  for (const [y, width] of [[0.04, 0.76], [-0.1, 0.57], [-0.24, 0.66]]) {
    written.add(paint(tube([[-width / 2, y, -0.067], [-0.08, y + 0.008, -0.067], [width / 2, y - 0.007, -0.067]], 0.01, ink)))
  }
  // Two little neighboring plaques give the rack a sense of use without copying a shrine display.
  for (const [i, x] of [-0.82, 0.82].entries()) {
    const neighbor = new THREE.Group(); neighbor.position.set(x, 1.576, 0.02); neighbor.scale.setScalar(0.33)
    neighbor.rotation.z = i === 0 ? -0.05 : 0.06; rack.add(neighbor)
    const neighborPlaque = add(bodyGeometry, i === 0 ? neighborWoodLeft : neighborWoodRight, [0, 0, 0], neighbor)
    neighborPlaque.name = i === 0 ? 'ema-neighbor-plaque-left' : 'ema-neighbor-plaque-right'
    neighbor.add(new THREE.Mesh(rope.geometry, ropeMat))
    paint(add(new THREE.CircleGeometry(0.13, 20), i === 0 ? green : coral, [0, -0.03, 0.067], neighbor))
  }

  finishCraft(world,
    [wood, timber('x', 0xfac16c, .35) + `
      float edge=min(min(.7-abs(P.x),P.y+.5),.6-abs(P.x)*.4857-P.y);
      col+=.065*P.y-.14*(1.-smoothstep(.0,.081,edge));
    `],
    [[neighborWoodLeft, neighborWoodRight], timber('x', 0xb7692e, .56)],
    [coral, satin(0xcb263b, 0xff6444, .07, .83)],
    [green, satin(0x246d57, 0x5eae64, .06, .85)],
    [gold, satin(0xdd8317, 0xffdf44, .1, .8)],
    [ropeMat, woven(0xffe1a5, .55)],
  )

  const ray = createPointerRay(canvas, camera)
  const touch = createTouchTarget(canvas, camera, scene)
  const matrices = () => { scene.updateMatrixWorld(); camera.updateMatrixWorld() }
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -HELD.z), point = new THREE.Vector3()
  const turning = () => variantB && turnT < 1
  const flipDistance = () => {
    const threshold = Math.max(36, canvas.getBoundingClientRect().width * .14)
    return variantB ? Math.min(64, threshold) : threshold
  }
  const resetDrag = () => {
    dragging = false
    if (!hanging && step < 3) { plaque.position.copy(HELD); plaque.rotation.y = angleTarget }
    plaque.rotation.z = 0
  }
  const placementReady = (x: number, y: number) => step === 2 && Math.hypot(x - downX, y - downY) > 0
    && placementHit(canvas, camera, body, x, y, (px, py) => ray.hits(px, py, [target]))
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: canAct,
    canStart(x, y) { matrices(); return !turning() && !hanging && (step === 0 || step === 2 || returning && step === 1) && touch.hit(x, y, plaque, { radius: 22 }) },
    onStart(x, y) {
      dragging = true; downX = x; downY = y; feedback.prepare()
      if (step === 2 && ray.aim(x, y).ray.intersectPlane(plane, point)) dragOffset.copy(plaque.position).sub(point)
    },
    onMove(x, y) {
      if (step === 0) {
        plaque.rotation.y = Math.PI * THREE.MathUtils.clamp((x - downX) / (variantB ? flipDistance() : Math.max(canvas.getBoundingClientRect().width * 0.35, 1)), -1, 1)
      } else if (step === 2 && ray.aim(x, y).ray.intersectPlane(plane, point)) {
        point.add(dragOffset)
        plaque.position.set(THREE.MathUtils.clamp(point.x, -1.1, 1.1), THREE.MathUtils.clamp(point.y, 0.4, 2.15), HELD.z)
      }
      if (dragging && placementReady(x, y) && pointer.finish()) { dragging = false; hang(true) }
    },
    onRelease(x, y) {
      dragging = false
      if (step === 0 && Math.abs(x - downX) >= flipDistance() && Math.abs(x - downX) > Math.abs(y - downY)) {
        flip(x < downX ? -1 : 1)
      } else if (step === 1 && returning && Math.hypot(x - downX, y - downY) < 12) {
        matrices()
        if (touch.hit(x, y, plaque, { radius: 22 })) leave(); else resetDrag()
      } else if (step === 2) {
        matrices()
        if (placementReady(x, y)) hang(); else resetDrag()
      } else resetDrag()
    },
    onCancel: resetDrag,
  })
  const sync = () => {
    ui.renderDots(step, 3); ui.actionBtn.hidden = step === 3
    ui.actionBtn.disabled = hanging || turning(); ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled))
    ui.actionBtn.classList.toggle('scene-step-action', step === 1 && !returning)
    wishSlot.hidden = step !== 1 || returning || turning(); guide.visible = step === 2 && !hanging && !turning()
    writer?.setEnabled(step === 1 && !returning && canAct() && !turning())
    ui.hitLayer.style.pointerEvents = (step === 0 || step === 2 || returning && step === 1) && !hanging && !turning() ? 'auto' : 'none'
    setSafeText(ui.hintEl, step === 0 ? COPY.front : step === 1 ? returning ? COPY.return : COPY.write : step === 2 ? hanging ? COPY.hanging : COPY.ready : COPY.done, safe)
    setSafeText(ui.actionBtn, step === 0 ? COPY.flip : step === 1 ? returning ? COPY.acknowledge : COPY.blank : COPY.hang, safe)
  }
  function flip(direction = 1) {
    if (!canAct() || pointer.isBusy() || step !== 0) return
    const skipWrite = Boolean(ctx.deferWishWriting) && !returning
    step = skipWrite ? 2 : 1; dragging = false; turnFrom = plaque.rotation.y
    backAngle = direction * Math.PI; angleTarget = backAngle; turnT = reduced() ? 1 : 0
    if (reduced()) plaque.rotation.y = backAngle
    sync(); ctx.onProgress?.(1)
    if (skipWrite && canAct()) ctx.onProgress?.(2)
    feedback.impact({ freqs: [523.25, 659.25], duration: 0.2, gain: 0.022, type: 'triangle' })
  }
  function leave(text = '') {
    if (!canAct() || pointer.isBusy() || turning() || step !== 1) return
    const line = text.trim()
    // Move phase before host callbacks so repeated and reentrant submissions cannot save twice.
    step = 2; written.visible = Boolean(line) && !returning
    sync()
    if (line && !returning && !saved) { saved = true; ctx.saveWish?.(line) }
    ctx.onProgress?.(2)
    feedback.impact({ freqs: [659.25], duration: 0.18, gain: 0.018 })
  }
  function complete() {
    if (!canAct() || step !== 2 || !hanging) return
    step = 3; hanging = false; suspend(); clock = 0
    sync(); ctx.onProgress?.(3)
    feedback.impact({ freqs: [392, 587.33], duration: 0.28, gain: 0.025 })
    overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }
  function hang(arrived = false) {
    if (!canAct() || (pointer.isBusy() && !arrived) || step !== 2 || hanging || turning()) return
    dragging = false; hanging = true; hangT = 0; hangFrom.copy(plaque.position)
    sync()
    if (reduced()) complete()
  }
  const action = () => {
    if (!canAct() || pointer.isBusy() || hanging || turning()) return
    feedback.prepare()
    if (step === 0) flip(); else if (step === 1) leave(); else if (step === 2) hang()
  }
  const blur = () => { pointer.cancel(); if (!disposed) sync() }
  const focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera)
    home.z = 4.55 + portraitBoost(aspect, 3); camera.position.copy(home); camera.lookAt(look)
  }
  sync()
  return {
    start() {
      if (started || disposed) return
      started = true; step = THREE.MathUtils.clamp(Math.floor(ctx.initialProgress ?? 0), 0, 3)
      if (Boolean(ctx.deferWishWriting) && !returning && step === 1) step = 2
      angleTarget = step === 0 ? 0 : Math.PI; plaque.rotation.y = angleTarget
      if (step === 3) suspend(); else plaque.position.copy(HELD)
      resize(); stopResize = observeCanvasResize(canvas, resize)
      if (!returning) {
        writer = gestures.createWishWrite({ maxLen: 40, saves: ctx.saveWish !== undefined,
          onSubmit: text => { if (!canAct() || pointer.isBusy()) return; feedback.prepare(); leave(text) } })
        writer.mount(wishSlot, {})
      }
      ui.actionBtn.addEventListener('click', action)
      window.addEventListener('blur', blur); window.addEventListener('focus', focus)
      sync(); matrices()
    },
    update(dt) {
      if (!started || disposed) return
      if (!canAct()) { pointer.cancel(); writer?.setEnabled(false); return }
      writer?.setEnabled(step === 1 && !returning && !turning()); writer?.update(dt)
      const delta = Math.min(Math.max(dt, 0), 0.05), quiet = reduced()
      if (!dragging) {
        const wasTurning = turning()
        turnT = quiet ? 1 : Math.min(1, turnT + delta / 0.65)
        const eased = turnT * turnT * (3 - 2 * turnT)
        plaque.rotation.y = THREE.MathUtils.lerp(turnFrom, angleTarget, eased)
        if (wasTurning && !turning()) sync()
      }
      if (hanging) {
        hangT = quiet ? 1 : Math.min(1, hangT + delta / 0.8)
        const eased = hangT * hangT * (3 - 2 * hangT)
        plaque.position.lerpVectors(hangFrom, HUNG, eased)
        plaque.rotation.z = quiet ? 0 : Math.sin(hangT * Math.PI) * 0.025
        if (hangT === 1) complete()
      } else if (step === 3) {
        if (!quiet) clock += delta
        suspension.rotation.z = quiet ? 0 : Math.sin(clock * 2.1) * Math.exp(-clock * 1.2) * 0.025
      }
      style.render()
    },
    dispose() {
      if (disposed) return
      disposed = true; stopResize(); pointer.dispose(); writer?.dispose(); feedback.dispose()
      ui.actionBtn.removeEventListener('click', action)
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus)
      style.dispose(); disposeTree(world); lights.key.dispose(); lights.rim.dispose()
      woodTextures.forEach(tex => tex.dispose()); woodTextures.length = 0
      scene.clear(); renderer.dispose(); renderer.forceContextLoss()
      overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

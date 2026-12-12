import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishDaruma } from './finish'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { bakeCreviceAO } from '@wbr/scene-runtime/prop-geometry'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import { createVesselLiquid } from '@wbr/scene-runtime/vessel-liquid'
import * as THREE from 'three'
import { radiusAt } from './profile'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createPosePlacement } from '../pose-placement'
import { createTouchTarget } from '../touch-target'
import {
  addStageLights, CEL_STYLE, claimObjectTouches, createPointerRay, createSceneFeedback,
  createStepOverlay, createWarmStage, disposeTree, observeCanvasResize,
  portraitBoost, setSafeText, sizeStage,
} from '../procedural-kit'

const COPY = {
  title: '达摩点睛',
  stepsAria: '步骤',
  paint: '点一目立愿',
  paintReturn: '愿成或年终谢恩补目',
  hintPaint: '轻点空白眼圈，或把毛笔拖到眼圈，立下一个愿。另一目留待愿成，或平安度过一年后谢恩时再补。',
  hintReturn: '补目用于愿成，或平安度过一年后的谢恩。若已到这个时刻，轻点另一目，或把毛笔拖到空白眼圈。',
  wish: '暂留心意',
  hintWish: '在心里确认这个愿望或短目标，再点「暂留心意」。另一目留白，陪你走向所愿。',
  acknowledge: '静看并记谢',
  hintAcknowledge: '两目相对，回看愿成或一年平安的谢意，再轻点达摩记下这一刻。',
  settle: '轻放在木座上',
  hintSettle: '把达摩轻轻向下拖到木座。',
  settling: '轻摆归位…',
  done: '达摩已归座。另一目留待愿成，或平安度过一年后谢恩时再补。',
  doneReturn: '两目已点，达摩已归座。补目所纪念的，是愿成或平安一年的谢恩。',
} as const

const HEIGHT = 1.72
const REST_Y = 0.135

/** Resting on its block the brush leans toward the face; lifted, it turns upright to paint. */
const BRUSH_REST_TILT = 1.2
const BRUSH_HELD_TILT = 0.42
const BRUSH_TIP = 0.515

/** Every painted feature follows the same red shell surface. */
function frontPoint(x: number, y: number, offset = 0) {
  const r = radiusAt(y)
  return new THREE.Vector3(x, y, Math.sqrt(Math.max(0, r * r - x * x)) * 0.82 + offset)
}

function disk(cx: number, cy: number, rx: number, ry: number, offset: number) {
  const centre = frontPoint(cx, cy, offset)
  const vertices: number[] = [0, 0, 0]
  const indices: number[] = []
  const rings = 6
  const sides = 48
  for (let ring = 1; ring <= rings; ring++) {
    for (let i = 0; i <= sides; i++) {
      const angle = i / sides * Math.PI * 2
      const p = frontPoint(cx + Math.cos(angle) * rx * ring / rings, cy + Math.sin(angle) * ry * ring / rings, offset)
      vertices.push(p.x - centre.x, p.y - centre.y, p.z - centre.z)
    }
  }
  for (let i = 0; i < sides; i++) indices.push(0, i + 1, i + 2)
  for (let ring = 1; ring < rings; ring++) {
    const a = 1 + (ring - 1) * (sides + 1)
    const b = a + sides + 1
    for (let i = 0; i < sides; i++) indices.push(a + i, b + i, b + i + 1, a + i, b + i + 1, a + i + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return { geometry, centre }
}

/** Low-relief brush marks, with no copied or invented religious lettering. */
function stroke(points: readonly (readonly [number, number])[], width: number, material: THREE.Material, offset = 0.025) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => frontPoint(x, y, offset)))
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, width, 12, false), material)
  mesh.userData.toonSurface = { outline: false }
  return mesh
}

function makeShadow() {
  const size = 64
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot((x + 0.5 - size / 2) / (size / 2), (y + 0.5 - size / 2) / (size / 2))
      const i = (y * size + x) * 4
      data[i] = data[i + 1] = data[i + 2] = 255
      data[i + 3] = Math.round(Math.pow(Math.max(0, 1 - d), 1.7) * 255)
    }
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.magFilter = texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

export function createDarumaEyePainting(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const HELD_Y = REST_Y + (interactionB ? .29 : .12)
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared
  Object.values(COPY).forEach(assertSafeCopy)
  const returning = ctx.returning === true
  let step = 0
  let started = false
  let disposed = false
  let settling = false
  let settleK = 0
  let saved = false
  let blockedMulti = false
  let wobble = 0
  let wobbleVelocity = 0
  let elapsed = 0
  let wishHandle: GestureHandle | null = null
  let stopResize = () => {}
  let stopClaim = () => {}
  const fx = createSceneFeedback(ctx)
  const canAct = () => started && !disposed && (ctx.isActive?.() ?? true)
  const reduced = () => ctx.isReducedMotion?.() ?? false

  const ui = createStepOverlay(overlay, {
    title: COPY.title, stepsAria: COPY.stepsAria, action: returning ? COPY.paintReturn : COPY.paint,
  }, assertSafeCopy)
  const { hitLayer, hintEl, actionBtn } = ui
  const wishSlot = document.createElement('div')
  wishSlot.className = 'scene-wish-slot'
  overlay.append(wishSlot)

  const { scene, renderer } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40)

  const projectedGuide = (goal: THREE.Vector3, grip: THREE.Vector3, contact: THREE.Vector3) => {
    camera.updateMatrixWorld(true)
    const g=goal.project(camera),a=grip.project(camera),b=contact.project(camera)
    g.x+=a.x-b.x;g.y+=a.y-b.y
    return g.unproject(camera)
  }
  const cameraHome = new THREE.Vector3(0, 1.45, 3.45)
  const cameraLookAt = new THREE.Vector3(0, 0.97, 0)
  camera.position.copy(cameraHome)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'daruma-eye-painting', label: COPY.title,
  })
  styleRenderer.setStyle(CEL_STYLE)
  addStageLights(scene, ctx.stage, {
    sky: 0xfff1df, ground: 0xcbad8b, key: 0xffe5be, rim: 0xd5e8e2,
    keyIntensity: 1.45, keyPosition: [-2.5, 4, 3],
  })
  const world = new THREE.Group()
  scene.add(world)

  const red = new THREE.MeshPhysicalMaterial({
    color: 0xd94b44, roughness: 0.64, metalness: 0.02, clearcoat: 0.42, clearcoatRoughness: 0.56, envMapIntensity: 0.36, vertexColors: true,
  })
  applyCraftSurface(red, { kind: 'lacquer', strength: 0.22 })
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff0d8, roughness: 0.9, side: THREE.DoubleSide })
  const white = new THREE.MeshStandardMaterial({ color: 0xfffcf0, roughness: 0.91, side: THREE.DoubleSide })
  const ink = new THREE.MeshStandardMaterial({ color: 0x3d3538, roughness: 0.91, side: THREE.DoubleSide })
  const gold = new THREE.MeshStandardMaterial({ color: 0xecc46c, roughness: 0.46, metalness: 0.34, side: THREE.DoubleSide })
  applyCraftSurface(gold, { kind: 'metal', scale: 3.2, strength: 0.30 })
  const redPaint = new THREE.MeshStandardMaterial({ color: 0xc84842, roughness: 0.86 })
  const wood = new THREE.MeshStandardMaterial({ color: 0xd8b482, roughness: 0.88, vertexColors: true })
  const darkWood = new THREE.MeshStandardMaterial({ color: 0xb48a66, roughness: 0.9, vertexColors: true })
  const inkstoneMat = new THREE.MeshStandardMaterial({ color: 0x686572, roughness: 0.88, vertexColors: true })
  const wetInkMat = createRitualMaterial({ color: 0x3b353c, roughness: 0.34, metalness: 0.02 }, { kind: 'wet', strength: 0.35 })

  ;[wood, darkWood].forEach(material => applyCraftSurface(material, { kind: 'wood', strength: .30 }))
  applyCraftSurface(inkstoneMat, { kind: 'stone', scale: 2.2, strength: 0.32 })
  const standGeo = bakeCreviceAO(new RoundedBoxGeometry(1.72, 0.13, 1.04, 3, 0.055), { groundY: -0.065, groundRange: 0.045, strength: 0.13, tint: 0xb59aa4 })
  const stand = new THREE.Mesh(standGeo, wood)
  stand.name = 'daruma-stand'
  stand.position.y = 0.065
  world.add(stand)
  const floorY = getEnvironmentSurfaceY('daruma-eye-painting')
  const footH = 0.045 - floorY
  for (const x of [-0.59, 0.59]) {
    const footGeo = bakeCreviceAO(new RoundedBoxGeometry(0.18, footH, 0.64, 3, 0.02), { groundY: -footH / 2, groundRange: 0.05, strength: 0.14, tint: 0xb59aa4 })
    const foot = new THREE.Mesh(footGeo, darkWood)
    foot.position.set(x, floorY + footH / 2, 0)
    world.add(foot)
  }
  // Sparse, shallow wood-grain lines remain legible on small screens.
  for (let i = 0; i < 4; i++) {
    const lineGeo = bakeCreviceAO(new RoundedBoxGeometry(0.24 + i * 0.08, 0.003, 0.006, 2, 0.002), { strength: 0.10, tint: 0xb59aa4 })
    const line = new THREE.Mesh(lineGeo, darkWood)
    line.position.set(-0.37 + i * 0.24, 0.132, 0.39 - i * 0.045)
    line.userData.toonSurface = { outline: false }
    world.add(line)
  }
  const shadowMap = makeShadow()
  const makeShadowPlane = (name: string, width: number, depth: number, y: number, opacity: number, x = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({
      map: shadowMap, color: 0x7a6268, opacity, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, toneMapped: false,
    }))
    mesh.name = name
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, y, z)
    mesh.raycast = () => {}
    mesh.userData.effect = true
    mesh.userData.keepInOutdoorEnvironment = true
    mesh.userData.toonSurface = { outline: false }
    mesh.castShadow = mesh.receiveShadow = false
    world.add(mesh)
    return mesh
  }
  makeShadowPlane('daruma-ground-shadow', 2.28, 1.52, floorY + 0.0018, 0.18)
  const contactShadow = makeShadowPlane('daruma-contact-shadow', 1.24, 0.91, 0.132, 0.26)
  // Compact dark-slate inkstone with wet sumi ink pool beside the doll on the stand's front-left.
  const inkstoneGeo = bakeCreviceAO(new RoundedBoxGeometry(0.24, 0.036, 0.30, 3, 0.010), {
    groundY: -0.018, groundRange: 0.016, cavityCenter: [0, 0.02], cavityRadius: 0.085, cavityTopY: 0.018, strength: 0.15, tint: 0x9c8294,
  })
  const inkstone = new THREE.Mesh(inkstoneGeo, inkstoneMat)
  inkstone.name = 'daruma-inkstone'
  inkstone.position.set(-0.62, 0.148, 0.34)
  world.add(inkstone)
  const inkPoolLiquid = createVesselLiquid({
    preset: 'sumi-ink',
    radius: 0.069,
    radiusZ: 0.081,
    radialSegments: 12,
    angularSegments: 32,
    deformMode: 'cpu',
    color: 0x3b3d4a,
    edgeColor: 0x7c8498,
    deepColor: 0x2c2e3a,
    foamColor: 0x9ca4b8,
    foamStrength: 0.07,
    opacity: 1.0,
    roughness: 0.28,
    meniscusHeight: 0.0032,
    maxAmplitude: 0.007,
    seed: 6011,
    name: 'daruma-ink-pool',
    receiveShadow: true,
    renderOrder: 0,
  })
  inkPoolLiquid.material.userData.ritualOptics = { kind: 'wet', strength: 0.45 }
  const inkPool = inkPoolLiquid.mesh
  inkPool.position.set(-0.62, 0.1665, 0.36)
  world.add(inkPool)
  let inkDipCooldown = 0
  const triggerInkDip = (lx = 0, lz = 0, strength = 0.95) => {
    if (reduced()) return
    inkPoolLiquid.addDipDepression(lx, lz, 0.0042 * Math.min(1.2, strength), 0.028)
    inkPoolLiquid.triggerRipple(lx, lz, strength)
    inkPoolLiquid.addTiltImpulse(lx * 24 + 0.35, lz * 24 - 0.25)
  }
  makeShadowPlane('daruma-inkstone-shadow', 0.30, 0.36, 0.1318, 0.18, -0.62, 0.34)
  makeShadowPlane('daruma-brush-rest-shadow', 0.20, 0.20, 0.1318, 0.16, 0.66, 0.455)

  const doll = new THREE.Group()
  doll.name = 'daruma-doll'
  doll.position.y = REST_Y
  world.add(doll)
  const profile = Array.from({ length: 65 }, (_, i) => {
    const y = HEIGHT * (1 - Math.cos(Math.PI * i / 64)) / 2
    return new THREE.Vector2(radiusAt(y), y)
  })
  const bodyGeometry = new THREE.LatheGeometry(profile, 80)
  bodyGeometry.scale(1, 1, 0.82)
  const position = bodyGeometry.getAttribute('position')
  const colors: number[] = []
  for (let i = 0; i < position.count; i++) {
    const shade = 0.97 + 0.018 * Math.sin(position.getX(i) * 71 + position.getY(i) * 53) * Math.sin(position.getZ(i) * 83)
    colors.push(shade, shade, shade)
  }
  bodyGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  bakeCreviceAO(bodyGeometry, { groundY: 0, groundRange: 0.34, strength: 0.14, tint: 0xb59aa4 })
  const shell = new THREE.Mesh(bodyGeometry, red)
  shell.name = 'daruma-shell'
  doll.add(shell)

  // The face is tessellated onto the shell, not a flat plate stuck to a ball.
  const faceRows = 48
  const faceCols = 36
  const faceVertices: number[] = []
  const faceIndices: number[] = []
  for (let row = 0; row <= faceRows; row++) {
    // Round the temples into the brow and chin without a straight cut across the forehead.
    const t = -Math.cos(Math.PI * row / faceRows)
    const y = 0.962 + t * 0.46
    const halfWidth = (0.541 - 0.014 * t) * Math.pow(1 - Math.abs(t) ** 2.8, 0.38)
    for (let col = 0; col <= faceCols; col++) {
      const p = frontPoint((col / faceCols * 2 - 1) * halfWidth, y, 0.009)
      faceVertices.push(p.x, p.y, p.z)
      if (row < faceRows && col < faceCols) {
        const a = row * (faceCols + 1) + col
        const b = a + faceCols + 1
        faceIndices.push(a, a + 1, b, a + 1, b + 1, b)
      }
    }
  }
  const faceGeometry = new THREE.BufferGeometry()
  faceGeometry.setAttribute('position', new THREE.Float32BufferAttribute(faceVertices, 3))
  faceGeometry.setIndex(faceIndices)
  faceGeometry.computeVertexNormals()
  const faceMesh = new THREE.Mesh(faceGeometry, cream)
  faceMesh.userData.toonSurface = { outline: false }
  doll.add(faceMesh)

  const pupilInk = ink.clone()
  const pupils: THREE.Mesh[] = []
  const eyes: THREE.Mesh[] = []
  // Takasaki's documented order: the first eye is the one on the viewer's right
  // (the daruma's own left); the second is the viewer's left.
  for (const [i, x] of [0.255, -0.255].entries()) {
    const eyeName = i === 0 ? 'first' : 'second'
    const addDisk = (rx: number, ry: number, offset: number, material: THREE.Material) => {
      const { geometry, centre } = disk(x, 1.075, rx, ry, offset)
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.copy(centre)
      mesh.userData.toonSurface = { outline: false }
      doll.add(mesh)
      return mesh
    }
    addDisk(0.173, 0.185, 0.018, gold)
    const eye = addDisk(0.15, 0.164, 0.022, white)
    eye.name = `daruma-eye-target-${eyeName}`
    eyes.push(eye)
    const pupil = addDisk(0.105, 0.119, 0.028, pupilInk)
    pupil.name = `daruma-pupil-${eyeName}`
    pupil.visible = i === 0 && returning
    pupils.push(pupil)
  }
  for (const sign of [-1, 1]) {
    const mirror = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => [x * sign, y] as const)
    // Broad brow, sweeping temple/beard, and a few fine brush tails.
    doll.add(stroke(mirror([[0.07, 1.21], [0.19, 1.36], [0.34, 1.38], [0.47, 1.22]]), 0.034, ink))
    doll.add(stroke(mirror([[0.1, 1.19], [0.28, 1.31], [0.43, 1.27]]), 0.012, ink))
    doll.add(stroke(mirror([[0.45, 1.22], [0.51, 1.01], [0.5, 0.79], [0.4, 0.63]]), 0.024, ink))
    doll.add(stroke(mirror([[0.06, 0.6], [0.2, 0.65], [0.39, 0.6]]), 0.025, ink))
    doll.add(stroke(mirror([[0.035, 0.73], [0.12, 0.84], [0.2, 0.78]]), 0.014, redPaint))
    for (let i = 0; i < 3; i++) {
      doll.add(stroke(mirror([[0.44, 0.78 + i * 0.055], [0.37 - i * 0.012, 0.84 + i * 0.032]]), 0.0055, ink))
      doll.add(stroke(mirror([[0.048 + i * 0.06, 0.569], [0.13 + i * 0.073, 0.545 + i * 0.012]]), 0.0045, ink))
    }
    // Shoulder and skirt strokes echo hand-painted gilding without script.
    for (let i = 0; i < 3; i++) {
      doll.add(stroke(mirror([[0.29 + i * 0.08, 0.24], [0.34 + i * 0.07, 0.36], [0.34 + i * 0.07, 0.47]]), 0.014 - i * 0.002, gold, 0.017))
    }
    doll.add(stroke(mirror([[0.51, 1.36], [0.46, 1.48], [0.36, 1.52]]), 0.012, gold, 0.017))
  }
  doll.add(stroke([[-0.08, 0.595], [0, 0.586], [0.08, 0.595]], 0.005, redPaint))
  doll.add(stroke([[-0.21, 0.24], [0, 0.21], [0.21, 0.24]], 0.011, gold, 0.019))
  finishDaruma(doll, shell, faceMesh, ink, gold)

  // The brush rests on a small wooden block at the stand's front-right, inside a
  // phone-width frame, its inked tip already pointing toward the face.
  const restGeo = bakeCreviceAO(new RoundedBoxGeometry(0.13, 0.081, 0.13, 3, 0.022), { groundY: -0.0405, groundRange: 0.03, strength: 0.14, tint: 0xb59aa4 })
  const rest = new THREE.Mesh(restGeo, darkWood)
  rest.name = 'daruma-brush-rest'
  rest.position.set(0.66, 0.1705, 0.455)
  world.add(rest)
  const brush = new THREE.Group()
  brush.name = 'daruma-brush'
  const brushHome = new THREE.Vector3(0.6, 0.2645, 0.455)
  brush.position.copy(brushHome)
  brush.rotation.z = BRUSH_REST_TILT
  world.add(brush)
  const bamboo = new THREE.MeshStandardMaterial({ color: 0xe2c48c, roughness: 0.76, vertexColors: true })
  applyCraftSurface(bamboo, { kind: 'bamboo', strength: .30, axis: 'y' })
  const hair = new THREE.MeshStandardMaterial({ color: 0xfaf2e0, roughness: 0.95 })
  const shaftGeo = bakeCreviceAO(new THREE.CylinderGeometry(0.03, 0.034, 0.5, 28), { strength: 0.12, tint: 0xb59aa4 })
  const shaft = new THREE.Mesh(shaftGeo, bamboo)
  shaft.name = 'daruma-brush-shaft'
  brush.add(shaft)
  for (const y of [-0.07, 0.12]) {
    const nodeGeo = bakeCreviceAO(new THREE.TorusGeometry(0.032, 0.006, 12, 36), { strength: 0.12, tint: 0xb59aa4 })
    const node = new THREE.Mesh(nodeGeo, bamboo)
    node.rotation.x = Math.PI / 2
    node.position.y = y
    brush.add(node)
  }
  const capGeo = bakeCreviceAO(new THREE.SphereGeometry(0.034, 20, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), { strength: 0.12, tint: 0xb59aa4 })
  const cap = new THREE.Mesh(capGeo, darkWood)
  cap.position.y = -0.25
  brush.add(cap)
  const collarGeo = bakeCreviceAO(new THREE.CylinderGeometry(0.043, 0.035, 0.07, 28), { strength: 0.12, tint: 0xb59aa4 })
  const collar = new THREE.Mesh(collarGeo, darkWood)
  collar.position.y = 0.282
  brush.add(collar)
  // A soft hair head whose upper half is already dipped in ink.
  const head = (from: number, to: number, material: THREE.Material) => new THREE.Mesh(new THREE.LatheGeometry(
    Array.from({ length: 13 }, (_, i) => {
      const t = from + (to - from) * i / 12
      return new THREE.Vector2(Math.max(0.0015, 0.047 * Math.sin(Math.PI * Math.min(1, 0.32 + t * 0.68)) * (1 - t * 0.18)), t * 0.2)
    }), 32), material)
  const hairBase = head(0, 0.5, hair)
  hairBase.position.y = 0.315
  brush.add(hairBase)
  const bristles = head(0.5, 1, wetInkMat)
  bristles.name = 'daruma-brush-ink-tip'
  bristles.position.y = 0.315
  brush.add(bristles)
  const brushTip = new THREE.Vector3()
  const tipFor = (tilt: number) => brushTip.set(0, BRUSH_TIP, 0).applyEuler(new THREE.Euler(0, 0, tilt))
  const brushTarget = brushHome.clone()
  let brushTilt = BRUSH_REST_TILT
  let pupilBloom = 1

  const placement = createPosePlacement(canvas,camera,{
    roots:[doll],targets:[doll],anchors:[[0,0,0]],
    pose(_step,n){doll.position.set(0,THREE.MathUtils.lerp(HELD_Y,REST_Y,n),0);world.updateMatrixWorld(true)},
  },scene)
  doll.position.set(0,REST_Y,0)
  const pointer = createPointerRay(canvas, camera)
  const updateMatrices = () => { scene.updateMatrixWorld(); camera.updateMatrixWorld() }
  const hits = (x: number, y: number, objects: THREE.Object3D[]) => {
    updateMatrices()
    return pointer.hits(x, y, objects)
  }
  // Fingertip-sized margins around the real doll, brush and blank eye; a nearer
  // surface under the finger still wins, so the margin never reaches through it.
  const touch = createTouchTarget(canvas, camera, scene)
  const onDoll = (x: number, y: number) => touch.hit(x, y, doll, { radius: 22 })
  const onBrush = (x: number, y: number) => brush.visible && touch.hit(x, y, brush, { ignore: rest, radius: 22 })
  const onObject = (x: number, y: number) => canAct() && !settling && !blockedMulti && (
    step === 0 ? onBrush(x, y) || onDoll(x, y) : (step === 2 || returning && step === 1) && onDoll(x, y)
  )
  const onEye = (x: number, y: number) => touch.hit(x, y, eyes[returning ? 1 : 0], { ignore: brush, radius: 22 })
  const onStand = (x: number, y: number) => hits(x, y, [stand])
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.66)
  const hitPoint = new THREE.Vector3()
  const pointers = new Set<number>()
  let dragId: number | null = null
  let brushHeld = false
  let downX = 0, downY = 0
  let tapTarget: 'eye' | 'acknowledge' | undefined
  const moveDoll = (e: PointerEvent) => placement.move(e.clientX,e.clientY)
    && (!interactionB || e.clientY - downY >= 12)
  let dragLean = 0

  const paintTarget = eyes[returning ? 1 : 0]
  const canPaint = () => canAct() && !settling && !blockedMulti && step === 0
  addInteractionCue(paintTarget, {
    kind: 'tap', label: returning ? '愿成或谢恩时补目' : '轻点一目立愿', enabled: canPaint, priority: 2,
  })
  addInteractionCue(shaft, {
    kind: 'drag', label: '拖毛笔到眼圈', anchor: [0, -0.18, 0], enabled: canPaint,
    destination: paintTarget, targetLabel: '空白眼圈',
  })
  const settleAnchor = frontPoint(0, 0.78, 0.02)
  addInteractionCue(shell, {
    kind: 'drag', label: '拖达摩到木座',
    anchor: [settleAnchor.x, settleAnchor.y, settleAnchor.z],
    enabled: () => canAct() && !settling && !blockedMulti && step === 2,
    destination: () => projectedGuide(placement.destination(0),shell.localToWorld(new THREE.Vector3(settleAnchor.x,settleAnchor.y,settleAnchor.z)),doll.getWorldPosition(new THREE.Vector3())), targetLabel: '木座', priority: 2,
  })
  addInteractionCue(shell, {
    kind: 'tap', label: '轻点达摩记谢', anchor: [settleAnchor.x, settleAnchor.y, settleAnchor.z], priority: 2,
    enabled: () => canAct() && !settling && !blockedMulti && returning && step === 1,
  })

  const syncOverlay = () => {
    ui.renderDots(step, 3)
    actionBtn.hidden = step === 3
    actionBtn.disabled = settling
    actionBtn.setAttribute('aria-disabled', String(settling))
    actionBtn.classList.toggle('scene-step-action', step === 1 && !returning)
    wishSlot.hidden = returning || step !== 1
    wishHandle?.setEnabled(step === 1 && !returning && canAct())
    hitLayer.style.pointerEvents = (step === 0 || step === 2 || returning && step === 1) && !settling ? 'auto' : 'none'
    let text: string
    let action: string
    if (step === 0) {
      text = returning ? COPY.hintReturn : COPY.hintPaint
      action = returning ? COPY.paintReturn : COPY.paint
    } else if (step === 1) {
      text = returning ? COPY.hintAcknowledge : COPY.hintWish
      action = returning ? COPY.acknowledge : COPY.wish
    } else if (step === 2) {
      text = settling ? COPY.settling : COPY.hintSettle
      action = COPY.settle
    } else {
      text = returning ? COPY.doneReturn : COPY.done
      action = COPY.settle
    }
    setSafeText(hintEl, text, assertSafeCopy)
    setSafeText(actionBtn, action, assertSafeCopy)
  }

  const cancelDrag = () => {
    const claimed = dragId
    // Releasing capture can emit lostpointercapture synchronously.
    dragId = null
    brushHeld = false
    dragLean = 0
    if (!settling) { placement.cancel(); if(step===2)doll.position.set(0,HELD_Y,0) }
    brushTarget.copy(brushHome)
    if (claimed !== null) {
      try { hitLayer.releasePointerCapture(claimed) } catch { /* capture may have already ended */ }
    }
  }
  const paintEye = () => {
    if (!canAct() || step !== 0) return
    const skipWrite = Boolean(ctx.deferWishWriting) && !returning
    step = skipWrite ? 2 : 1
    pupils[returning ? 1 : 0].visible = true
    pupilBloom = reduced() ? 1 : 0
    pupils[returning ? 1 : 0].scale.setScalar(reduced() ? 1 : 0.35)
    brush.visible = false
    cancelDrag()
    if (skipWrite && reduced()) doll.position.set(0, HELD_Y, 0)
    wobbleVelocity = reduced() ? 0 : 0.42
    triggerInkDip(-0.008, 0.006, 1.05)
    fx.sound('fabric', { duration: reduced() ? 0.12 : 0.28, strength: 0.45 })
    fx.impact({ freqs: [523.25, 783.99], duration: 0.23, gain: 0.025, type: 'triangle' })
    ctx.onProgress?.(1)
    if (skipWrite && canAct()) ctx.onProgress?.(2)
    syncOverlay()
  }
  const leaveWish = (text?: string) => {
    if (!canAct() || step !== 1) return
    // Change stage before calling the host, so reentrant/repeated submission is harmless.
    step = 2
    wishHandle?.setEnabled(false)
    if (text && !returning && !saved) {
      saved = true
      ctx.saveWish?.(text)
    }
    fx.impact({ freqs: [659.25], duration: 0.18, gain: 0.02 })
    ctx.onProgress?.(2)
    syncOverlay()
  }
  const complete = () => {
    if (!canAct() || step !== 2 || !settling) return
    step = 3
    settling = false
    wobble = wobbleVelocity = 0
    doll.position.set(0,REST_Y,0)
    doll.rotation.z = 0
    if (!reduced()) {
      inkPoolLiquid.addTiltImpulse(-0.5, 0.35)
      inkPoolLiquid.triggerRipple(0, 0, 0.42)
    }
    ctx.onProgress?.(3)
    fx.sound('woodTap', { duration: reduced() ? 0.10 : 0.16, strength: 0.44 })
    fx.impact({ freqs: [392, 587.33], duration: 0.3, gain: 0.025 })
    syncOverlay()
    overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }
  const settle = () => {
    if (!canAct() || step !== 2 || settling) return
    settling = true
    settleK = 0
    cancelDrag()
    wobbleVelocity = reduced() ? 0 : -0.55
    if (!reduced()) fx.sound('woodTap', { duration: 0.18, strength: 0.36 })
    syncOverlay()
    if (reduced()) { settleK = 1; complete() }
  }
  const onAction = () => {
    if (!canAct() || settling || blockedMulti || dragId !== null || pointers.size > 0) return
    fx.prepare()
    if (step === 0) paintEye()
    else if (step === 1) leaveWish()
    else if (step === 2) settle()
  }
  const forgetPointer = (id: number) => {
    pointers.delete(id)
    if (pointers.size === 0) blockedMulti = false
  }
  // Observe the entire window in capture phase: another finger on the page
  // or overlay UI cancels the stroke just as another finger on the doll does.
  const onWindowDown = (e: PointerEvent) => {
    if (!started || disposed) return
    pointers.add(e.pointerId)
    if (pointers.size > 1) { blockedMulti = true; cancelDrag() }
  }
  const onWindowEnd = (e: PointerEvent) => {
    // A stage release is resolved by onUp/onCancel before removing ownership.
    if (e.target instanceof Node && hitLayer.contains(e.target)) return
    if (dragId === e.pointerId) cancelDrag()
    forgetPointer(e.pointerId)
  }
  const onWindowCancel = (e: PointerEvent) => {
    if (dragId === e.pointerId) cancelDrag()
    onWindowEnd(e)
  }
  const onDown = (e: PointerEvent) => {
    if (!canAct() || e.button > 0) return
    pointers.add(e.pointerId)
    if (pointers.size > 1 || blockedMulti) { blockedMulti = true; cancelDrag(); return }
    if (!onObject(e.clientX, e.clientY)) return
    dragId = e.pointerId
    brushHeld = step === 0 && onBrush(e.clientX, e.clientY)
    if (brushHeld) triggerInkDip(0, 0, 0.85)
    downX = e.clientX
    downY = e.clientY
    if (interactionB) {
      tapTarget = step === 0 && !brushHeld && onEye(downX,downY) ? 'eye'
        : step === 1 && returning ? 'acknowledge' : undefined
    }
    if(step===2 && !placement.begin(0,e.clientX,e.clientY)){cancelDrag();return}
    fx.prepare()
    try { hitLayer.setPointerCapture(e.pointerId) } catch { /* optional on synthetic surfaces */ }
  }
  const onMove = (e: PointerEvent) => {
    if (!canAct()) { cancelDrag(); return }
    if (dragId !== e.pointerId || pointers.size !== 1 || blockedMulti) return
    if (e.buttons === 0) { cancelDrag(); return }
    if (interactionB && !brushHeld && step !== 2) {
      if (Math.hypot(e.clientX-downX,e.clientY-downY) >= 12) tapTarget = undefined
      return
    }
    if (step === 0) {
      if (pointer.aim(e.clientX, e.clientY).ray.intersectPlane(dragPlane, hitPoint)) {
        brushTarget.copy(hitPoint).sub(tipFor(BRUSH_HELD_TILT))
        brushTarget.x = THREE.MathUtils.clamp(brushTarget.x, -1, 1.15)
        brushTarget.y = THREE.MathUtils.clamp(brushTarget.y, 0.2, 1.7)
        if (brushHeld && !reduced() && inkDipCooldown <= 0 && hitPoint.distanceTo(inkPool.position) < 0.36) {
          triggerInkDip(0.01, -0.008, 0.88)
          inkDipCooldown = 0.26
        }
      }
      // Like other placements, a carried brush settles as soon as its tip reaches
      // the blank eye; the finger does not have to find the exact release spot.
      if (brushHeld && onEye(e.clientX, e.clientY)) { paintEye(); return }
    } else if (step === 2 && moveDoll(e)) {
      placement.capture(); settle()
    }
  }
  const onUp = (e: PointerEvent) => {
    const valid = dragId === e.pointerId && pointers.size === 1 && !blockedMulti && canAct()
    forgetPointer(e.pointerId)
    if (!valid) {
      if (dragId === e.pointerId) cancelDrag()
      return
    }
    const currentStep = step
    const arrived = currentStep===2 && moveDoll(e)
    if(arrived){placement.capture();settle();return}
    const tap = Math.hypot(e.clientX-downX,e.clientY-downY) < 12
    const paint = !interactionB || brushHeld || (tap && tapTarget === 'eye')
    const acknowledge = !interactionB || (tap && tapTarget === 'acknowledge')
    cancelDrag()
    if (currentStep === 0 && paint && onEye(e.clientX, e.clientY)) paintEye()
    else if (currentStep === 1 && returning && acknowledge && onDoll(e.clientX, e.clientY)) leaveWish()

  }
  const onCancel = (e: PointerEvent) => {
    forgetPointer(e.pointerId)
    cancelDrag()
  }
  const onLostCapture = (e: PointerEvent) => {
    if (dragId === e.pointerId) cancelDrag()
  }
  const onBlur = () => {
    pointers.clear()
    blockedMulti = false
    cancelDrag()
    if (!disposed) syncOverlay()
  }
  const onFocus = () => {
    if (!disposed) syncOverlay()
  }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, styleRenderer, camera)
    cameraHome.z = 3.45 + portraitBoost(aspect, 3.2)
    camera.position.copy(cameraHome)
    camera.lookAt(cameraLookAt)
  }

  syncOverlay()
  return {
    start() {
      if (disposed || started) return
      started = true
      step = THREE.MathUtils.clamp(Math.floor(ctx.initialProgress ?? 0), 0, 3)
      if (Boolean(ctx.deferWishWriting) && !returning && step === 1) step = 2
      pupils[0].visible = returning || step >= 1
      pupils[1].visible = returning && step >= 1
      brush.visible = step === 0
      doll.position.y = step === 2 ? HELD_Y : REST_Y
      inkDipCooldown = 0
      inkPoolLiquid.reset()
      resize()
      stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      if (!returning) {
        wishHandle = gestures.createWishWrite({
          maxLen: 40, saves: ctx.saveWish !== undefined,
          onSubmit: (text) => leaveWish(text),
        })
        wishHandle.mount(wishSlot, {})
      }
      hitLayer.addEventListener('pointerdown', onDown)
      hitLayer.addEventListener('pointermove', onMove)
      hitLayer.addEventListener('pointerup', onUp)
      hitLayer.addEventListener('pointercancel', onCancel)
      hitLayer.addEventListener('lostpointercapture', onLostCapture)
      window.addEventListener('pointerdown', onWindowDown, true)
      window.addEventListener('pointerup', onWindowEnd, true)
      window.addEventListener('pointercancel', onWindowCancel, true)
      window.addEventListener('blur', onBlur)
      window.addEventListener('focus', onFocus)
      actionBtn.addEventListener('click', onAction)
      stopClaim = claimObjectTouches(hitLayer, onObject)
      syncOverlay()
      updateMatrices()
    },
    update(dt) {
      if (!started || disposed) return
      fx.update()
      if (!canAct()) {
        pointers.clear()
        blockedMulti = false
        cancelDrag()
        wishHandle?.setEnabled(false)
        return
      }
      wishHandle?.setEnabled(step === 1)
      wishHandle?.update(dt)
      const delta = Math.min(Math.max(dt, 0), 0.05)
      elapsed += delta
      const quiet = reduced()
      if (!quiet && inkDipCooldown > 0) inkDipCooldown = Math.max(0, inkDipCooldown - delta)
      inkPoolLiquid.update(delta, elapsed, quiet)
      if (quiet) wobble = wobbleVelocity = 0
      else {
        const target = step === 3 ? 0 : dragLean + Math.sin(elapsed * 0.9) * 0.009
        wobbleVelocity += (-(wobble - target) * 26 - wobbleVelocity * 7) * delta
        wobble += wobbleVelocity * delta
      }
      doll.rotation.z = quiet ? 0 : wobble
      if (settling) {
        settleK = quiet ? 1 : Math.min(1, settleK + delta / 0.95)
        const eased = settleK * settleK * (3 - 2 * settleK)
        doll.position.y = THREE.MathUtils.lerp(HELD_Y, REST_Y, eased)
        placement.settle(eased)
        if (settleK >= 1) complete()
      } else if (!(step===2 && dragId!==null)) {
        const targetY = step === 2 ? HELD_Y : REST_Y
        doll.position.y = THREE.MathUtils.lerp(doll.position.y, targetY, quiet ? 1 : 1 - Math.exp(-delta * 10))
      }
      brush.position.lerp(brushTarget, quiet ? 1 : 1 - Math.exp(-delta * 18))
      // Picking the brush up turns it upright to write; released, it lies back on its block.
      const tilt = brushHeld && dragId !== null ? BRUSH_HELD_TILT : BRUSH_REST_TILT
      brushTilt = quiet ? tilt : THREE.MathUtils.lerp(brushTilt, tilt, 1 - Math.exp(-delta * 16))
      brush.rotation.z = brushTilt
      if (pupilBloom < 1) {
        // The new pupil blooms like a soft ink dab, settling exactly at full size.
        pupilBloom = quiet ? 1 : Math.min(1, pupilBloom + delta / 0.36)
        const p = pupilBloom, c = 1.9
        pupils[returning ? 1 : 0].scale.setScalar(p >= 1 ? 1 : 0.35 + 0.65 * (1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2))
      }
      ;(contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.26 - (doll.position.y - REST_Y) * 0.6
      camera.position.copy(cameraHome)
      camera.lookAt(cameraLookAt)
      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      disposed = true
      stopResize()
      stopClaim()
      pointers.clear()
      cancelDrag()
      hitLayer.removeEventListener('pointerdown', onDown)
      hitLayer.removeEventListener('pointermove', onMove)
      hitLayer.removeEventListener('pointerup', onUp)
      hitLayer.removeEventListener('pointercancel', onCancel)
      hitLayer.removeEventListener('lostpointercapture', onLostCapture)
      window.removeEventListener('pointerdown', onWindowDown, true)
      window.removeEventListener('pointerup', onWindowEnd, true)
      window.removeEventListener('pointercancel', onWindowCancel, true)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      actionBtn.removeEventListener('click', onAction)
      wishHandle?.dispose()
      wishHandle = null
      fx.dispose()
      styleRenderer.dispose()
      inkPoolLiquid.dispose()
      disposeTree(world)
      shadowMap.dispose()
      scene.clear()
      renderer.dispose()
      renderer.forceContextLoss()
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

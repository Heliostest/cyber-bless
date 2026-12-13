import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, satin, timber } from '../craft-material-finishes'
import { createBladeLeafGeometry } from '@wbr/scene-runtime/botanical-kit'
import { applyBotanicalSurface } from '@wbr/scene-runtime/botanical-surfaces'
import { applyCraftSurface, createCraftMaterial } from '@wbr/scene-runtime/craft-surfaces'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { bakeCreviceAO, createCraftBoxWithJoinery } from '@wbr/scene-runtime/prop-geometry'
import { createSoftPlume, createSurfaceRipple } from '@wbr/scene-runtime/soft-plume'
import { createLivingPourStream, createVesselLiquid } from '@wbr/scene-runtime/vessel-liquid'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { SceneContext, SceneInstance } from '../contract'
import { addContactShadow, addCraftTable } from '../cozy-furniture'
import { createObjectPointer } from '../object-pointer'
import {
  addStageLights,
  CEL_STYLE,
  createCameraStageFraming,
  createPointerRay,
  createSceneFeedback,
  createStepOverlay,
  createWarmStage,
  disposeTree,
  observeCanvasResize,
  setSafeText,
} from '../procedural-kit'
import { createQuietEnding } from '../quiet-ending'
import { addInteractionCue } from '../scene-localization'
import { createTouchTarget, insideCanvas, projectTouchPoint } from '../touch-target'

const COPY = {
  title: '茶山一盏',
  leaf: '把装着茶叶的木茶匙拖入壶口，添入茶叶。',
  pour: '握住壶把，朝杯内拖动，慢慢倒出一盏茶。',
  rest: '轻点茶杯，静看茶色。为山林与照料茶山的人留一刻感谢。',
  adding: '茶叶落入敞开的陶壶…',
  pouring: '壶嘴倾下，茶水流入杯中…',
  done: '茶色安静下来，带着对茶山的珍惜继续前行。',
} as const

type Checkpoint = 0 | 1 | 2 | 3

const SCOOP_HOME = new THREE.Vector3(-.58, .898, .44)
// The lower handle attachment is the held pivot; the body lifts before tilting.
const POT_HOME = new THREE.Vector3(-.68, 1.10, -.14)
const CUP_HOME = new THREE.Vector3(.66, .892, .16)
const LID_POS: [number, number, number] = [.38, .877, -.42]
const SPOUT_TIP = new THREE.Vector3(1.10, .35, 0)
const POUR_OFFSET = new THREE.Vector3(.1881, .6101, .30)
const POUR_ROTATION_Z = -.58
const STREAM_LAND = new THREE.Vector3(.66, 1.084, .16)
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Swept tapered tube with smooth welded seam normals for sculpted teapot spouts and ear handles. */
function createTaperedTubeGeometry(
  points: readonly [number, number, number][],
  radiusAt: (t: number) => number,
  tubularSegments = 36,
  radialSegments = 14,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  const frames = curve.computeFrenetFrames(tubularSegments, false)
  const stride = radialSegments + 1
  const vCount = (tubularSegments + 1) * stride
  const positions = new Float32Array(vCount * 3)
  const uvs = new Float32Array(vCount * 2)
  const indices: number[] = []
  const pt = new THREE.Vector3()
  const n = new THREE.Vector3()
  const b = new THREE.Vector3()

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments
    curve.getPointAt(t, pt)
    const r = Math.max(.004, radiusAt(t))
    n.copy(frames.normals[i]!)
    b.copy(frames.binormals[i]!)
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j === radialSegments ? 0 : j / radialSegments) * Math.PI * 2
      const cs = Math.cos(a), sn = Math.sin(a)
      const idx = i * stride + j
      positions[idx * 3] = pt.x + (n.x * cs + b.x * sn) * r
      positions[idx * 3 + 1] = pt.y + (n.y * cs + b.y * sn) * r
      positions[idx * 3 + 2] = pt.z + (n.z * cs + b.z * sn) * r
      uvs[idx * 2] = j / radialSegments
      uvs[idx * 2 + 1] = t
    }
  }
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j
      const c = a + stride
      indices.push(a, c, a + 1, a + 1, c, c + 1)
    }
  }
  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  const normals = geom.getAttribute('normal').array as Float32Array
  for (let i = 0; i <= tubularSegments; i++) {
    const a = i * stride * 3
    const c = (i * stride + radialSegments) * 3
    const nx = normals[a]! + normals[c]!
    const ny = normals[a + 1]! + normals[c + 1]!
    const nz = normals[a + 2]! + normals[c + 2]!
    const len = Math.hypot(nx, ny, nz) || 1
    normals[a] = normals[c] = nx / len
    normals[a + 1] = normals[c + 1] = ny / len
    normals[a + 2] = normals[c + 2] = nz / len
  }
  geom.getAttribute('normal').needsUpdate = true
  geom.computeBoundingBox()
  geom.computeBoundingSphere()
  return geom
}

/** Curved-channel carved bamboo cha-ze (茶则) scoop trough with gently flared open pouring lip. */
function createBambooChaZeBowlGeometry(): THREE.BufferGeometry {
  const uSegs = 20
  const vSegs = 16
  const length = .255
  const wall = .0105
  // Build closed thick curved bamboo trough: outer shell (0..vSegs) + rim + inner shell (vSegs..0)
  const ringPts = (vSegs + 1) * 2
  const stride = ringPts + 1
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs // 0 = rear transition near handle, 1 = open pouring tip (+X)
    const x = -.055 + u * length
    const halfWidth = THREE.MathUtils.lerp(.046, .082, Math.pow(Math.sin(u * Math.PI * .78 + .18), .85))
    const depth = THREE.MathUtils.lerp(.024, .048, Math.sin(u * Math.PI * .82 + .12))
    const lipLift = Math.pow(u, 2.2) * .022
    const rearPinch = u < .16 ? THREE.MathUtils.smoothstep(u, 0, .16) : 1
    const baseY = lipLift + (1 - rearPinch) * .005

    const loop: [number, number][] = []
    // Outer convex underside arc from -Z to +Z
    for (let j = 0; j <= vSegs; j++) {
      const f = j / vSegs
      const ang = THREE.MathUtils.lerp(-Math.PI * .46, Math.PI * .46, f)
      const z = Math.sin(ang) * halfWidth
      const y = baseY + (1 - Math.cos(ang)) * depth
      loop.push([y, z])
    }
    // Inner concave channel returning +Z to -Z
    for (let j = vSegs; j >= 0; j--) {
      const f = j / vSegs
      const ang = THREE.MathUtils.lerp(-Math.PI * .43, Math.PI * .43, f)
      const z = Math.sin(ang) * Math.max(.008, halfWidth - wall)
      const y = baseY + wall * .92 + (1 - Math.cos(ang)) * Math.max(.008, depth - wall * .65)
      loop.push([y, z])
    }

    for (let k = 0; k <= ringPts; k++) {
      const [py, pz] = loop[k % ringPts]!
      positions.push(x, py, pz)
      uvs.push(u, k / ringPts)
    }
  }
  for (let i = 0; i < uSegs; i++) {
    for (let k = 0; k < ringPts; k++) {
      const a = i * stride + k
      const b = a + stride
      indices.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  // Close rear cap and bevelled front bamboo cross-section wall
  const capRing = (row: number, flip: boolean) => {
    for (let j = 0; j < vSegs; j++) {
      const o0 = row * stride + j
      const o1 = row * stride + j + 1
      const i0 = row * stride + (ringPts - 1 - j)
      const i1 = row * stride + (ringPts - 2 - j)
      if (flip) indices.push(o0, o1, i0, o1, i1, i0)
      else indices.push(o0, i0, o1, o1, i0, i1)
    }
  }
  capRing(0, false)
  capRing(uSegs, true)

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  geom.computeBoundingBox()
  geom.computeBoundingSphere()
  return geom
}

/** Arched carved bamboo tea-scoop handle with raised culm node ridge resting flush on the scoop rest. */
function createBambooScoopGripGeometry(): THREE.BufferGeometry {
  const geom = new RoundedBoxGeometry(.34, .028, .094, 5, .012)
  const pos = geom.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const u = (x + .17) / .34 // 0 = rear butt, 1 = bowl neck
    // Subtle organic width taper + characteristic raised bamboo culm node near u = 0.42
    const node = Math.exp(-Math.pow((u - .42) / .065, 2))
    const widthScale = .88 + .14 * Math.sin(u * Math.PI) + node * .09
    const thicknessBoost = node * .0045
    // Gentle ergonomic upward crown toward handle tip while keeping central underside resting cleanly
    const arch = Math.pow(Math.max(0, .35 - u), 2) * .045
    pos.setXYZ(i, x, y + (y >= 0 ? thicknessBoost : -thicknessBoost * .35) + arch, z * widthScale)
  }
  pos.needsUpdate = true
  geom.computeVertexNormals()
  geom.computeBoundingBox()
  geom.computeBoundingSphere()
  return geom
}

/** Original modern tea ware; ecology appreciation, never a Tea Ancestor rite. */
export function createBlangTea(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared } = ctx
  const safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)

  let started = false, disposed = false, checkpoint: Checkpoint = 0, inactiveRendered = false
  let stopResize = () => {}, dragging = false, maxTravel = 0, elapsed = 0, pourSoundPlayed = false
  let transition: { step: 0 | 1; time: number; from: THREE.Vector3 } | null = null
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const reduced = () => ctx.isReducedMotion?.() ?? false
  const feedback = createSceneFeedback(ctx)
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: '添入茶叶' }, safe)
  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 60)

  const pickup = new THREE.Vector2()
  const projectedGuide = (goal: THREE.Vector3, grip: THREE.Vector3, contact: THREE.Vector3) => {
    camera.updateMatrixWorld(true)
    const g = goal.project(camera), a = grip.project(camera), b = contact.project(camera)
    g.x += a.x - b.x; g.y += a.y - b.y
    if (interactionB && dragging && checkpoint === 1) { g.x += pickup.x; g.y += pickup.y }
    return g.unproject(camera)
  }
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'blang-tea', label: COPY.title })
  style.setStyle(CEL_STYLE)
  const lights = addStageLights(scene, ctx.stage, {
    sky: 0xfff7ea,
    ground: 0xd8dec4,
    key: 0xffecd2,
    rim: 0xe6f2e8,
    keyPosition: [-3.2, 4.6, 3.2],
    keyIntensity: 1.32,
    ambientIntensity: .38,
    hemiIntensity: .82,
    rimIntensity: .42,
  })
  lights.key.castShadow = true
  lights.key.shadow.mapSize.set(512, 512)
  Object.assign(lights.key.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -1, near: .1, far: 12 })
  lights.key.shadow.bias = -.0007
  lights.key.shadow.normalBias = .02
  lights.key.shadow.radius = 4.8

  const world = new THREE.Group()
  world.name = 'tea-garden-table'
  scene.add(world)

  // Creamy cel pastel palette preserving authentic craft hues: Butter-maple tea boat -> Apricot terracotta pot -> Milky sweet-white porcelain & pistachio celadon
  const material = (color: number, roughness = .84) => new THREE.MeshStandardMaterial({ color, roughness })
  const trayOuterMat = applyCraftSurface(material(0xdcc09a, .64), { kind: 'wood', axis: 'x', scale: .92, strength: .34 })
  trayOuterMat.vertexColors = true
  const trayDeckMat = applyCraftSurface(material(0xe6cda8, .66), { kind: 'wood', axis: 'x', scale: .84, strength: .32 })
  const trayGrooveMat = applyCraftSurface(material(0xc9ab84, .72), { kind: 'wood', axis: 'x', scale: 1.05, strength: .30 })
  const bambooScoopMat = applyCraftSurface(material(0xe8cb92, .52), { kind: 'bamboo', axis: 'x', scale: 1.45, strength: .42 })
  const bambooRestMat = applyCraftSurface(material(0xd4b278, .58), { kind: 'bamboo', axis: 'x', scale: 1.35, strength: .40 })

  // Creamy apricot-terracotta clay teapot preserving authentic clay warmth without muddy darkness
  const clay = createCraftMaterial({ color: 0xdca08a, roughness: .64 }, { kind: 'terracotta', scale: 1.25, strength: .42 })
  const clayBody = createCraftMaterial({ color: 0xdca08a, roughness: .64, vertexColors: true }, { kind: 'terracotta', scale: 1.25, strength: .44 })
  const clayAccent = createCraftMaterial({ color: 0xe6b09a, roughness: .64 }, { kind: 'terracotta', scale: 1.2, strength: .38 })
  const inside = createCraftMaterial({ color: 0xc98d7b, roughness: .72 }, { kind: 'terracotta', scale: 1.2, strength: .38 })

  // Milky sweet-white porcelain cup + pistachio-celadon milk-green saucer & lid coaster
  const saucerMat = createCraftMaterial(
    { color: 0xaad4bc, roughness: .32, clearcoat: .56, clearcoatRoughness: .22 },
    { kind: 'ceramic', scale: 1.15, strength: .38 },
  )
  const cream = createCraftMaterial(
    { color: 0xfbf6ee, roughness: .32, clearcoat: .56, clearcoatRoughness: .22 },
    { kind: 'ceramic', scale: 1.15, strength: .36 },
  )
  const creamCup = createCraftMaterial(
    { color: 0xfbf6ee, roughness: .32, clearcoat: .58, clearcoatRoughness: .22, vertexColors: true },
    { kind: 'ceramic', scale: 1.15, strength: .38 },
  )

  const leafMat = applyBotanicalSurface(material(0x78be72, .68), { kind: 'leaf', venation: 'pinnate', strength: .42, veinColor: 0xb6e29c, baseColor: 0x5ca458 })
  const wetLeafMat = applyBotanicalSurface(material(0x62a860, .48), { kind: 'leaf', venation: 'pinnate', strength: .40, veinColor: 0xa4d68c, baseColor: 0x4c904c })

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], name = '', parent: THREE.Object3D = world) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(...p)
    m.name = name
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (w: number, h: number, d: number, mat: THREE.Material, p: [number, number, number], name = '', parent: THREE.Object3D = world) =>
    add(new RoundedBoxGeometry(w, h, d, 4, Math.min(.046, h / 2.5, w / 3, d / 3)), mat, p, name, parent)
  const lathe = (profile: number[][], mat: THREE.Material, p: [number, number, number], name = '', parent: THREE.Object3D = world, segs = 68) =>
    add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segs), mat, p, name, parent)

  // Compact butter-birch garden tea table (~26% tighter than legacy 3.18m layout) grounded to garden surface
  addCraftTable(world, { name: 'tea-table', topName: 'tea-table-top', width: 2.34, depth: 1.46, surfaceY: .795, thickness: .125, center: [0, 0], support: 'arched', finish: 'birch' })

  // Carved rabbeted mitered warm butter-ash / honey-maple tea boat with gentle pastel crevice AO
  const trayBoatGeo = createCraftBoxWithJoinery({
    width: 2.08,
    depth: 1.24,
    height: .102,
    wallThickness: .066,
    bevelRadius: .024,
    rabbetHeight: .016,
    rabbetInset: .024,
    footHeight: .014,
    footRecess: .022,
    hollow: true,
    part: 'base',
    creviceAO: false,
  })
  bakeCreviceAO(trayBoatGeo, {
    groundY: 0,
    groundRange: Math.max(.014 * 1.45, .102 * .22),
    cavityCenter: [0, 0],
    cavityRadius: Math.hypot(2.08 * .5 - .066, 1.24 * .5 - .066) * 1.02,
    cavityTopY: .102 - .016 * .25,
    strength: .14,
    tint: 0xb59688,
  })
  add(trayBoatGeo, trayOuterMat, [0, .795, 0], 'tea-tray-base')
  box(1.92, .026, 1.08, trayDeckMat, [0, .860, 0], 'tea-tray-surface')
  for (const z of [-.44, -.33, -.22, -.11, 0, .11, .22, .33, .44]) {
    box(1.82, .006, .014, trayGrooveMat, [0, .874, z])
  }
  const shadow = add(new THREE.PlaneGeometry(3.0, 2.2), new THREE.ShadowMaterial({ opacity: .09 }), [0, .006, 0])
  shadow.rotation.x = -Math.PI / 2
  shadow.castShadow = false

  // Artisanal hand-thrown pear / shipiao apricot-terracotta teapot with genuine hollow interior
  const pot = new THREE.Group()
  pot.name = 'tea-pot-pivot'
  world.add(pot)
  const potBody = lathe(
    [
      [0, 0], [.225, 0], [.262, .016], [.298, .038], [.348, .084], [.395, .156], [.416, .224], [.416, .267], [.409, .308], [.388, .378],
      [.352, .458], [.306, .528], [.266, .582], [.244, .618], [.251, .640], [.244, .652], [.228, .655], [.212, .648],
      [.206, .598], [.256, .528], [.326, .405], [.352, .255], [.280, .095], [0, .090],
    ],
    clayBody,
    [.48, -.218, 0],
    'tea-pot-body',
    pot,
    80,
  )
  bakeCreviceAO(potBody.geometry, { groundY: 0, groundRange: .15, cavityCenter: [0, 0], cavityRadius: .355, cavityTopY: .655, strength: .14, tint: 0xb48682 })
  lathe([[.205, 0], [.228, .009], [.238, .022], [.236, .038], [.222, .046], [.205, .048]], clayAccent, [.48, -.222, 0], 'tea-pot-foot', pot, 56)
  const mouth = add(new THREE.CylinderGeometry(.204, .204, .014, 44), inside, [.48, .392, 0], 'tea-pot-mouth', pot)

  // Tapered three-bend upturned spout (三弯流) + crisp apricot-cream spout rim
  add(
    createTaperedTubeGeometry(
      [[.77, -.01, 0], [.918, .065, 0], [.998, .173, 0], [1.055, .264, 0], [SPOUT_TIP.x, SPOUT_TIP.y, 0]],
      t => .042 + .067 * Math.pow(1 - t, 1.62) - .005 * Math.sin(t * Math.PI),
      42,
      18,
    ),
    clay,
    [0, 0, 0],
    'tea-pot-curved-spout',
    pot,
  )
  const spoutTip = add(new THREE.TorusGeometry(.038, .0105, 14, 32), clayAccent, [SPOUT_TIP.x, SPOUT_TIP.y, 0], 'tea-pot-spout-rim', pot)
  spoutTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(.46, .89, 0).normalize())

  // Ergonomic upper-full, lower-tapered ear-loop handle (上丰下敛耳把) + plump rounded bolster grip swell
  add(
    createTaperedTubeGeometry(
      [[.18, .025, 0], [-.049, -.041, 0], [-.18, .044, 0], [-.214, .202, 0], [-.179, .336, 0], [-.043, .41, 0], [.23, .332, 0]],
      t => .035 + .019 * Math.sin(t * Math.PI * .88 + .15),
      48,
      18,
    ),
    clay,
    [0, 0, 0],
    'tea-pot-loop-handle',
    pot,
  )
  const handleGripGeo = new THREE.LatheGeometry(
    [
      [0, -.10], [.032, -.10], [.048, -.090], [.056, -.068], [.059, -.025],
      [.062, .028], [.060, .068], [.050, .090], [.034, .10], [0, .10],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    32,
  )
  const handle = add(handleGripGeo, clay, [-.21, .20, .02], 'tea-pot-handle-grip', pot)
  handle.rotation.z = -.08

  // Fitted domed gallery lid with bead finial resting on a pistachio-celadon milk-green coaster
  lathe(
    [[0, 0], [.185, 0], [.208, .006], [.224, .016], [.234, .026], [.228, .033], [.212, .031], [.188, .018], [0, .016]],
    saucerMat,
    LID_POS,
    'tea-lid-coaster',
    world,
    56,
  )
  lathe(
    [
      [0, 0], [.192, 0], [.196, .015], [.220, .020], [.234, .030], [.232, .042],
      [.210, .062], [.168, .078], [.112, .090], [.054, .095], [0, .096],
    ],
    clay,
    [LID_POS[0], LID_POS[1] + .017, LID_POS[2]],
    'tea-pot-lid',
    world,
    64,
  )
  add(new THREE.SphereGeometry(.040, 24, 18), clayAccent, [LID_POS[0], LID_POS[1] + .126, LID_POS[2]], 'tea-lid-knob')

  // Milky sweet-white flared porcelain cup on pistachio-celadon saucer
  const cup = new THREE.Group()
  cup.name = 'tea-cup'
  cup.position.copy(CUP_HOME)
  world.add(cup)
  const cupBody = lathe(
    [
      [0, 0], [.118, 0], [.132, .012], [.176, .046], [.200, .088], [.218, .138], [.232, .188],
      [.244, .218], [.242, .227], [.232, .229], [.220, .222], [.206, .185], [.186, .122], [.148, .064], [0, .060],
    ],
    creamCup,
    [0, 0, 0],
    'tea-cup-body',
    cup,
    72,
  )
  bakeCreviceAO(cupBody.geometry, { groundY: 0, groundRange: .055, cavityCenter: [0, 0], cavityRadius: .218, cavityTopY: .228, strength: .14, tint: 0xd4c2c6 })
  const cupInterior = add(new THREE.CylinderGeometry(.196, .196, .012, 36), cream, [0, .148, 0], 'tea-cup-interior', cup)
  const cupLiquid = createVesselLiquid({
    preset: 'amber-tea',
    radius: .210,
    radialSegments: 14,
    angularSegments: 40,
    deformMode: 'gpu',
    color: 0xf4b668,
    edgeColor: 0xfde2aa,
    deepColor: 0xd98c44,
    foamColor: 0xfff3dc,
    foamStrength: .20,
    opacity: .84,
    roughness: .16,
    meniscusHeight: .008,
    maxAmplitude: .018,
    heightRange: [.150, .194],
    seed: 3011,
    name: 'tea-liquid',
  })
  const liquid = cupLiquid.mesh
  cup.add(liquid)
  cupLiquid.trackContainer(cup)
  const cupRipple = createSurfaceRipple({ radius: .20, maxRings: 3, color: 0xfff5e0, opacity: .50, duration: 1.25 })
  cupRipple.root.position.set(0, .198, 0)
  cup.add(cupRipple.root)
  // Rounded clay thumb medallion integrated into the front cup wall, not a hidden hit proxy.
  const touch = add(new THREE.SphereGeometry(1, 24, 16), clay, [0, .122, .224], 'tea-cup-touch', cup)
  touch.scale.set(.098, .062, .026)
  lathe(
    [[0, 0], [.21, 0], [.242, .007], [.272, .020], [.288, .032], [.284, .038], [.268, .038], [.224, .020], [.145, .016], [0, .015]],
    saucerMat,
    [CUP_HOME.x, .876, CUP_HOME.z],
    'tea-cup-saucer',
    world,
    64,
  )

  // Curved carved honey-butter bamboo cha-ze (茶则) tea scoop + bamboo rest + fresh matcha-sprout leaves
  const scoop = new THREE.Group()
  scoop.name = 'tea-leaf-scoop'
  world.add(scoop)
  add(createBambooChaZeBowlGeometry(), bambooScoopMat, [.04, .001, 0], 'tea-scoop-bowl', scoop)
  const grip = add(createBambooScoopGripGeometry(), bambooScoopMat, [-.16, .009, 0], 'tea-scoop-grip', scoop)
  box(.36, .016, .18, bambooRestMat, [-.72, .881, .44], 'tea-scoop-rest')

  const scoopLeaves = new THREE.Group()
  scoopLeaves.name = 'tea-leaves-on-scoop'
  scoop.add(scoopLeaves)
  const potLeaves = new THREE.Group()
  potLeaves.name = 'tea-leaves-in-pot'
  pot.add(potLeaves)
  const scoopLeafGeo = createBladeLeafGeometry({ length: .132, maxWidth: .052, widthStation: .40, tip: 'acuminate', midribFold: 18, arch: .016, tipDroop: .009, thickness: .004, widthSegments: 4, lengthSegments: 5 })
  scoopLeafGeo.translate(0, 0, -.066)
  const potLeafGeo = createBladeLeafGeometry({ length: .112, maxWidth: .045, widthStation: .42, tip: 'acuminate', midribFold: 14, arch: .011, tipDroop: .006, thickness: .0035, widthSegments: 4, lengthSegments: 5 })
  potLeafGeo.translate(0, 0, -.056)
  for (let i = 0; i < 7; i++) {
    const leaf = add(scoopLeafGeo, leafMat, [.035 + i * .019, .024 + (i % 3) * .005, ((i % 3) - 1) * .028], '', scoopLeaves)
    leaf.rotation.set(.12 * (i % 2 - .5), i * .58 + .25, .16 * (i - 3) * .22)
    const wet = add(potLeafGeo, wetLeafMat, [.43 + (i % 3) * .042, .404 + (i % 2) * .003, ((i % 3) - 1) * .044], '', potLeaves)
    wet.rotation.set(.06 * (i % 2 - .5), i * .72 + .2, .07 * (i - 3) * .18)
  }

  // First-frame sunlit wisp of warm pot steam (~0.22 opacity at step 0, rising to 0.38 once leaves steep)
  const potSteam = createSoftPlume({ kind: 'steam', color: 0xfbf6ec, warmColor: 0xffe4be, height: .42, width: .15, opacity: .38, seed: 41 })
  potSteam.root.position.set(.48, .42, 0)
  pot.add(potSteam.root)
  const cupSteam = createSoftPlume({ kind: 'steam', color: 0xfbf6ec, warmColor: 0xffe4be, height: .36, width: .13, opacity: .36, seed: 67 })
  cupSteam.root.position.set(CUP_HOME.x, 1.09, CUP_HOME.z)
  world.add(cupSteam.root)

  const CONTACT_AO_COLOR = 0x8d7276
  const POT_SHADOW_OPACITY = .14
  const potShadow = addContactShadow(world, { prefix: 'tea-pot', width: .80, depth: .80, y: .878, center: [POT_HOME.x + .48, POT_HOME.z], shape: 'ellipse', color: CONTACT_AO_COLOR, opacity: POT_SHADOW_OPACITY })
  addContactShadow(world, { prefix: 'tea-cup-saucer', width: .62, depth: .62, y: .875, center: [CUP_HOME.x, CUP_HOME.z], shape: 'ellipse', color: CONTACT_AO_COLOR, opacity: .14 })
  addContactShadow(world, { prefix: 'tea-lid-coaster', width: .52, depth: .52, y: .876, center: [LID_POS[0], LID_POS[2]], shape: 'ellipse', color: CONTACT_AO_COLOR, opacity: .13 })
  addContactShadow(world, { prefix: 'tea-scoop-rest', width: .44, depth: .24, y: .875, center: [-.72, .44], shape: 'rounded-rect', color: CONTACT_AO_COLOR, opacity: .13 })

  const stream = new THREE.Group()
  stream.name = 'tea-stream'
  stream.userData.toonSurface = { outline: false }
  world.add(stream)
  const pourStream = createLivingPourStream({
    preset: 'amber-tea',
    topRadius: .015,
    bottomRadius: .0085,
    segments: 18,
    radialSegments: 10,
    arcForward: .26,
    showSplashCrown: true,
    splashRadius: .044,
    color: 0xfad089,
    opacity: .84,
    roughness: .16,
    seed: 3023,
    name: 'tea-stream-mesh',
  })
  pourStream.mesh.geometry.userData.curvedStream = true
  pourStream.root.matrixAutoUpdate = false
  pourStream.root.matrix.identity()
  pourStream.root.matrixWorldNeedsUpdate = true
  stream.add(pourStream.root)

  const streamStart = new THREE.Vector3()
  const streamEnd = STREAM_LAND.clone()
  const liveStreamEnd = STREAM_LAND.clone()
  const direction = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  let pourRippleTimer = .12, pourRippleIndex = 0
  const syncPotShadow = () => {
    const lift = Math.hypot(pot.position.x - POT_HOME.x, pot.position.y - POT_HOME.y, pot.position.z - POT_HOME.z)
    ;(potShadow.material as THREE.MeshBasicMaterial).opacity = POT_SHADOW_OPACITY * THREE.MathUtils.clamp(1 - lift * 1.4, 0, 1)
  }
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const restorePose = (resetFluid = true) => {
    scoop.position.copy(SCOOP_HOME); scoop.rotation.z = 0
    pot.position.copy(POT_HOME); pot.rotation.z = 0
    scoopLeaves.visible = checkpoint === 0
    potLeaves.visible = checkpoint >= 1
    const filled = checkpoint >= 2
    cupLiquid.setFillLevel(filled ? 1 : 0, filled ? .210 : .192)
    liquid.visible = filled
    cupRipple.root.position.y = liquid.position.y + .005
    if (resetFluid) cupLiquid.reset()
    stream.visible = false
    stream.position.set(0, 0, 0); stream.quaternion.identity(); stream.scale.set(1, 1, 1); stream.updateMatrix()
    pourStream.root.matrix.identity(); pourStream.root.matrixWorldNeedsUpdate = true; pourStream.reset()
    pourSoundPlayed = false; pourRippleTimer = .12; cupRipple.setContinuous(false)
    // Gentle sunlit pre-warmed pot steam wisp on frame 0 (~0.22 opacity), intensifying once steeped.
    potSteam.setIntensity(checkpoint >= 1 ? 1 : .58)
    cupSteam.setIntensity(checkpoint >= 2 ? 1 : 0)
    syncPotShadow(); matrices()
  }

  const enabled = (at: number) => () => active() && !transition && checkpoint === at
  addInteractionCue(grip, { kind: 'drag', label: '添入茶叶', enabled: enabled(0), destination: mouth, targetLabel: '敞开的壶口', priority: 3 })
  const contactDot = interactionB ? new THREE.Mesh(
    new THREE.SphereGeometry(.035, 16, 10),
    new THREE.MeshBasicMaterial({ color: 0xffdf94, transparent: true, depthTest: false, depthWrite: false })
  ) : null
  if (contactDot) {
    contactDot.visible = false
    contactDot.renderOrder = 12
    contactDot.raycast = () => {}
    contactDot.position.copy(SPOUT_TIP)
    pot.add(contactDot)
  }
  addInteractionCue(handle, {
    kind: 'drag',
    label: '握壶把倒茶',
    enabled: enabled(1),
    destination: () => projectedGuide(cupInterior.getWorldPosition(new THREE.Vector3()), handle.getWorldPosition(new THREE.Vector3()), pot.localToWorld(SPOUT_TIP.clone())),
    targetLabel: '倒入杯内',
    priority: 3,
  })
  addInteractionCue(touch, { kind: 'tap', label: '轻点茶杯静看', enabled: enabled(2), priority: 3 })

  finishCraft(world,
    [clayBody, satin(0x953d2a, 0xff9664, .095, .64) + `
      float grit=wash(P.xy*111.)-.5;
      col*=.66+.35*smoothstep(.01,.25,P.y)+.09*grit;
      col+=.12*ribbon(P.y-.642,.009)+.07*pow(gloss,5.);
    `],
    [clay, satin(0x953822, 0xf2804a, .085, .69)],
    [clayAccent, satin(0xb34a2a, 0xffb875, .14)],
    [inside, satin(0x54241f, 0x924526, .02, .89)],
    [saucerMat, satin(0x337c71, 0x9fe3c6, .2)],
    [creamCup, satin(0xddbc8c, 0xfffce4, .21, .45)],
    [trayOuterMat, timber('x', 0xc17839, .61)],
    [trayDeckMat, timber('x', 0xe3ab64, .5)],
  )

  const ray = createPointerRay(canvas, camera), down = new THREE.Vector2(), plane = new THREE.Plane(), point = new THREE.Vector3(), offset = new THREE.Vector3()
  const source = () => checkpoint === 0 ? grip : checkpoint === 1 ? handle : touch
  // Only opaque visible surfaces qualify; a held object may cross its receptacle.
  const touchTarget = createTouchTarget(canvas, camera, scene)
  const hitsVisible = (x: number, y: number, target: THREE.Object3D, held?: THREE.Object3D) => touchTarget.hit(x, y, target, { ignore: held })
  const automaticReady = (x: number, y: number) => {
    const contact = projectTouchPoint(canvas, camera, checkpoint === 0 ? grip : pot, checkpoint === 0 ? [0, 0, 0] : [SPOUT_TIP.x, SPOUT_TIP.y, SPOUT_TIP.z])
    return checkpoint < 2 && insideCanvas(canvas, x, y) && !!contact && !touchTarget.occluded(x, y, checkpoint === 0 ? mouth : cupInterior, { ignore: checkpoint === 0 ? scoop : pot }) && touchTarget.hit(contact.x, contact.y, checkpoint === 0 ? mouth : cupInterior, { ignore: checkpoint === 0 ? scoop : pot })
  }
  const reset = () => { dragging = false; maxTravel = 0; if (!transition) restorePose() }
  const previewPour = (t: number) => {
    pot.position.copy(POT_HOME).addScaledVector(POUR_OFFSET, t)
    pot.rotation.z = t * POUR_ROTATION_Z
    matrices()
  }

  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: active,
    canStart(x, y) { if (transition || checkpoint === 3) return false; matrices(); return hitsVisible(x, y, source()) },
    onStart(x, y) {
      down.set(x, y); maxTravel = 0; dragging = checkpoint < 2; feedback.prepare()
      if (interactionB && checkpoint === 1) {
        const p = handle.getWorldPosition(new THREE.Vector3()).project(camera), r = canvas.getBoundingClientRect()
        pickup.set(2*(x-r.left)/r.width-1-p.x, 1-2*(y-r.top)/r.height-p.y)
      }
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), checkpoint === 0 ? scoop.position : pot.position)
      if (ray.aim(x, y).ray.intersectPlane(plane, point)) offset.copy(checkpoint === 0 ? scoop.position : pot.position).sub(point)
    },
    onMove(x, y) {
      maxTravel = Math.max(maxTravel, Math.hypot(x - down.x, y - down.y)); if (!dragging) return
      if (checkpoint === 0) { if (ray.aim(x, y).ray.intersectPlane(plane, point)) scoop.position.copy(point).add(offset) }
      else if (ray.aim(x, y).ray.intersectPlane(plane, point)) { pot.position.copy(point).add(offset); syncPotShadow() }
      matrices()
      if (automaticReady(x, y) && pointer.finish()) { dragging = false; advance(true) }
    },
    onRelease(x, y) {
      maxTravel = Math.max(maxTravel, Math.hypot(x - down.x, y - down.y)); matrices()
      const valid = checkpoint < 2 ? dragging && automaticReady(x, y) : maxTravel < 12 && hitsVisible(x, y, touch)
      dragging = false; if (valid) advance(); else reset()
    },
    onCancel: reset,
  })

  const ending = createQuietEnding(ctx, {
    ui,
    isActive: () => active(),
    duration: 3,
    motion: 'glow',
    targets: () => [cup],
    cancelInput: () => pointer.cancel(),
    complete: () => advance(),
  })

  const sync = () => {
    ui.renderDots(checkpoint, 3); ui.actionBtn.hidden = checkpoint === 3; ui.actionBtn.disabled = !active() || !!transition || checkpoint === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = checkpoint < 3 && !transition ? 'auto' : 'none'
    setSafeText(ui.actionBtn, checkpoint === 0 ? '添入茶叶' : checkpoint === 1 ? '握壶把倒茶' : '轻点茶杯静看', safe)
    setSafeText(ui.hintEl, transition ? transition.step === 0 ? COPY.adding : COPY.pouring : checkpoint === 0 ? COPY.leaf : checkpoint === 1 ? COPY.pour : checkpoint === 2 ? COPY.rest : COPY.done, safe)
    ending.sync(checkpoint === 2 && !transition)
  }

  function settled() {
    if (!active() || !transition) return
    checkpoint = (transition.step + 1) as Checkpoint; transition = null; restorePose(false); sync(); ctx.onProgress?.(checkpoint)
    feedback.impact({ freqs: [392, 523.25], duration: .17, gain: .012, cue: checkpoint === 1 ? 'woodTap' : 'ceramic', cueStrength: .60 })
    if (checkpoint === 2 && !reduced()) {
      cupRipple.trigger(0, 0, .65)
      cupLiquid.triggerRipple(0, 0, .72)
      cupLiquid.addTiltImpulse(.52, -.38)
    }
  }
  function advance(placed = false) {
    if (checkpoint === 2 && !ending.completing) return
    if (!active() || (pointer.isBusy() && !placed) || transition || checkpoint === 3) return
    if (checkpoint === 2) {
      checkpoint = 3; restorePose(false); sync(); ctx.onProgress?.(3); if (!active()) return
      if (!reduced()) { cupLiquid.triggerRipple(0, 0, .46); cupLiquid.addTiltImpulse(.35, -.28) }
      feedback.impact({ freqs: [392, 587.33], duration: .2, gain: .012, cue: 'ceramic', cueStrength: .55 })
      if (active()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
      return
    }
    pourSoundPlayed = false
    transition = { step: checkpoint, time: 0, from: (checkpoint === 0 ? scoop : pot).position.clone() }
    sync()
    if (reduced()) settled()
  }

  const action = () => { if (!active() || pointer.isBusy() || transition || checkpoint === 3) return; feedback.prepare(); advance() }
  const blur = () => { pointer.cancel(); sync() }
  const focus = () => { if (!disposed) sync() }

  // Fixed 28 deg anime telephoto low-elevation (24 deg) hero camera framing (no follow-cam).
  const teleScale = Math.tan(THREE.MathUtils.degToRad(19)) / Math.tan(THREE.MathUtils.degToRad(14))
  const cameraTarget = new THREE.Vector3(-.04, 1.03, .04)
  const cameraPosition = new THREE.Vector3(.02, 2.75, 4.18).sub(cameraTarget).multiplyScalar(teleScale).add(cameraTarget)
  const framing = createCameraStageFraming({
    camera,
    canvas,
    renderer,
    style,
    position: cameraPosition,
    target: cameraTarget,
    tightness: .22,
    elevationDeg: 24,
    portraitPullback: 1.55,
  })
  const resize = () => { framing.apply(); matrices() }

  restorePose(); sync()
  return {
    start() {
      if (started || disposed) return
      started = true
      const initial = ctx.initialProgress ?? 0
      checkpoint = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
      restorePose(); resize(); stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) { pointer.cancel(); ui.actionBtn.disabled = true; ui.actionBtn.setAttribute('aria-disabled', 'true'); if (!inactiveRendered) { style.render(); inactiveRendered = true } return }
      if (inactiveRendered) { inactiveRendered = false; sync() }
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      feedback.update()
      if (!reduced()) elapsed += delta
      if (transition) {
        transition.time = reduced() ? 1 : Math.min(1, transition.time + delta / (transition.step === 0 ? .65 : 1.25))
        const t = transition.time
        if (transition.step === 0) {
          const mouthPosition = mouth.getWorldPosition(new THREE.Vector3()); mouthPosition.x += .14; mouthPosition.y += .15
          scoop.position.lerpVectors(transition.from, mouthPosition, smooth(Math.min(t * 2, 1)))
          scoop.rotation.z = -Math.sin(t * Math.PI) * .45
          scoopLeaves.visible = t < .48; potLeaves.visible = t >= .48
          potSteam.setIntensity(t >= .48 ? .58 + .42 * smooth((t - .48) / .52) : .58)
        } else {
          // Lift/tilt, hold the pour, then return the pot to its butter-maple tea boat.
          const amount = t < .22 ? smooth(t / .22) : t > .78 ? 1 - smooth((t - .78) / .22) : 1
          previewPour(amount)
          if (t < .22) pot.position.lerpVectors(transition.from, POT_HOME.clone().add(POUR_OFFSET), smooth(t / .22))
          syncPotShadow(); matrices()
          const pouring = t >= .22 && t < .78
          const pourU = THREE.MathUtils.clamp((t - .22) / .56, 0, 1)
          const fill = Math.max(.06, smooth(pourU))
          stream.visible = pouring
          if (t >= .22) {
            cupLiquid.setFillLevel(fill, THREE.MathUtils.lerp(.192, .210, fill))
            liquid.visible = true
            cupRipple.root.position.y = liquid.position.y + .005
          } else {
            liquid.visible = false
          }
          streamStart.copy(SPOUT_TIP).applyMatrix4(pot.matrixWorld)
          direction.copy(streamStart).sub(streamEnd)
          const streamLen = Math.max(direction.length(), 1e-4)
          stream.position.copy(streamStart).add(streamEnd).multiplyScalar(.5)
          stream.scale.set(1, streamLen, 1)
          stream.quaternion.setFromUnitVectors(up, direction.normalize())
          stream.updateMatrix()
          pourStream.root.matrix.copy(stream.matrix).invert()
          pourStream.root.matrixWorldNeedsUpdate = true
          if (pouring) {
            const streamFlow = Math.min(1, Math.sin(Math.PI * pourU) * 2.4 + .15)
            liveStreamEnd.set(CUP_HOME.x, CUP_HOME.y + liquid.position.y + .003, CUP_HOME.z)
            pourStream.updateArc(streamStart, liveStreamEnd, streamFlow, elapsed, reduced())
            if (!pourSoundPlayed) {
              pourSoundPlayed = true
              feedback.sound('water', { duration: .72, strength: .56 })
              if (!reduced()) {
                cupRipple.trigger(0, 0, .9)
                cupLiquid.triggerRipple(0, 0, 1.05)
                cupLiquid.addTiltImpulse(.95, -.65)
                cupLiquid.addSwirlImpulse(1.8)
              }
            }
            if (!reduced() && delta > 0) {
              pourRippleTimer += delta
              if (pourRippleTimer >= .11) {
                pourRippleTimer = 0
                const offsets = [[0, 0], [.025, -.02], [-.025, .018], [.016, .024]] as const
                const [ox, oz] = offsets[pourRippleIndex % offsets.length]!
                pourRippleIndex++
                cupLiquid.triggerRipple(ox, oz, .72)
                cupLiquid.addSwirlImpulse(.55)
              }
            }
          } else {
            pourStream.reset()
          }
          cupRipple.setContinuous(pouring, 0, 0)
          cupSteam.setIntensity(t >= .22 ? smooth(pourU) : 0)
        }
        if (t === 1) settled()
      }
      if (!active()) return
      cupLiquid.update(delta, elapsed, reduced())
      potSteam.update(delta, camera, { reducedMotion: reduced(), scene })
      cupSteam.update(delta, camera, { reducedMotion: reduced(), scene })
      cupRipple.update(delta, reduced())
      ending.update(dt)
      if (!active()) return
      if (contactDot) contactDot.visible = dragging && checkpoint === 1
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); style.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose(); disposed = true; pointer.dispose(); stopResize(); feedback.dispose()
      ui.actionBtn.removeEventListener('click', action); window.removeEventListener('blur', blur); window.removeEventListener('focus', focus)
      style.dispose(); potSteam.dispose(); cupSteam.dispose(); cupRipple.dispose(); cupLiquid.dispose(); pourStream.dispose()
      disposeTree(world); Object.values(lights).forEach(l => l.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss()
      overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

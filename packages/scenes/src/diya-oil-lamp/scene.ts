import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, burnish, satin } from '../craft-material-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { bakeCreviceAO } from '@wbr/scene-runtime/prop-geometry'
import { createVesselLiquid } from '@wbr/scene-runtime/vessel-liquid'
import { addContactShadow } from '../cozy-furniture'
import { sceneTemplate } from '../scene-localization'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { placementHit } from '../placement-hit'
import { createPathSweep } from '../path-sweep'
import { createTouchTarget, insideCanvas, projectTouchPoint } from '../touch-target'
import {
  addStageLights, CEL_STYLE, createLampHalo, createPointerRay, createSceneFeedback,
  createStepOverlay, createWarmStage, disposeTree, observeCanvasResize,
  portraitBoost, setSafeText, sizeStage,
} from '../procedural-kit'

const COPY = {
  title: '灯旋一瞥', steps: '步骤',
  light: '印度教献光礼以灯光表达礼敬。依次点按棉芯，点亮三盏陶灯；也可从一盏轻拖到另一盏。',
  spin: '看看献光灯移动的姿态：拖住前方的小灯，沿浅金圆弧慢慢旋一圈。',
  place: '把小灯轻轻拖回盘上亮起的空位。',
  done: '小灯已归盘。静看献光所用的灯盏与光，记住这份礼敬的来处。',
  lightAction: '点亮一盏', spinAction: '轻旋一圈', placeAction: '放回盘上',
  spinning: '小灯沿圆弧缓缓转过…', placing: '小灯正轻轻落回盘上…',
} as const
const ORBIT_RADIUS = 0.60
const ORBIT_Y = 0.84
const ORBIT_START = Math.PI / 2
const HELD = new THREE.Vector3(0, 0.72, ORBIT_RADIUS)
const HOMES = [new THREE.Vector3(-0.44, 0.059, -0.29), new THREE.Vector3(0.44, 0.059, -0.29), new THREE.Vector3(0, 0.059, 0.36)]
const TELEPHOTO_SCALE = Math.tan(THREE.MathUtils.degToRad(21.5)) / Math.tan(THREE.MathUtils.degToRad(14))
const smooth = (t: number) => t * t * (3 - 2 * t)
type Checkpoint = 0 | 1 | 2 | 3
type Drag = { kind: 'light'; visited: Set<number> } | { kind: 'spin' } | { kind: 'place' }
type Motion = { kind: 'spin' | 'place'; elapsed: number; from: THREE.Vector3 }

/** Hand-pinched tear-drop diya plan outline with expressive wick spout and cheek indent. */
function outline(a: number, scale = 1) {
  const front = Math.max(0, Math.cos(a))
  const spout = 0.145 * Math.pow(front, 8.25)
  const cheekPinch = -0.018 * Math.pow(Math.sin(a * 2), 2) * front
  const r = (0.288 + spout + cheekPinch) * scale
  return new THREE.Vector3(Math.sin(a) * r * 0.95, 0, Math.cos(a) * r)
}

/** Gentle thumb-pinched channel dip at the wick spout so the cotton wick nests into the lip. */
function spoutRimY(a: number) {
  const front = Math.max(0, Math.cos(a))
  return 0.200 - 0.014 * Math.pow(front, 6.0)
}

/** Merges indexed BufferGeometries (position + normal) into one draw call. */
function mergeIndexedGeometries(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0
  let totalIndices = 0
  for (const part of parts) {
    if (!part.getAttribute('normal')) part.computeVertexNormals()
    totalVerts += part.getAttribute('position').count
    const idx = part.getIndex()
    totalIndices += idx ? idx.count : part.getAttribute('position').count
  }
  const positions = new Float32Array(totalVerts * 3)
  const normals = new Float32Array(totalVerts * 3)
  const indices = new Uint32Array(totalIndices)
  let vOff = 0
  let iOff = 0
  for (const part of parts) {
    const pos = part.getAttribute('position')
    const nrm = part.getAttribute('normal')
    const idx = part.getIndex()
    positions.set(pos.array as ArrayLike<number>, vOff * 3)
    normals.set(nrm.array as ArrayLike<number>, vOff * 3)
    if (idx) {
      for (let k = 0; k < idx.count; k++) indices[iOff + k] = idx.getX(k) + vOff
      iOff += idx.count
    } else {
      for (let k = 0; k < pos.count; k++) indices[iOff + k] = k + vOff
      iOff += pos.count
    }
    vOff += pos.count
    part.dispose()
  }
  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  merged.setIndex(new THREE.BufferAttribute(indices, 1))
  return merged
}

/** Solid hand-molded clay base and walls, descending inside to an open, shallow oil well. */
function dishGeometry() {
  // Keep bottom seated foot strictly at y = 0.014 (HOMES.y + 0.014 = 0.073) and inner well at y = 0.042.
  const rings: readonly [scale: number, y: number, spoutDipWeight: number][] = [
    [0.05, 0.014, 0],
    [0.46, 0.014, 0],
    [0.54, 0.022, 0],
    [0.69, 0.043, 0.05],
    [0.818, 0.073, 0.16],
    [0.917, 0.112, 0.36],
    [0.976, 0.152, 0.60],
    [0.996, 0.182, 0.86],
    [1.00, 0.200, 1.00],
    [0.955, 0.203, 1.00],
    [0.91, 0.200, 1.00],
    [0.84, 0.158, 0.62],
    [0.75, 0.108, 0.25],
    [0.54, 0.068, 0.08],
    [0.32, 0.045, 0],
    [0.05, 0.042, 0],
  ]
  const segments = 80, positions: number[] = [], indices: number[] = []
  rings.forEach(([scale, y, dipW]) => {
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * Math.PI * 2
      const p = outline(a, scale)
      const dip = (spoutRimY(a) - 0.200) * dipW
      positions.push(p.x, y + dip, p.z)
    }
  })
  for (let ring = 0; ring < rings.length - 1; ring++) for (let i = 0; i < segments; i++) {
    const a = ring * (segments + 1) + i, b = a + segments + 1
    indices.push(a, a + 1, b, a + 1, b + 1, b)
  }
  // Both tiny central holes are capped; no plane crosses the open upper rim.
  for (const [ring, y, reverse] of [[0, 0.014, 1], [rings.length - 1, 0.042, 0]]) {
    const center = positions.length / 3
    positions.push(0, y, 0)
    for (let i = 0; i < segments; i++) {
      const a = ring * (segments + 1) + i
      indices.push(...(reverse ? [center, a + 1, a] : [center, a, a + 1]))
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Embossed radial lotus-petal scallops & hammered rim beads merged into single brass relief meshes. */
function buildThaliBrassRelief() {
  const petalShape = new THREE.Shape()
  petalShape.moveTo(0, -0.056)
  petalShape.bezierCurveTo(-0.046, -0.022, -0.044, 0.032, 0, 0.068)
  petalShape.bezierCurveTo(0.044, 0.032, 0.046, -0.022, 0, -0.056)
  const petalParts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    const g = new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.0048,
      bevelEnabled: true,
      bevelThickness: 0.0042,
      bevelSize: 0.0052,
      bevelSegments: 3,
      curveSegments: 12,
    })
    g.rotateX(-Math.PI / 2)
    g.rotateY(a)
    g.translate(Math.sin(a) * 0.895, 0.0735, Math.cos(a) * 0.895)
    petalParts.push(g)
  }
  const beadParts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2
    const bead = new THREE.SphereGeometry(0.013, 12, 10)
    bead.scale(1.12, 0.72, 1.12)
    bead.translate(Math.sin(a) * 1.032, 0.1095, Math.cos(a) * 1.032)
    beadParts.push(bead)
  }
  return {
    reliefGeometry: mergeIndexedGeometries(petalParts),
    beadsGeometry: mergeIndexedGeometries(beadParts),
  }
}

/** Softly cupped 3D accent petals (product floral decor, alternating marigold-gold & crimson). */
function buildAccentPetals(parity: 0 | 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  for (let i = parity; i < 14; i += 2) {
    const a = (i / 14) * Math.PI * 2 + Math.PI / 20
    const segU = 6
    const segV = 6
    const g = new THREE.PlaneGeometry(0.072, 0.138, segU, segV)
    const pos = g.getAttribute('position') as THREE.BufferAttribute
    for (let k = 0; k < pos.count; k++) {
      const lx = pos.getX(k)
      const ly = pos.getY(k)
      const u = lx / 0.036 // -1..1 across petal width
      const v = (ly + 0.069) / 0.138 // 0 base .. 1 tip
      const taper = Math.pow(Math.sin(Math.PI * Math.pow(THREE.MathUtils.clamp(v, 0, 1), 0.72)), 0.72)
      const px = lx * Math.max(0.12, taper)
      const cupZ = 0.009 * (u * u) * Math.sin(v * Math.PI) + 0.016 * Math.pow(v, 1.7)
      pos.setXYZ(k, px, ly, cupZ)
    }
    g.rotateX(-Math.PI / 2)
    g.rotateY(a + ((i % 3) - 1) * 0.09)
    g.translate(Math.sin(a) * 0.885, 0.081, Math.cos(a) * 0.885)
    g.computeVertexNormals()
    parts.push(g)
  }
  return mergeIndexedGeometries(parts)
}

function createDiyaOil(index: number) {
  const radialSegments = 12
  const angularSegments = 48
  const liquid = createVesselLiquid({
    preset: 'lamp-oil',
    radius: 0.212,
    radiusZ: 0.220,
    radialSegments,
    angularSegments,
    deformMode: 'gpu',
    color: 0xf6cc72,
    edgeColor: 0xfff0be,
    deepColor: 0xdca14c,
    foamColor: 0xfff8de,
    foamStrength: 0.10,
    opacity: 0.88,
    roughness: 0.18,
    meniscusHeight: 0.011,
    maxAmplitude: 0.016,
    seed: 10007 + index * 31,
    name: `diya-oil-${index}`,
  })
  // Conformally map the polar meniscus grid onto the spouted diya inner basin outline.
  const pos = liquid.geometry.getAttribute('position') as THREE.BufferAttribute
  let vi = 1
  for (let j = 1; j <= radialSegments; j++) {
    const u = j / radialSegments
    const rho = 1 - Math.pow(1 - u, 1.22)
    for (let k = 0; k < angularSegments; k++) {
      const x = pos.getX(vi)
      const z = pos.getZ(vi)
      const rimPt = outline(Math.atan2(x, z), 0.745)
      pos.setX(vi, rimPt.x * rho)
      pos.setZ(vi, rimPt.z * rho)
      vi++
    }
  }
  pos.needsUpdate = true
  liquid.geometry.computeVertexNormals()
  liquid.geometry.computeBoundingSphere()
  liquid.material.emissive.setHex(0xffe29a)
  liquid.material.emissiveIntensity = 0
  return liquid
}

export function createDiyaOilLamp(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared } = ctx
  const { assertSafeCopy } = shared
  Object.values(COPY).forEach(assertSafeCopy)
  let started = false, disposed = false, suspended = false, checkpoint: Checkpoint = 0
  let drag: Drag | null = null, motion: Motion | null = null
  let clock = 0, stopResize = () => {}
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const feedback = createSceneFeedback(ctx)
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: COPY.steps, action: COPY.lightAction }, assertSafeCopy)
  const { hitLayer, hintEl, actionBtn } = ui
  const { renderer, scene } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60)
  const lookAt = new THREE.Vector3(-0.08, 0.34, 0.04)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'diya-oil-lamp', label: COPY.title })
  styleRenderer.setStyle(CEL_STYLE)
  const nightStage = ctx.stage !== 'day'
  const lights = addStageLights(scene, nightStage ? 'night' : 'day', {
    sky: 0xfff4ea, ground: 0xb695a8, key: 0xffebd6, rim: 0xffd8c2,
    keyIntensity: 0.98, keyPosition: [-2.5, 4, 3], ambientIntensity: 0.36, hemiIntensity: 0.72, rimIntensity: 0.62,
  })
  if (nightStage) {
    lights.ambient.color.setHex(0xe4d4f4)
    lights.ambient.intensity = 0.52
    lights.hemi.color.setHex(0xdcd2ff)
    lights.hemi.groundColor.setHex(0x9e7ea8)
    lights.hemi.intensity = 0.68
    lights.key.color.setHex(0xffe8f2)
    lights.key.intensity = 0.82
    lights.rim.color.setHex(0xffd2b8)
    lights.rim.intensity = 0.62
  }
  const world = new THREE.Group()
  world.name = 'diya-world'
  scene.add(world)
  const clay = new THREE.MeshStandardMaterial({ color: 0xe48367, roughness: 0.84, side: THREE.DoubleSide, vertexColors: true })
  const rimClay = new THREE.MeshStandardMaterial({ color: 0xf09f80, roughness: 0.78 })
  const cotton = new THREE.MeshStandardMaterial({ color: 0xfaf0df, roughness: 0.96 })
  const burnt = new THREE.MeshStandardMaterial({ color: 0x6b5050, roughness: 0.96 })
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf2cf84, roughness: 0.48, metalness: 0.34, envMapIntensity: 0.42 })
  applyCraftSurface(plateMat, { kind: 'metal', scale: 1.45, strength: 0.28, axis: 'y' })
  const plateReliefMat = new THREE.MeshStandardMaterial({ color: 0xf8de9c, roughness: 0.46, metalness: 0.34, envMapIntensity: 0.42 })
  applyCraftSurface(plateReliefMat, { kind: 'metal', scale: 1.65, strength: 0.26, axis: 'y' })
  const plateBeadMat = new THREE.MeshStandardMaterial({ color: 0xfae6ad, roughness: 0.45, metalness: 0.32, envMapIntensity: 0.44 })
  applyCraftSurface(plateBeadMat, { kind: 'metal', scale: 1.80, strength: 0.24, axis: 'y' })
  const marigoldPetalMat = new THREE.MeshStandardMaterial({ color: 0xffca70, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide })
  const crimsonPetalMat = new THREE.MeshStandardMaterial({ color: 0xf48894, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide })
  applyCraftSurface(clay, { kind: 'terracotta', scale: 1.45, strength: 0.32 })
  applyCraftSurface(rimClay, { kind: 'terracotta', scale: 1.65, strength: 0.30 })
  applyCraftSurface(cotton, { kind: 'cord', strength: .24 })
  const hidden = new THREE.MeshBasicMaterial({ visible: false })
  const plate = new THREE.Group()
  plate.name = 'diya-plate'
  world.add(plate)
  const floorY = getEnvironmentSurfaceY('diya-oil-lamp')
  // Hammered red-gold brass thali tray with stepped foot ring, flat inner lamp well at y = 0.073, fluted channel, and plump rolled rim.
  const thaliProfile = [
    new THREE.Vector2(0, floorY),
    new THREE.Vector2(0.895, floorY),
    new THREE.Vector2(0.928, floorY + 0.012),
    new THREE.Vector2(0.966, 0.022),
    new THREE.Vector2(1.002, 0.042),
    new THREE.Vector2(1.032, 0.066),
    new THREE.Vector2(1.050, 0.086),
    new THREE.Vector2(1.056, 0.098),
    new THREE.Vector2(1.051, 0.107),
    new THREE.Vector2(1.038, 0.111),
    new THREE.Vector2(1.022, 0.107),
    new THREE.Vector2(1.004, 0.094),
    new THREE.Vector2(0.986, 0.080),
    new THREE.Vector2(0.966, 0.074),
    new THREE.Vector2(0.835, 0.073),
    new THREE.Vector2(0, 0.073),
  ]
  const plateBody = new THREE.Mesh(new THREE.LatheGeometry(thaliProfile, 96), plateMat)
  plateBody.name = 'diya-plate-body'
  plate.add(plateBody)
  const { reliefGeometry, beadsGeometry } = buildThaliBrassRelief()
  const plateRelief = new THREE.Mesh(reliefGeometry, plateReliefMat)
  plateRelief.name = 'diya-plate-relief'
  plateRelief.userData.toonSurface = { outline: false }
  plate.add(plateRelief)
  const plateBeads = new THREE.Mesh(beadsGeometry, plateBeadMat)
  plateBeads.name = 'diya-plate-beads'
  plateBeads.userData.toonSurface = { outline: false }
  plate.add(plateBeads)
  // Soft contact AO beneath the brass thali tray and each resting diya lamp.
  const plateShadow = addContactShadow(plate, {
    name: 'diya-plate-contact-ao',
    width: 2.18,
    depth: 2.18,
    y: floorY + 0.0018,
    shape: 'ellipse',
    opacity: 0.20,
  })
  // Clone the shared contact AO texture so scene disposal frees its own GPU handle cleanly.
  const contactShadowMap = (plateShadow.material as THREE.MeshBasicMaterial).map!.clone()
  contactShadowMap.needsUpdate = true
  ;(plateShadow.material as THREE.MeshBasicMaterial).map = contactShadowMap
  const lampShadows = HOMES.map((home, i) => {
    const shadow = addContactShadow(plate, {
      name: `diya-lamp-contact-ao-${i}`,
      width: 0.66,
      depth: 0.74,
      y: 0.073 + 0.0016,
      center: [home.x, home.z + 0.04],
      shape: 'ellipse',
      opacity: 0.16,
    })
    ;(shadow.material as THREE.MeshBasicMaterial).map = contactShadowMap
    return shadow
  })
  // Product floral accent petals along the outer thali border (no named sacred motif).
  const marigoldPetals = new THREE.Mesh(buildAccentPetals(0), marigoldPetalMat)
  marigoldPetals.name = 'diya-plate-petals-marigold'
  plate.add(marigoldPetals)
  const crimsonPetals = new THREE.Mesh(buildAccentPetals(1), crimsonPetalMat)
  crimsonPetals.name = 'diya-plate-petals-crimson'
  plate.add(crimsonPetals)

  const bowlGeometry = bakeCreviceAO(dishGeometry(), {
    groundY: 0.014,
    groundRange: 0.052,
    cavityCenter: [0, 0.02],
    cavityRadius: 0.28,
    cavityTopY: 0.200,
    strength: 0.15,
    tint: 0xb27278,
  })
  const rimCurve = new THREE.CatmullRomCurve3(Array.from({ length: 72 }, (_, i) => {
    const a = i / 72 * Math.PI * 2
    const p = outline(a)
    p.y = spoutRimY(a)
    return p
  }), true)
  const rimGeometry = new THREE.TubeGeometry(rimCurve, 108, 0.023, 14, true)
  const wickCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.036, 0.116, 0.035),
    new THREE.Vector3(-0.048, 0.120, 0.125),
    new THREE.Vector3(-0.034, 0.136, 0.225),
    new THREE.Vector3(-0.012, 0.168, 0.320),
    new THREE.Vector3(0, 0.206, 0.405),
  ], false, 'centripetal')
  const wickGeometry = new THREE.TubeGeometry(wickCurve, 36, 0.020, 12, false)
  const flameGeometry = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(0.029, 0.016), new THREE.Vector2(0.046, 0.058),
    new THREE.Vector2(0.035, 0.128), new THREE.Vector2(0.014, 0.194), new THREE.Vector2(0, 0.242),
  ], 24)
  // HDR creamy-peach flame pigments calibrated for Night Mipmap Bloom (threshold ~0.78) + AgX warm rolloff.
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.62, 0.96, 0.56),
    toneMapped: false,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  })
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.25, 1.98, 1.48),
    toneMapped: false,
  })

  // Generic footed brass pilot oil holder beside the thali rim (product visual lighting accent at checkpoint 0).
  const pilotGroup = new THREE.Group()
  pilotGroup.name = 'diya-pilot-lamp'
  pilotGroup.position.set(-1.18, floorY, 0.36)
  pilotGroup.rotation.y = 0.68
  world.add(pilotGroup)
  const pilotProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.084, 0),
    new THREE.Vector2(0.090, 0.016),
    new THREE.Vector2(0.072, 0.030),
    new THREE.Vector2(0.118, 0.062),
    new THREE.Vector2(0.136, 0.098),
    new THREE.Vector2(0.125, 0.104),
    new THREE.Vector2(0.106, 0.074),
    new THREE.Vector2(0.052, 0.046),
    new THREE.Vector2(0, 0.044),
  ]
  const pilotDish = new THREE.Mesh(new THREE.LatheGeometry(pilotProfile, 48), plateMat)
  pilotDish.name = 'diya-pilot-dish'
  pilotGroup.add(pilotDish)
  const pilotOilMat = new THREE.MeshStandardMaterial({
    color: 0xf6cc72,
    roughness: 0.18,
    metalness: 0.04,
    emissive: new THREE.Color(0xffe29a),
    emissiveIntensity: nightStage ? 0.42 : 0.24,
  })
  const pilotOil = new THREE.Mesh(new THREE.CircleGeometry(0.102, 32), pilotOilMat)
  pilotOil.name = 'diya-pilot-oil'
  pilotOil.rotation.x = -Math.PI / 2
  pilotOil.position.y = 0.074
  pilotOil.userData.toonSurface = { outline: false }
  pilotGroup.add(pilotOil)
  const pilotWickCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.072, -0.01),
    new THREE.Vector3(0, 0.080, 0.032),
    new THREE.Vector3(0, 0.095, 0.078),
    new THREE.Vector3(0, 0.118, 0.125),
  ], false, 'centripetal')
  const pilotWick = new THREE.Mesh(new THREE.TubeGeometry(pilotWickCurve, 24, 0.0115, 10, false), cotton)
  pilotWick.name = 'diya-pilot-wick'
  pilotGroup.add(pilotWick)
  const pilotTip = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 12, 10), burnt)
  pilotTip.position.set(0, 0.118, 0.125)
  pilotGroup.add(pilotTip)
  const pilotFlame = new THREE.Mesh(flameGeometry, flameOuterMat)
  pilotFlame.name = 'diya-pilot-flame'
  pilotFlame.position.set(0, 0.118, 0.125)
  pilotFlame.scale.set(0.86, 0.90, 0.86)
  pilotFlame.userData.toonSurface = { outline: false }
  pilotGroup.add(pilotFlame)
  const pilotCore = new THREE.Mesh(flameGeometry, flameCoreMat)
  pilotCore.scale.set(0.55, 0.74, 0.55)
  pilotCore.position.y = 0.013
  pilotCore.userData.toonSurface = { outline: false }
  pilotFlame.add(pilotCore)
  const pilotHalo = createLampHalo(0xffcfa2, 0.60)
  pilotHalo.sprite.name = 'diya-pilot-halo'
  pilotHalo.sprite.position.set(0, 0.21, 0.125)
  pilotHalo.material.opacity = nightStage ? 0.30 : 0.12
  pilotGroup.add(pilotHalo.sprite)
  const pilotLight = new THREE.PointLight(0xffcfa2, nightStage ? 0.92 : 0.42, 4.0, 1.7)
  pilotLight.name = 'diya-pilot-light'
  pilotLight.castShadow = false
  pilotLight.position.set(0, 0.23, 0.14)
  pilotGroup.add(pilotLight)
  const pilotShadow = addContactShadow(pilotGroup, {
    name: 'diya-pilot-contact-ao',
    width: 0.34,
    depth: 0.34,
    y: 0.0018,
    shape: 'ellipse',
    opacity: 0.18,
  })
  ;(pilotShadow.material as THREE.MeshBasicMaterial).map = contactShadowMap
  const lamps = HOMES.map((home, i) => {
    const group = new THREE.Group()
    group.name = `diya-lamp-${i}`
    group.position.copy(home)
    world.add(group)
    const dish = new THREE.Mesh(bowlGeometry, clay)
    dish.name = `diya-dish-${i}`
    group.add(dish)
    const rim = new THREE.Mesh(rimGeometry, rimClay)
    rim.name = `diya-rim-${i}`
    group.add(rim)
    const oilLiquid = createDiyaOil(i)
    const oil = oilLiquid.mesh
    oil.position.y = 0.11
    group.add(oil)
    if (i === 2) oilLiquid.trackContainer(group)
    const wick = new THREE.Mesh(wickGeometry, cotton)
    wick.name = `diya-wick-${i}`
    group.add(wick)
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 6), burnt)
    tip.position.set(0, 0.206, 0.405)
    group.add(tip)
    const target = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), hidden)
    target.name = `diya-wick-target-${i}`
    target.position.copy(tip.position)
    group.add(target)
    const flame = new THREE.Mesh(flameGeometry, flameOuterMat)
    flame.position.copy(tip.position)
    flame.name = `diya-flame-${i}`
    flame.visible = false
    flame.userData.toonSurface = { outline: false }
    group.add(flame)
    const core = new THREE.Mesh(flameGeometry, flameCoreMat)
    core.scale.set(0.55, 0.74, 0.55)
    core.position.y = 0.013
    core.userData.toonSurface = { outline: false }
    flame.add(core)
    const glow = new THREE.PointLight(0xffcfa2, 0, 2.6, 1.7)
    glow.castShadow = false
    glow.position.set(0, 0.28, 0.405)
    glow.name = `diya-light-${i}`
    group.add(glow)
    const halo = createLampHalo(0xffcfa2, 0.52)
    halo.sprite.name = `diya-halo-${i}`
    halo.sprite.position.set(0, 0.32, 0.405)
    group.add(halo.sprite)
    return { group, dish, rim, target, wick, tip, flame, glow, halo, oilLiquid, lit: false, glowT: 0 }
  })
  const heldLamp = lamps[2]
  const prevHeldPos = heldLamp.group.position.clone()
  const flameLag = new THREE.Vector2()
  const localMotionVel = new THREE.Vector3()
  const invHeldQuat = new THREE.Quaternion()
  const heldTarget = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 10), hidden)
  heldTarget.name = 'diya-held-target'
  heldTarget.position.set(0, 0.12, 0)
  heldLamp.group.add(heldTarget)
  const plateTarget = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 10), hidden)
  plateTarget.name = 'diya-plate-target'
  plateTarget.position.copy(HOMES[2]).add(new THREE.Vector3(0, 0.12, 0))
  world.add(plateTarget)
  lamps.forEach(lamp => addInteractionCue(lamp.target, {
    kind: 'tap', label: '轻点棉芯点灯', priority: 2,
    enabled: () => active() && !motion && checkpoint === 0 && !lamp.lit,
  }))
  addInteractionCue(heldTarget, {
    kind: 'rotate', label: '沿圆弧旋一圈', priority: 2,
    enabled: () => active() && !motion && checkpoint === 1,
  })
  addInteractionCue(heldTarget, {
    kind: 'drag', label: '拖小灯回盘上', priority: 2,
    enabled: () => active() && !motion && checkpoint === 2,
    destination: plateTarget, targetLabel: '盘上空位',
  })
  const orbitGuide = new THREE.Group()
  orbitGuide.name = 'diya-orbit-guide'
  world.add(orbitGuide)
  const guideMat = new THREE.MeshBasicMaterial({ color: 0xffdfa0, transparent: true, opacity: 0.56, depthWrite: false })
  const waypointGeometry = new THREE.SphereGeometry(0.017, 8, 6)
  const orbitPoints = Array.from({ length: 17 }, (_, i) => {
    const a = ORBIT_START + i / 16 * Math.PI * 2
    const point = new THREE.Vector3(Math.cos(a) * ORBIT_RADIUS, ORBIT_Y, Math.sin(a) * ORBIT_RADIUS)
    const waypoint = new THREE.Mesh(waypointGeometry, guideMat.clone())
    waypoint.name = `diya-orbit-waypoint-${i}`
    waypoint.position.copy(point)
    orbitGuide.add(waypoint)
    return point
  })
  const orbitLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(orbitPoints).getPoints(96)),
    new THREE.LineDashedMaterial({ color: 0xffdfa0, transparent: true, opacity: 0.46, dashSize: 0.05, gapSize: 0.048, depthWrite: false }))
  orbitLine.computeLineDistances()
  orbitGuide.add(orbitLine)
  const returnGuide = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.013, 8, 48), guideMat)
  returnGuide.name = 'diya-return-guide'
  returnGuide.position.copy(HOMES[2]).add(new THREE.Vector3(0, 0.022, 0))
  returnGuide.rotation.x = -Math.PI / 2
  world.add(returnGuide)

  const ORBIT_GATE_RADIUS = 0.23
  const ORBIT_COMPLETE_TOLERANCE = 0.40
  const orbitSweeps = [1, -1].map(direction => createPathSweep(Array.from({ length: 17 }, (_, i) => { const a = ORBIT_START + direction * i / 16 * Math.PI * 2; return [Math.cos(a) * ORBIT_RADIUS, Math.sin(a) * ORBIT_RADIUS] as const }), ORBIT_GATE_RADIUS))
  finishCraft(world,
    [plateMat, burnish(0xb55d2b, 0xf5a63a, 0xffe293, .6) + `
      float radius=length(P.xz);
      col+=.084*sin(P.x*7.-P.z*2.)+.052*(wash(P.xz*84.)-.5);
      col*=mix(vec3(1.,.98,.96),vec3(.96,.78,.6),smoothstep(.66,1.03,radius));
      col+=.17*ribbon(P.x-.39*P.z+.34,.077)*smoothstep(.64,.89,radius);
      col-=.13*ribbon(radius-.959,.018);
    `],
    [[plateReliefMat, plateBeadMat], burnish(0x9e501f, 0xffbd50, 0xffefae, .68)],
    [clay, satin(0x9d2424, 0xff7550, .09, .68) + `
      col*=.73+.27*smoothstep(.02,.146,P.y);
      col+=.043*(wash(P.xz*75.)-.5);
    `],
    [rimClay, satin(0xdf5e31, 0xffb367, .13)],
    [crimsonPetalMat, satin(0xb9153c, 0xff6c86, .09)],
    [marigoldPetalMat, satin(0xf47422, 0xffcf44, .13)],
  )

  const ray = createPointerRay(canvas, camera)
  const touch = createTouchTarget(canvas, camera, scene)
  const wickIgnore = [plate, ...lamps.flatMap(l => [l.dish, l.rim, l.oilLiquid.mesh])]
  const orbitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ORBIT_Y)
  const placePlane = new THREE.Plane(), point = new THREE.Vector3(), placeOffset = new THREE.Vector3(), placeDown = new THREE.Vector2()
  const updateMatrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const wickAt = (x: number, y: number) => {
    updateMatrices()
    const rect = canvas.getBoundingClientRect()
    let best = -1, bestDist = Infinity
    lamps.forEach((lamp, i) => {
      if (!touch.hit(x, y, [lamp.wick, lamp.tip], { ignore: wickIgnore, radius: 22 })) return
      const p = lamp.tip.getWorldPosition(new THREE.Vector3()).project(camera)
      const dist = Math.hypot(rect.left + (p.x + 1) * rect.width / 2 - x, rect.top + (1 - p.y) * rect.height / 2 - y)
      if (dist < bestDist) { bestDist = dist; best = i }
    })
    return best
  }
  const previousWick = new THREE.Vector2()
  const sweepWicks = (x: number, y: number, visited: Set<number>) => {
    const dx = x - previousWick.x, dy = y - previousWick.y
    const lengthSq = dx * dx + dy * dy
    if (lengthSq > 0) lamps.forEach((lamp, i) => {
      if (visited.has(i)) return
      const tip = projectTouchPoint(canvas, camera, lamp.tip)
      if (!tip) return
      const t = THREE.MathUtils.clamp(((tip.x - previousWick.x) * dx + (tip.y - previousWick.y) * dy) / lengthSq, 0, 1)
      const px = previousWick.x + dx * t, py = previousWick.y + dy * t
      if (Math.hypot(px - tip.x, py - tip.y) <= 22 && touch.hit(px, py, [lamp.wick, lamp.tip], { ignore: wickIgnore, radius: 22 })) visited.add(i)
    })
    previousWick.set(x, y)
    for (const i of visited) if (i >= 0) lamps[i].flame.visible = true
  }
  // The displayed lamp and the ordered gates share one snap point. Farther
  // away, pause the lamp and emphasize the guide until the pointer returns.
  const snapOrbit = (x: number, y: number) => {
    const radius = Math.hypot(point.x, point.z)
    const near = insideCanvas(canvas, x, y) && Math.abs(radius - ORBIT_RADIUS) <= .34
    orbitLine.material.opacity = near ? .46 : .95
    orbitLine.material.color.setHex(near ? 0xffdfa0 : 0xff9658)
    if (!near) return false
    point.x *= ORBIT_RADIUS / radius
    point.z *= ORBIT_RADIUS / radius
    return true
  }
  const syncUI = () => {
    delete hintEl.dataset.progress
    ui.renderDots(checkpoint, 3)
    actionBtn.hidden = checkpoint === 3
    actionBtn.disabled = !active() || motion !== null
    actionBtn.setAttribute('aria-disabled', String(actionBtn.disabled))
    const hints = [COPY.light, COPY.spin, COPY.place, COPY.done]
    setSafeText(hintEl, motion ? motion.kind === 'spin' ? COPY.spinning : COPY.placing : hints[checkpoint], assertSafeCopy)
    if (checkpoint < 3) setSafeText(actionBtn, [COPY.lightAction, COPY.spinAction, COPY.placeAction][checkpoint], assertSafeCopy)
    orbitGuide.visible = checkpoint === 1 && motion === null
    returnGuide.visible = checkpoint === 2 && motion === null
    hitLayer.style.pointerEvents = active() && checkpoint < 3 ? 'auto' : 'none'
    updateMatrices()
  }
  const restorePose = (resetFluid = true) => {
    if (interactionB) {
      lamps.forEach(lamp => { lamp.flame.visible = lamp.lit })
      orbitLine.material.opacity = .46
      orbitLine.material.color.setHex(0xffdfa0)
      orbitGuide.children[0].scale.setScalar(1)
    }
    orbitSweeps.forEach(path => path.reset())
    orbitGuide.children.forEach(object => { if ((object as THREE.Mesh).isMesh) ((object as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0xffdfa0) })
    if (!motion) heldLamp.group.position.copy(checkpoint === 1 || checkpoint === 2 ? HELD : HOMES[2])
    heldLamp.group.rotation.y = 0
    prevHeldPos.copy(heldLamp.group.position)
    flameLag.set(0, 0)
    if (resetFluid) lamps.forEach(lamp => lamp.oilLiquid.reset())
    updateMatrices()
  }
  const advance = (next: Checkpoint) => {
    if (!active() || checkpoint >= next) return
    checkpoint = next
    motion = null
    drag = null
    restorePose(false)
    if (!(ctx.isReducedMotion?.() ?? false) && next === 3) {
      heldLamp.oilLiquid.triggerRipple(0, 0, 0.72)
      heldLamp.oilLiquid.addTiltImpulse(0.45, -0.35)
    }
    syncUI()
    ctx.onProgress?.(next)
    if (next === 3) {
      feedback.sound('metal', { duration: 0.26, strength: 0.36 })
      overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    }
  }
  const light = (indices: Iterable<number>) => {
    if (!active() || checkpoint !== 0) return
    let changed = false
    const reducedNow = ctx.isReducedMotion?.() ?? false
    for (const i of indices) if (i >= 0 && !lamps[i].lit) {
      const lamp = lamps[i]
      lamp.lit = lamp.flame.visible = true
      if (reducedNow) lamp.glowT = 1
      else lamp.oilLiquid.triggerRipple(0, 0.14, 0.58)
      changed = true
    }
    if (!changed) return
    feedback.impact({ freqs: [659.25, 987.77], duration: 0.22, gain: 0.024, cue: 'air', cueStrength: 0.55 })
    if (lamps.every((lamp) => lamp.lit)) advance(1)
  }
  const beginMotion = (kind: Motion['kind']) => {
    if (!active() || motion || checkpoint !== (kind === 'spin' ? 1 : 2)) return
    motion = { kind, elapsed: 0, from: heldLamp.group.position.clone() }
    feedback.impact({
      freqs: kind === 'spin' ? [523.25, 784] : [440, 659.25],
      duration: 0.35,
      gain: 0.028,
      cue: kind === 'spin' ? 'air' : 'ceramic',
      cueStrength: kind === 'spin' ? 0.38 : 0.55,
    })
    if (ctx.isReducedMotion?.()) advance(kind === 'spin' ? 2 : 3)
    else syncUI()
  }
  const cancelDrag = () => { drag = null; restorePose(); syncUI() }
  const pointer = createObjectPointer(hitLayer, {
    isActive: active,
    canStart(x, y) {
      if (!active() || motion || checkpoint === 3) return false
      updateMatrices()
      return checkpoint === 0 ? wickAt(x, y) >= 0 : touch.hit(x, y, heldLamp.group, { ignore: plate, radius: 22 })
    },
    onStart(x, y) {
      feedback.prepare()
      if (checkpoint === 0) {
        drag = { kind: 'light', visited: new Set([wickAt(x, y)]) }
        if (interactionB) {
          previousWick.set(x, y)
          sweepWicks(x, y, drag.visited)
        }
      }
      else if (checkpoint === 1) { orbitSweeps.forEach(path => path.reset()); drag = { kind: 'spin' } }
      else {
        drag = { kind: 'place' }
        placeDown.set(x,y)
        const normal = camera.getWorldDirection(new THREE.Vector3())
        placePlane.setFromNormalAndCoplanarPoint(normal, heldTarget.getWorldPosition(new THREE.Vector3()))
        if(ray.aim(x,y).ray.intersectPlane(placePlane,point))placeOffset.copy(heldLamp.group.position).sub(point)
      }
    },
    onMove(x, y) {
      if (!drag) return
      if (drag.kind === 'light') {
        const i = wickAt(x, y)
        if (i >= 0) drag.visited.add(i)
        if (interactionB) sweepWicks(x, y, drag.visited)
      } else if (drag.kind === 'spin') {
        if (!ray.aim(x, y).ray.intersectPlane(orbitPlane, point)) return
        if (interactionB && !snapOrbit(x, y)) {
          setSafeText(hintEl, COPY.spin, assertSafeCopy)
          return
        }
        const angle = Math.atan2(point.z, point.x)
        orbitSweeps.forEach(path => path.sample([point.x, point.z]))
        const direction = orbitSweeps[0]!.progress >= orbitSweeps[1]!.progress ? 0 : 1, path = orbitSweeps[direction]!
        orbitGuide.children.forEach((object, i) => {
          if (!(object as THREE.Mesh).isMesh) return
          const gate = direction === 0 ? i : 16 - i
          ;((object as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(gate < path.next ? 0x9be2b0 : 0xffdfa0)
        })
        hintEl.dataset.progress = 'true'
        const ready = path.complete(undefined, ORBIT_COMPLETE_TOLERANCE)
        const returning = interactionB && !ready && path.progress === 1
        if (interactionB) {
          const gate = orbitGuide.children[0] as THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>
          gate.scale.setScalar(returning ? 3 : 1)
          if (returning) gate.material.color.setHex(0xffac48)
        }
        setSafeText(hintEl, ready ? '圆弧已走完，松手即可。' : returning ? '沿圆弧旋一圈' : sceneTemplate("已沿圆弧行进 {p0}%，沿浅金圆弧继续。", { p0: Math.round(path.progress * 100) }), assertSafeCopy)
        heldLamp.group.position.set(Math.cos(angle) * ORBIT_RADIUS, HELD.y, Math.sin(angle) * ORBIT_RADIUS)
        heldLamp.group.rotation.y = ORBIT_START - angle
        updateMatrices()
      } else if (ray.aim(x, y).ray.intersectPlane(placePlane, point)) {
        heldLamp.group.position.copy(point).add(placeOffset)
        heldLamp.group.position.y = Math.max(0.059, heldLamp.group.position.y)
        updateMatrices()
        if ((x!==placeDown.x||y!==placeDown.y) && placementHit(canvas,camera,heldTarget,x,y,(px,py)=>ray.hits(px,py,[plateTarget])) && pointer.finish()) { drag=null; beginMotion('place') }
      }
    },
    onRelease(x, y) {
      const current = drag
      drag = null
      if (!current || !active()) { restorePose(); return }
      if (current.kind === 'light') {
        if (interactionB ? insideCanvas(canvas, x, y) : wickAt(x, y) >= 0) light(current.visited)
        restorePose()
      } else if (current.kind === 'spin') {
        const end = ray.aim(x, y).ray.intersectPlane(orbitPlane, point)
        const closed = end && (!interactionB || snapOrbit(x, y)) && orbitSweeps.some(path => path.complete([point.x, point.z], ORBIT_COMPLETE_TOLERANCE))
        if (closed) advance(2)
        else restorePose()
      } else {
        if(ray.aim(x,y).ray.intersectPlane(placePlane,point)) {
          heldLamp.group.position.copy(point).add(placeOffset)
          heldLamp.group.position.y=Math.max(.059,heldLamp.group.position.y)
        }
        updateMatrices()
        if ((x!==placeDown.x||y!==placeDown.y) && placementHit(canvas,camera,heldTarget,x,y,(px,py)=>ray.hits(px,py,[plateTarget]))) beginMotion('place')
        else restorePose()
      }
      syncUI()
    },
    onCancel: cancelDrag,
  })
  const onAction = () => {
    if (!active() || pointer.isBusy() || motion || checkpoint === 3) return
    feedback.prepare()
    if (checkpoint === 0) light([lamps.findIndex((lamp) => !lamp.lit)])
    else beginMotion(checkpoint === 1 ? 'spin' : 'place')
  }
  const blur = () => { pointer.cancel(); syncUI() }
  const focus = () => { if (!disposed) syncUI() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, styleRenderer, camera)
    const boost = portraitBoost(aspect, 3.2)
    camera.position.set(
      lookAt.x,
      lookAt.y + (1.88 + boost * 0.44) * TELEPHOTO_SCALE,
      lookAt.z + (3.04 + boost) * TELEPHOTO_SCALE,
    )
    camera.lookAt(lookAt)
    updateMatrices()
  }
  syncUI()
  return {
    start() {
      if (started || disposed) return
      started = true
      resize()
      stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      actionBtn.addEventListener('click', onAction)
      window.addEventListener('blur', blur); window.addEventListener('focus', focus)
      const initial = ctx.initialProgress ?? 0
      checkpoint = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
      lamps.forEach((lamp) => {
        lamp.lit = lamp.flame.visible = checkpoint > 0
        lamp.glowT = checkpoint > 0 ? 1 : 0
      })
      restorePose()
      syncUI()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) { suspended = true; pointer.cancel(); syncUI(); styleRenderer.render(); return }
      if (suspended) { suspended = false; syncUI() }
      feedback.update()
      const reduced = ctx.isReducedMotion?.() ?? false
      const elapsed = Number.isFinite(dt) ? Math.max(0, dt) : 0
      clock += elapsed
      if (motion) {
        motion.elapsed += elapsed
        const t = reduced ? 1 : Math.min(1, motion.elapsed / (motion.kind === 'spin' ? 1.5 : 0.7))
        const k = smooth(t)
        if (motion.kind === 'spin') {
          const angle = ORBIT_START + Math.PI * 2 * k
          heldLamp.group.position.set(Math.cos(angle) * ORBIT_RADIUS, HELD.y, Math.sin(angle) * ORBIT_RADIUS)
          heldLamp.group.rotation.y = -Math.PI * 2 * k
        } else heldLamp.group.position.lerpVectors(motion.from, HOMES[2], k)
        if (t === 1) advance(motion.kind === 'spin' ? 2 : 3)
      }
      // Compute smooth flame aerodynamic tilt lag for the carried/orbiting lamp.
      if (reduced || elapsed <= 1e-5) {
        flameLag.set(0, 0)
      } else {
        localMotionVel.copy(heldLamp.group.position).sub(prevHeldPos).divideScalar(Math.max(elapsed, 0.016))
        invHeldQuat.copy(heldLamp.group.quaternion).invert()
        localMotionVel.applyQuaternion(invHeldQuat)
        const targetLagZ = THREE.MathUtils.clamp(localMotionVel.x * 0.13, -0.34, 0.34)
        const targetLagX = THREE.MathUtils.clamp(-localMotionVel.z * 0.13, -0.34, 0.34)
        const lagBlend = 1 - Math.exp(-elapsed * 9.0)
        flameLag.x = THREE.MathUtils.lerp(flameLag.x, targetLagX, lagBlend)
        flameLag.y = THREE.MathUtils.lerp(flameLag.y, targetLagZ, lagBlend)
      }
      prevHeldPos.copy(heldLamp.group.position)
      // Fade the front lamp's resting tray contact AO as it lifts into orbit.
      const heldLift = THREE.MathUtils.clamp((heldLamp.group.position.y - HOMES[2].y) / 0.32, 0, 1)
      ;(lampShadows[2]!.material as THREE.MeshBasicMaterial).opacity = 0.16 * (1 - heldLift)
      const pilotBreath = reduced
        ? 0
        : Math.sin(clock * 2.4 + 0.7) * 0.042 + Math.sin(clock * 5.7 + 1.1) * 0.020
      const pilotShimmer = 1 + pilotBreath
      const pilotInvW = reduced ? 1 : 1 / Math.sqrt(pilotShimmer)
      pilotFlame.scale.set(0.86 * pilotInvW, 0.90 * pilotShimmer, 0.86 * pilotInvW)
      if (reduced) {
        pilotFlame.rotation.set(0, 0, 0)
      } else {
        pilotFlame.rotation.set(
          Math.cos(clock * 2.2 + 0.5) * 0.020,
          0,
          Math.sin(clock * 2.9 + 0.8) * 0.028 + Math.sin(clock * 6.1) * 0.012,
        )
      }
      pilotLight.intensity = (nightStage ? 0.92 : 0.42) * (1 + pilotBreath * 0.85)
      pilotHalo.material.opacity = (nightStage ? 0.30 : 0.12) * (1 + pilotBreath * 0.40)
      pilotOilMat.emissiveIntensity = (nightStage ? 0.42 : 0.24) * (1 + pilotBreath * 1.4)
      lamps.forEach((lamp, i) => {
        lamp.glowT = reduced ? Number(lamp.lit) : Math.min(Number(lamp.lit), lamp.glowT + elapsed / 0.45)
        const breath = reduced
          ? 0
          : Math.sin(clock * 2.8 + i * 1.9) * 0.045 + Math.sin(clock * 6.3 + i * 2.7) * 0.022
        const shimmer = 1 + breath
        const invWidth = reduced ? 1 : 1 / Math.sqrt(shimmer)
        lamp.flame.scale.set(invWidth, shimmer, invWidth)
        if (reduced) {
          lamp.flame.rotation.set(0, 0, 0)
        } else {
          const swayZ = Math.sin(clock * 3.1 + i * 2.1) * 0.032 + Math.sin(clock * 6.7 + i * 1.3) * 0.016
          const swayX = Math.cos(clock * 2.5 + i * 1.7) * 0.022
          lamp.flame.rotation.set(
            swayX + (i === 2 ? flameLag.x : 0),
            0,
            swayZ + (i === 2 ? flameLag.y : 0),
          )
        }
        lamp.glow.intensity = (nightStage ? 0.56 : 0.34) * lamp.glowT * (1 + breath * 0.85)
        lamp.halo.material.opacity = (nightStage ? 0.26 : 0.11) * lamp.glowT * (1 + breath * 0.35)
        lamp.oilLiquid.material.emissiveIntensity = (nightStage ? 0.40 : 0.20) * lamp.glowT * (1 + breath * 1.65)
        lamp.oilLiquid.update(Math.min(elapsed, 0.05), clock, reduced)
      })
      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      disposed = true
      pointer.dispose()
      motion = null
      stopResize()
      actionBtn.removeEventListener('click', onAction)
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus)
      feedback.dispose()
      styleRenderer.dispose()
      lamps.forEach((lamp) => lamp.oilLiquid.dispose())
      scene.traverse((o) => { if (o instanceof THREE.Light) o.dispose() })
      disposeTree(scene)
      // Tree disposal includes the shared sprite plane and its materials;
      // textures are separate allocations, so release halo maps and our cloned contact AO map here.
      lamps.forEach((lamp) => lamp.halo.material.map?.dispose())
      pilotHalo.material.map?.dispose()
      contactShadowMap.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      scene.clear()
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

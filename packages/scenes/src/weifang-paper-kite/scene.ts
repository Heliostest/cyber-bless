import { isInteractionB } from '@wbr/shared/interaction-variant'
import { turnedSolid } from '../turned-solid'
import * as subjectFinish from '../part-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createOrganicBambooCulm } from '@wbr/scene-runtime/prop-geometry'
import { addContactShadow } from '../cozy-furniture'
import { createQuietEnding } from '../quiet-ending'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createPosePlacement } from '../pose-placement'
import { createTouchTarget, projectTouchPoint } from '../touch-target'
import { completesDirectionalDrag } from '../directional-drag'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'
import {
  bodyBackRibPoints, createBodyPaperSheet, createBodyPaperTextures, createKitePaperMaterial,
  createWingPaperSheet, createWingPaperTextures, spinePoints, SPINE_Z, tailPoints,
  wingBackRibPoints, wingDiagPoints, wingLeadPoints, WING_LEAD_Z, WING_LOWER_Z, wingLowerPoints, type XYZ,
} from './paper-craft'

type Checkpoint = 0 | 1 | 2 | 3
const COPY = {
  title: '纸鸢乘风', fit: '拿住右边备好的纸翼，移到竹骨上的提示位置，到位会自动贴合。',
  fly: '拿住木线轮的横柄，向下短拖收紧牵线，让纸鸢迎风抬起。',
  quiet: '轻点纸鸢的浅色胸口，静看竹骨、纸翼与牵线在阳光里相连。',
  fitting: '纸翼沿着对称的竹骨轻轻贴合…', flying: '牵线绷起，纸鸢迎着微风抬升…',
  done: '把轻盈留给今天。',
} as const
// Prepared right wing rests naturally against the bamboo easel's right wing-rest ledge at fit = 0.
const PREPARED = new THREE.Vector3(.16, -.48, .24)
const PREPARED_ROT = new THREE.Euler(.05, -.04, -.04)
const KNOT: XYZ = [0, -.16, .36]
const REST_TILT_X = -.20
const FLIGHT_TILT_X = -.04
const KITE_LEGACY_FOV = 42
const KITE_TELEPHOTO_FOV = 28
const KITE_TELEPHOTO_SCALE =
  Math.tan(THREE.MathUtils.degToRad(KITE_LEGACY_FOV / 2))
  / Math.tan(THREE.MathUtils.degToRad(KITE_TELEPHOTO_FOV / 2))
const KITE_LOOK_AT = new THREE.Vector3(-0.04, 1.40, 0.05)
const ease = (t: number) => t * t * (3 - 2 * t)
const vectors = (points: XYZ[]) => points.map(p => new THREE.Vector3(...p))

/** Lifts bamboo pole vertex colors out of olive node crevices into pale creamy biscuit-bamboo accents. */
function liftBambooPoleVertexColors(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const attr = geometry.getAttribute('color') as THREE.BufferAttribute | undefined
  if (!attr) return geometry
  const creaseFloor = new THREE.Color(0xf0e1be)
  const bloomLift = new THREE.Color(0xfcf6e6)
  const c = new THREE.Color()
  for (let i = 0; i < attr.count; i++) {
    c.setRGB(attr.getX(i), attr.getY(i), attr.getZ(i))
    const luma = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
    const trough = 1 - THREE.MathUtils.smoothstep(luma, 0.55, 0.94)
    c.lerp(creaseFloor, trough * 0.65)
    const crest = THREE.MathUtils.smoothstep(luma, 0.90, 1.0)
    c.lerp(bloomLift, crest * 0.35)
    attr.setXYZ(
      i,
      THREE.MathUtils.clamp(c.r, 0, 1),
      THREE.MathUtils.clamp(c.g, 0, 1),
      THREE.MathUtils.clamp(c.b, 0, 1),
    )
  }
  attr.needsUpdate = true
  return geometry
}

/** Carved lathe-turned wooden kite reel flange with plump rounded outer rim molding and inner hub boss. */
function createTurnedFlangeGeometry(): THREE.LatheGeometry {
  const profile = [
    new THREE.Vector2(0.001, -0.036),
    new THREE.Vector2(0.112, -0.036),
    new THREE.Vector2(0.126, -0.028),
    new THREE.Vector2(0.146, -0.021),
    new THREE.Vector2(0.180, -0.019),
    new THREE.Vector2(0.202, -0.025),
    new THREE.Vector2(0.220, -0.034),
    new THREE.Vector2(0.242, -0.036),
    new THREE.Vector2(0.253, -0.026),
    new THREE.Vector2(0.257, -0.012),
    new THREE.Vector2(0.257, 0.012),
    new THREE.Vector2(0.253, 0.026),
    new THREE.Vector2(0.242, 0.036),
    new THREE.Vector2(0.220, 0.034),
    new THREE.Vector2(0.202, 0.025),
    new THREE.Vector2(0.180, 0.019),
    new THREE.Vector2(0.146, 0.021),
    new THREE.Vector2(0.126, 0.028),
    new THREE.Vector2(0.112, 0.036),
    new THREE.Vector2(0.001, 0.036),
  ]
  const geo = new THREE.LatheGeometry(profile, 52)
  geo.computeVertexNormals()
  return geo
}

/** Sculpted wooden side cheek for the reel cradle with a forward-opening axle saddle notch and rounded edges. */
function createReelCradleCheekGeometry(): THREE.ExtrudeGeometry {
  // Profile in (Z, Y) extruded along X: front is +Z (right), rear is -Z (left).
  const shape = new THREE.Shape()
  shape.moveTo(-0.095, 0.0)
  shape.lineTo(0.095, 0.0)
  shape.quadraticCurveTo(0.112, 0.0, 0.108, 0.032)
  shape.quadraticCurveTo(0.102, 0.16, 0.088, 0.34)
  // Front lip of the open U-notch cradling the axle at (z=+0.06, y=0.58)
  shape.lineTo(0.092, 0.55)
  shape.quadraticCurveTo(0.088, 0.585, 0.068, 0.582)
  shape.quadraticCurveTo(0.056, 0.545, 0.022, 0.542)
  shape.quadraticCurveTo(-0.008, 0.546, -0.016, 0.61)
  shape.quadraticCurveTo(-0.028, 0.64, -0.058, 0.635)
  shape.quadraticCurveTo(-0.092, 0.62, -0.098, 0.54)
  shape.quadraticCurveTo(-0.118, 0.28, -0.108, 0.032)
  shape.quadraticCurveTo(-0.112, 0.0, -0.095, 0.0)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.042,
    steps: 1,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: 0.011,
    bevelSize: 0.010,
    bevelSegments: 4,
  })
  geo.translate(0, 0, -0.021)
  // Map shape X -> world +Z and extrude Z -> world X so the cheek stands in the YZ plane.
  geo.rotateY(-Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

/** Original swallow paper kite; a public-craft appreciation, not a heritage tutorial. */
export function createWeifangPaperKite(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at: Checkpoint = 0
  let lifecycleVersion = 0, stopResize = () => {}, fitAmount = 0, liftAmount = 0, windTime = 0
  let motion: { step: 0 | 1; time: number; from: number } | null = null
  let dragging = false, moved = false, maxTravel = 0, maxCross = 0, maxAlong = 0, minAlong = 0, backtrack = 0, along = 0
  const active = () => started && !disposed && (ctx.isActive?.() ?? true), inputActive = () => active() && !notifying
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => active() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: '把纸翼贴合竹骨' }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(KITE_TELEPHOTO_FOV, 1, .1, 60)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'weifang-paper-kite', label: COPY.title }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xf7f8ee, ground: 0xc5dca8, key: 0xfff3da, rim: 0xffeef4, keyPosition: [-3, 6, 5], keyIntensity: 2.2, rimIntensity: .42 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(1024, 1024); lights.key.shadow.bias = -.0005; lights.key.shadow.normalBias = .014; lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -2, near: .1, far: 15 })

  const groundY = getEnvironmentSurfaceY('weifang-paper-kite')
  const world = new THREE.Group(); world.name = 'kite-world'; scene.add(world)
  const subject = new THREE.Group(); subject.name = 'kite-subject'; world.add(subject)
  const kite = new THREE.Group(); kite.name = 'kite-airframe'; subject.add(kite)

  // Craft-surface materials lifted into creamy cel pastels while preserving authentic wood/bamboo/silk identities.
  const bamboo = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ color: 0xead39c, roughness: .62, clearcoat: .08, clearcoatRoughness: .54, specularIntensity: .26 }),
    { kind: 'bamboo', strength: .32, scale: 1.4, axis: 'x' },
  )
  const bambooEdge = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ color: 0xcfa96e, roughness: .66, clearcoat: .06, clearcoatRoughness: .56, specularIntensity: .24 }),
    { kind: 'bamboo', strength: .30, scale: 1.5, axis: 'x' },
  )
  const backBamboo = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ color: 0xdfbe84, roughness: .64, clearcoat: .06, clearcoatRoughness: .56, specularIntensity: .24 }),
    { kind: 'bamboo', strength: .30, scale: 1.5, axis: 'y' },
  )
  const standBambooMat = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ color: 0xe6cb94, roughness: .62, clearcoat: .08, clearcoatRoughness: .54, specularIntensity: .26, vertexColors: true }),
    { kind: 'bamboo', strength: .34, scale: .95, axis: 'y' },
  )
  const cord = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xf2e6cf, roughness: .88 }),
    { kind: 'cord', scale: 1.8, strength: .28 },
  )
  const spoolCord = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xead9bc, roughness: .88 }),
    { kind: 'cord', scale: 1.8, strength: .28 },
  )
  const red = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xe04f44, roughness: .60 }),
    { kind: 'cord', scale: 2.4, strength: .26 },
  )
  const wood = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ color: 0xdcb17a, roughness: .62, clearcoat: .08, clearcoatRoughness: .54, specularIntensity: .28 }),
    { kind: 'wood', axis: 'x', scale: 1.1, strength: .30 },
  )
  const woodEnd = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({ color: 0xe8c78f, roughness: .62, clearcoat: .08, clearcoatRoughness: .54, specularIntensity: .28 }),
    { kind: 'wood', axis: 'y', scale: 1.2, strength: .28 },
  )
  const standWood = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xd8b07e, roughness: .68 }),
    { kind: 'wood', axis: 'z', scale: .90, strength: .30 },
  )
  const brassCap = new THREE.MeshStandardMaterial({ color: 0xe4c47a, metalness: .42, roughness: .42 })

  const wingTextures = createWingPaperTextures()
  const bodyTextures = createBodyPaperTextures()
  const wingLeftMat = createKitePaperMaterial(wingTextures.mountedAlbedo, wingTextures.mountedBacklight, 1.60, 0.44)
  const wingRightMat = createKitePaperMaterial(wingTextures.unmountedAlbedo, wingTextures.unmountedBacklight, 1.60, 0.44)
  const bodyMat = createKitePaperMaterial(bodyTextures.albedo, bodyTextures.backlight, 0.58, 0.40)

  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, p: XYZ, parent: THREE.Object3D = subject) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.position.set(...p); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  const tube = (name: string, points: XYZ[], radius: number, material: THREE.Material, parent: THREE.Object3D, segments = 36, outline = false) => {
    const mesh = add(name, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vectors(points)), segments, radius, 10, false), material, [0, 0, 0], parent)
    mesh.userData.toonSurface = outline ? { roughness: .9 } : { outline: false, roughness: .9 }; return mesh as THREE.Mesh<THREE.TubeGeometry>
  }
  const addBambooPole = (
    name: string,
    waypoints: XYZ[],
    baseRadius: number,
    tipRadius: number,
    nodes: number,
    parent: THREE.Object3D,
  ) => {
    const geo = liftBambooPoleVertexColors(createOrganicBambooCulm({
      waypoints: vectors(waypoints),
      baseRadius,
      tipRadius,
      nodes,
      nodeRidgeGain: 1.15,
      radialSegments: 16,
      tubularSegments: 32,
      vertexColors: true,
    }))
    const mesh = add(name, geo, standBambooMat, [0, 0, 0], parent)
    mesh.userData.toonSurface = { roughness: .62 }
    return mesh
  }
  const addCrossLashing = (name: string, center: XYZ, span: number, radius: number, parent: THREE.Object3D) => {
    const [cx, cy, cz] = center
    const diagA = tube(`${name}-a`, [[cx - span, cy - span, cz - .004], [cx, cy, cz + .018], [cx + span, cy + span, cz - .004]], radius, red, parent, 10)
    const diagB = tube(`${name}-b`, [[cx + span, cy - span, cz - .004], [cx, cy, cz + .020], [cx - span, cy + span, cz - .004]], radius, red, parent, 10)
    diagA.userData.toonSurface = { outline: false }
    diagB.userData.toonSurface = { outline: false }
  }

  // Artisanal grounded bamboo-and-joinery kite display easel (kite-display-stand).
  // Supports the leaning swallow kite at -11.5° and cradles the prepared right wing on a side rest rail.
  const displayStand = new THREE.Group()
  displayStand.name = 'kite-display-stand'
  subject.add(displayStand)

  const sledHeight = 0.056
  const sledCenterY = groundY + sledHeight * 0.5
  for (const [side, x] of [['left', -0.58], ['right', 0.26]] as const) {
    add(`kite-stand-sled-${side}`, new RoundedBoxGeometry(0.088, sledHeight, 0.74, 4, 0.020), standWood, [x, sledCenterY, -0.16], displayStand)
    // Front bamboo upright leaning backward at -11.5° just behind the resting kite's back plane.
    addBambooPole(`kite-stand-upright-${side}`, [[x, groundY + 0.044, 0.132], [x, 0.78, -0.022], [x, 1.54, -0.178]], 0.025, 0.018, 4, displayStand)
    // Rear bamboo A-frame brace anchored into the rear of the wooden sled foot.
    addBambooPole(`kite-stand-strut-${side}`, [[x, groundY + 0.044, -0.45], [x, 0.68, -0.30], [x, 1.32, -0.145]], 0.021, 0.017, 3, displayStand)
    // Front wooden stop block holding the swallowtail rest rail.
    add(`kite-stand-tail-block-${side}`, new RoundedBoxGeometry(0.054, 0.048, 0.058, 3, 0.012), standWood, [x, groundY + 0.068, 0.178], displayStand)
    // Crimson silk cross-lashings at upper & lower crossbar joinery.
    addCrossLashing(`kite-stand-lashing-top-${side}`, [x, 1.32, -0.140], 0.036, 0.0082, displayStand)
    addCrossLashing(`kite-stand-lashing-low-${side}`, [x, 0.36, 0.056], 0.036, 0.0082, displayStand)
  }
  // Upper & lower horizontal bamboo crossbars and low swallowtail rest rail.
  addBambooPole('kite-stand-crossbar-top', [[-0.68, 1.32, -0.144], [-0.16, 1.32, -0.144], [0.36, 1.32, -0.144]], 0.020, 0.019, 3, displayStand)
  addBambooPole('kite-stand-crossbar-low', [[-0.68, 0.36, 0.052], [-0.16, 0.36, 0.052], [0.36, 0.36, 0.052]], 0.020, 0.019, 3, displayStand)
  addBambooPole('kite-stand-tail-rail', [[-0.64, 0.052, 0.184], [-0.16, 0.052, 0.184], [0.32, 0.052, 0.184]], 0.015, 0.014, 3, displayStand)

  // Cantilevered right bamboo wing-rest ledge & pegs cradling the prepared right wing at fit = 0.
  addBambooPole('kite-stand-wing-arm', [[0.26, 0.40, 0.052], [0.30, 0.40, 0.33], [0.84, 0.46, 0.33]], 0.017, 0.014, 2, displayStand)
  addBambooPole('kite-stand-wing-brace', [[0.26, groundY + 0.048, 0.15], [0.42, 0.24, 0.24], [0.58, 0.43, 0.32]], 0.014, 0.012, 2, displayStand)
  for (const [idx, [px, py, pz]] of [[0.42, 0.415, 0.356], [0.74, 0.452, 0.356]].entries() as IterableIterator<[number, XYZ]>) {
    const peg = add(`kite-stand-wing-peg-${idx}`, new THREE.CylinderGeometry(0.010, 0.012, 0.072, 10), bamboo, [px, py + 0.028, pz], displayStand)
    peg.rotation.x = 0.22
    peg.userData.toonSurface = { outline: false, roughness: .62 }
  }
  addCrossLashing('kite-stand-wing-lashing', [0.28, 0.40, 0.068], 0.028, 0.0072, displayStand)
  addContactShadow(world, {
    prefix: 'kite-stand',
    width: 1.12,
    depth: 0.92,
    y: groundY + 0.002,
    center: [-0.16, -0.14],
    shape: 'rounded-rect',
    color: 0x7c6a6b,
    opacity: 0.12,
  })

  // Carved turned-wood reel cradle grounded cleanly beside the kite easel (open front for downward pull).
  const reelCradle = new THREE.Group()
  reelCradle.name = 'kite-reel-cradle'
  reelCradle.position.set(1.02, groundY, 0.42)
  subject.add(reelCradle)
  add('kite-reel-cradle-base', new RoundedBoxGeometry(0.80, 0.056, 0.28, 4, 0.020), standWood, [0, 0.028, 0], reelCradle)
  const cheekGeo = createReelCradleCheekGeometry()
  for (const [side, x] of [['left', -0.345], ['right', 0.345]] as const) {
    add(`kite-reel-cradle-${side}`, cheekGeo, standWood, [x, 0.044, 0], reelCradle)
  }
  add('kite-reel-cradle-stretcher', new RoundedBoxGeometry(0.68, 0.052, 0.048, 4, 0.015), standWood, [0, 0.14, -0.075], reelCradle)
  addContactShadow(world, {
    prefix: 'kite-reel-cradle',
    width: 0.88,
    depth: 0.38,
    y: groundY + 0.002,
    center: [1.02, 0.42],
    shape: 'rounded-rect',
    color: 0x7c6a6b,
    opacity: 0.11,
  })

  // Swallow kite paper sheets & flexed split-bamboo airframe.
  const prepared = new THREE.Group(); prepared.name = 'kite-prepared-wing'; kite.add(prepared)
  const left = new THREE.Group(); left.name = 'kite-left-wing'; kite.add(left)
  const leftSheet = createWingPaperSheet(-1), rightSheet = createWingPaperSheet(1), bodySheet = createBodyPaperSheet()
  const leftSkin = add('kite-paper-left', leftSheet.geometry, wingLeftMat, [0, 0, 0], left)
  const rightSkin = add('kite-paper-right', rightSheet.geometry, wingRightMat, [0, 0, 0], prepared)
  const body = add('kite-body-paper', bodySheet.geometry, bodyMat, [0, 0, 0], kite)
  for (const sheetMesh of [leftSkin, rightSkin, body]) sheetMesh.userData.toonSurface = { outline: false, roughness: .95, shading: 'smooth' }
  for (const sign of [-1, 1] as const) {
    const side = sign < 0 ? 'left' : 'right'
    // Bamboo stays on the airframe while the prepared skin slides into place.
    tube(`kite-bamboo-${side}`, wingLeadPoints(sign), .0185, bamboo, kite, 44, true)
    tube(`kite-bamboo-diagonal-${side}`, wingDiagPoints(sign), .0155, bamboo, kite, 36, true)
    tube(`kite-bamboo-lower-${side}`, wingLowerPoints(sign), .0125, bambooEdge, kite, 48, true)
    wingBackRibPoints(sign).forEach((pts, idx) => {
      tube(`kite-bamboo-rib-${side}-${idx}`, pts, .0055, backBamboo, kite, 18)
    })
    tube(`kite-bamboo-tail-${sign}`, tailPoints(sign), .0145, bamboo, kite, 36, true)
    // Plump crimson silk cross-lashings at shoulder, lower root, and wing tip joints.
    addCrossLashing(`kite-wing-lashing-top-${side}`, [sign * .13, .46, WING_LEAD_Z + .002], .026, .0076, kite)
    addCrossLashing(`kite-wing-lashing-low-${side}`, [sign * .14, -.13, WING_LOWER_Z + .004], .024, .0072, kite)
    addCrossLashing(`kite-wing-lashing-tip-${side}`, [sign * 1.74, .635, WING_LEAD_Z + .002], .022, .0068, kite)
  }
  tube('kite-bamboo-spine', spinePoints(), .0175, bamboo, kite, 40, true)
  bodyBackRibPoints().forEach((pts, idx) => {
    tube(`kite-bamboo-body-rib-${idx}`, pts, .0052, backBamboo, kite, 12)
  })
  // Plump crimson silk X-cross lashings along the central bamboo spine (十字红丝绑扎结).
  for (const [i, y] of [.69, .43, -.20, -.69].entries()) {
    tube(`kite-spine-lashing-${i}`, [
      [-.038, y - .028, SPINE_Z - .002],
      [.038, y - .014, SPINE_Z + .020],
      [-.038, y, SPINE_Z + .024],
      [.038, y + .014, SPINE_Z + .020],
      [-.038, y + .028, SPINE_Z - .002],
    ], .0092, red, kite, 18)
    addCrossLashing(`kite-spine-cross-${i}`, [0, y, SPINE_Z + .004], .032, .0084, kite)
  }

  // Three physical bridle legs tie to the bamboo. Their knot carries the reel line.
  const bridle = new THREE.Group(); bridle.name = 'kite-bridle'; kite.add(bridle)
  for (const [name, tie] of [['left', [-.48, .66, WING_LEAD_Z]], ['right', [.48, .66, WING_LEAD_Z]], ['bottom', [0, -.47, SPINE_Z]]] as [string, XYZ][]) {
    const tieNode = new THREE.Object3D(); tieNode.name = `kite-bridle-tie-${name}`; tieNode.position.set(...tie); bridle.add(tieNode)
    tube(`kite-bridle-${name}`, [tie, [(tie[0] + KNOT[0]) / 2, (tie[1] + KNOT[1]) / 2, .20], KNOT], .009, cord, bridle, 20)
    const fastening = add(`kite-tie-wrap-${name}`, new THREE.TorusGeometry(.027, .008, 7, 16), red, tie, bridle); fastening.rotation.x = Math.PI / 2
    fastening.userData.toonSurface = { outline: false }
  }
  add('kite-bridle-knot', new THREE.SphereGeometry(.028, 12, 8), cord, KNOT, bridle)

  // Carved turned-wood kite reel with lathe-turned flanges, ergonomic handle, and wound hemp cord.
  const reel = new THREE.Group(); reel.name = 'kite-reel'; subject.add(reel)
  const grip = add('kite-reel-grip', new RoundedBoxGeometry(.55, .16, .15, 4, .046), wood, [0, -.19, .05], reel)
  const flangeGeo = createTurnedFlangeGeometry()
  for (const [side, x] of [['left', -.29], ['right', .29]] as [string, number][]) {
    const flange = add(`kite-reel-flange-${side}`, flangeGeo, woodEnd, [x, .12, 0], reel); flange.rotation.z = Math.PI / 2
    const arm = add(`kite-reel-support-${side}`, new RoundedBoxGeometry(.072, .37, .076, 4, .022), wood, [x, -.055, .035], reel); arm.rotation.x = -.1
    const peg = add(`kite-reel-peg-${side}`, turnedSolid([[.038,-.0625],[.044,-.055],[.044,-.042],[.037,-.014],[.036,.019],[.041,.05],[.04,.0625]],22), wood, [x + Math.sign(x) * .058, .12, 0], reel); peg.rotation.z = Math.PI / 2
    const cap = add(`kite-reel-cap-${side}`, new THREE.CylinderGeometry(.044, .044, .016, 22), brassCap, [x + Math.sign(x) * .118, .12, 0], reel); cap.rotation.z = Math.PI / 2
    cap.userData.toonSurface = { outline: false }
  }
  const spindle = add('kite-reel-spindle', new THREE.CylinderGeometry(.11, .11, .57, 32), wood, [0, .12, 0], reel); spindle.rotation.z = Math.PI / 2
  const winding: XYZ[] = []
  for (let i = 0; i <= 480; i++) { const a = i / 480 * Math.PI * 2 * 20; winding.push([-.245 + i / 480 * .49, .12 + Math.cos(a) * .132, Math.sin(a) * .132]) }
  tube('kite-reel-winding', winding, .014, spoolCord, reel, 480)
  const exit = new THREE.Object3D(); exit.name = 'kite-line-exit'; exit.position.copy(new THREE.Vector3(...winding[winding.length - 1])); reel.add(exit)
  const line = tube('kite-flying-line', [[0, .2, 0], [0, 1, 0], KNOT], .009, cord, subject, 40)
  const lineCurve = line.geometry.parameters.path as THREE.CatmullRomCurve3
  const linePosition = line.geometry.getAttribute('position') as THREE.BufferAttribute, lineNormal = line.geometry.getAttribute('normal') as THREE.BufferAttribute
  linePosition.setUsage(THREE.DynamicDrawUsage); lineNormal.setUsage(THREE.DynamicDrawUsage)
  const linePoint = new THREE.Vector3(), radial = new THREE.Vector3()
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const updateLine = () => {
    matrices()
    const a = exit.getWorldPosition(new THREE.Vector3()), b = bridle.localToWorld(new THREE.Vector3(...KNOT))
    const mid = a.clone().lerp(b, .5); mid.y -= .15 * (1 - liftAmount) + .035; mid.z += .08
    lineCurve.points[0].copy(a); lineCurve.points[1].copy(mid); lineCurve.points[2].copy(b); lineCurve.updateArcLengths()
    const frames = lineCurve.computeFrenetFrames(40, false)
    // Reuse the tube's buffers: wind should not create and destroy GPU objects.
    for (let i = 0; i <= 40; i++) {
      lineCurve.getPointAt(i / 40, linePoint)
      for (let j = 0; j <= 7; j++) {
        const angle = j / 7 * Math.PI * 2, index = i * 8 + j
        radial.copy(frames.normals[i]).multiplyScalar(-Math.cos(angle)).addScaledVector(frames.binormals[i], Math.sin(angle)).normalize()
        lineNormal.setXYZ(index, radial.x, radial.y, radial.z)
        linePosition.setXYZ(index, linePoint.x + radial.x * .009, linePoint.y + radial.y * .009, linePoint.z + radial.z * .009)
      }
    }
    linePosition.needsUpdate = lineNormal.needsUpdate = true; line.geometry.computeBoundingBox(); line.geometry.computeBoundingSphere()
  }
  let rightWingMounted = false
  const pose = (fit: number, lift: number, wind = 0) => {
    fitAmount = fit; liftAmount = lift
    const mounted = fit >= .96
    if (mounted !== rightWingMounted) {
      rightWingMounted = mounted
      wingRightMat.map = mounted ? wingTextures.mountedAlbedo : wingTextures.unmountedAlbedo
      wingRightMat.emissiveMap = mounted ? wingTextures.mountedBacklight : wingTextures.unmountedBacklight
    }
    leftSheet.deform({ fit: 1, lift, wind })
    rightSheet.deform({ fit, lift, wind })
    bodySheet.deform({ fit: 1, lift, wind })
    const detach = 1 - fit
    prepared.position.copy(PREPARED).multiplyScalar(detach)
    prepared.rotation.set(PREPARED_ROT.x * detach, PREPARED_ROT.y * detach, PREPARED_ROT.z * detach)
    // Smoothly transition from leaning on the grounded bamboo easel (lift=0) up into buoyant flight (lift=1).
    kite.position.set(
      THREE.MathUtils.lerp(-.16, -.14, lift) + Math.sin(wind) * .015 * lift,
      THREE.MathUtils.lerp(1.13, 1.88, lift) + Math.sin(wind * 1.3) * .012 * lift,
      THREE.MathUtils.lerp(-.06, .08, lift),
    )
    kite.rotation.x = THREE.MathUtils.lerp(REST_TILT_X, FLIGHT_TILT_X, lift) + Math.sin(wind * .9) * .010 * lift
    kite.rotation.z = Math.sin(wind * .85) * .018 * lift
    kite.rotation.y = Math.sin(wind * .6) * .026 * lift
    // Reel sits nestled in the cradle notches at lift=0 and pulls smoothly down & forward out of the cradle.
    reel.position.set(1.02, .48 - lift * .15, .48 + lift * .12)
    updateLine()
  }
  const carried = createPosePlacement(canvas,camera,{pose(_step,n){pose(n,0)},roots:[prepared],targets:[rightSkin],anchors:[[1.05,.34,.012]]},scene)
  const restore = () => pose(at > 0 ? 1 : 0, at >= 2 ? 1 : 0)
  const enabled = (step: number) => () => inputActive() && !motion && at === step
  const removeCues = [
    addInteractionCue(rightSkin, { kind: 'drag', destination: () => carried.destination(0), targetLabel: '竹骨贴面', label: '拿住纸翼，贴近竹骨', anchor: [1.05, .34, .012], priority: 3, enabled: enabled(0) }),
    addInteractionCue(grip, { kind: 'drag', direction: [0, 1], label: '向下轻拉木线轮', anchor: [0, 0, .075], priority: 3, enabled: enabled(1) }),
    addInteractionCue(body, { kind: 'tap', label: '轻点纸鸢静看', anchor: [.08, .22, .014], priority: 3, enabled: enabled(2) }),
  ]
  const ray = createPointerRay(canvas, camera), down = new THREE.Vector2()
  const belongs = (object: THREE.Object3D | undefined, target: THREE.Object3D) => { for (let p = object; p; p = p.parent ?? undefined) if (p === target) return true; return false }
  const nearestHit = (x: number, y: number) => {
    const meshes: THREE.Object3D[] = []
    scene.traverseVisible(o => { const mesh = o as THREE.Mesh; if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      if (materials.some(m => m.visible && (!m.transparent || m.opacity >= 1))) meshes.push(o)
    })
    return ray.aim(x, y).intersectObjects(meshes, false)[0]
  }
  const touch = variantB ? createTouchTarget(canvas, camera, scene) : null
  const previous = new THREE.Vector2()
  let pathTravel = 0, minimum = 42
  const direction = () => at === 0 ? new THREE.Vector2(-.8, -.6) : new THREE.Vector2(0, 1)
  const reset = () => { carried.cancel(); dragging = moved = false; maxTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (!motion && !disposed && at < 2) restore() }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) { if (motion || at === 3) return false; matrices(); const hit = nearestHit(x, y)
      if (belongs(hit?.object, at === 0 ? prepared : at === 1 ? reel : body)) return true
      if (!touch || at !== 1) return false
      const center = projectTouchPoint(canvas, camera, grip, [0, 0, .075])
      return !!center && Math.hypot(x - center.x, y - center.y) <= 22 && touch.hit(x, y, reel)
    },
    onStart(x, y) {
      if (!prepareInput()) { pointer.cancel(); return }
      previous.set(x, y)
      pathTravel = 0
      if (variantB && at === 1) {
        const rect = canvas.getBoundingClientRect()
        minimum = THREE.MathUtils.clamp(.8 * (rect.top + rect.height - y), 24, 42)
      }
      down.set(x, y); dragging = at < 2; moved = false; maxTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (at===0) carried.begin(0,x,y)
    },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      if (at===0) { if (carried.move(x,y) && pointer.finish()) { carried.capture(); dragging=false; advance(true) }; return }
      const dx = x - down.x, dy = y - down.y, dir = direction()
      if (variantB && dragging) {
        pathTravel += Math.hypot(x - previous.x, y - previous.y)
        previous.set(x, y)
      }
      along = dx * dir.x + dy * dir.y; maxAlong = Math.max(maxAlong, along); minAlong = Math.min(minAlong, along); backtrack = Math.max(backtrack, maxAlong - along)
      maxTravel = Math.max(maxTravel, Math.hypot(dx, dy)); maxCross = Math.max(maxCross, Math.abs(dx * dir.y - dy * dir.x)); moved ||= maxTravel > 0
      if (dragging) { const amount = THREE.MathUtils.clamp(along / 60, 0, 1); pose(1, amount) }
    },
    onRelease(x, y) {
      const dx = x - down.x, dy = y - down.y, dir = direction(), end = dx * dir.x + dy * dir.y
      const valid = at === 0 ? dragging && carried.move(x,y) : at < 2 ? dragging && moved && completesDirectionalDrag({ along, end, maxAlong, minAlong, backtrack, maxCross, cross: dx * dir.y - dy * dir.x, travel: variantB ? pathTravel : maxTravel }, minimum)
        : maxTravel < 12 && Math.hypot(dx, dy) < 12 && belongs(nearestHit(x, y)?.object, body)
      dragging = false; if (valid) { if (at===0) carried.capture(); advance(true) } else reset()
    }, onCancel: reset,
  })
  const ending = createQuietEnding(ctx, { ui, isActive: () => inputActive(), duration: 3, motion: 'glow',
    targets: () => [kite], cancelInput: () => pointer.cancel(), complete: () => advance(),
  })
  const sync = () => {
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at, 3); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !inputActive() || !!motion || at === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 3 ? 'auto' : 'none'
    setSafeText(ui.actionBtn, at === 0 ? '把纸翼贴合竹骨' : at === 1 ? '向下轻拉木线轮' : '轻点纸鸢静看', safe)
    setSafeText(ui.hintEl, motion ? motion.step === 0 ? COPY.fitting : COPY.flying : at === 0 ? COPY.fit : at === 1 ? COPY.fly : at === 2 ? COPY.quiet : COPY.done, safe)
    ending.sync(at === 2 && !motion)
  }
  function withHostCallbacks(work: () => void) { notifying = true; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const version = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && version === lifecycleVersion }
  function settle() {
    if (!inputActive() || !motion) return
    at = (motion.step + 1) as Checkpoint; motion = null; restore()
    withHostCallbacks(() => { ctx.onProgress?.(at); if (active()) feedback.impact({ freqs: [293.66, 440], duration: .12, gain: .006, type: 'sine' }) })
  }
  function advance(placed = false) {
    if (at === 2 && !ending.completing) return
    if (!inputActive() || (pointer.isBusy() && !placed) || motion || at === 3) return
    if (at === 2) {
      at = 3; restore(); withHostCallbacks(() => { ctx.onProgress?.(3); if (!active()) return; feedback.impact({ freqs: [293.66, 392], duration: .18, gain: .006 }); if (active()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true })) }); return
    }
    motion = { step: at, time: 0, from: at === 0 ? fitAmount : liftAmount }; sync(); if (ctx.isReducedMotion?.()) settle()
  }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return; advance() }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera)
    // Fixed telephoto 28° hero framing compresses 3D foreshortening while fitting
    // both resting easel (lift=0) and skyward flight (lift=1).
    const baseDistance = Math.max(4.65, 5.75 / aspect)
    const offsetY = baseDistance * .068 * KITE_TELEPHOTO_SCALE
    const offsetZ = (baseDistance - KITE_LOOK_AT.z) * KITE_TELEPHOTO_SCALE
    camera.position.set(KITE_LOOK_AT.x, KITE_LOOK_AT.y + offsetY, KITE_LOOK_AT.z + offsetZ)
    camera.lookAt(KITE_LOOK_AT)
    matrices()
  }
  restore(); sync()
  subjectFinish.apply(subject, 'weifang-paper-kite-surface', [
    [[wingLeftMat, wingRightMat, bodyMat], `
      float pulp=wash(U*vec2(121.,184.))-.5;
      col=mix(vec3(L),col,1.18)*mix(vec3(.83,.72,.78),vec3(1.07,1.10,.94),clamp(U.y,0.,1.));
      col+=.055*pulp+.085*rim+.08*pow(gloss,5.);
    `],
    [[bamboo, bambooEdge, backBamboo], subjectFinish.timber('x', 0x945223, 0xffce6c)],
    [wood, subjectFinish.timber('x', 0x954329, 0xffbc66)],
    [woodEnd, subjectFinish.timber('y', 0xaf6931, 0xffd98e)],
    [brassCap, subjectFinish.brass],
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
        motion.time = ctx.isReducedMotion?.() ? 1 : Math.min(1, motion.time + delta / .82)
        const amount = THREE.MathUtils.lerp(motion.from, 1, ease(motion.time)); motion.step === 0 ? pose(amount, 0) : pose(1, amount); if (motion.step===0) carried.settle(ease(motion.time))
        if (motion.time === 1) settle()
      } else if (at >= 2 && !pointer.isBusy()) {
        if (ctx.isReducedMotion?.()) { if (kite.rotation.z !== 0 || kite.rotation.y !== 0) restore() }
        else { windTime += delta; pose(1, 1, windTime) }
      }
      if (!active()) return
      ending.update(dt)
      if (!active()) return
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); style.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose(); disposed = true; lifecycleVersion++; pointer.dispose(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); disposeTree(world)
      wingTextures.mountedAlbedo.dispose(); wingTextures.unmountedAlbedo.dispose(); wingTextures.mountedBacklight.dispose(); wingTextures.unmountedBacklight.dispose()
      bodyTextures.albedo.dispose(); bodyTextures.backlight.dispose()
      Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

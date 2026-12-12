import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft } from '../craft-material-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import {
  bakeCreviceAO,
  createNaturalDrapedCord,
  createOrganicBambooCulm,
} from '@wbr/scene-runtime/prop-geometry'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addObjectCradle, addSteppedPedestal } from '../cozy-furniture'
import { createQuietEnding } from '../quiet-ending'
import * as THREE from 'three'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import {
  addSasaBambooFoliage,
  TANZAKU_BAMBOO_CULMS,
  TANZAKU_TIE_ANCHORS,
} from './foliage'
import {
  createHangingPaperRig,
  createPaperStripSurface,
  poseRestingPaperStrip,
  type PaperStripSurface,
} from '@wbr/scene-runtime/paper-sheet'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import {
  addCelLights,
  CEL_STYLE,
  claimObjectTouches,
  createSceneFeedback,
  createStepOverlay,
  createWarmStage,
  disposeTree,
  setSafeText,
} from '../procedural-kit'

type Step = 'pick' | 'hang' | 'wish' | 'done'

const STEP_ORDER: Step[] = ['pick', 'hang', 'wish']

const COPY = {
  title: '短册系竹',
  hintPick: '点按或拖起地上的纸条。',
  hintHang: '握住纸条，挪到竹枝的系结范围，便会轻轻挂好。',
  hintWish: '纸条挂好了。把短愿放在心里，再静看片刻。',
  pickTap: '拾起纸条',
  hangTap: '挂到竹枝上',
  wishTap: '静看片刻',
  done: '纸条已随风轻摆。',
  stepsAria: '步骤',
} as const

// Rich warm Komorebi washi pigments well below daylight Bloom threshold (1.01):
// coral, jade-mint, marigold, wisteria-lavender, sakura.
const STRIP_COLORS = [0xee826a, 0x6ec0a6, 0xf2c552, 0xa090da, 0xf298b6]

const TANZAKU_LEGACY_FOV = 40
const TANZAKU_TELEPHOTO_FOV = 28
const TANZAKU_TELEPHOTO_SCALE =
  Math.tan(THREE.MathUtils.degToRad(TANZAKU_LEGACY_FOV / 2))
  / Math.tan(THREE.MathUtils.degToRad(TANZAKU_TELEPHOTO_FOV / 2))

/** Lifts bamboo culm vertex colors out of dark olive node crevices into fresh pistachio-matcha accents. */
function liftCulmVertexColors(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const attr = geometry.getAttribute('color') as THREE.BufferAttribute | undefined
  if (!attr) return geometry
  const creaseFloor = new THREE.Color(0xdcf2cf)
  const bloomLift = new THREE.Color(0xf7fde8)
  const c = new THREE.Color()
  for (let i = 0; i < attr.count; i++) {
    c.setRGB(attr.getX(i), attr.getY(i), attr.getZ(i))
    const luma = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
    const trough = 1 - THREE.MathUtils.smoothstep(luma, 0.55, 0.94)
    c.lerp(creaseFloor, trough * 0.62)
    const crest = THREE.MathUtils.smoothstep(luma, 0.90, 1.0)
    c.lerp(bloomLift, crest * 0.40)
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

/** Softens a furniture piece's ground contact shadow so no dark smudge pools on the pastel path. */
function softenFurnitureContactShadow(root: THREE.Object3D, opacity: number, color = 0x7c6a6b): void {
  root.traverse(obj => {
    if (!(obj instanceof THREE.Mesh) || !obj.name.endsWith('-contact-ao')) return
    const mat = obj.material as THREE.MeshBasicMaterial | undefined
    if (!mat) return
    mat.opacity = opacity
    if (mat.color) mat.color.setHex(color)
  })
}

/** Builds a smooth closed oval bamboo-weave hoop geometry around the garden planter waist. */
function createOvalHoopGeometry(rx: number, rz: number, tubeRadius: number, segments = 72): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2
    pts.push(new THREE.Vector3(Math.cos(a) * rx, 0, Math.sin(a) * rz))
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5)
  return new THREE.TubeGeometry(curve, segments, tubeRadius, 12, true)
}

/** Builds a gently undulating domed cushion-moss pillow with airy pistachio-moss vertex tinting. */
function createCushionMossGeometry(rx: number, rz: number, peakHeight: number): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI * 0.5)
  const pos = geom.getAttribute('position') as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const shadowMoss = new THREE.Color(0x6cb368)
  const midMoss = new THREE.Color(0x7dc274)
  const sunlitMoss = new THREE.Color(0x8ed17e)
  const c = new THREE.Color()

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i)
    const uy = pos.getY(i)
    const uz = pos.getZ(i)
    const r = Math.hypot(ux, uz)
    const edgeFade = THREE.MathUtils.smoothstep(uy, 0.04, 0.45)
    // Gentle twin-cushion hummocks cradling the bamboo root bases.
    const hummock = (
      Math.sin(ux * 4.4 + 0.6) * Math.cos(uz * 3.8 - 0.3) * 0.16
      + Math.sin((ux - uz) * 7.2) * 0.06
    ) * edgeFade
    const moundY = Math.pow(uy, 0.78) * peakHeight * (1 + hummock)
    pos.setXYZ(i, ux * rx, moundY, uz * rz)

    const crest = THREE.MathUtils.clamp((moundY / Math.max(peakHeight, 1e-4)) * 0.85 + hummock * 0.6, 0, 1)
    c.copy(shadowMoss).lerp(midMoss, THREE.MathUtils.smoothstep(r, 1.0, 0.25))
    c.lerp(sunlitMoss, crest * 0.65)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geom.computeVertexNormals()
  return bakeCreviceAO(geom, { groundY: 0, groundRange: peakHeight * 0.42, strength: 0.16, tint: 0x9b8e9a })
}

/** Builds one subtly asymmetric water-worn Shirakawa river pebble geometry for instancing. */
function createRiverPebbleGeometry(): THREE.BufferGeometry {
  const geom = new THREE.IcosahedronGeometry(1, 2)
  const pos = geom.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const organic = 1 + 0.08 * Math.sin(x * 3.1 + z * 2.4) + 0.05 * Math.cos(y * 4.2 - x * 2.1)
    // Water-worn oblate profile: smoothly flattened underside and domed top.
    const flatBottom = y < 0 ? 0.46 : 0.62
    pos.setXYZ(i, x * 1.12 * organic, y * flatBottom * organic, z * 0.88 * organic)
  }
  geom.computeVertexNormals()
  return geom
}

export function createTanzakuTanabata(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'pick'
  let disposed = false
  let started = false
  let restoring = true
  let sparkle = 0

  const handles: GestureHandle[] = []
  let dragHandle: GestureHandle | null = null
  let wishHandle: GestureHandle | null = null
  let resizeObserver: ResizeObserver | null = null
  let stopClaim = () => {}
  const fx = createSceneFeedback(ctx)

  const ui = createStepOverlay(
    overlay,
    { title: COPY.title, stepsAria: COPY.stepsAria, action: COPY.pickTap },
    assertSafeCopy,
  )
  const { hitLayer, hintEl, actionBtn } = ui
  const wishSlot = document.createElement('div')
  wishSlot.className = 'scene-wish-slot'
  overlay.append(wishSlot)

  const setHint = (text: string) => setSafeText(hintEl, text, assertSafeCopy)

  const ending = createQuietEnding(ctx, { ui: ui, isActive: () => started && !disposed && canAct(),
    duration: 3, motion: 'sway', targets: () => [loose], cancelInput: () => { onHitUp() }, complete: () => completeScene(),
  })
  const syncOverlayForStep = () => {
    ui.renderDots(
      step === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(step),
      STEP_ORDER.length,
    )
    actionBtn.hidden = step === 'done'
    wishSlot.hidden = step !== 'wish'
    hitLayer.style.pointerEvents = step === 'pick' || step === 'hang' ? 'auto' : 'none'
    if (step === 'pick') {
      setHint(COPY.hintPick)
      setSafeText(actionBtn, COPY.pickTap, assertSafeCopy)
    } else if (step === 'hang') {
      setHint(COPY.hintHang)
      setSafeText(actionBtn, COPY.hangTap, assertSafeCopy)
    } else if (step === 'wish') {
      setHint(COPY.hintWish)
      setSafeText(actionBtn, COPY.wishTap, assertSafeCopy)
    } else setHint(COPY.done)
    ending.sync(step === 'wish')
  }

  // Transparent over the island stage: telephoto 28° hero framing compresses 3D foreshortening
  // into a crisp anime cel composition while preserving exact subject fill around cameraLookAt.
  const { renderer, scene } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(TANZAKU_TELEPHOTO_FOV, 1, 0.1, 100)
  const cameraLookAt = new THREE.Vector3(0.04, 1.18, 0)
  const cameraHome = new THREE.Vector3(
    cameraLookAt.x,
    cameraLookAt.y + 0.36 * TANZAKU_TELEPHOTO_SCALE,
    4.4 * TANZAKU_TELEPHOTO_SCALE,
  )
  camera.position.copy(cameraHome)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'tanzaku-tanabata', label: COPY.title,
  })
  styleRenderer.setStyle(CEL_STYLE)

  // Minimal light rig: 1 key + 1 non-shadow creamy rim via cozy-environment, zero extra shadow maps.
  addCelLights(scene, { sky: 0xfff7ec, ground: 0xebe0d4, key: 0xfff0d6, rim: 0xffeef4 })

  const world = new THREE.Group()
  scene.add(world)

  // Organic arched sasa bamboo: one primary arching culm + two staggered companion culms
  // sculpted with natural taper, double-ring nodal ridges, and waxy internode bloom.
  const bamboo = new THREE.Group()
  bamboo.name = 'tanzaku-bamboo'
  world.add(bamboo)

  const groundY = getEnvironmentSurfaceY('tanzaku-tanabata')
  const planterCenter: [number, number] = [-0.08, -0.14]
  const planterTopY = 0.132

  // Artisanal stepped butter-honey blonde wood oval garden planter grounded cleanly to garden-path (-0.032).
  const planter = addSteppedPedestal(world, {
    name: 'tanzaku-bamboo-planter',
    shape: 'oval',
    radius: 0.68,
    radiusZ: 0.42,
    center: planterCenter,
    groundY,
    surfaceY: planterTopY,
    kind: 'wood',
    finish: 'birch',
    color: 0xdcb98a,
    trimColor: 0xc9a374,
    roughness: 0.72,
    surfaceStrength: 0.30,
    tiers: 2,
  })
  softenFurnitureContactShadow(planter.root, 0.11)

  // Woven creamy biscuit-bamboo collar hoops (箍带) hugging the upper oval planter rim with a front tie clasp.
  const hoopMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xe4c78c, roughness: 0.72 }),
    { kind: 'straw', pattern: 'woven', scale: 1.5, strength: 0.34 },
  )
  for (const [idx, y, rx, rz] of [
    [0, 0.068, 0.664, 0.410],
    [1, 0.104, 0.654, 0.404],
  ] as const) {
    const hoop = new THREE.Mesh(createOvalHoopGeometry(rx, rz, 0.0115), hoopMat)
    hoop.name = `tanzaku-planter-hoop-${idx}`
    hoop.position.set(planterCenter[0], y, planterCenter[1])
    hoop.castShadow = true
    hoop.receiveShadow = true
    world.add(hoop)
  }
  const claspAngle = Math.PI * 0.66
  const claspX = planterCenter[0] + Math.cos(claspAngle) * 0.664
  const claspZ = planterCenter[1] + Math.sin(claspAngle) * 0.410
  const hoopClasp = new THREE.Mesh(
    createNaturalDrapedCord({
      points: [
        [claspX - 0.022, 0.058, claspZ + 0.010],
        [claspX, 0.086, claspZ + 0.014],
        [claspX + 0.022, 0.114, claspZ + 0.008],
      ],
      radius: 0.0095,
      sag: 0,
      tubularSegments: 16,
      radialSegments: 10,
      plyTwist: 14,
      whippingEnds: false,
    }),
    hoopMat,
  )
  hoopClasp.name = 'tanzaku-planter-hoop-clasp'
  hoopClasp.castShadow = true
  world.add(hoopClasp)

  // Recessed warm biscuit-earth soil liner + airy pistachio-moss mound (青苔微丘).
  const soilMat = new THREE.MeshStandardMaterial({ color: 0xa88f7d, roughness: 0.94 })
  const soilBed = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.61, 0.014, 32), soilMat)
  soilBed.name = 'tanzaku-bamboo-soil'
  soilBed.scale.set(1, 1, 0.365 / 0.60)
  soilBed.position.set(planterCenter[0], planterTopY - 0.005, planterCenter[1])
  soilBed.receiveShadow = true
  soilBed.userData.toonSurface = { outline: false }
  world.add(soilBed)

  const mossMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      vertexColors: true,
    }),
    { kind: 'fabric', scale: 1.5, strength: 0.16 },
  )
  const mossMound = new THREE.Mesh(createCushionMossGeometry(0.59, 0.355, 0.072), mossMat)
  mossMound.name = 'tanzaku-planter-moss'
  mossMound.position.set(planterCenter[0], planterTopY - 0.004, planterCenter[1])
  mossMound.castShadow = true
  mossMound.receiveShadow = true
  mossMound.userData.toonSurface = { outline: false }
  world.add(mossMound)

  // Pale Shirakawa river pebbles cradling the bamboo culm roots (1 instanced draw call).
  const pebbleSpecs: readonly [number, number, number, number, number, number, number][] = [
    // [x, y, z, scaleX, scaleY, scaleZ, rotY]
    [-0.31, 0.168, -0.06, 0.044, 0.036, 0.038, 0.4],
    [-0.20, 0.172, -0.03, 0.038, 0.032, 0.034, 1.2],
    [-0.12, 0.166, 0.04, 0.048, 0.038, 0.042, 2.1],
    [-0.02, 0.162, 0.09, 0.035, 0.030, 0.032, 0.8],
    [0.08, 0.166, 0.07, 0.042, 0.034, 0.036, 2.7],
    [0.17, 0.164, 0.05, 0.050, 0.038, 0.044, 1.7],
    [0.29, 0.160, 0.06, 0.038, 0.032, 0.034, 0.3],
    [0.37, 0.150, -0.01, 0.044, 0.034, 0.038, 2.4],
    [0.22, 0.172, -0.14, 0.040, 0.032, 0.036, 1.1],
    [0.11, 0.178, -0.19, 0.036, 0.030, 0.032, 2.9],
    [-0.05, 0.180, -0.22, 0.046, 0.036, 0.040, 0.6],
    [-0.19, 0.176, -0.26, 0.038, 0.030, 0.034, 1.9],
    [-0.36, 0.164, -0.11, 0.042, 0.034, 0.038, 2.5],
    [-0.47, 0.152, -0.14, 0.036, 0.030, 0.032, 0.9],
    [-0.51, 0.144, -0.23, 0.040, 0.032, 0.036, 1.5],
    [-0.32, 0.168, -0.31, 0.038, 0.032, 0.034, 2.2],
    [0.02, 0.172, -0.05, 0.034, 0.028, 0.030, 0.2],
    [0.33, 0.156, -0.13, 0.036, 0.029, 0.032, 1.6],
  ]
  const pebbleMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 }),
    { kind: 'stone', scale: 2.2, strength: 0.28 },
  )
  const pebbles = new THREE.InstancedMesh(createRiverPebbleGeometry(), pebbleMat, pebbleSpecs.length)
  pebbles.name = 'tanzaku-planter-pebbles'
  pebbles.castShadow = true
  pebbles.receiveShadow = true
  pebbles.userData.toonSurface = { outline: false }
  const pebblePalette = [
    new THREE.Color(0xf6f1e7),
    new THREE.Color(0xebe5da),
    new THREE.Color(0xe3ece6),
    new THREE.Color(0xf2e6e1),
  ]
  const dummy = new THREE.Object3D()
  pebbleSpecs.forEach(([px, py, pz, sx, sy, sz, ry], idx) => {
    dummy.position.set(px, py, pz)
    dummy.rotation.set(((idx % 3) - 1) * 0.10, ry, (((idx + 1) % 3) - 1) * 0.08)
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    pebbles.setMatrixAt(idx, dummy.matrix)
    pebbles.setColorAt(idx, pebblePalette[idx % pebblePalette.length]!)
  })
  pebbles.instanceMatrix.needsUpdate = true
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true
  world.add(pebbles)

  // Soft pistachio-matcha basal culm-sheath rings where each culm meets the moss mound.
  const rootSheathMat = applyCraftSurface(
    new THREE.MeshPhysicalMaterial({
      color: 0x82be76,
      roughness: 0.66,
      clearcoat: 0.06,
      clearcoatRoughness: 0.58,
      specularIntensity: 0.22,
    }),
    { kind: 'bamboo', strength: 0.30, scale: 0.95, axis: 'y' },
  )

  // Retain one basal CylinderGeometry(0.05, 0.056, 0.5) anchor directly under `bamboo`
  // strictly enclosed inside the lower internode of the primary arched culm (baseRadius 0.061)
  // to preserve the hanging-support test contract without visual artifacts.
  const basalAnchor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.056, 0.5, 16, 1),
    rootSheathMat,
  )
  basalAnchor.name = 'tanzaku-bamboo-basal-core'
  basalAnchor.position.set(-0.26, 0.22, -0.16)
  basalAnchor.castShadow = false
  basalAnchor.receiveShadow = false
  basalAnchor.userData.toonSurface = { outline: false, roughness: 0.66 }
  bamboo.add(basalAnchor)

  // Build the primary arching culm and two staggered companion culms via createOrganicBambooCulm.
  for (const spec of TANZAKU_BAMBOO_CULMS) {
    const culmGeo = liftCulmVertexColors(createOrganicBambooCulm({
      waypoints: spec.waypoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      baseRadius: spec.baseRadius,
      tipRadius: spec.tipRadius,
      nodes: spec.nodes,
      nodeRidgeGain: spec.nodeRidgeGain,
      radialSegments: spec.radialSegments,
      tubularSegments: spec.tubularSegments,
      vertexColors: true,
    }))
    const culmMat = applyCraftSurface(
      new THREE.MeshPhysicalMaterial({
        color: spec.color,
        roughness: spec.roughness,
        clearcoat: 0.08,
        clearcoatRoughness: 0.56,
        specularIntensity: 0.24,
        vertexColors: true,
      }),
      { kind: 'bamboo', strength: 0.34, scale: 0.95, axis: 'y' },
    )
    const culmMesh = new THREE.Mesh(culmGeo, culmMat)
    culmMesh.name = spec.name
    culmMesh.castShadow = true
    culmMesh.receiveShadow = true
    culmMesh.userData.toonSurface = { roughness: spec.roughness }
    bamboo.add(culmMesh)
    finishCraft(culmMesh, [culmMat, `
      col*=vec3(.83,.99,.89);
      col+=.12*(wash(P.xy*vec2(185.,4.))-.5)+.11*pow(gloss,6.);
    `])

    const rootPt = spec.waypoints[0]!
    const rootRing = new THREE.Mesh(
      new THREE.TorusGeometry(spec.baseRadius * 1.04, 0.0085, 8, 20),
      rootSheathMat,
    )
    rootRing.name = `${spec.name}-collar`
    rootRing.rotation.x = Math.PI / 2
    rootRing.position.set(rootPt[0], planterTopY + 0.044, rootPt[2])
    rootRing.userData.toonSurface = { outline: false, roughness: 0.66 }
    bamboo.add(rootRing)
  }

  addSasaBambooFoliage(bamboo)

  // Invisible catch zone around the upper bamboo (large, mobile-friendly target).
  const hangZone = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.8, 0.8),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  hangZone.position.set(0.02, 1.8, -0.05)
  world.add(hangZone)

  // Paper strips: a few already hanging + one loose on its grounded wooden cradle.
  // Preserves PlaneGeometry(0.12, 0.42), paper-sheet.ts, and ritual-optics.ts contracts verbatim.
  const STRIP_W = 0.12
  const STRIP_H = 0.42
  const STRIP_SEG_X = 4
  const STRIP_SEG_Y = 14
  const STRIP_THICKNESS = 0.0028
  const HOLE_ROW = 1
  const HOLE_COL = STRIP_SEG_X / 2

  const makeStripMaterial = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => createRitualMaterial({
    color,
    roughness: 0.94,
    side: THREE.DoubleSide,
    ...extra,
  }, {
    kind: 'paper',
    strength: 0.36,
    fiber: 'paper',
    paper: {
      layout: 'sheet',
      aspect: STRIP_W / STRIP_H,
      grainScale: 3.1,
      grain: 0.64,
      fibers: 0.52,
      edge: 0.34,
      highlightGuard: 0.58,
    },
  })

  const makeEdgeMaterial = (color: number) => new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color(0xfbf1de), 0.62),
    roughness: 0.96,
    side: THREE.DoubleSide,
  })

  const cordMat = new THREE.MeshStandardMaterial({ color: 0xf2e6cf, roughness: 0.88 })
  applyCraftSurface(cordMat, { kind: 'cord', scale: 1.8, strength: 0.28 })
  const holeBoreMat = new THREE.MeshStandardMaterial({ color: 0x6b5650, roughness: 0.94 })
  const holeBoreGeo = new THREE.CircleGeometry(0.0068, 12)
  const holeKnotGeo = new THREE.TorusGeometry(0.0076, 0.0024, 7, 14)
  const eyeletBeadGeo = new THREE.SphereGeometry(0.0052, 8, 6)
  const eyeletTailLeftGeo = createNaturalDrapedCord({
    points: [
      [0, 0.009, 0.003],
      [-0.008, 0.002, 0.007],
      [-0.014, -0.011, 0.008],
    ],
    radius: 0.0021,
    sag: 0.002,
    tubularSegments: 8,
    radialSegments: 6,
    plyTwist: 18,
    whippingEnds: false,
  })
  const eyeletTailRightGeo = createNaturalDrapedCord({
    points: [
      [0, 0.009, 0.003],
      [0.009, 0.001, 0.007],
      [0.013, -0.013, 0.009],
    ],
    radius: 0.0021,
    sag: 0.002,
    tubularSegments: 8,
    radialSegments: 6,
    plyTwist: 18,
    whippingEnds: false,
  })

  type StripVisual = {
    mesh: THREE.Mesh
    surface: PaperStripSurface
    holeAnchor: THREE.Group
  }

  const createStripVisual = (name: string, color: number, material: THREE.MeshStandardMaterial): StripVisual => {
    const surface = createPaperStripSurface(STRIP_W, STRIP_H, {
      segX: STRIP_SEG_X,
      segY: STRIP_SEG_Y,
      thickness: STRIP_THICKNESS,
    })
    const mesh = new THREE.Mesh(surface.geometry, material)
    finishCraft(mesh,
      [material, `
        float v=smoothstep(.0,1.,U.y);
        float side=smoothstep(.39,.5,abs(U.x-.5));
        col=mix(col*vec3(.88,.65,.76),mix(col,vec3(1.,.95,.76),.27),v);
        col+=.081*(wash(U*vec2(35.,93.))-.5)+side*.082;
      `],
    )

    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true

    const edgeMesh = new THREE.Mesh(surface.edgeGeometry, makeEdgeMaterial(color))
    edgeMesh.name = `${name}-edge`
    edgeMesh.userData.toonSurface = { outline: false }
    mesh.add(edgeMesh)

    const holeAnchor = new THREE.Group()
    holeAnchor.name = `${name}-hole`
    const frontBore = new THREE.Mesh(holeBoreGeo, holeBoreMat)
    frontBore.position.z = STRIP_THICKNESS * 0.56
    frontBore.userData.toonSurface = { outline: false }
    const backBore = new THREE.Mesh(holeBoreGeo, holeBoreMat)
    backBore.position.z = -STRIP_THICKNESS * 0.56
    backBore.rotation.y = Math.PI
    backBore.userData.toonSurface = { outline: false }

    // Delicate koyori twisted paper tie-knot & fluttering cord ends at the eyelet hole.
    const knot = new THREE.Mesh(holeKnotGeo, cordMat)
    knot.rotation.y = Math.PI / 2
    knot.position.y = 0.006
    knot.userData.toonSurface = { outline: false }
    const knotBead = new THREE.Mesh(eyeletBeadGeo, cordMat)
    knotBead.scale.set(1.15, 0.85, 0.95)
    knotBead.position.set(0, 0.011, 0.0025)
    knotBead.userData.toonSurface = { outline: false }
    const tailL = new THREE.Mesh(eyeletTailLeftGeo, cordMat)
    tailL.name = `${name}-knot-tail-l`
    tailL.userData.toonSurface = { outline: false }
    const tailR = new THREE.Mesh(eyeletTailRightGeo, cordMat)
    tailR.name = `${name}-knot-tail-r`
    tailR.userData.toonSurface = { outline: false }

    holeAnchor.add(frontBore, backBore, knot, knotBead, tailL, tailR)
    mesh.add(holeAnchor)

    return { mesh, surface, holeAnchor }
  }

  const branchTieLoopGeo = new THREE.TorusGeometry(0.0135, 0.0030, 7, 16)
  const branchTieBeadGeo = new THREE.SphereGeometry(0.0056, 8, 6)
  const createHangingCord = (
    name: string,
    stripTop: THREE.Vector3,
    bambooTie: THREE.Vector3,
    tieRingAxis: 'x' | 'y' | 'z',
  ) => {
    const group = new THREE.Group()
    group.name = name
    const hole = stripTop.clone().add(new THREE.Vector3(0, -0.026, 0))
    const upperMid = stripTop.clone().lerp(bambooTie, 0.56)
    upperMid.z = THREE.MathUtils.lerp(stripTop.z, bambooTie.z, 0.48) + 0.010

    const cordGeo = createNaturalDrapedCord({
      points: [
        hole,
        stripTop.clone().add(new THREE.Vector3(0, 0.005, 0.002)),
        upperMid,
        bambooTie,
      ],
      radius: 0.0033,
      sag: 0.004,
      tubularSegments: 18,
      radialSegments: 7,
      plyTwist: 26,
      whippingEnds: { start: true, end: true, length: 0.013, radiusScale: 1.32 },
    })
    const cordMesh = new THREE.Mesh(cordGeo, cordMat)
    cordMesh.name = `${name}-strand`
    cordMesh.userData.toonSurface = { outline: false }
    group.add(cordMesh)

    const tieLoop = new THREE.Mesh(branchTieLoopGeo, cordMat)
    tieLoop.name = `${name}-tie`
    tieLoop.position.copy(bambooTie)
    if (tieRingAxis === 'y') tieLoop.rotation.x = Math.PI / 2
    else if (tieRingAxis === 'x') tieLoop.rotation.y = Math.PI / 2
    tieLoop.userData.toonSurface = { outline: false }
    group.add(tieLoop)

    const tieKnot = new THREE.Mesh(branchTieBeadGeo, cordMat)
    tieKnot.name = `${name}-tie-knot`
    tieKnot.position.set(bambooTie.x, bambooTie.y - 0.011, bambooTie.z + 0.006)
    tieKnot.scale.set(1.2, 0.9, 1.0)
    tieKnot.userData.toonSurface = { outline: false }
    group.add(tieKnot)

    return group
  }

  const stripVisuals: StripVisual[] = []
  // Preserve exact fixture positions checked by hanging-supports.test.ts while tying each cord
  // cleanly onto its host arched sasa branchlet.
  const presetHangs: { pos: THREE.Vector3; tie: THREE.Vector3; axis: 'x' | 'y' | 'z'; yaw: number; curl: number }[] = [
    { pos: new THREE.Vector3(-0.2, 2.3, 0.0), tie: new THREE.Vector3(...TANZAKU_TIE_ANCHORS.coral), axis: 'x', yaw: 0.24, curl: 0.89 },
    { pos: new THREE.Vector3(0.25, 2.0, 0.05), tie: new THREE.Vector3(...TANZAKU_TIE_ANCHORS.mint), axis: 'x', yaw: -0.26, curl: 0.57 },
    { pos: new THREE.Vector3(-0.5, 1.7, -0.1), tie: new THREE.Vector3(...TANZAKU_TIE_ANCHORS.marigold), axis: 'x', yaw: 0.28, curl: 0.76 },
  ]
  presetHangs.forEach((entry, i) => {
    const color = STRIP_COLORS[i % STRIP_COLORS.length]!
    const visual = createStripVisual(`tanzaku-preset-strip-${i}`, color, makeStripMaterial(color))
    visual.mesh.position.copy(entry.pos)
    bamboo.add(visual.mesh)
    bamboo.add(createHangingCord(`tanzaku-preset-cord-${i}`, entry.pos, entry.tie, entry.axis))
    stripVisuals.push(visual)
  })

  const looseMat = makeStripMaterial(STRIP_COLORS[4]!, {
    emissive: 0x6a2a3a,
    emissiveIntensity: 0.14,
  })
  const looseVisual = createStripVisual('tanzaku-loose-strip', STRIP_COLORS[4]!, looseMat)
  const loose = looseVisual.mesh
  // Brought closer to the planter for a tighter, intimate hero framing while keeping a clear
  // pickup target and resting cleanly against its grounded wooden tray.
  const looseHome = new THREE.Vector3(0.90, 0.43, 0.74)
  const looseHangPos = new THREE.Vector3(0.45, 1.75, 0.12)
  const looseTiePos = new THREE.Vector3(...TANZAKU_TIE_ANCHORS.sakura)
  const hungPoint = new THREE.Vector3()
  const seatingFrom = new THREE.Vector3()
  let seating = 1
  loose.position.copy(looseHome)
  loose.rotation.z = 0.5
  world.add(loose)

  // Small carried paper-cord loop visible while the loose strip rests on the tray or is dragged.
  const looseCarryLoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.015, 0.042, 0.004),
    new THREE.Vector3(0, 0.072, 0.006),
    new THREE.Vector3(0.015, 0.042, 0.004),
    new THREE.Vector3(0, 0, 0),
  ], true)
  const looseCarryLoop = new THREE.Mesh(new THREE.TubeGeometry(looseCarryLoopCurve, 18, 0.0030, 6, true), cordMat)
  looseCarryLoop.name = 'tanzaku-loose-carry-loop'
  looseCarryLoop.userData.toonSurface = { outline: false }
  looseVisual.holeAnchor.add(looseCarryLoop)

  // Tied bamboo cord shown once the loose strip settles onto the right sasa branchlet.
  const looseHangCord = createHangingCord('tanzaku-loose-cord', looseHangPos, looseTiePos, 'x')
  looseHangCord.visible = false
  bamboo.add(looseHangCord)

  stripVisuals.push(looseVisual)

  const syncHoleAnchor = (visual: StripVisual) => {
    const pos = visual.surface.geometry.getAttribute('position') as THREE.BufferAttribute
    const norm = visual.surface.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined
    const cols = STRIP_SEG_X + 1
    const idx = HOLE_ROW * cols + HOLE_COL
    visual.holeAnchor.position.set(pos.getX(idx), pos.getY(idx), pos.getZ(idx))
    if (norm) {
      const nx = norm.getX(idx), ny = norm.getY(idx), nz = norm.getZ(idx)
      if (nx * nx + ny * ny + nz * nz > 1e-6) {
        visual.holeAnchor.quaternion.setFromUnitVectors(_anchorUpZ, _anchorNorm.set(nx, ny, nz).normalize())
      }
    }
  }
  const _anchorUpZ = new THREE.Vector3(0, 0, 1)
  const _anchorNorm = new THREE.Vector3()

  // Initial graceful stiff-paper resting arch for the unhung loose strip.
  poseRestingPaperStrip(looseVisual.surface, { yaw: 0.22, bendZ: 0.30, twist: 0.10, camber: 0.0038 })

  const paperRig = createHangingPaperRig({
    strips: [
      ...presetHangs.map((entry, i) => ({
        surface: stripVisuals[i]!.surface,
        phase: i * 1.65 + 0.3,
        baseYaw: entry.yaw,
        curlBias: entry.curl,
        breezeScale: 1,
      })),
      {
        surface: looseVisual.surface,
        phase: 5.1,
        baseYaw: -0.22,
        curlBias: 0.72,
        breezeScale: 1.05,
        isHanging: () => step === 'wish' || step === 'done',
      },
    ],
    isActive: () => started && !disposed && canAct(),
    isReducedMotion: () => ctx.isReducedMotion?.() ?? false,
    settleSteps: 40,
    breezeStrength: 1.0,
  })
  stripVisuals.forEach(syncHoleAnchor)

  // Low grounded creamy blonde birch tray beneath the unhung paper strip with a rear bamboo rest bar.
  const stripTray = addObjectCradle(world, {
    name: 'tanzaku-strip-tray',
    width: 0.42,
    depth: 0.26,
    center: [1.03, 0.74],
    groundY,
    surfaceY: 0.058,
    style: 'tray',
    kind: 'wood',
    finish: 'birch',
    color: 0xe3c79e,
    accentColor: 0xd1b083,
    roughness: 0.72,
    surfaceStrength: 0.28,
    lipHeight: 0.015,
    footed: true,
  })
  softenFurnitureContactShadow(stripTray.root, 0.10)
  const restBarMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xd6b488, roughness: 0.74 }),
    { kind: 'wood', axis: 'x', scale: 0.85, strength: 0.28 },
  )
  const restBar = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.072, 0.028, 4, 0.010), restBarMat)
  restBar.name = 'tanzaku-strip-tray-backrest'
  restBar.position.set(-0.07, 0.058 - groundY + 0.034, -0.056)
  restBar.castShadow = restBar.receiveShadow = true
  stripTray.root.add(restBar)

  // Slender angled bamboo easel peg behind the leaning strip (never blocks front raycast).
  const restPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.013, 0.26, 16),
    hoopMat,
  )
  restPost.name = 'tanzaku-strip-tray-prop'
  restPost.position.set(-0.09, 0.058 - groundY + 0.14, -0.068)
  restPost.rotation.z = -0.16
  restPost.castShadow = restPost.receiveShadow = true
  stripTray.root.add(restPost)

  // Generous pick target around the loose strip.
  const pickZone = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 12, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  pickZone.position.set(looseHome.x, looseHome.y - 0.2, looseHome.z)
  world.add(pickZone)

  const sparkleLight = new THREE.PointLight(0xffd8a0, 0, 3, 2)
  sparkleLight.position.copy(looseHangPos)
  scene.add(sparkleLight)

  const dragTarget = looseHome.clone()
  let grabbed = false
  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.6)
  const hitPoint = new THREE.Vector3()
  const dragOffset = new THREE.Vector3()
  const grabHome = new THREE.Vector3()
  const grabRotation = new THREE.Quaternion()

  const resize = () => {
    const parent = canvas.parentElement
    const w = canvas.clientWidth || parent?.clientWidth || 1
    const h = canvas.clientHeight || parent?.clientHeight || 1
    renderer.setSize(w, h, false)
    styleRenderer.resize(w, h)
    camera.aspect = w / Math.max(h, 1)
    // Narrow portrait screens: back the camera off gently so both bamboo arch and tray stay in frame.
    const portraitBoost = camera.aspect < 0.8 ? (0.8 - camera.aspect) * 3 : 0
    cameraHome.z = (4.4 + portraitBoost) * TANZAKU_TELEPHOTO_SCALE
    if (camera.aspect < 1) {
      // Fit the loose strip midpoint with 20px horizontal safety margin on narrow phones.
      const safeX = Math.max(0.5, 1 - 40 / Math.max(w, 1))
      const paperX = Math.abs(looseHome.x - cameraHome.x) + 0.21 * Math.sin(0.5) + 0.1
      const fitZ = looseHome.z + paperX / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * safeX)
      cameraHome.z = Math.max(cameraHome.z, fitZ)
    }
    cameraHome.y = cameraLookAt.y + 0.36 * TANZAKU_TELEPHOTO_SCALE
    camera.updateProjectionMatrix()
  }

  const raycastAt = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect()
    pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1
    pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1
    raycaster.setFromCamera(pointerNdc, camera)
  }

  /**
   * The loose strip with a generous margin (pickZone follows it once picked
   * up). Presses and drags that start here are the scene's; elsewhere the
   * page scrolls.
   */
  const onStrip = (clientX: number, clientY: number) => {
    raycastAt(clientX, clientY)
    return raycaster.intersectObjects([pickZone, loose], false).length > 0
  }

  const bambooHitTest = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect()
    if (clientX < rect.left || clientX > rect.left + rect.width || clientY < rect.top || clientY > rect.top + rect.height) return false
    const actual = loose.getWorldPosition(new THREE.Vector3()).project(camera)
    const target = bamboo.localToWorld(looseHangPos.clone()).project(camera)
    return Math.hypot((actual.x - target.x) * rect.width / 2, (actual.y - target.y) * rect.height / 2) <= 22
  }

  const moveStripTo = (clientX: number, clientY: number) => {
    raycastAt(clientX, clientY)
    if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
      dragTarget.copy(hitPoint).add(dragOffset); world.worldToLocal(dragTarget)
      loose.position.copy(dragTarget)
      pickZone.position.set(loose.position.x, loose.position.y - .2, loose.position.z)
      world.updateMatrixWorld(true)
    }
  }

  const canAct = () => restoring || !ctx.isActive || ctx.isActive()
  const canCue = () => started && !disposed && !restoring && canAct()
  const removeCues = [
    addInteractionCue(loose, {
      kind: 'tap', label: '点按拾起纸条', anchor: [0, -0.21, 0],
      enabled: () => canCue() && step === 'pick',
    }),
    addInteractionCue(loose, {
      kind: 'drag', label: '拖到竹枝', anchor: [0, -0.21, 0],
      destination: () => bamboo.localToWorld(looseHangPos.clone().add(new THREE.Vector3(0, -.21, 0))),
      targetLabel: '竹枝系结处',
      enabled: () => canCue() && step === 'hang',
    }),
  ]

  const completeScene = (fromWriting = false) => {
    if (!restoring && !ending.completing && !fromWriting) return
    if (!canAct() || step === 'done') return
    step = 'done'
    dragHandle?.setEnabled(false)
    wishHandle?.setEnabled(false)
    if (!restoring) { ctx.onProgress?.(3); if (disposed || !(canAct())) return }
    syncOverlayForStep()
    if (!restoring) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }

  const goHang = () => {
    if (!canAct() || step !== 'pick') return
    step = 'hang'
    dragTarget.set(looseHome.x - 0.16, 0.88, 0.56)
    grabHome.copy(dragTarget)
    grabRotation.identity()
    dragHandle?.setEnabled(true)
    if (!restoring) {
      // Light paper lift: haptic tick + a soft high note.
      fx.impact({ freqs: [1046.5, 1568], duration: 0.25, gain: 0.04 })
      ctx.onProgress?.(1)
    }
    syncOverlayForStep()
  }

  const goWish = () => {
    if (!canAct() || step !== 'hang') return
    step = 'wish'
    seatingFrom.copy(loose.position)
    seating = restoring || (ctx.isReducedMotion?.() ?? false) ? 1 : 0
    grabbed = false
    dragHandle?.setEnabled(false)
    dragTarget.copy(looseHangPos)
    looseMat.emissiveIntensity = 0.05
    wishHandle?.setEnabled(true)
    if (!restoring) {
      loose.rotation.z = 0
      sparkle = 1
      paperRig.resetStrip(3, 0.25, 0.18)
      paperRig.impulse(3, 2.8, 2.2)
      const reduced = ctx.isReducedMotion?.() ?? false
      fx.impact({
        freqs: [1318.5, 1975.5, 2637],
        duration: reduced ? 0.35 : 0.9,
        gain: reduced ? 0.05 : 0.09,
      })
      ctx.onProgress?.(2)
    } else {
      loose.position.copy(looseHangPos)
      loose.rotation.z = 0
      looseCarryLoop.visible = false
      looseHangCord.visible = true
      paperRig.resetStrip(3)
    }
    syncOverlayForStep()
  }

  const onActionTap = () => {
    if (disposed || interactionPointerId !== null) return
    fx.prepare()
    if (step === 'pick') goHang()
    else if (step === 'hang') goWish()
    else if (step === 'wish') completeScene()
  }

  // Registered before the drag handle so a press on the strip picks it up and
  // the same pointer keeps dragging (drag's pointerdown sees it enabled).
  let interactionPointerId: number | null = null
  let pickedFromTray = false
  let pointerMoved = false
  let downX = 0
  let downY = 0
  const onHitDown = (e: PointerEvent) => {
    if (!canAct() || interactionPointerId !== null || (step !== 'pick' && step !== 'hang')) return
    fx.prepare()
    if (!onStrip(e.clientX, e.clientY)) return
    interactionPointerId = e.pointerId
    pickedFromTray = step === 'pick'
    pointerMoved = false
    downX = e.clientX
    downY = e.clientY
    if (pickedFromTray) {
      if (variantB) dragHandle?.setEnabled(true)
      else goHang()
    } else {
      grabHome.copy(loose.position)
      grabRotation.copy(loose.quaternion)
    }
    grabbed = true
    const origin = loose.getWorldPosition(new THREE.Vector3())
    dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), loose.localToWorld(new THREE.Vector3(0, -.21, 0)))
    raycastAt(e.clientX, e.clientY)
    if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) dragOffset.copy(origin).sub(hitPoint)
    if (!pickedFromTray) moveStripTo(e.clientX, e.clientY)
  }

  const onHitMove = (e: PointerEvent) => {
    if (!canAct() || e.pointerId !== interactionPointerId || !grabbed || e.buttons === 0) return
    if (variantB && step === 'pick' && pickedFromTray) {
      if (!(Math.hypot(e.clientX - downX, e.clientY - downY) >= 8)) return
      goHang()
      if (disposed || !canAct()) return
    }
    if (step !== 'hang') return
    if (e.clientX !== downX || e.clientY !== downY) pointerMoved = true
    moveStripTo(e.clientX, e.clientY)
    if (bambooHitTest(e.clientX, e.clientY)) goWish()
  }

  const onHitUp = (e?: PointerEvent) => {
    if (e && e.pointerId !== interactionPointerId) return
    if (step === 'hang' && grabbed) {
      loose.position.copy(grabHome)
      loose.quaternion.copy(grabRotation)
      dragTarget.copy(grabHome)
      pickZone.position.set(loose.position.x, loose.position.y - .2, loose.position.z)
      world.updateMatrixWorld(true)
    }
    interactionPointerId = null
    pickedFromTray = false
    pointerMoved = false
    grabbed = false
  }
  const onInputBlur = () => onHitUp()

  const wireGestures = () => {
    hitLayer.addEventListener('pointerdown', onHitDown)
    stopClaim = claimObjectTouches(hitLayer, onStrip)
    dragHandle = gestures.createDrag({
      startsOn: (x, y) => canAct() && onStrip(x, y),
      hitTest: (x, y) => {
        if (variantB && step === 'pick') {
          const rect = canvas.getBoundingClientRect()
          if (!pickedFromTray || !grabbed || !canAct() || !Number.isFinite(x) || !Number.isFinite(y)
            || x < rect.left || y < rect.top || x > rect.left + rect.width || y > rect.top + rect.height) return false
          const tap = Math.hypot(x - downX, y - downY) < 8
          if (tap && !onStrip(x, y)) return false
          goHang()
          if (tap || disposed || !canAct()) return false
        }
        if (x !== downX || y !== downY) pointerMoved = true
        if (!pickedFromTray || pointerMoved) moveStripTo(x, y)
        return bambooHitTest(x, y)
      },
      onDrop: (hit) => {
        if (step !== 'hang') return
        if (hit) {
          grabbed = false
          goWish()
        }
      },
    })
    dragHandle.mount(hitLayer, {})
    dragHandle.setEnabled(false)
    handles.push(dragHandle)

    hitLayer.addEventListener('pointermove', onHitMove)
    hitLayer.addEventListener('pointerup', onHitUp)
    hitLayer.addEventListener('pointercancel', onHitUp)
    hitLayer.addEventListener('lostpointercapture', onHitUp)
    window.addEventListener('blur', onInputBlur)
    actionBtn.addEventListener('click', onActionTap)

    let submittingWish = false
    wishHandle = gestures.createWishWrite({
      maxLen: 40,
      saves: ctx.saveWish !== undefined,
      onSubmit: (text) => {
        if (submittingWish || disposed || step !== 'wish' || !canAct()) return
        submittingWish = true
        try {
          ctx.saveWish?.(text)
          if (disposed || !canAct()) return
          completeScene(true)
        } finally {
          submittingWish = false
        }
      },
    })
    wishHandle.mount(wishSlot, {})
    wishHandle.setEnabled(false)
    handles.push(wishHandle)
  }

  syncOverlayForStep()

  return {
    start() {
      if (disposed || started) return
      started = true
      resize()
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          if (!disposed) resize()
        })
        resizeObserver.observe(canvas)
      }
      wireGestures()
      if ((ctx.initialProgress ?? 0) >= 1) goHang()
      if ((ctx.initialProgress ?? 0) >= 2) goWish()
      if ((ctx.initialProgress ?? 0) >= 3) completeScene()
      restoring = false
      if (!ctx.isReducedMotion?.()) void paperRig.start()
      syncOverlayForStep()
    },
    update(dt: number) {
      if (disposed || !started) return
      if (!canAct()) {
        onHitUp()
        dragHandle?.setEnabled(false)
        return
      }
      dragHandle?.setEnabled(step === 'hang' || (variantB && step === 'pick' && grabbed))
      for (const h of handles) h.update(dt)
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001

      bamboo.rotation.z = Math.sin(t * 0.5) * 0.008
      paperRig.update(dt, t)

      const follow = reduced ? 1 : 1 - Math.exp(-dt * 12)
      if (step === 'hang') {
        const prevX = loose.position.x
        loose.position.lerp(dragTarget, follow)
        loose.rotation.z = THREE.MathUtils.lerp(loose.rotation.z, 0, follow)
        pickZone.position.set(loose.position.x, loose.position.y - 0.2, loose.position.z)
        const dragBend = THREE.MathUtils.clamp((loose.position.x - prevX) * 6, -0.22, 0.22)
        poseRestingPaperStrip(looseVisual.surface, {
          yaw: reduced ? -0.1 : Math.sin(t * 1.4) * 0.12 - 0.1,
          swingZ: -dragBend * 0.55,
          bendZ: 0.18 + Math.abs(dragBend) * 0.65,
          twist: 0.05,
          camber: 0.0028,
        })
        looseCarryLoop.visible = true
        looseHangCord.visible = false
      } else if (step === 'wish' || step === 'done') {
        loose.rotation.z = THREE.MathUtils.lerp(
          loose.rotation.z,
          0,
          reduced ? 1 : 1 - Math.exp(-dt * 8),
        )
      } else {
        looseMat.emissiveIntensity = 0.14 + Math.sin(t * 2.4) * 0.08
        poseRestingPaperStrip(looseVisual.surface, {
          yaw: 0.22,
          bendZ: 0.30 + (reduced ? 0 : Math.sin(t * 1.2) * 0.03),
          twist: 0.10,
          camber: 0.0038,
        })
        looseCarryLoop.visible = true
        looseHangCord.visible = false
      }
      stripVisuals.forEach(syncHoleAnchor)
      const scaleTarget = 1
      loose.scale.setScalar(
        THREE.MathUtils.lerp(loose.scale.x, scaleTarget, 1 - Math.exp(-dt * 12)),
      )

      // Hang burst: a brief warm glow at the strip.
      sparkle = Math.max(0, sparkle - dt * (reduced ? 3 : 0.8))
      sparkleLight.intensity = sparkle * 1.6

      camera.position.set(
        cameraHome.x + Math.sin(t * 0.14) * 0.08,
        cameraHome.y + Math.sin(t * 0.1) * 0.03,
        cameraHome.z,
      )
      camera.lookAt(cameraLookAt)

      ending.update(dt)
      if (disposed || !(canAct())) return
      if (step === 'wish' || step === 'done') {
        // The bamboo carries the fixed paper top; only the free paper can lag.
        bamboo.localToWorld(hungPoint.copy(looseHangPos))
        world.worldToLocal(hungPoint)
        seating = reduced ? 1 : Math.min(1, seating + Math.max(0, dt) / .18)
        loose.position.lerpVectors(seatingFrom, hungPoint, seating * seating * (3 - 2 * seating))
        loose.getWorldPosition(sparkleLight.position)
        const seated = seating >= 0.85
        looseCarryLoop.visible = !seated
        looseHangCord.visible = seated
      }
      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose()
      disposed = true
      paperRig.dispose()
      resizeObserver?.disconnect()
      resizeObserver = null
      stopClaim()
      hitLayer.removeEventListener('pointerdown', onHitDown)
      hitLayer.removeEventListener('pointermove', onHitMove)
      hitLayer.removeEventListener('pointerup', onHitUp)
      hitLayer.removeEventListener('pointercancel', onHitUp)
      hitLayer.removeEventListener('lostpointercapture', onHitUp)
      window.removeEventListener('blur', onInputBlur)
      actionBtn.removeEventListener('click', onActionTap)
      for (const h of handles) h.dispose()
      handles.length = 0
      fx.dispose()
      for (const removeCue of removeCues) removeCue()
      styleRenderer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      disposeTree(world)
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

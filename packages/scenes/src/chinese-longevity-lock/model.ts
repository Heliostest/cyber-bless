import * as THREE from 'three'
import {
  createClosedTubeWriter,
  createRapierSoftBodyHost,
  type RapierSoftBodySession,
  type RigidColliderHandle,
} from '@wbr/scene-runtime/rapier-soft-body'
import { capsuleBetween, closedOutline, creasedSolid, domeReliefSolid, mergeSolids, profiledSolid, roundedRect, roundedSlab, shellGeometry, steppedCaseWalls, tubeSolid, type ProfileRing } from './geometry'
import { SEAL_GLYPHS } from './seal-glyphs'
import { createLockToonFactory, createOutlineShell } from './toon'

// Product-original lock necklace and display furniture, not a museum replica.
// The curved plate outline, double-stepped ruyi border ridge, geometric ruyi-scroll
// bail tabs, raised Kai calligraphy "长命" metal relief (LXGW ZhenKai GB subset,
// SIL OFL 1.1, product art choice rather than a museum inscription replica),
// five-petal drops with silver dewdrop beads, silk whipping-knot collars, cord
// layout, strawberry bean-paste lacquer carrier board & rabbeted gift case,
// rose-blush velvet carrier & inner pad, butter-cookie low stand and milky
// oat-cream linen presentation mat are product art.
// Colours are art parameters, not material or craft claims.
export const LOCK_COLORS = {
  silver: { lit: 0xfffdf9, base: 0xf7f5f2, shade: 0xd8d4e0, horizon: 0xe6eff6, ground: 0xf4decb, niello: 0x96838c, line: 0x685a68, smallLine: 0x766876 },
  relief: { lit: 0x977e82, base: 0x705965, shade: 0x553843, horizon: 0x96838c },
  cord: { lit: 0xf47b6b, base: 0xe35d4f, shade: 0xc24942, line: 0x7a4242 },
  whipping: { lit: 0xec6d62, base: 0xd94e45, shade: 0xb23a36, line: 0x7a383a },
  velvet: { lit: 0xf7bac6, base: 0xe898a8, shade: 0xc97b8e, sheen: 0xffe6ee, line: 0x7d4c58 },
  wood: { lit: 0xf2938e, base: 0xd96e6c, shade: 0xba5a5e, line: 0x6e4a50 },
  stand: { lit: 0xefd0ab, base: 0xdfb98f, shade: 0xc49c76, line: 0x7d5d52 },
  mat: { lit: 0xfcf6eb, base: 0xf7efe2, shade: 0xe2d4c2, line: 0x9c8676 },
} as const

/** Compacted artisanal layout in world units; the courtyard floor is y = 0. */
export const LOCK_LAYOUT = {
  stand: { x: -0.88, z: .16, width: 1.54, depth: 1.92, top: .125 },
  case: { x: .80, z: 0, width: 1.68, depth: 2.06, wall: .066, base: .056, top: .465, cushion: .32 },
  /** The lift height that clears the rabbeted case walls before the board is lowered. */
  carry: .64,
  board: { width: 1.44, depth: 1.82, wood: .042, velvet: .030 },
} as const
const BOARD_TOP = LOCK_LAYOUT.board.wood + LOCK_LAYOUT.board.velvet
/** Plate centre on the board (actor space), and the plate's own heights. */
const PLATE_Z = .12
const PLATE_RINGS: ProfileRing[] = [
  { d: .012, y: 0 }, { d: .002, y: .008 }, { d: 0, y: .018 }, { d: 0, y: .038 },
  // Double-stepped ruyi cloud border beading ridge dropping into a crisp niello channel.
  { d: .006, y: .054 }, { d: .014, y: .068 }, { d: .022, y: .075 }, { d: .030, y: .073 },
  { d: .037, y: .067 }, { d: .045, y: .071 }, { d: .052, y: .068 },
  { d: .059, y: .058 }, { d: .065, y: .056 },
  // Luminous domed face rising inside the niello border channel.
  { s: .97, y: .060 }, { s: .92, y: .068 }, { s: .84, y: .079 }, { s: .72, y: .090 }, { s: .58, y: .100 },
  { s: .42, y: .108 }, { s: .26, y: .1125 }, { s: .12, y: .114 },
]
/** Right half of the plate outline from the top tab, mirrored; +y points to the cord. */
const PLATE_RIGHT: [number, number][] = [[0, .40], [.08, .39], [.13, .345], [.22, .315], [.36, .33], [.48, .37], [.585, .372], [.645, .31], [.635, .215], [.575, .13], [.555, .03], [.585, -.07], [.585, -.18], [.53, -.28], [.43, -.345], [.31, -.37], [.20, -.395], [.10, -.425]]
const PLATE_BOTTOM = -.44
// Raised 3D Kai calligraphy "长命" relief (LXGW ZhenKai GB subset, SIL OFL 1.1),
// extruded onto the curved lock dome as closed watertight 2-manifold solids.
const SEAL_LETTERS: readonly (readonly ['long' | 'ming', number])[] = [['long', -.265], ['ming', .265]]
const LETTER_Z = .042, LETTER_SIZE = .365, RELIEF_HEIGHT = .029, RELIEF_SINK = .014, STROKE = .02
const DROPS = [-.40, 0, .40], FLOWER = .105, NOTCH = .74, LINK = .014, LINK_GAP = .055
const CORD = .03, BAIL = .044

function plateOutline() {
  const cw = [...PLATE_RIGHT, [0, PLATE_BOTTOM] as [number, number], ...PLATE_RIGHT.slice(1).reverse().map(([x, y]) => [-x, y] as [number, number])]
  return closedOutline(cw.reverse(), 180)
}
/** Lowest outline point under x: where a drop's link leaves the plate. */
function bottomEdge(outline: THREE.Vector2[], x: number) {
  let y = Infinity
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]!, b = outline[(i + 1) % outline.length]!
    if ((a.x - x) * (b.x - x) > 0 || a.x === b.x) continue
    y = Math.min(y, a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x))
  }
  return y
}
/** Five rounded petals; one petal points away from the plate, a notch faces it. */
function flowerOutline() {
  const petal = (a: number) => Math.pow(.5 + .5 * Math.cos(5 * (a + Math.PI / 2)), .57)
  const points = Array.from({ length: 100 }, (_, i) => { const a = i / 100 * Math.PI * 2, r = FLOWER * (NOTCH + (1 - NOTCH) * petal(a)); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r) })
  return { points, petal }
}
const FLOWER_RINGS: ProfileRing[] = [
  { d: .006, y: 0 }, { d: 0, y: .007 }, { d: 0, y: .018 }, { d: .006, y: .029 }, { d: .014, y: .036 }, { d: .022, y: .040 },
  { s: .85, y: .045 }, { s: .68, y: .050 }, { s: .52, y: .054 }, { s: .38, y: .057 },
  // A small raised centre.
  { s: .26, y: .060 }, { s: .14, y: .063 },
]

let cachedReliefBuffers: Map<'long' | 'ming', { positions: Float32Array; normals: Float32Array }> | null = null

export interface LongevityLockModelOptions {
  isActive?: () => boolean
  isReducedMotion?: () => boolean
}

export function createLongevityLockModel(options: LongevityLockModelOptions = {}) {
  const root = new THREE.Group(); root.name = 'longevity-subject'
  const toon = createLockToonFactory(), C = LOCK_COLORS
  const materials = {
    silver: toon.create('longevity-silver-toon', 'silver', C.silver, {
      bend: 1.8, bands: [.64, .89], horizonGain: .34, side: .24, streak: .72, spot: .85,
      streakBand: [.855, .905, .59], horizon: C.silver.horizon, ground: C.silver.ground,
      niello: C.silver.niello, nielloGain: .22, channelBand: [.054, .064], brush: .94, sweep: true,
    }),
    small: toon.create('longevity-silver-small-toon', 'silver', C.silver, {
      bands: [.55, .85], horizonGain: .22, side: .22, spot: .82,
      streakBand: [.86, .91, .52], horizon: C.silver.horizon, ground: C.silver.ground,
      niello: C.silver.niello, nielloGain: .16,
    }),
    relief: toon.create('longevity-letter-toon', 'relief', C.relief, {
      bands: [.44, .88], horizonGain: .28, side: .48, streak: .40, spot: .72,
      streakBand: [.85, .90, .54], horizon: C.relief.horizon, ground: C.silver.ground,
      niello: C.silver.niello, nielloGain: .24,
    }),
    cord: toon.create('longevity-cord-toon', 'cord', C.cord, { twist: 48, bands: [.42, .82] }),
    whipping: toon.create('longevity-whipping-toon', 'cord', C.whipping, { twist: 96, bands: [.40, .82] }),
    velvet: toon.create('longevity-velvet-toon', 'velvet', C.velvet, { sheen: C.velvet.sheen, bands: [.40, .84] }),
    wood: toon.create('longevity-wood-toon', 'wood', C.wood, { bands: [.40, .85], lacquer: .32 }),
    stand: toon.create('longevity-stand-toon', 'wood', C.stand, { bands: [.40, .86], lacquer: .18 }),
    mat: toon.create('longevity-mat-toon', 'wood', C.mat, { bands: [.42, .86], weave: true }),
  }
  const mesh = (parent: THREE.Object3D, name: string, geometry: THREE.BufferGeometry, material: THREE.Material, line?: number, x = 0, y = 0, z = 0, lineWidth?: number) => {
    const m = new THREE.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m)
    if (line !== undefined) m.add(createOutlineShell(name + '-line', shellGeometry(geometry), line, lineWidth))
    return m
  }
  /** Small silver parts and thin strokes shade by their bands only (no self-shadow speckle). */
  const small = (m: THREE.Mesh) => { m.receiveShadow = false; return m }
  const L = LOCK_LAYOUT

  // Strawberry bean-paste vermilion-pink lacquer gift case with recessed base shadow groove,
  // stepped rabbeted lip (子母止口台阶), and plump domed soft rose-blush silk-velvet cushion.
  const box = new THREE.Group(); box.name = 'longevity-gift-case'; box.position.set(L.case.x, 0, L.case.z); root.add(box)
  const caseBaseGeo = profiledSolid(roundedRect(L.case.width, L.case.depth, .105, 10), [
    // Recessed plinth shadow undercut grounded flush at y = 0, flaring to outer case wall footprint.
    { d: .028, y: 0 }, { d: .026, y: .014 }, { d: .014, y: .022 },
    { d: 0, y: .026 }, { d: 0, y: L.case.base }, { s: .72, y: L.case.base }, { s: .35, y: L.case.base },
  ])
  mesh(box, 'longevity-case-base', caseBaseGeo, materials.wood, C.wood.line, 0, 0, 0, 1.68)
  const inner = [L.case.width - L.case.wall * 2, L.case.depth - L.case.wall * 2] as const
  const caseWallsGeo = steppedCaseWalls(L.case.width, L.case.depth, inner[0], inner[1], L.case.base, L.case.top, {
    outerCorner: .105, innerCorner: .050, rabbetDepth: .034, rabbetInset: .030, perCorner: 10, creaseDegrees: 52,
  })
  const caseWalls = mesh(box, 'longevity-case-walls', caseWallsGeo, materials.wood, C.wood.line, 0, 0, 0, 1.68)
  const cushionHeight = L.case.cushion - L.case.base
  const pad = mesh(box, 'longevity-case-inner-pad', profiledSolid(roundedRect(inner[0] - .004, inner[1] - .004, .048, 10), [
    { d: .004, y: 0 }, { d: 0, y: .005 }, { d: 0, y: cushionHeight - .046 },
    // Plump pillowed rose-blush velvet cushion shoulders rising cleanly to the flat landing crest at y = cushionHeight.
    { d: .006, y: cushionHeight - .026 }, { d: .016, y: cushionHeight - .012 },
    { d: .028, y: cushionHeight - .003 }, { s: .96, y: cushionHeight },
    { s: .66, y: cushionHeight }, { s: .34, y: cushionHeight },
  ]),
  materials.velvet, C.velvet.line, 0, L.case.base, 0, 1.46)

  // Compact milky oat-cream woven linen presentation mat bridging the waisted stand and gift case cleanly.
  const mat = mesh(root, 'longevity-presentation-mat', roundedSlab(3.46, 2.34, .026, .012, .125), materials.mat, C.mat.line, -.005, 0, .045, 1.46)

  // Sculpted waisted / footed low butter-cookie blonde wood stand (grounded at y = 0, flat top at y = L.stand.top).
  const standGeo = profiledSolid(roundedRect(L.stand.width, L.stand.depth, .105, 10), [
    { d: .012, y: 0 }, { d: 0, y: .008 }, { d: 0, y: .026 }, { d: .012, y: .034 },
    // Graceful inward cove waist (束腰) creating crisp architectural shadow lines.
    { d: .040, y: .046 }, { d: .042, y: .064 }, { d: .014, y: .082 },
    { d: .004, y: .094 }, { d: 0, y: .108 }, { d: .006, y: .119 }, { d: .016, y: L.stand.top },
    { s: .72, y: L.stand.top }, { s: .36, y: L.stand.top },
  ])
  const stand = mesh(root, 'longevity-preparation-stand', standGeo, materials.stand, C.stand.line, L.stand.x, 0, L.stand.z, 1.60)

  // The carrier: pose-placement moves only `actor`; small product motions live on `motion`.
  const actor = new THREE.Group(); actor.name = 'longevity-carrier'; root.add(actor)
  const motion = new THREE.Group(); motion.name = 'longevity-carrier-motion'; actor.add(motion)
  const board = mesh(motion, 'longevity-carrier-board', roundedSlab(L.board.width, L.board.depth, L.board.wood, .013, .088), materials.wood, C.wood.line, 0, 0, 0, 1.58)
  const velvet = mesh(motion, 'longevity-carrier-velvet', profiledSolid(roundedRect(L.board.width - .06, L.board.depth - .06, .048, 10),
    [{ d: .004, y: 0 }, { d: 0, y: .004 }, { d: 0, y: .012 }, { d: .006, y: .022 }, { d: .014, y: .028 }, { d: .024, y: L.board.velvet }, { s: .62, y: L.board.velvet }, { s: .34, y: L.board.velvet }]),
  materials.velvet, C.velvet.line, 0, L.board.wood, 0, 1.46)

  // The original insert carries the complete necklace as one prepared rigid object.
  const outline = plateOutline()
  const lock = mesh(motion, 'longevity-silver-lock', profiledSolid(outline, PLATE_RINGS), materials.silver, C.silver.line, 0, BOARD_TOP, PLATE_Z, 1.56)
  const faceRay = new THREE.Raycaster(), from = new THREE.Vector3(), to = new THREE.Vector3()
  /** Height of the plate's face under a point in carrier space. */
  const face = (x: number, z: number) => {
    root.updateMatrixWorld(true)
    motion.localToWorld(from.set(x, 2, z)); motion.localToWorld(to.set(x, 1, z))
    faceRay.set(from, to.sub(from).normalize())
    const hit = faceRay.intersectObject(lock, false)[0]
    if (!hit) throw Error('point lies off the lock face')
    return motion.worldToLocal(hit.point.clone()).y
  }
  if (!cachedReliefBuffers) {
    cachedReliefBuffers = new Map()
    for (const [name, cx] of SEAL_LETTERS) {
      const built = domeReliefSolid(SEAL_GLYPHS[name], cx, PLATE_Z + LETTER_Z, LETTER_SIZE, RELIEF_HEIGHT, RELIEF_SINK, face, { maxEdge: 0.055 })
      cachedReliefBuffers.set(name, {
        positions: new Float32Array((built.getAttribute('position') as THREE.BufferAttribute).array as Float32Array),
        normals: new Float32Array((built.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array),
      })
      built.dispose()
    }
  }
  for (const [name] of SEAL_LETTERS) {
    const cached = cachedReliefBuffers.get(name)!
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(cached.positions), 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(cached.normals), 3))
    geometry.computeBoundingBox(); geometry.computeBoundingSphere()
    small(mesh(motion, `longevity-letter-${name}`, geometry, materials.relief))
  }

  // Sculpted fluted bail barrel with double rolled end-collars + symmetrical geometric
  // ruyi-cloud scroll cheek tabs (product art geometric scrolls, no deity figures).
  const bailZ = PLATE_Z - .40 - .02
  const bailProfile = [
    [0, -.136], [.026, -.136], [.036, -.130], [.043, -.118], [BAIL, -.104], [.039, -.088],
    [.041, -.064], [.0385, -.026], [.0425, 0], [.0385, .026], [.041, .064],
    [.039, .088], [BAIL, .104], [.043, .118], [.036, .130], [.026, .136], [0, .136],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const bailBarrel = creasedSolid(new THREE.LatheGeometry(bailProfile, 24).rotateZ(Math.PI / 2), 48)
  bailBarrel.translate(0, BAIL, 0)
  // Pair of geometric ruyi-scroll cheek tabs bridging the bail ends onto the upper plate tab.
  const scrollOutline = closedOutline([
    [-.048, -.030], [.048, -.030], [.060, -.010], [.054, .016],
    [.036, .032], [.008, .028], [-.012, .036], [-.040, .028], [-.056, .006],
  ], 44)
  const scrollRings: ProfileRing[] = [
    { d: .005, y: 0 }, { d: 0, y: .007 }, { d: 0, y: .028 },
    { d: .006, y: .042 }, { d: .012, y: .050 }, { s: .62, y: .056 }, { s: .28, y: .059 },
  ]
  const bailParts: THREE.BufferGeometry[] = [bailBarrel]
  for (const side of [-1, 1] as const) {
    const tab = profiledSolid(scrollOutline, scrollRings)
    if (side < 0) tab.rotateY(Math.PI)
    tab.translate(side * .096, 0, .034)
    bailParts.push(tab)
  }
  const bail = small(mesh(motion, 'longevity-lock-bail', mergeSolids(bailParts), materials.small, C.silver.smallLine, 0, BOARD_TOP, bailZ, 1.36))

  // A closed cotton neck cord: threaded through the raised bail channel, visibly dropping
  // downward onto the velvet board on exit and settling in a relaxed organic drape (not a
  // rigid symmetrical hoop). Simulated with a lazy closed Rapier rope when active.
  const loopRest: THREE.Vector3[] = [
    // Inside the silver bail channel (lifted along the bail axis, then visibly dipping down to velvet).
    new THREE.Vector3(0, BOARD_TOP + .046, bailZ),
    new THREE.Vector3(.115, BOARD_TOP + .045, bailZ),
    new THREE.Vector3(.192, BOARD_TOP + .038, bailZ - .020),
    new THREE.Vector3(.295, BOARD_TOP + CORD, bailZ - .092),
    new THREE.Vector3(.425, BOARD_TOP + CORD, bailZ - .190),
    new THREE.Vector3(.49, BOARD_TOP + CORD, bailZ - .33),
    new THREE.Vector3(.445, BOARD_TOP + CORD, bailZ - .430),
    new THREE.Vector3(.335, BOARD_TOP + CORD, bailZ - .478),
    new THREE.Vector3(.198, BOARD_TOP + CORD, bailZ - .502),
    new THREE.Vector3(.058, BOARD_TOP + CORD, bailZ - .514),
    // Softly relaxed gravity crest (slight organic slack drape on the velvet).
    new THREE.Vector3(-.078, BOARD_TOP + CORD, bailZ - .510),
    new THREE.Vector3(-.225, BOARD_TOP + CORD, bailZ - .494),
    new THREE.Vector3(-.368, BOARD_TOP + CORD, bailZ - .454),
    new THREE.Vector3(-.452, BOARD_TOP + CORD, bailZ - .392),
    new THREE.Vector3(-.472, BOARD_TOP + CORD, bailZ - .305),
    new THREE.Vector3(-.415, BOARD_TOP + CORD, bailZ - .180),
    new THREE.Vector3(-.285, BOARD_TOP + CORD, bailZ - .086),
    new THREE.Vector3(-.190, BOARD_TOP + .038, bailZ - .020),
    new THREE.Vector3(-.115, BOARD_TOP + .045, bailZ),
  ]
  const cordCurve = new THREE.CatmullRomCurve3(loopRest, true, 'centripetal')
  const CORD_SEGMENTS = 240, CORD_RADIAL = 12
  const velvetHalfX = (L.board.width - .06) / 2 - .024 - CORD - .002
  const velvetHalfZ = (L.board.depth - .06) / 2 - .024 - CORD - .002
  const clampCordCenter = (p: THREE.Vector3) => {
    p.x = THREE.MathUtils.clamp(p.x, -velvetHalfX, velvetHalfX)
    p.z = THREE.MathUtils.clamp(p.z, -velvetHalfZ, bailZ + .012)
    if (p.y < BOARD_TOP + CORD) p.y = BOARD_TOP + CORD
  }
  const cord = small(mesh(motion, 'longevity-cotton-neck-cord', tubeSolid(new THREE.TubeGeometry(cordCurve, CORD_SEGMENTS, CORD, CORD_RADIAL, true)), materials.cord, C.cord.line, 0, 0, 0, 1.58))
  const cordOutline = cord.children.find((c) => c.name === 'longevity-cotton-neck-cord-line') as THREE.Mesh | undefined
  const cordWriter = createClosedTubeWriter(cord.geometry, CORD_SEGMENTS, CORD_RADIAL, CORD, cordOutline?.geometry, clampCordCenter)

  // Neat cinnabar-coral silk whipping-knot collars wrapping the braided cord just outside the bail mouths.
  const whipProfile = [
    [0, -.032], [.032, -.032], [.037, -.027], [.039, -.018], [.036, -.011],
    [.039, -.004], [.036, .004], [.039, .011], [.036, .018], [.038, .026], [.032, .032], [0, .032],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  for (const [idx, side] of ([-1, 1] as const).entries()) {
    const collarGeo = creasedSolid(new THREE.LatheGeometry(whipProfile, 22).rotateZ(Math.PI / 2), 48)
    const collar = small(mesh(motion, `longevity-cord-whipping-${idx}`, collarGeo, materials.whipping, C.whipping.line, side * .154, BOARD_TOP + .043, bailZ - .006, 1.26))
    collar.rotation.y = side * .18
  }

  // Resample 32 evenly spaced closed-loop particles for the Rapier soft cotton cord.
  const CORD_PARTICLES = 32
  const restSamples: THREE.Vector3[] = Array.from({ length: CORD_PARTICLES }, (_, i) => {
    const p = cordCurve.getPointAt(i / CORD_PARTICLES)
    clampCordCenter(p)
    return p
  })
  // Write the clamped rest loop immediately so the initial geometry has zero spline dip into the velvet.
  cordWriter.update(restSamples)
  const bailParticleMask = restSamples.map((p) => Math.abs(p.x) <= .172 && Math.abs(p.z - bailZ) <= .048)
  const pinnedCordIndices = bailParticleMask.flatMap((pinned, i) => (pinned ? [i] : []))
  const cordLocalPoints: THREE.Vector3[] = restSamples.map((p) => p.clone())

  let cordBody: ReturnType<RapierSoftBodySession['createCustomRope']> | null = null
  let velvetCollider: RigidColliderHandle | null = null
  let lockCollider: RigidColliderHandle | null = null
  let rapierReady = false
  let cordDisposed = false
  const prevCarrierPos = new THREE.Vector3()
  const prevCarrierQuat = new THREE.Quaternion()
  const prevCarrierVel = new THREE.Vector3()
  const currCarrierPos = new THREE.Vector3()
  const currCarrierQuat = new THREE.Quaternion()
  const currCarrierVel = new THREE.Vector3()
  const invCarrierQuat = new THREE.Quaternion()
  const worldGravity = new THREE.Vector3(0, -9.81, 0)
  const extraLocalAccel = new THREE.Vector3()
  const tmpAccel = new THREE.Vector3()

  function resetCordParticlesToRest() {
    if (!cordBody || !cordBody.isValid()) return
    motion.updateWorldMatrix(true, false)
    for (let i = 0; i < CORD_PARTICLES; i++) {
      const r = restSamples[i]!
      cordBody.setParticlePosition(i, { x: r.x, y: r.y, z: r.z })
      cordBody.setParticleVelocity(i, { x: 0, y: 0, z: 0 })
    }
    motion.getWorldPosition(prevCarrierPos)
    motion.getWorldQuaternion(prevCarrierQuat)
    prevCarrierVel.set(0, 0, 0)
    extraLocalAccel.set(0, 0, 0)
  }

  function writeCordFromRapier() {
    if (!cordBody || !cordBody.isValid()) return
    const pos = cordBody.particlePositions()
    for (let i = 0; i < CORD_PARTICLES; i++) {
      if (bailParticleMask[i]) {
        cordLocalPoints[i]!.copy(restSamples[i]!)
        continue
      }
      const rest = restSamples[i]!
      // Keep the closed cotton cord safely on top of the flat velvet board and clear of the bail/plate.
      const x = THREE.MathUtils.clamp(pos[i * 3]!, -velvetHalfX, velvetHalfX)
      const z = THREE.MathUtils.clamp(pos[i * 3 + 2]!, -velvetHalfZ, Math.min(bailZ + .02, rest.z + .075))
      const y = THREE.MathUtils.clamp(pos[i * 3 + 1]!, BOARD_TOP + CORD, BOARD_TOP + CORD + .11)
      cordLocalPoints[i]!.set(x, y, z)
    }
    cordWriter.update(cordLocalPoints)
  }

  // Simulate the cotton neck cord in carrier-local space with fixed velvet & lock colliders
  // and injected D'Alembert inertial acceleration + carrier-tilted gravity. This gives real
  // gravity drape, velvet contact, and clean inertial sway during carrier placement without
  // world-space damping drag or kinematic collider tunneling.
  const cordHost = createRapierSoftBodyHost({
    gravity: { x: 0, y: -9.81, z: 0 },
    fixedDt: 1 / 60,
    maxSubsteps: 4,
    solverIterations: 6,
    internalPgsIterations: 2,
    sleepSpeedThreshold: 0.006,
    sleepTimeRequired: 0.35,
    isActive: options.isActive,
    isReducedMotion: options.isReducedMotion,
    onReady(session) {
      if (cordDisposed) return
      motion.updateWorldMatrix(true, false)
      velvetCollider = session.addFixedBox(
        { x: 0, y: BOARD_TOP / 2, z: 0 },
        { x: L.board.width - .06, y: BOARD_TOP, z: L.board.depth - .06 },
        { friction: 0.85, restitution: 0.01 },
      )
      lockCollider = session.addFixedBox(
        { x: 0, y: BOARD_TOP + .055, z: PLATE_Z + .05 },
        { x: 1.24, y: .11, z: .78 },
        { friction: 0.7, restitution: 0.02 },
      )
      cordBody = session.createCustomRope({
        points: restSamples.map((p) => ({ x: p.x, y: p.y, z: p.z })),
        closed: true,
        bending: true,
        wireCollision: true,
        pinnedParticles: pinnedCordIndices,
        mass: 0.16,
        particleRadius: CORD,
        linearDamping: 4.8,
        edgeSoftness: { naturalFrequency: 28, dampingRatio: 0.9 },
        bendSoftness: { naturalFrequency: 10, dampingRatio: 0.85 },
        friction: 0.85,
        restitution: 0.01,
        canSleep: true,
      })
      rapierReady = true
      motion.getWorldPosition(prevCarrierPos)
      motion.getWorldQuaternion(prevCarrierQuat)
      prevCarrierVel.set(0, 0, 0)
      extraLocalAccel.set(0, 0, 0)
      cordHost.settle(14, applyCordForces)
      writeCordFromRapier()
    },
  })

  function applyCordForces() {
    if (!cordBody || !cordBody.isValid()) return
    cordBody.resetForces(false)
    const pos = cordBody.particlePositions()
    const vel = cordBody.particleVelocities()
    const m = Math.max(cordBody.mass() / CORD_PARTICLES, 1e-4)

    for (let i = 0; i < CORD_PARTICLES; i++) {
      if (bailParticleMask[i]) continue
      const rest = restSamples[i]!
      const px = pos[i * 3]!, py = pos[i * 3 + 1]!, pz = pos[i * 3 + 2]!
      const vx = vel[i * 3]!, vy = vel[i * 3 + 1]!, vz = vel[i * 3 + 2]!
      // Soft in-plane cotton memory keeps the closed loop tidy on the velvet while
      // letting gravity and carrier inertia drive subtle natural sway & settle.
      const kPlanar = 32, cPlanar = 7.5
      const fx = m * (kPlanar * (rest.x - px) - cPlanar * vx + extraLocalAccel.x)
      const fz = m * (kPlanar * (rest.z - pz) - cPlanar * vz + extraLocalAccel.z)
      // Gravity pulls the cord onto the velvet collider; gentle vertical damping prevents bounce.
      const dy = rest.y - py
      const fy = m * ((dy < -0.008 ? 20 * dy - 5 * vy : -3.5 * vy) + extraLocalAccel.y)
      cordBody.addParticleForce(i, { x: fx, y: fy, z: fz }, false)
    }
  }

  function stepCord(dt: number) {
    if (cordDisposed || options.isReducedMotion?.()) return false
    if (!rapierReady || !cordBody || !cordBody.isValid()) return false
    motion.updateWorldMatrix(true, false)
    motion.getWorldPosition(currCarrierPos)
    motion.getWorldQuaternion(currCarrierQuat)
    const movedDist = currCarrierPos.distanceTo(prevCarrierPos)
    const turnedAngle = currCarrierQuat.angleTo(prevCarrierQuat)
    const dtSafe = Math.max(dt, 1 / 60)
    if (movedDist > 1e-4 || turnedAngle > 1e-4) {
      cordHost.wakeUp()
      // On large teleports (checkpoint jump / cancel), snap cleanly instead of creating a huge inertial spike.
      if (movedDist > 0.45 || turnedAngle > 0.8) {
        resetCordParticlesToRest()
      } else {
        currCarrierVel.subVectors(currCarrierPos, prevCarrierPos).divideScalar(dtSafe)
        tmpAccel.subVectors(currCarrierVel, prevCarrierVel).divideScalar(dtSafe)
        // Clamp and softly couple inertial acceleration so rapid UI placement moves gently sway the cotton loop.
        const mag = tmpAccel.length()
        if (mag > 12) tmpAccel.multiplyScalar(12 / mag)
        invCarrierQuat.copy(currCarrierQuat).invert()
        // Effective local acceleration = R^-1 * (g - 0.45 * a_carrier), minus Rapier's fixed local g.
        extraLocalAccel.copy(worldGravity).addScaledVector(tmpAccel, -0.45).applyQuaternion(invCarrierQuat).sub(worldGravity)
        prevCarrierVel.copy(currCarrierVel)
        prevCarrierPos.copy(currCarrierPos)
        prevCarrierQuat.copy(currCarrierQuat)
      }
    } else {
      prevCarrierVel.multiplyScalar(0.5)
      invCarrierQuat.copy(currCarrierQuat).invert()
      extraLocalAccel.copy(worldGravity).applyQuaternion(invCarrierQuat).sub(worldGravity)
    }
    const stepped = cordHost.step(dt, applyCordForces)
    if (stepped) writeCordFromRapier()
    return stepped
  }

  function calmCord() {
    if (cordDisposed) return
    cordWriter.update(restSamples)
    if (rapierReady) resetCordParticlesToRest()
  }

  // Three original five-petal plum drops on short silver links, each finished with a delicate silver dewdrop bead.
  const { points: petals, petal } = flowerOutline()
  const angles = petals.map(p => Math.atan2(p.y, p.x))
  const drops: THREE.Mesh[] = [], links: THREE.Mesh[] = []
  const dewdropProfile = [
    [0, -.032], [.009, -.030], [.012, -.022], [.018, -.010],
    [.022, .004], [.021, .016], [.014, .025], [.006, .030], [0, .032],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  for (const [i, x] of DROPS.entries()) {
    const edge = PLATE_Z - bottomEdge(outline, x), center = edge + LINK_GAP + FLOWER * NOTCH
    const flower = profiledSolid(petals, FLOWER_RINGS, { lift: (k, p, y) => k >= 3 && k < FLOWER_RINGS.length - 2 ? y * (1 - .145 * (1 - petal(angles[p]!))) : y })
    drops.push(small(mesh(motion, `longevity-flower-drop-${i}`, flower, materials.small, C.silver.smallLine, x, BOARD_TOP, center, 1.32)))
    const link = capsuleBetween(new THREE.Vector3(x, BOARD_TOP + LINK, edge - .02), new THREE.Vector3(x, BOARD_TOP + LINK, center - FLOWER * NOTCH + .016), LINK, 12, 4)
    links.push(small(mesh(motion, `longevity-drop-stem-${i}`, mergeSolids([link]), materials.small, C.silver.smallLine, 0, 0, 0, 1.36)))
    // Delicate silver dewdrop bead resting flush on the velvet beneath the lowest plum petal tip.
    const beadGeo = creasedSolid(new THREE.LatheGeometry(dewdropProfile, 22).rotateX(Math.PI / 2), 52)
    beadGeo.translate(0, .022, 0)
    small(mesh(motion, `longevity-drop-bead-${i}`, beadGeo, materials.small, C.silver.smallLine, x, BOARD_TOP, center + FLOWER + .016, 1.22))
  }

  const S = L.stand, K = L.case
  const pose = (step: number, t: number) => {
    const n = THREE.MathUtils.clamp(t, 0, 1)
    if (step === 0) actor.position.set(S.x, S.top + (L.carry - S.top) * n, S.z)
    else if (step === 1) actor.position.set(S.x + (K.x - S.x) * n, L.carry, S.z + (K.z - S.z) * n)
    else actor.position.set(K.x, step === 2 ? L.carry - (L.carry - K.cushion) * n : K.cushion, K.z)
    root.updateMatrixWorld(true)
  }
  pose(0, 0)
  const lockAnchor: [number, number, number] = [0, face(0, PLATE_Z + LETTER_Z) - .01, PLATE_Z + LETTER_Z]
  const boardAnchor: [number, number, number] = [-.4, L.board.wood * .6, L.board.depth / 2]
  return {
    root, actor, motion, board, velvet, cord, lock, bail, drops, links, mat, stand, pad, box, walls: caseWalls, pose, materials, sweep: toon.sweep,
    targets: [actor, actor, actor], roots: [actor, actor, actor], anchors: [boardAnchor, boardAnchor, lockAnchor] as [number, number, number][],
    /** Height of the plate's face under a point in carrier space (for tests and probes). */
    face, plate: { z: PLATE_Z, letterZ: PLATE_Z + LETTER_Z, stroke: STROKE, boardTop: BOARD_TOP, bailZ },
    startCordPhysics() {
      if (cordDisposed || options.isReducedMotion?.()) return Promise.resolve(null)
      return cordHost.start()
    },
    stepCord,
    calmCord,
    get cordRapierReady() { return rapierReady },
    get cordSleeping() { return cordHost.sleeping },
    dispose() {
      cordDisposed = true
      cordBody = null
      velvetCollider = null
      lockCollider = null
      rapierReady = false
      cordHost.dispose()
    },
  }
}

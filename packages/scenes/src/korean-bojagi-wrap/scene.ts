import { isInteractionB } from '@wbr/shared/interaction-variant'
import * as subjectFinish from '../part-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { createBojagiMatMaterials } from './mat-material'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import {
  createRapierSoftBodyHost,
  type RapierSoftBodySession,
} from '@wbr/scene-runtime/rapier-soft-body'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue, type InteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createTouchTarget } from '../touch-target'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'

const COPY = {
  title: '方巾裹礼',
  done: '方巾已经包好，心意安稳地留在这份礼物里。',
  settling: '布料顺着盒沿落下，褶皱慢慢安定…',
} as const
const LABELS = ['折过近角', '覆上远角', '收拢左角', '收拢右角', '交叉打松结', '拉紧布结']
const HINTS = ['捏住近处布角，覆盖盒顶亮起的区域，到位后自然落定。', '拿起远处布角，覆到盒顶亮起的区域，到位后自然落定。', '拢起左边布角，覆盖盒顶亮起的区域，到位后自然落定。', '拢起右边布角，覆盖盒顶亮起的区域，到位后自然落定。', '把左侧系带搭过右侧系带，在盒顶交叠后自然留成松结。', '握住右侧带端向外拉，看着布结逐渐收小；提示收紧后松手。']
const READY = ['已覆盖，正在落定', '已覆盖，正在落定', '已覆盖，正在落定', '已覆盖，正在落定', '系带已交叠，正在成结', '布结已收紧，松手落定']
const DESTINATIONS = ['覆盖亮起区域', '覆盖亮起区域', '覆盖亮起区域', '覆盖亮起区域', '搭过右侧系带', '向外拉至布结收紧']
type XYZ = [number, number, number]
const ease = (t: number) => t * t * (3 - 2 * t)
const GRIP: XYZ = [0, .012, 0]
const NAMES = ['near', 'far', 'left', 'right'] as const
const CORNERS: [number, number][] = [[.94, .94], [-.94, -.94], [-.94, .94], [.94, -.94]]
const checkpoint = (step: number) => step < 4 ? 0 : step === 4 ? 1 : step === 5 ? 2 : 3
const CLOTH_SEGMENTS = 48
// Coarse 13x13 Rapier cloth (169 particles) drives the 48x48 visual mesh smoothly;
// 4 x 16 = 64 particles drive the four linen tying bands (233 particles total).
const SIM_N = 13
const BAND_SIM_PARTICLES = 16

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t, t3 = t2 * t
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  )
}

function sampleDeltaGrid(
  deltas: Float32Array,
  n: number,
  u01: number,
  v01: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const fu = THREE.MathUtils.clamp(u01, 0, 1) * (n - 1)
  const fv = THREE.MathUtils.clamp(v01, 0, 1) * (n - 1)
  const i1 = Math.min(n - 2, Math.floor(fu))
  const j1 = Math.min(n - 2, Math.floor(fv))
  const tu = fu - i1
  const tv = fv - j1
  const i0 = Math.max(0, i1 - 1), i2 = i1 + 1, i3 = Math.min(n - 1, i1 + 2)
  const j0 = Math.max(0, j1 - 1), j2 = j1 + 1, j3 = Math.min(n - 1, j1 + 2)

  const sampleAxis = (axis: 0 | 1 | 2) => {
    const row = (j: number) => catmullRom(
      deltas[(i0 * n + j) * 3 + axis]!,
      deltas[(i1 * n + j) * 3 + axis]!,
      deltas[(i2 * n + j) * 3 + axis]!,
      deltas[(i3 * n + j) * 3 + axis]!,
      tu,
    )
    return catmullRom(row(j0), row(j1), row(j2), row(j3), tv)
  }

  return out.set(sampleAxis(0), sampleAxis(1), sampleAxis(2))
}

/** Original contemporary public craft appreciation of patchwork cloth wrapping a parcel. */
export function createKoreanBojagiWrap(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  ;[...Object.values(COPY), ...LABELS, ...HINTS, ...READY, ...DESTINATIONS].forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at = 0
  let stopResize = () => {}, lifecycleVersion = 0, callbackVersion = 0
  let motion: { step: number; time: number; amount: number; offset: THREE.Vector3 } | null = null
  let dragging = false, moved = false, invalid = false
  const amounts = [0, 0, 0, 0], heldOffset = new THREE.Vector3()
  let looseAmount = 0, tieAmount = 0
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const inputActive = () => active() && !notifying, reduced = () => ctx.isReducedMotion?.() ?? false
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, haptic: undefined, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: LABELS[0]! }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'korean-bojagi-wrap', label: COPY.title }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, { sky: 0xe8e4d5, ground: 0x877c68, key: 0xffe6bd, rim: 0xcae9ee, keyPosition: [-3, 6, 4], keyIntensity: 1.5, rimIntensity: .5 })
  lights.key.shadow.radius = 4.8
  const world = new THREE.Group(); world.name = 'bojagi-subject'; scene.add(world)
  const mat = (color: number, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const cream = mat(0xf2dcb8, .86), coral = mat(0xdf8272)
  applyCraftSurface(cream, { kind: 'wood', scale: 1.05, strength: .20 })
  applyCraftSurface(coral, { kind: 'fabric', strength: .22 })
  const matSuite = createBojagiMatMaterials()
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, p: XYZ = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.position.set(...p)
    mesh.castShadow = mesh.receiveShadow = true; world.add(mesh); return mesh
  }
  const box = (name: string, size: XYZ, p: XYZ, material: THREE.Material) => add(name, new RoundedBoxGeometry(...size, 3, Math.min(.04, ...size.map(n => n / 3))), material, p)
  // Ground the low woven floor mat onto the veranda deck (-0.035) and seat the cloth + parcel cleanly atop it.
  const floorY = getEnvironmentSurfaceY('korean-bojagi-wrap')
  const floorMat = box('bojagi-woven-mat', [2.05, .055, 2.35], [0, floorY + .0275, .1], matSuite.base)
  floorMat.userData.toonSurface = { outline: false }
  for (let n = 0; n < 19; n++) {
    const weft = box(`bojagi-weft-${n}`, [1.96, .006, .010], [0, floorY + .057, -1.02 + n * .125], matSuite.weft)
    const warp = box(`bojagi-warp-${n}`, [.008, .005, 2.24], [-.97 + n * .108, floorY + .0565, .1], matSuite.warp)
    for (const strand of [weft, warp]) {
      strand.castShadow = false
      // Hidden outline edges would otherwise project the mat grid through
      // the cloth, whose organic surface intentionally has no ink outline.
      strand.userData.toonSurface = { outline: false }
    }
  }
  const parcel = box('bojagi-parcel', [1, .58, 1], [0, .322, 0], cream)
  const parcelLid = box('bojagi-parcel-lid', [1.015, .055, 1.015], [0, .594, 0], cream)
  parcel.userData.toonSurface = { roughness: 0.85 }
  parcelLid.userData.toonSurface = { roughness: 0.85 }

  // An original stitched patchwork, authored once in cloth UV space. The same
  // immutable map stays on one indexed surface throughout folding and tying.
  const textureSize = 256, pixels = new Uint8Array(textureSize * textureSize * 4)
  const palette = [[224, 134, 114], [249, 233, 196], [150, 182, 154], [228, 186, 102]]
  const cuts = [0, .21, .48, .73, 1], rows = [0, .29, .54, .78, 1]
  for (let y = 0; y < textureSize; y++) for (let x = 0; x < textureSize; x++) {
    const u = x / (textureSize - 1), v = y / (textureSize - 1)
    const column = Math.min(3, cuts.findIndex(edge => edge > u) - 1), row = Math.min(3, rows.findIndex(edge => edge > v) - 1)
    const color = palette[((column + row * 3) % 4 + 4) % 4]!, offset = (y * textureSize + x) * 4
    const seam = Math.min(...cuts.map(edge => Math.abs(u - edge)), ...rows.map(edge => Math.abs(v - edge)))
    const hem = Math.min(u, v, 1 - u, 1 - v) < .024
    const stitch = seam < .009 && (x + y) % 8 < 4
    const fiber = ((x * 7 + y * 11) % 5 - 2) * 1.1
    for (let c = 0; c < 3; c++) pixels[offset + c] = Math.max(0, Math.min(255, color[c]! * (hem ? .84 : seam < .005 ? .69 : 1) + (stitch ? 20 : 0) + fiber))
    pixels[offset + 3] = 255
  }
  const patchwork = new THREE.DataTexture(pixels, textureSize, textureSize, THREE.RGBAFormat)
  patchwork.colorSpace = THREE.SRGBColorSpace; patchwork.minFilter = patchwork.magFilter = THREE.LinearFilter; patchwork.generateMipmaps = false; patchwork.needsUpdate = true
  const clothMaterial = createRitualMaterial({ map: patchwork, roughness: .96, side: THREE.DoubleSide }, { kind: 'cloth', strength: .20, fiber: 'linen' })
  const clothGeometry = new THREE.PlaneGeometry(2, 2, CLOTH_SEGMENTS, CLOTH_SEGMENTS)
  const cloth = add('bojagi-cloth', clothGeometry, clothMaterial)
  cloth.receiveShadow = false
  cloth.userData.toonSurface = { outline: false, shading: 'smooth' }
  const clothPosition = clothGeometry.getAttribute('position'), clothUV = clothGeometry.getAttribute('uv')

  const clothFoldWeight = (u: number, v: number) => {
    const x = (u - v) * 1.05, z = (u + v) * 1.05, radius = Math.max(Math.abs(x), Math.abs(z))
    if (radius <= .58) return 0
    const weights = [z, -z, -x, x].map(n => THREE.MathUtils.smoothstep(n / radius, .28, .95))
    const total = weights.reduce((sum, n) => sum + n, 0)
    return weights.reduce((sum, n, i) => sum + n * amounts[i]!, 0) / Math.max(total, .001)
  }

  const clothPoint = (u: number, v: number) => {
    const x = (u - v) * 1.05, z = (u + v) * 1.05, radius = Math.max(Math.abs(x), Math.abs(z))
    if (radius <= .58) return new THREE.Vector3(x, .027, z)
    const length = (radius - .58) * 1.38, topLength = Math.max(0, length - .68)
    const shoulder = THREE.MathUtils.clamp((length - .46) / .22, 0, 1) * Math.PI / 2
    const finalRadius = Math.max(.11, .59 - .07 * (1 - Math.cos(shoulder)) - topLength * .70)
    const finalHeight = .027 + Math.min(length, .46) + .14 * Math.sin(shoulder) + topLength * .055
    // Every corner starts open. Angular weights share vertices across four
    // flaps, so folding one corner cannot split the connected square sheet.
    const weights = [z, -z, -x, x].map(n => THREE.MathUtils.smoothstep(n / radius, .28, .95))
    const total = weights.reduce((sum, n) => sum + n, 0)
    const fold = weights.reduce((sum, n, i) => sum + n * amounts[i]!, 0) / Math.max(total, .001)
    const openRadius = .58 + (radius - .58) * .65
    const r = THREE.MathUtils.lerp(openRadius, finalRadius, fold)
    const openHeight = .027 - .052 * THREE.MathUtils.smoothstep(z / radius * openRadius, 1.26, 1.55)
    let y = THREE.MathUtils.lerp(openHeight, finalHeight, fold) + Math.sin(fold * Math.PI) * Math.min(.84, length * .64)
    // Lift over the lid before moving inward. This is an authored cloth path,
    // with clearance against the complete rounded parcel rather than a clip.
    const angle = Math.atan2(z, x), roundness = Math.pow(Math.pow(Math.abs(x / radius), 8) + Math.pow(Math.abs(z / radius), 8), 1 / 8)
    const directionScale = THREE.MathUtils.lerp(1, 1 / roundness, fold)
    const pleat = .018 * Math.sin(angle * 11 + length * 8) * THREE.MathUtils.smoothstep(length, .25, .8) * fold
    const px = x / radius * (r + Math.abs(pleat)) * directionScale, pz = z / radius * (r + Math.abs(pleat)) * directionScale
    y += pleat + .009 * Math.sin(u * 17) * Math.sin(v * 19) * (1 - fold)
    // Include a wider shoulder margin: triangles between safe vertices must
    // also clear the rounded lid, including its curved outer lip.
    if (Math.max(Math.abs(px), Math.abs(pz)) < .54) y = Math.max(y, .649)
    const p = new THREE.Vector3(px, y, pz)
    if (at < 4 && heldOffset.lengthSq()) p.addScaledVector(heldOffset, weights[at]! * THREE.MathUtils.smoothstep(radius, .65, 1.8))
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) < .54 && p.y > .032) p.y = Math.max(p.y, .649)
    return p
  }

  const corners = NAMES.map((name, n) => {
    const geometry = new THREE.PlaneGeometry(.1, .1, 4, 4), mesh = add(`bojagi-${name}-corner`, geometry, coral)
    mesh.material.side = THREE.DoubleSide; mesh.receiveShadow = false; mesh.userData.toonSurface = { outline: false, shading: 'smooth' }
    return { mesh, geometry, uv: geometry.getAttribute('uv'), position: geometry.getAttribute('position'), at: CORNERS[n]! }
  })
  const bandMaterial = createRitualMaterial({ color: 0xe6b66c, roughness: .93, side: THREE.DoubleSide }, { kind: 'cloth', strength: .16, fiber: 'linen' })
  const bandSegments = 40
  const ribbons = ['near', 'far', 'left', 'right'].map(name => {
    const geometry = new THREE.PlaneGeometry(1, 1, bandSegments, 1)
    const mesh = add(`bojagi-band-${name}`, geometry, bandMaterial)
    mesh.userData.toonSurface = { outline: false, shading: 'smooth' }
    return { name, mesh, geometry, position: geometry.getAttribute('position'), uv: geometry.getAttribute('uv') }
  })
  const tips = ['left', 'right'].map(name => {
    const mesh = box(`bojagi-band-${name}-tip`, [.25, .024, .12], [0, 0, 0], bandMaterial)
    mesh.userData.toonSurface = { outline: false, shading: 'smooth' }; return mesh
  })
  const attachmentUV: Record<string, [number, number]> = { near: [1, 1], far: [-1, -1], left: [-1, 1], right: [1, -1] }
  const attachmentMarkers = Object.fromEntries(Object.keys(attachmentUV).map(name => {
    const marker = new THREE.Object3D(); marker.name = `bojagi-band-${name}-attachment`; world.add(marker); return [name, marker]
  })) as Record<string, THREE.Object3D>

  const updateGeometry = (geometry: THREE.BufferGeometry) => {
    geometry.getAttribute('position').needsUpdate = true; geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere()
  }

  const ribbonPathForState = (
    name: string,
    startOverride?: THREE.Vector3,
    fOverride?: number,
    looseOverride?: number,
    tieOverride?: number,
    includeHeld = true,
  ) => {
    const n = NAMES.indexOf(name as typeof NAMES[number])
    const start = startOverride ?? clothPoint(...attachmentUV[name]!)
    const f = fOverride ?? amounts[n]!
    const lAmt = looseOverride ?? looseAmount
    const tAmt = tieOverride ?? tieAmount
    const side = name === 'right' ? 1 : -1, height = .712 + (1 - tAmt) * .09, radius = .09 + (1 - tAmt) * .12
    const direction = new THREE.Vector3(name === 'left' ? -1 : name === 'right' ? 1 : 0, 0, name === 'near' ? 1 : name === 'far' ? -1 : 0)
    const opened = [start, start.clone().addScaledVector(direction, .10).add(new THREE.Vector3(0, .018, 0)), start.clone().addScaledVector(direction, .23)]
    let closed: THREE.Vector3[]
    if (name === 'near') closed = [start, new THREE.Vector3(-.08, .742, .14), new THREE.Vector3(-.16, .672, .39)]
    else if (name === 'far') closed = [start, new THREE.Vector3(.02, .762, -.04), new THREE.Vector3(.11, .742, .23), new THREE.Vector3(.18, .672, .43)]
    else {
      const flat = [start, new THREE.Vector3(side * .34, .742, .05), new THREE.Vector3(side * .59, .672, .11), new THREE.Vector3(side * .78, .512, .17)]
      const knotted = [start, new THREE.Vector3(side * .17, height, -.03), new THREE.Vector3(side * radius, height + .06, -.13), new THREE.Vector3(-side * radius * .6, height + .08, -.02), new THREE.Vector3(-side * radius * .5, height + .025, .13), new THREE.Vector3(side * .22, height, .13), new THREE.Vector3(side * .57, .657, .15), new THREE.Vector3(side * (.70 + tAmt * .19), .492 - tAmt * .14, .17)]
      const a = new THREE.CatmullRomCurve3(flat), b = new THREE.CatmullRomCurve3(knotted)
      closed = Array.from({ length: 9 }, (_, i) => a.getPoint(i / 8).lerp(b.getPoint(i / 8), lAmt))
    }
    const a = new THREE.CatmullRomCurve3(opened), b = new THREE.CatmullRomCurve3(closed)
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => a.getPoint(i / 14).lerp(b.getPoint(i / 14), f)))
    if (includeHeld && n >= 2 && at === (n === 2 ? 4 : 5) && heldOffset.lengthSq()) {
      const shift = heldOffset
      // Pulling changes the loop itself through tieAmount. Only the free tail
      // follows the hand; translating the whole knot would fake tightening.
      return new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => path.getPoint(i / 19).addScaledVector(shift, at === 5 ? ease(THREE.MathUtils.clamp((i / 19 - .65) / .35, 0, 1)) : ease(i / 19))))
    }
    return path
  }
  const ribbonPath = (name: string) => ribbonPathForState(name)

  // ---------------------------------------------------------------------------
  // Lazy-loaded Rapier soft-body simulation:
  // - Coarse 13x13 (169-particle) tensionOnly cloth drives the 48x48 patchwork mesh
  // - 4 x 16-particle custom ropes drive the four tied linen ribbons over the parcel & mat
  // ---------------------------------------------------------------------------
  const clothTargets: THREE.Vector3[] = Array.from({ length: SIM_N * SIM_N }, () => new THREE.Vector3())
  const clothFolds = new Float32Array(SIM_N * SIM_N)
  const clothDeltas = new Float32Array(SIM_N * SIM_N * 3)
  const clothPinned: number[] = []
  for (let iu = 0; iu < SIM_N; iu++) {
    const u = (iu / (SIM_N - 1)) * 2 - 1
    for (let iv = 0; iv < SIM_N; iv++) {
      const v = (iv / (SIM_N - 1)) * 2 - 1
      const x = (u - v) * 1.05, z = (u + v) * 1.05
      if (Math.max(Math.abs(x), Math.abs(z)) <= .56) clothPinned.push(iu * SIM_N + iv)
    }
  }
  const bandTargets: THREE.Vector3[][] = NAMES.map(() => Array.from({ length: BAND_SIM_PARTICLES }, () => new THREE.Vector3()))
  const bandLivePts: THREE.Vector3[][] = NAMES.map(() => Array.from({ length: BAND_SIM_PARTICLES }, () => new THREE.Vector3()))
  let clothBody: ReturnType<RapierSoftBodySession['createCloth']> | null = null
  const bandBodies: ReturnType<RapierSoftBodySession['createCustomRope']>[] = []
  let rapierRequested = false
  let rapierReady = false
  let physicsStepped = false
  let lastReduced = false
  let prevTieAmount = 0
  const tmpDelta = new THREE.Vector3()
  const tmpNormal = new THREE.Vector3()
  const tmpAcross = new THREE.Vector3()
  const tmpBasisM = new THREE.Matrix4()

  function clampClothOutsideParcelAndFloor(p: THREE.Vector3): THREE.Vector3 {
    const inMat = Math.abs(p.x) <= 1.03 && p.z >= -1.08 && p.z <= 1.28
    const minY = inMat ? 0.028 : -0.026
    if (p.y < minY) p.y = minY
    // Keep cloth triangles strictly outside the rounded cream parcel & lid.
    if (p.y > 0.034) {
      const ax = Math.abs(p.x), az = Math.abs(p.z)
      if (ax < 0.535 && az < 0.535) {
        if (p.y >= 0.542) {
          p.y = Math.max(p.y, 0.650)
        } else if (ax >= az) {
          p.x = (p.x >= 0 ? 1 : -1) * 0.535
        } else {
          p.z = (p.z >= 0 ? 1 : -1) * 0.535
        }
      }
    }
    return p
  }

  function restingClothPoint(u: number, v: number): THREE.Vector3 {
    const p = clothPoint(u, v)
    const x = (u - v) * 1.05, z = (u + v) * 1.05, radius = Math.max(Math.abs(x), Math.abs(z))
    if (radius <= 0.58) return p
    const fold = clothFoldWeight(u, v)

    // Quiet gravity rest for open sheet: settles onto woven straw mat and drapes all four
    // overhanging corners cleanly over the raised mat rim onto the wood veranda deck.
    const openW = (1 - fold) * THREE.MathUtils.smoothstep(radius, 0.58, 0.78)
    if (openW > 1e-4) {
      const overX = THREE.MathUtils.smoothstep(Math.abs(p.x), 1.01, 1.20)
      const overZPos = THREE.MathUtils.smoothstep(p.z, 1.26, 1.46)
      const overZNeg = THREE.MathUtils.smoothstep(-p.z, 1.06, 1.26)
      const overMat = Math.max(overX, overZPos, overZNeg)
      // A soft hem rises only along the unweighted border, with all four corners anchored.
      const hem = THREE.MathUtils.smoothstep(Math.max(Math.abs(u), Math.abs(v)), .84, 1)
      const tip = THREE.MathUtils.smoothstep(Math.min(Math.abs(u), Math.abs(v)), .72, 1)
      const targetOpenY = THREE.MathUtils.lerp(0.032, -0.018, overMat)
        + hem * (1 - tip) * (.012 + .007 * Math.sin(6 * u - 5 * v))
        + 0.004 * Math.sin(u * 9 + v * 7) * (1 - overMat * 0.5)
      const liftFade = heldOffset.lengthSq() > 1e-6
        ? 1 - THREE.MathUtils.clamp(heldOffset.y / 0.25, 0, 1)
        : 1
      p.y = THREE.MathUtils.lerp(p.y, targetOpenY, openW * liftFade)
    }

    // Quiet wrapped-parcel cushion: subtle downward gravity settle and soft linen fold contour
    // on parcel sides/shoulders while strictly preserving parcel clearance.
    if (fold > 0.05) {
      const length = (radius - 0.58) * 1.38
      const sideBand = THREE.MathUtils.smoothstep(p.y, 0.062, 0.202) * (1 - THREE.MathUtils.smoothstep(p.y, 0.542, 0.642))
      const shoulderBand = THREE.MathUtils.smoothstep(p.y, 0.502, 0.622) * (1 - THREE.MathUtils.smoothstep(length, 0.78, 1.05))
      const angle = Math.atan2(z, x)
      p.y -= fold * (0.011 * sideBand + 0.005 * shoulderBand)
      const broadFold = 0.014 * Math.sin(angle * 4 + length * 3.2) * sideBand * fold
      const radialExpand = (0.006 * sideBand + .009 * shoulderBand) * fold + Math.max(0, broadFold)
      if (radius > 1e-4) {
        p.x += (x / radius) * radialExpand
        p.z += (z / radius) * radialExpand
      }
    }

    return clampClothOutsideParcelAndFloor(p)
  }

  function restingRibbonPath(name: string, startPt: THREE.Vector3): THREE.CatmullRomCurve3 {
    const n = NAMES.indexOf(name as typeof NAMES[number])
    const f = amounts[n]!
    const direction = new THREE.Vector3(name === 'left' ? -1 : name === 'right' ? 1 : 0, 0, name === 'near' ? 1 : name === 'far' ? -1 : 0)

    if (f < 1e-4) {
      const mid = startPt.clone().addScaledVector(direction, 0.11)
      const end = startPt.clone().addScaledVector(direction, 0.23)
      const clampOpen = (pt: THREE.Vector3, bump: number) => {
        const inMat = Math.abs(pt.x) <= 1.03 && pt.z >= -1.08 && pt.z <= 1.28
        pt.y = Math.max(inMat ? 0.031 : -0.021, Math.min(pt.y, (inMat ? 0.037 : -0.015) + bump))
        return pt
      }
      return new THREE.CatmullRomCurve3([startPt.clone(), clampOpen(mid, 0.005), clampOpen(end, 0)])
    }

    if (name === 'near' || name === 'far') {
      const opened = [
        startPt.clone(),
        startPt.clone().addScaledVector(direction, 0.10).add(new THREE.Vector3(0, 0.012, 0)),
        startPt.clone().addScaledVector(direction, 0.23),
      ]
      const closed = name === 'near'
        ? [startPt.clone(), new THREE.Vector3(-0.08, 0.734, 0.14), new THREE.Vector3(-0.135, 0.686, 0.295), new THREE.Vector3(-0.175, 0.658, 0.425)]
        : [startPt.clone(), new THREE.Vector3(0.02, 0.754, -0.04), new THREE.Vector3(0.11, 0.734, 0.21), new THREE.Vector3(0.158, 0.684, 0.345), new THREE.Vector3(0.192, 0.658, 0.455)]
      const a = new THREE.CatmullRomCurve3(opened), b = new THREE.CatmullRomCurve3(closed)
      return new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => a.getPoint(i / 14).lerp(b.getPoint(i / 14), f)))
    }

    // Left & right side bands: keep pre-knot & active tightening drag identical to authored path;
    // once tied and resting, drape the free tails smoothly over the parcel shoulders, down the
    // vertical side walls, and onto the woven straw mat with zero floating or clipping.
    const base = ribbonPathForState(name, startPt)
    const drapeWeight = dragging && at === 5
      ? 0
      : ease(THREE.MathUtils.clamp(tieAmount, 0, 1)) * ease(THREE.MathUtils.clamp(looseAmount, 0, 1)) * f
    if (drapeWeight < 1e-4) return base

    const side = name === 'right' ? 1 : -1
    const height = 0.712 + (1 - tieAmount) * 0.09
    const radius = 0.09 + (1 - tieAmount) * 0.12
    const knotLoop = new THREE.CatmullRomCurve3([
      startPt.clone(),
      new THREE.Vector3(side * 0.17, height, -0.03),
      new THREE.Vector3(side * radius, height + 0.06, -0.13),
      new THREE.Vector3(-side * radius * 0.6, height + 0.08, -0.02),
      new THREE.Vector3(-side * radius * 0.5, height + 0.025, 0.13),
      new THREE.Vector3(side * 0.22, height, 0.13),
    ], false, 'centripetal')
    const tailDrop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.22, height, 0.13),
      new THREE.Vector3(side * 0.49, 0.702, 0.145),
      new THREE.Vector3(side * 0.635, 0.637, 0.160),
      new THREE.Vector3(side * 0.658, 0.467, 0.174),
      new THREE.Vector3(side * 0.662, 0.277, 0.184),
      new THREE.Vector3(side * 0.668, 0.095, 0.192),
      new THREE.Vector3(side * 0.718, 0.042, 0.197),
      new THREE.Vector3(side * 0.758, 0.034, 0.199),
    ], false, 'centripetal')
    const drapedPts: THREE.Vector3[] = []
    for (let i = 0; i <= 11; i++) drapedPts.push(knotLoop.getPoint(i / 11))
    for (let i = 1; i <= 10; i++) drapedPts.push(tailDrop.getPoint(i / 10))
    const draped = new THREE.CatmullRomCurve3(drapedPts, false, 'centripetal')
    if (drapeWeight >= 0.999) return draped
    return new THREE.CatmullRomCurve3(
      Array.from({ length: 20 }, (_, i) => base.getPoint(i / 19).lerp(draped.getPoint(i / 19), drapeWeight)),
      false,
      'centripetal',
    )
  }

  type ShapeMode = 'authored' | 'resting' | 'rapier'

  function liveClothPoint(u: number, v: number, mode: ShapeMode): THREE.Vector3 {
    if (mode === 'resting') return restingClothPoint(u, v)
    const p = clothPoint(u, v)
    if (mode === 'rapier') {
      sampleDeltaGrid(clothDeltas, SIM_N, (u + 1) * 0.5, (v + 1) * 0.5, tmpDelta)
      p.add(tmpDelta)
      clampClothOutsideParcelAndFloor(p)
    }
    return p
  }

  function refreshClothTargets() {
    for (let iu = 0; iu < SIM_N; iu++) {
      const u = (iu / (SIM_N - 1)) * 2 - 1
      for (let iv = 0; iv < SIM_N; iv++) {
        const v = (iv / (SIM_N - 1)) * 2 - 1
        const k = iu * SIM_N + iv
        clothTargets[k]!.copy(clothPoint(u, v))
        clothFolds[k] = clothFoldWeight(u, v)
      }
    }
  }

  function refreshBandTargets(useLiveClothStart: boolean) {
    for (let b = 0; b < 4; b++) {
      const name = NAMES[b]!
      const start = liveClothPoint(...attachmentUV[name]!, useLiveClothStart ? 'rapier' : 'authored')
      const pth = ribbonPathForState(name, start)
      for (let j = 0; j < BAND_SIM_PARTICLES; j++) {
        pth.getPoint(j / (BAND_SIM_PARTICLES - 1), bandTargets[b]![j]!)
      }
    }
  }

  function resetPhysicsBodiesToAuthored() {
    if (!clothBody || !clothBody.isValid()) return
    refreshClothTargets()
    for (let k = 0; k < SIM_N * SIM_N; k++) {
      const t = clothTargets[k]!
      clothBody.setParticlePosition(k, { x: t.x, y: t.y, z: t.z })
      clothBody.setParticleVelocity(k, { x: 0, y: 0, z: 0 })
    }
    clothDeltas.fill(0)
    refreshBandTargets(false)
    for (let b = 0; b < bandBodies.length; b++) {
      const body = bandBodies[b]!
      if (!body.isValid()) continue
      for (let j = 0; j < BAND_SIM_PARTICLES; j++) {
        const t = bandTargets[b]![j]!
        body.setParticlePosition(j, { x: t.x, y: t.y, z: t.z })
        body.setParticleVelocity(j, { x: 0, y: 0, z: 0 })
      }
    }
  }

  const host = createRapierSoftBodyHost({
    gravity: { x: 0, y: -9.81, z: 0 },
    fixedDt: 1 / 60,
    maxSubsteps: 4,
    solverIterations: 6,
    internalPgsIterations: 3,
    sleepSpeedThreshold: 0.008,
    sleepTimeRequired: 0.55,
    isActive: active,
    isReducedMotion: reduced,
    onReady(session) {
      if (disposed) return
      // Fixed rigid colliders: wrapped cream parcel + lid, woven straw floor mat, and wooden veranda deck.
      session.addFixedBox({ x: 0, y: 0.327, z: 0 }, { x: 1.05, y: 0.64, z: 1.05 }, { friction: 0.72, restitution: 0.02 })
      session.addFixedBox({ x: 0, y: floorY + 0.030, z: 0.10 }, { x: 2.05, y: 0.060, z: 2.35 }, { friction: 0.82, restitution: 0.02 })
      session.addFixedBox({ x: 0, y: floorY - 0.04, z: 0 }, { x: 6.0, y: 0.08, z: 6.0 }, { friction: 0.85, restitution: 0.02 })

      // Coarse 13x13 diamond cloth aligned with bojagi's rotated (u-v, u+v) axes.
      clothBody = session.createCloth({
        origin: { x: 0, y: 0.027, z: -2.1 },
        du: { x: 2.1 / (SIM_N - 1), y: 0, z: 2.1 / (SIM_N - 1) },
        dv: { x: -2.1 / (SIM_N - 1), y: 0, z: 2.1 / (SIM_N - 1) },
        nu: SIM_N,
        nv: SIM_N,
        mass: 0.46,
        particleRadius: 0.018,
        gravityScale: 1.0,
        linearDamping: 4.2,
        edgeSoftness: { naturalFrequency: 24, dampingRatio: 0.88 },
        bendSoftness: { naturalFrequency: 4.8, dampingRatio: 0.84 },
        tensionOnly: true,
        pinnedParticles: clothPinned,
        friction: 0.76,
        restitution: 0.02,
        canSleep: true,
      })

      // Four custom ropes built with canonical wrapped/tied rest lengths so tied ribbon tails
      // drape down the parcel sides onto the woven mat with zero compression buckling or stretch.
      bandBodies.length = 0
      const savedAmounts = [...amounts], savedLoose = looseAmount, savedTie = tieAmount
      for (let i = 0; i < 4; i++) amounts[i] = 1
      looseAmount = 1; tieAmount = 1
      for (let b = 0; b < 4; b++) {
        const name = NAMES[b]!
        const canonicalPath = ribbonPathForState(name, undefined, 1, 1, 1, false)
        const pts = Array.from({ length: BAND_SIM_PARTICLES }, (_, j) => {
          const p = canonicalPath.getPoint(j / (BAND_SIM_PARTICLES - 1))
          return { x: p.x, y: p.y, z: p.z }
        })
        const body = session.createCustomRope({
          points: pts,
          closed: false,
          bending: true,
          wireCollision: true,
          pinnedParticles: [0],
          mass: 0.13,
          particleRadius: 0.016,
          gravityScale: 1.0,
          linearDamping: 3.6,
          edgeSoftness: { naturalFrequency: 30, dampingRatio: 0.86 },
          bendSoftness: { naturalFrequency: 6.2, dampingRatio: 0.80 },
          friction: 0.72,
          restitution: 0.02,
          canSleep: true,
        })
        bandBodies.push(body)
      }
      amounts.splice(0, 4, ...savedAmounts); looseAmount = savedLoose; tieAmount = savedTie

      rapierReady = true
      if (!reduced()) {
        resetPhysicsBodiesToAuthored()
        host.settle(48, applyBojagiForces)
        physicsStepped = true
        setShape('rapier')
      } else {
        setShape('resting')
      }
    },
  })

  function applyBojagiForces(_session: RapierSoftBodySession, _subDt: number) {
    refreshClothTargets()

    if (clothBody && clothBody.isValid()) {
      clothBody.resetForces(false)
      const pos = clothBody.particlePositions()
      const vel = clothBody.particleVelocities()
      const m = Math.max(clothBody.mass() / (SIM_N * SIM_N), 1e-4)

      for (let iu = 0; iu < SIM_N; iu++) {
        const u = (iu / (SIM_N - 1)) * 2 - 1
        for (let iv = 0; iv < SIM_N; iv++) {
          const v = (iv / (SIM_N - 1)) * 2 - 1
          const k = iu * SIM_N + iv
          const t = clothTargets[k]!
          const fold = clothFolds[k]!
          const px = pos[k * 3]!, py = pos[k * 3 + 1]!, pz = pos[k * 3 + 2]!
          const vx = vel[k * 3]!, vy = vel[k * 3 + 1]!, vz = vel[k * 3 + 2]!

          if (fold < 0.08) {
            // Open flat patchwork sheet: let real gravity drop the cloth onto the woven mat and
            // drape all four overhanging corners naturally over the raised mat rim onto the wood floor.
            const x0 = (u - v) * 1.05, z0 = (u + v) * 1.05
            const overMat = Math.abs(x0) > 0.96 || z0 > 1.20 || z0 < -1.00
            const kXZ = overMat ? 14 : 26
            const cXZ = 7.5
            clothBody.addParticleForce(k, {
              x: m * (kXZ * (t.x - px) - cXZ * vx),
              y: m * (-4.5 * vy),
              z: m * (kXZ * (t.z - pz) - cXZ * vz),
            }, false)
          } else {
            // Folded/wrapped flaps: soft wrap tension pulls linen over the parcel collider while
            // letting gravity cushion shoulder creases and overlap seams organically.
            const kWrap = THREE.MathUtils.lerp(54, 42, fold)
            const kY = THREE.MathUtils.lerp(56, 36, fold)
            const cWrap = 11.5
            const gravRelief = 9.81 * 0.65 * fold
            clothBody.addParticleForce(k, {
              x: m * (kWrap * (t.x - px) - cWrap * vx),
              y: m * (gravRelief + kY * (t.y - py) - cWrap * vy),
              z: m * (kWrap * (t.z - pz) - cWrap * vz),
            }, false)
          }
        }
      }
    }

    // Update cloth deltas from current step so band particle 0 anchors onto live cloth corner.
    extractClothDeltas()
    refreshBandTargets(true)

    for (let b = 0; b < bandBodies.length; b++) {
      const body = bandBodies[b]!
      if (!body.isValid()) continue
      body.resetForces(false)
      const f = amounts[b]!
      const startPt = bandTargets[b]![0]!
      body.setParticleKinematicTarget(0, { x: startPt.x, y: startPt.y, z: startPt.z })
      const isSideTail = b >= 2
      if (f < 0.85 || (isSideTail && looseAmount < 0.35)) {
        // Keep band particles aligned with open/pre-knot targets until the tied length engages.
        for (let j = 1; j < BAND_SIM_PARTICLES; j++) {
          const t = bandTargets[b]![j]!
          body.setParticlePosition(j, { x: t.x, y: t.y, z: t.z })
          body.setParticleVelocity(j, { x: 0, y: 0, z: 0 })
        }
        continue
      }

      const pos = body.particlePositions()
      const vel = body.particleVelocities()
      const m = Math.max(body.mass() / BAND_SIM_PARTICLES, 1e-4)

      for (let j = 1; j < BAND_SIM_PARTICLES; j++) {
        const s = j / (BAND_SIM_PARTICLES - 1)
        const t = bandTargets[b]![j]!
        const px = pos[j * 3]!, py = pos[j * 3 + 1]!, pz = pos[j * 3 + 2]!
        const vx = vel[j * 3]!, vy = vel[j * 3 + 1]!, vz = vel[j * 3 + 2]!

        if (isSideTail) {
          // Particles 0..9 stay guided cleanly through the top bojagi knot;
          // particles 10..15 (the free ribbon tails) drape freely under REAL gravity
          // over the parcel shoulders, down the sides, and onto the woven straw mat!
          const freeWeight = THREE.MathUtils.smoothstep(s, 0.56, 0.72)
          const kKnot = THREE.MathUtils.lerp(210, 0, freeWeight)
          const kTailXZ = freeWeight * THREE.MathUtils.lerp(7.5, 2.2, (s - 0.56) / 0.44)
          const cDamp = THREE.MathUtils.lerp(19, 4.2, freeWeight)
          const sideSign = b === 3 ? 1 : -1
          const shoulderPushX = freeWeight * (py > 0.522 ? sideSign * 2.2 : 0)
          const gravCancel = 9.81 * (1 - freeWeight)
          body.addParticleForce(j, {
            x: m * ((kKnot + kTailXZ) * (t.x - px) + shoulderPushX - cDamp * vx),
            y: m * (gravCancel + kKnot * (t.y - py) - cDamp * vy),
            z: m * ((kKnot + kTailXZ) * (t.z - pz) - cDamp * vz),
          }, false)
        } else {
          // Near & far front ribbons: keep knot crown clean and crisp, let outer tips drape
          // smoothly down onto the curved front shoulder of the wrapped parcel.
          const freeWeight = THREE.MathUtils.smoothstep(s, 0.48, 0.78)
          const kKnot = THREE.MathUtils.lerp(200, 7.0, freeWeight)
          const cDamp = THREE.MathUtils.lerp(18, 5.5, freeWeight)
          const gravCancel = 9.81 * (1 - freeWeight * 0.90)
          body.addParticleForce(j, {
            x: m * (kKnot * (t.x - px) - cDamp * vx),
            y: m * (gravCancel + kKnot * (1 - freeWeight) * (t.y - py) - cDamp * vy),
            z: m * (kKnot * (t.z - pz) - cDamp * vz),
          }, false)
        }
      }
    }
  }

  function extractClothDeltas() {
    if (!clothBody || !clothBody.isValid()) return
    const pos = clothBody.particlePositions()
    for (let k = 0; k < SIM_N * SIM_N; k++) {
      const t = clothTargets[k]!
      const fold = clothFolds[k]!
      let dx = pos[k * 3]! - t.x
      let dy = pos[k * 3 + 1]! - t.y
      let dz = pos[k * 3 + 2]! - t.z
      const maxD = fold < 0.08 ? 0.22 : 0.055
      const len = Math.hypot(dx, dy, dz)
      if (len > maxD && len > 1e-6) {
        const sc = maxD / len
        dx *= sc; dy *= sc; dz *= sc
      }
      clothDeltas[k * 3] = dx
      clothDeltas[k * 3 + 1] = dy
      clothDeltas[k * 3 + 2] = dz
    }
  }

  function surfaceNormalForRibbonPoint(p: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    // Smoothly align ribbon flatness with the parcel's vertical side walls when draping downward,
    // and horizontally flat when resting on top of the parcel or on the woven floor mat.
    const onWall = THREE.MathUtils.smoothstep(p.y, 0.062, 0.162) * (1 - THREE.MathUtils.smoothstep(p.y, 0.562, 0.672))
    const absX = Math.abs(p.x), absZ = Math.abs(p.z)
    if (onWall > 0.01 && (absX > 0.46 || absZ > 0.46)) {
      if (absX >= absZ) out.set(Math.sign(p.x) * onWall, 1 - onWall * 0.85, 0.12 * onWall)
      else out.set(0, 1 - onWall * 0.85, Math.sign(p.z) * onWall)
      return out.normalize()
    }
    return out.set(0, 1, 0)
  }

  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }

  const defaultShapeMode = (): ShapeMode =>
    rapierReady && physicsStepped && !reduced() && !dragging ? 'rapier' : reduced() ? 'resting' : 'authored'

  const setShape = (requestedMode: ShapeMode = defaultShapeMode()) => {
    const mode: ShapeMode = requestedMode === 'rapier'
      ? (rapierReady && physicsStepped && !reduced() && !dragging ? 'rapier' : reduced() ? 'resting' : 'authored')
      : requestedMode
    const live = mode === 'rapier'
    if (live) {
      refreshClothTargets()
      extractClothDeltas()
    }

    for (let i = 0; i < clothPosition.count; i++) {
      const p = liveClothPoint(clothUV.getX(i) * 2 - 1, clothUV.getY(i) * 2 - 1, mode)
      clothPosition.setXYZ(i, p.x, p.y, p.z)
    }
    updateGeometry(clothGeometry)

    for (const corner of corners) {
      const home = liveClothPoint(...corner.at, mode); corner.mesh.position.copy(home)
      for (let i = 0; i < corner.position.count; i++) {
        const p = liveClothPoint(corner.at[0] + (corner.uv.getX(i) - .5) * .075, corner.at[1] + (corner.uv.getY(i) - .5) * .075, mode).sub(home)
        corner.position.setXYZ(i, p.x, p.y + .012, p.z)
      }
      updateGeometry(corner.geometry)
    }

    for (let b = 0; b < ribbons.length; b++) {
      const ribbon = ribbons[b]!
      const startPt = liveClothPoint(...attachmentUV[ribbon.name]!, mode)
      let path: THREE.CatmullRomCurve3
      const useBody = live && amounts[b]! >= 0.85 && (b < 2 || looseAmount >= 0.35) && bandBodies[b]?.isValid()
      if (useBody) {
        const pos = bandBodies[b]!.particlePositions()
        const pts = bandLivePts[b]!
        pts[0]!.copy(startPt)
        for (let j = 1; j < BAND_SIM_PARTICLES; j++) {
          let x = pos[j * 3]!, y = pos[j * 3 + 1]!, z = pos[j * 3 + 2]!
          const inMat = Math.abs(x) <= 1.04 && z >= -1.08 && z <= 1.28
          y = Math.max(y, inMat ? 0.031 : -0.022)
          // Keep ribbon strictly outside the wrapped parcel box so it rests cleanly on top/sides.
          if (y > 0.022 && y < 0.654 && Math.abs(x) < 0.545 && Math.abs(z) < 0.545) {
            if (y > 0.562) y = 0.658
            else if (Math.abs(x) >= Math.abs(z)) x = (x >= 0 ? 1 : -1) * 0.548
            else z = (z >= 0 ? 1 : -1) * 0.548
          }
          pts[j]!.set(x, y, z)
        }
        path = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
      } else if (mode === 'resting') {
        path = restingRibbonPath(ribbon.name, startPt)
      } else {
        path = ribbonPathForState(ribbon.name, startPt)
      }

      attachmentMarkers[ribbon.name]!.position.copy(path.getPoint(0))
      for (let i = 0; i < ribbon.position.count; i++) {
        const t = ribbon.uv.getX(i), p = path.getPoint(t), tangent = path.getTangent(t)
        surfaceNormalForRibbonPoint(p, tmpNormal)
        tmpAcross.crossVectors(tangent, tmpNormal)
        if (tmpAcross.lengthSq() < 1e-8) tmpAcross.set(-tangent.z, 0, tangent.x)
        tmpAcross.normalize().multiplyScalar((ribbon.uv.getY(i) - .5) * .105)
        p.add(tmpAcross)
        ribbon.position.setXYZ(i, p.x + tmpNormal.x * .008, p.y + tmpNormal.y * .008, p.z + tmpNormal.z * .008)
      }
      updateGeometry(ribbon.geometry)
      if (ribbon.name === 'right' || ribbon.name === 'left') {
        const bandTip = tips[ribbon.name === 'left' ? 0 : 1]!
        const endPt = path.getPoint(1), tangent = path.getTangent(1).normalize()
        surfaceNormalForRibbonPoint(endPt, tmpNormal)
        tmpAcross.crossVectors(tangent, tmpNormal)
        if (tmpAcross.lengthSq() < 1e-8) tmpAcross.set(-tangent.z, 0, tangent.x)
        tmpAcross.normalize()
        const up = new THREE.Vector3().crossVectors(tmpAcross, tangent).normalize()
        bandTip.position.copy(endPt).addScaledVector(tangent, .105).addScaledVector(up, .008)
        const inMat = Math.abs(bandTip.position.x) <= 1.04 && bandTip.position.z >= -1.08 && bandTip.position.z <= 1.28
        bandTip.position.y = Math.max(bandTip.position.y, inMat ? 0.037 : -0.018)
        tmpBasisM.makeBasis(tangent, up, tmpAcross)
        bandTip.quaternion.setFromRotationMatrix(tmpBasisM)
      }
    }
    matrices()
  }

  const pose = (step: number, amount = 0) => {
    for (let i = 0; i < 4; i++) amounts[i] = step > i ? 1 : step === i ? amount : 0
    looseAmount = step > 4 ? 1 : step === 4 ? amount : 0
    tieAmount = step > 5 ? 1 : step === 5 ? amount : 0
    const dTie = tieAmount - prevTieAmount
    prevTieAmount = tieAmount
    if (rapierReady && !reduced() && Math.abs(dTie) > 1e-4) {
      host.wakeUp()
      // Subtle physical tug impulse on left/right free tails as the bow cinches tight.
      for (const b of [2, 3] as const) {
        const body = bandBodies[b]
        if (!body?.isValid()) continue
        const m = Math.max(body.mass() / BAND_SIM_PARTICLES, 1e-4)
        const side = b === 3 ? 1 : -1
        for (let j = 10; j < BAND_SIM_PARTICLES; j++) {
          const w = (j - 9) / (BAND_SIM_PARTICLES - 10)
          body.applyParticleImpulse(j, { x: side * m * 2.2 * dTie * w, y: m * 0.6 * dTie * w, z: m * 0.25 * dTie * w }, true)
        }
      }
    }
  }

  const restore = (reseedPhysics = false) => {
    heldOffset.set(0, 0, 0)
    pose(at)
    if (reseedPhysics && rapierReady && !reduced()) {
      resetPhysicsBodiesToAuthored()
      host.settle(36, applyBojagiForces)
      setShape('rapier')
      return
    }
    setShape(reduced() ? 'resting' : 'authored')
  }

  const targets = [...corners.map(c => c.mesh), ...tips]
  const dropPositions: XYZ[] = [[0, .772, .10], [0, .772, -.10], [-.10, .772, 0], [.10, .772, 0], [.38, .772, .08], [1.08, .432, .17]]
  const coverageSizes = [[.82, .60], [.82, .60], [.60, .82], [.60, .82]] as const
  const coverageOutlines: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>[] = []
  const drops = dropPositions.map((p, n) => {
    // Area guides describe where cloth can cover the lid. The final pull has
    // only an arrow cue: its endpoint is a suggestion, never a success test.
    const geometry = n < 4 ? new THREE.PlaneGeometry(...coverageSizes[n]!) : new THREE.PlaneGeometry(.32, .16)
    const marker = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xf4c55b, transparent: true, opacity: n === 5 ? 0 : .30, depthWrite: false, side: THREE.DoubleSide }))
    if (n < 4) {
      const [width, depth] = coverageSizes[n]!, border = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-width / 2, -depth / 2], [width / 2, -depth / 2], [width / 2, depth / 2], [-width / 2, depth / 2]].map(([x, y]) => new THREE.Vector3(x, y, .002))), new THREE.LineBasicMaterial({ color: 0xc58a32, transparent: true, opacity: .9 }))
      border.name = `bojagi-coverage-outline-${n}`; marker.add(border); coverageOutlines.push(border)
    }
    marker.name = `bojagi-drop-${n}`; marker.position.set(...p); marker.rotation.x = -Math.PI / 2; marker.userData.toonSurface = { outline: false }; world.add(marker); return marker
  })
  const enabled = (step: number) => () => inputActive() && !motion && at === step
  const cues: InteractionCue[] = targets.map((_, n) => ({ kind: 'drag', label: LABELS[n]!, targetLabel: DESTINATIONS[n], anchor: GRIP, destination: drops[n], priority: 3, enabled: enabled(n) }))
  const removeCues = targets.map((object, n) => addInteractionCue(object, cues[n]!))
  const ray = createPointerRay(canvas, camera), touch = createTouchTarget(canvas, camera, scene), down = new THREE.Vector2(), from = new THREE.Vector2(), to = new THREE.Vector2(), plane = new THREE.Plane(), held = new THREE.Vector3()
  const tailOffset = new THREE.Vector3()
  let enoughPull = false
  const oppositeTail = new THREE.Vector3(), pullOrigin = new THREE.Vector3(), pullAxis = new THREE.Vector3()
  let restSpan = 0
  const project = (p: THREE.Vector3) => { const r = canvas.getBoundingClientRect(), q = p.clone().project(camera); return new THREE.Vector2(r.left + (q.x + 1) * r.width / 2, r.top + (1 - q.y) * r.height / 2) }
  const inside = (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height }
  const bandPoint = (band: number, index: number) => {
    const ribbon = ribbons[band]!, p = ribbon.position
    return ribbon.mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(p, index).add(new THREE.Vector3().fromBufferAttribute(p, index + bandSegments + 1)).multiplyScalar(.5))
  }
  const clothCovered = () => {
    const corner = corners[at]!, center = drops[at]!.position, [width, depth] = coverageSizes[at]!
    let covered = 0
    // Count the real reinforced patch, not the pointer or a screen-space radius.
    for (let i = 0; i < corner.position.count; i++) {
      const p = corner.mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(corner.position, i))
      if (Math.abs(p.x - center.x) <= width / 2 && Math.abs(p.z - center.z) <= depth / 2 && p.y >= .652 && p.y <= .942) covered++
    }
    return covered / corner.position.count >= .6
  }
  const bandsCrossed = () => {
    // The two rendered strips must overlap on the lid, with enough height
    // clearance to be laid over one another, rather than touching the mat.
    const right = Array.from({ length: bandSegments + 1 }, (_, i) => bandPoint(3, i))
    for (let i = 3; i <= bandSegments; i++) {
      const p = bandPoint(2, i)
      if (p.x < .045 || p.x > .48 || Math.abs(p.z) > .45 || p.y < .657 || p.y > .962) continue
      if (right.some(q => Math.hypot(p.x - q.x, p.z - q.z) < .085 && Math.abs(p.y - q.y) < .12)) return true
    }
    return false
  }
  const knotTight = () => {
    // These vertices lie at the opposing bends of the visible inner loop.
    // The free tail's offset cannot reduce this measured width.
    return Math.abs(bandPoint(2, 11).x - bandPoint(3, 11).x) <= .24
  }
  const readyToRelease = () => at < 4 ? clothCovered() : at === 4 ? bandsCrossed() : (!variantB || enoughPull) && knotTight()
  const moveShape = (x: number, y: number) => {
    const path = to.clone().sub(from), fraction = new THREE.Vector2(x - down.x, y - down.y).dot(path) / Math.max(path.lengthSq(), 1)
    heldOffset.set(0, 0, 0)
    if (!ray.aim(x, y).ray.intersectPlane(plane, held)) return false
    // Only folding uses the authored lift path. A band crossing stays open
    // until accepted; tightening responds to tension against the other tail.
    if (variantB && at === 5) {
      held.add(tailOffset)
      enoughPull = fraction * path.length() >= Math.min(12, .35 * path.length())
    }
    const outward = held.clone().sub(pullOrigin).dot(pullAxis) > 0
    const tension = at === 5 && outward ? THREE.MathUtils.clamp((held.distanceTo(oppositeTail) - restSpan) / .30, 0, 1) : 0
    const dragMode: ShapeMode = reduced() ? 'resting' : 'authored'
    pose(at, at < 4 ? THREE.MathUtils.clamp(fraction, 0, 1) : tension); setShape(dragMode)
    heldOffset.copy(held).sub(targets[at]!.localToWorld(new THREE.Vector3(...GRIP))); setShape(dragMode)
    return true
  }
  const showReadiness = (ready: boolean) => {
    drops[at]!.material.color.setHex(ready ? 0xa7d0a0 : 0xf4c55b)
    coverageOutlines[at]?.material.color.setHex(ready ? 0x5d9d69 : 0xc58a32)
    cues[at]!.label = ready ? READY[at]! : LABELS[at]!
    cues[at]!.targetLabel = ready ? undefined : DESTINATIONS[at]
    setSafeText(ui.hintEl, ready ? READY[at]! : HINTS[at]!, safe)
  }
  const nearestHit = (x: number, y: number) => {
    const meshes: THREE.Object3D[] = []
    scene.traverseVisible(object => {
      const mesh = object as THREE.Mesh; if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      if (materials.some(m => m.visible && (!m.transparent || m.opacity >= 1))) meshes.push(object)
    })
    return ray.aim(x, y).intersectObjects(meshes, false)[0]?.object
  }
  const canPickUp = (x: number, y: number) => {
    if (!inside(x, y)) return false
    const target = targets[at]!, band = ribbons[at < 4 ? at : at === 4 ? 2 : 3]!.mesh
    if (touch.hit(x, y, target, { radius: 22, ignore: [cloth, band] })) return true
    const object = nearestHit(x, y)
    if (object === target) return true
    const anchor = project(target.localToWorld(new THREE.Vector3(...GRIP)))
    // The 44px cue also accepts the visible adjoining cloth or sewn band.
    // An opaque object over it, another corner, or empty space still rejects.
    return Math.hypot(x - anchor.x, y - anchor.y) <= 22 && (object === cloth || object === band)
  }
  const reset = () => { dragging = moved = invalid = false; if (!motion && !disposed) { restore(false); sync() } }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) { if (motion || at >= 6 || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); return canPickUp(x, y) },
    onStart(x, y) {
      if (!prepareInput()) { pointer.cancel(); return }
      down.set(x, y); dragging = true; moved = invalid = false
      const source = targets[at]!.localToWorld(new THREE.Vector3(...GRIP))
      from.copy(project(source)); to.copy(project(drops[at]!.getWorldPosition(new THREE.Vector3())))
      if (at < 5) plane.set(new THREE.Vector3(0, 1, 0), -.772)
      else {
        plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), source)
        if (variantB) {
          if (!ray.aim(x, y).ray.intersectPlane(plane, held)) { pointer.cancel(); return }
          tailOffset.copy(source).sub(held)
          enoughPull = false
        }
        oppositeTail.copy(tips[0]!.localToWorld(new THREE.Vector3(...GRIP))); restSpan = source.distanceTo(oppositeTail)
        pullOrigin.copy(source); pullAxis.copy(source).sub(oppositeTail).normalize()
      }
    },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; pointer.cancel(); return }
      moved ||= Math.hypot(x - down.x, y - down.y) > 2
      showReadiness(moveShape(x, y) && moved && !invalid && inside(x, y) && readyToRelease())
      if (at < 5 && moved && !invalid && inside(x, y) && readyToRelease() && pointer.finish()) { dragging = false; begin(true) }
    },
    onRelease(x, y) {
      const valid = dragging && moved && !invalid && Number.isFinite(x) && Number.isFinite(y) && inside(x, y) && moveShape(x, y) && readyToRelease()
      dragging = false; if (valid) begin(); else reset()
    }, onCancel: reset,
  })
  const sync = () => {
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at, 6); ui.actionBtn.hidden = at >= 6; ui.actionBtn.disabled = !inputActive() || !!motion || at >= 6
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 6 ? 'auto' : 'none'
    drops.forEach((drop, n) => { drop.visible = active() && !motion && at === n; drop.material.color.setHex(0xf4c55b); coverageOutlines[n]?.material.color.setHex(0xc58a32) })
    cues.forEach((cue, n) => { cue.label = LABELS[n]!; cue.targetLabel = DESTINATIONS[n] })
    setSafeText(ui.actionBtn, LABELS[Math.min(at, 5)]!, safe)
    setSafeText(ui.hintEl, motion ? COPY.settling : at < 6 ? HINTS[at]! : COPY.done, safe)
  }
  function withHostCallbacks(work: () => void) { notifying = true; callbackVersion = lifecycleVersion; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const revision = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && revision === lifecycleVersion }
  function reportStep() {
    ctx.onVariantChange?.(`bojagi-step-${at}`)
    if (disposed) return
    if (at === 4 || at === 5 || at === 6) ctx.onProgress?.(checkpoint(at))
  }
  function settle() {
    if (!inputActive() || !motion) return
    const step = motion.step; at = step + 1; motion = null
    heldOffset.set(0, 0, 0); pose(at)
    if (rapierReady && !reduced()) {
      host.wakeUp()
      setShape('rapier')
    } else {
      setShape(reduced() ? 'resting' : 'authored')
    }
    if (at === 4) resize()
    withHostCallbacks(() => {
      reportStep(); if (!callbackActive()) return
      ctx.haptic?.(step === 5 ? 'heavy' : 'medium'); if (!callbackActive()) return
      feedback.impact({ freqs: step === 5 ? [294, 392] : step === 4 ? [329.63, 440] : [392, 523.25], duration: step === 5 ? .19 : step === 4 ? .14 : .10, gain: .009, type: 'sine' })
      if (at === 6 && callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    })
  }
  function begin(arrived = false) {
    if (!inputActive() || (pointer.isBusy() && !arrived) || motion || at >= 6) return
    const amount = at < 4 ? amounts[at]! : at === 4 ? looseAmount : tieAmount
    motion = { step: at, time: 0, amount, offset: heldOffset.clone() }; sync()
    if (rapierReady && !reduced()) host.wakeUp()
    if (reduced()) settle()
  }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at >= 6 || !prepareInput()) return; begin() }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera), targetPoint = new THREE.Vector3(0, .402, .25), direction = new THREE.Vector3(.16, 2.6, 1.2).normalize()
    camera.position.copy(targetPoint).add(direction); camera.lookAt(targetPoint); camera.updateMatrixWorld(true)
    const inverseView = camera.quaternion.clone().invert(), tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), p = new THREE.Vector3()
    const saved = { step: at, amounts: [...amounts], looseAmount, tieAmount, heldOffset: heldOffset.clone() }
    heldOffset.set(0, 0, 0)
    const close = saved.step >= 4, stages = close ? [4, 5, 6] : [0, 1, 2, 3, 4, 5, 6]
    let distance = close ? 2 : 3.5
    for (const step of stages) {
      at = step; pose(step); setShape('authored')
      world.traverse(o => {
        const mesh = o as THREE.Mesh; if (!mesh.geometry || close && /^bojagi-(woven-mat|weft-|warp-)/.test(mesh.name)) return
        const vertices = mesh.geometry.getAttribute('position')
        for (let i = 0; i < vertices.count; i++) {
          p.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).sub(targetPoint).applyQuaternion(inverseView)
          distance = Math.max(distance, p.z + Math.abs(p.x) / (tangent * aspect * .89), p.z + Math.abs(p.y) / (tangent * .89))
        }
      })
    }
    at = saved.step; amounts.splice(0, 4, ...saved.amounts); looseAmount = saved.looseAmount; tieAmount = saved.tieAmount; heldOffset.copy(saved.heldOffset)
    setShape()
    camera.position.copy(targetPoint).addScaledVector(direction, distance); camera.lookAt(targetPoint); matrices()
  }
  restore(false); sync()
  subjectFinish.apply(world, 'korean-bojagi-wrap-surface', [
    [cloth, `
      vec2 d=min(abs(U-vec2(.21,.29)),min(abs(U-vec2(.48,.54)),abs(U-vec2(.73,.78))));
      float seam=min(d.x,d.y);
      col=mix(vec3(L),col,1.27)*(.77+.21*keyLight+.19*U.y);
      col+=.09*(wash(U*246.)-.5)+.103*ribbon(seam-.014,.003)+.12*rim;
    `],
    [bandMaterial, subjectFinish.dye(0xe47a25, 0xffdc85, 'keyLight') + subjectFinish.fibres],
    [cream, subjectFinish.dye(0xd39967, 0xfff2c7, '.51+P.x*.56-P.z*.64')],
  ])
  return {
    start() {
      if (started || disposed) return
      started = true
      lastReduced = reduced()
      const initial = ctx.initialProgress ?? 0, progress = Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0
      const match = /^bojagi-step-([0-7])$/.exec(ctx.initialVariant ?? ''), saved = match ? Math.min(6, Number(match[1])) : -1
      at = saved >= 0 && checkpoint(saved) === progress ? saved : [0, 4, 5, 6][progress]!
      restore(false); resize()
      if (!lastReduced) {
        rapierRequested = true
        void host.start()
      }
      stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) { lifecycleVersion++; pointer.cancel(); if (!suspended) { suspended = true; sync() }; return }
      if (notifying) return
      if (suspended) { suspended = false; sync() }
      const isReduced = reduced()
      if (isReduced !== lastReduced) {
        lastReduced = isReduced
        if (isReduced) {
          setShape('resting')
        } else if (!rapierRequested) {
          rapierRequested = true
          setShape('authored')
          void host.start()
        } else if (rapierReady && clothBody) {
          resetPhysicsBodiesToAuthored()
          host.wakeUp()
          host.settle(36, applyBojagiForces)
          physicsStepped = true
          setShape('rapier')
        } else {
          setShape('authored')
        }
      }
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      if (motion) {
        motion.time = isReduced ? 1 : Math.min(1, motion.time + delta / .62)
        const t = ease(motion.time); pose(motion.step, THREE.MathUtils.lerp(motion.amount, 1, t)); heldOffset.copy(motion.offset).multiplyScalar(1 - t)
        if (!rapierReady || isReduced) setShape(isReduced ? 'resting' : 'authored')
        if (motion.time === 1) settle()
      }
      if (!isReduced && !dragging && rapierReady && clothBody) {
        const stepped = host.step(delta, applyBojagiForces)
        if (stepped || (motion && physicsStepped)) {
          physicsStepped = true
          setShape('rapier')
        }
      }
      if (active()) { matrices(); style.render() }
    },
    dispose() {
      if (disposed) return
      disposed = true; lifecycleVersion++
      clothBody = null; bandBodies.length = 0; rapierRequested = false; rapierReady = false; physicsStepped = false
      host.dispose()
      pointer.dispose(); stopResize(); feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); disposeTree(world)
      patchwork.dispose(); matSuite.dispose(); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

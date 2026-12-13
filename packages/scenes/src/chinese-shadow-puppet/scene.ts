import { isInteractionB } from '@wbr/shared/interaction-variant'
import * as subjectFinish from '../part-finishes'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createTouchTarget } from '../touch-target'
import { createQuietEnding } from '../quiet-ending'
import { completesDirectionalDrag } from '../directional-drag'
import { addStageLights, CEL_STYLE, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, setSafeText, sizeStage } from '../procedural-kit'
import { addCrescentHole, addLeafHole, createCutPaperGeometry, createPaperCraftTextures, createPiercedPaperMaterial, type CutPaperGeometryOptions } from './paper-craft'

const COPY = {
  title: '影偶小戏', lift: '握住下方主杆，向上轻提，让彩色小鸟的影子登上布幕。',
  turn: '握住右侧翼杆，向右轻移，让小鸟舒展开一片镂空翅膀。',
  quiet: '轻点彩色小鸟静看，或写一句心意后点「写好了」。',
  returning: '轻点小鸟，回看布幕上这一刻的光影。', done: '留一幕温暖在日常。',
  lifting: '主杆轻提，小鸟和它的影子一同升起…', turning: '翼杆牵动关节，镂空翅膀慢慢舒展…',
} as const
type Checkpoint = 0 | 1 | 2 | 3
type XYZ = [number, number, number]
const ease = (t: number) => t * t * (3 - 2 * t)
const GRIP_ANCHOR: XYZ = [0, 0, .075], QUIET_ANCHOR: XYZ = [.16, 0, .028]
const SCREEN_Z = -.16

/** An original public craft appreciation: pierced paper bird, rods and cloth. */
export function createChineseShadowPuppet(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared, gestures } = ctx, safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  let started = false, disposed = false, suspended = false, notifying = false, at: Checkpoint = 0
  let stopResize = () => {}, writer: GestureHandle | null = null, lifecycleVersion = 0
  let motion: { step: 0 | 1; time: number; lift: number; turn: number } | null = null
  const previous = new THREE.Vector2()
  let pathLength = 0
  let dragging = false, maxTravel = 0, maxCross = 0, moved = 0, maxAlong = 0, minAlong = 0, backtrack = 0, liftAmount = 0, turnAmount = 0
  const returning = ctx.returning === true, active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const inputActive = () => active() && !notifying, reduced = () => ctx.isReducedMotion?.() ?? false
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => active() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: '向上提起主杆' }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const wishSlot = document.createElement('div'); wishSlot.className = 'scene-wish-slot'; overlay.append(wishSlot)
  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'chinese-shadow-puppet', label: COPY.title }); style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const nightStage = ctx.stage !== 'day'
  const lights = addStageLights(scene, nightStage ? 'night' : 'day', { sky: 0xece4f8, ground: 0x9888ac, key: 0xffebd0, rim: 0xfadce8, keyPosition: [1, 4, 5], keyIntensity: 1.3, rimIntensity: .48 })
  if (nightStage) {
    lights.ambient.color.setHex(0xe4d4f4)
    lights.ambient.intensity = 0.52
    lights.hemi.color.setHex(0xdcd2ff)
    lights.hemi.groundColor.setHex(0x9c80ac)
    lights.hemi.intensity = 0.66
    lights.key.color.setHex(0xffe8f2)
    lights.key.position.set(1, 4, 5)
    lights.key.intensity = 0.88
    lights.rim.color.setHex(0xffd6c2)
    lights.rim.intensity = 0.58
  }
  const world = new THREE.Group(); world.name = 'shadow-theatre'; scene.add(world)
  const rig = new THREE.Group(); rig.name = 'shadow-puppet-rig'; world.add(rig)
  const mat = (color: number, roughness = .84, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: .44, side: THREE.DoubleSide })
  const paperTextures = createPaperCraftTextures(256)
  const timber = mat(0x9e7a64), edges = mat(0xca966e), gold = mat(0xf2ca72), bambooRod = mat(0xe2ba7e, .76, 0), brass = mat(0xe2bc7a, .50, .30)
  // Thin dyed pierced-paper materials using shared ritual-optics sheet paper shading + subtle night backlighting.
  const tealPaper = createPiercedPaperMaterial(paperTextures, 0x48b2aa, 0x52a89c, .16, .48)
  const redPaper = createPiercedPaperMaterial(paperTextures, 0xe86e5c, 0xe06852, .19, .52)
  const amberPaper = createPiercedPaperMaterial(paperTextures, 0xf5c46a, 0xe8a84a, .20, .54)
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, p: XYZ, parent: THREE.Object3D = world) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.position.set(...p); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  const box = (name: string, size: XYZ, p: XYZ, material: THREE.Material, parent: THREE.Object3D = world) => add(name, new RoundedBoxGeometry(...size, 3, Math.min(.028, ...size.map(n => n / 3))), material, p, parent)
  for (const side of [-1, 1]) {
    box(`shadow-post-${side}`, [.16, 3.12, .19], [side * 1.64, 1.64, -.18], timber)
    box(`shadow-foot-${side}`, [.43, .16, 1.34], [side * 1.64, .08, -.18], timber)
    box(`shadow-foot-cap-${side}`, [.45, .05, .18], [side * 1.64, .17, -.18], edges)
    box(`shadow-post-inlay-${side}`, [.032, 2.38, .018], [side * 1.64, 1.82, -.073], gold)
  }
  box('shadow-top-beam', [3.56, .22, .24], [0, 3.18, -.18], edges)
  box('shadow-top-inlay', [3.28, .035, .026], [0, 3.20, -.047], gold)
  box('shadow-bottom-beam', [3.24, .14, .20], [0, .64, -.18], edges)
  // An unlit woven textile gradient avoids the host's cel band swallowing the shadow.
  const clothGeometry = new THREE.PlaneGeometry(3.10, 2.36, 28, 24), clothColors: number[] = []
  const clothPositions = clothGeometry.getAttribute('position'), centerColor = new THREE.Color(0xfff2c8), edgeColor = new THREE.Color(0xdcb892)
  for (let i = 0; i < clothPositions.count; i++) {
    const cx = clothPositions.getX(i), cy = clothPositions.getY(i)
    const beamDist = Math.min(1, Math.hypot((cx + .14) / 1.72, (cy + .02) / 1.48))
    const frameEdge = Math.max(Math.abs(cx) / 1.55, Math.abs(cy) / 1.18)
    const hemShade = THREE.MathUtils.smoothstep(frameEdge, .82, 1.0) * .16
    const weave = .003 * Math.sin(cx * 37) * Math.sin(cy * 41)
    const color = centerColor.clone().lerp(edgeColor, THREE.MathUtils.clamp(beamDist * .34 + hemShade + Math.sin(i * 13.2) * .01 + weave, 0, .90))
    clothColors.push(color.r, color.g, color.b)
  }
  clothGeometry.setAttribute('color', new THREE.Float32BufferAttribute(clothColors, 3))
  const cloth = add('shadow-cloth', clothGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, map: paperTextures.clothWeaveMap, side: THREE.DoubleSide }), [0, 1.89, SCREEN_Z - .012]); cloth.userData.toonSurface = { outline: false }; cloth.castShadow = false
  const stitchMat = new THREE.MeshBasicMaterial({ color: 0xd2b898 })
  for (let i = 0; i < 27; i++) for (const y of [.76, 3.02]) {
    const stitch = box(`shadow-stitch-${i}-${y}`, [.035, .006, .004], [-1.44 + i * .11, y, SCREEN_Z - .006], stitchMat)
    stitch.userData.toonSurface = { outline: false }
  }
  // The visible luminous aperture is the mathematical projection origin.
  const lightPosition = new THREE.Vector3(-.75, 1.80, 3.10)
  box('shadow-lamp-base', [.52, .12, .43], [-.75, .08, 3.10], timber)
  add('shadow-lamp-stem', new THREE.CylinderGeometry(.034, .045, 1.48, 24), brass, [-.75, .86, 3.10])
  const lamp = new THREE.Group(); lamp.name = 'shadow-lamp'; lamp.position.copy(lightPosition); world.add(lamp)
  const shade = add('shadow-lamp-shade', new THREE.CylinderGeometry(.22, .13, .30, 32, 1, true), brass, [0, 0, .11], lamp); shade.rotation.x = Math.PI / 2
  const source = add('shadow-light-source', new THREE.SphereGeometry(.085, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffecb4 }), [0, 0, 0], lamp); source.castShadow = false
  // Warm backstage lamp reaches the pierced paper bird and rim-lights its thin cut edges without washing out the night courtyard.
  const lampLight = new THREE.PointLight(0xffdfa8, 2.3, 6.4, 1.65); lampLight.position.copy(lightPosition); world.add(lampLight)
  // Soft local screen-bounce backlight behind the puppet drives ritual-optics thin-paper diffuse transmission.
  const screenGlowLight = new THREE.PointLight(0xffe2b4, 1.45, 2.8, 1.9); screenGlowLight.position.set(-.18, 1.82, .05); world.add(screenGlowLight)
  const bird = new THREE.Group(); bird.name = 'shadow-bird'; rig.add(bird)
  const shape = (points: [number, number][]) => { const s = new THREE.Shape(); points.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s }
  const hole = (s: THREE.Shape, x: number, y: number, rx: number, ry = rx, angle = 0) => { const h = new THREE.Path(); h.absellipse(x, y, rx, ry, 0, Math.PI * 2, true, angle); s.holes.push(h) }
  type ShadowTone = { layer: number; core: THREE.Color; edge: THREE.Color }
  const shadowTones = new Map<THREE.Mesh, ShadowTone>()
  const PAPER_MAIN_T = .0044, PAPER_LAYER_T = .0034
  // Cohesive warm-lamp shadow family: thin colored paper passes a warm pastel undertone, while solid rods/grips cast soft plum-cocoa shadows.
  const paperShadow = {
    teal: { core: new THREE.Color(0x5e6a68), edge: new THREE.Color(0x505c5e) },
    red: { core: new THREE.Color(0x885650), edge: new THREE.Color(0x724848) },
    amber: { core: new THREE.Color(0x9a7652), edge: new THREE.Color(0x806246) },
    opaque: { core: new THREE.Color(0x5e4a4c), edge: new THREE.Color(0x4f3e44) },
  }
  const tagShadow = (mesh: THREE.Mesh, layer: number, kind: keyof typeof paperShadow) => {
    shadowTones.set(mesh, { layer, ...paperShadow[kind] }); return mesh
  }
  const cut = (
    name: string,
    s: THREE.Shape,
    material: THREE.Material,
    p: XYZ,
    parent: THREE.Object3D = bird,
    options: Partial<CutPaperGeometryOptions> = {},
  ) => {
    const geometry = createCutPaperGeometry(s, { depth: options.depth ?? PAPER_MAIN_T, ...options })
    const mesh = add(name, geometry, material, p, parent); mesh.userData.toonSurface = { outline: false, shading: 'smooth' }; return mesh
  }
  const bodyShape = new THREE.Shape()
  bodyShape.moveTo(-.57, .06); bodyShape.bezierCurveTo(-.37, -.32, .16, -.33, .37, -.06)
  bodyShape.quadraticCurveTo(.46, .02, .47, .13); bodyShape.quadraticCurveTo(.67, .09, .70, .28)
  bodyShape.lineTo(.92, .28); bodyShape.lineTo(.70, .39); bodyShape.bezierCurveTo(.64, .59, .38, .59, .32, .37)
  bodyShape.bezierCurveTo(.10, .36, -.17, .30, -.57, .06); bodyShape.closePath()
  hole(bodyShape, .53, .36, .042, .042)
  addCrescentHole(bodyShape, -.34, -.04, .068, .028, .22)
  for (const [x, y, hl, hw, angle] of [
    [-.19, -.13, .052, .028, -.16],
    [-.02, -.14, .054, .029, .05],
    [.13, -.12, .046, .025, .36],
    [.01, .16, .058, .029, .18],
    [.20, .22, .056, .028, .35],
    [.37, .28, .036, .019, .58],
  ]) addLeafHole(bodyShape, x!, y!, hl!, hw!, angle!)
  const body = tagShadow(cut('shadow-bird-body', bodyShape, tealPaper, [0, 0, 0], bird, {
    depth: PAPER_MAIN_T,
    uvOffset: [2.1, 1.7],
    pinShadows: [[-.22, .07, .11, .15], [.12, -.13, .085, .13]],
    curl: (x, y) => -.0025 * Math.pow(Math.max(0, -.15 - x), 1.6) + .0016 * Math.sin((x + .2) * 3.1) * Math.cos(y * 2.8),
  }), 4, 'teal')
  const chestShape = new THREE.Shape()
  chestShape.moveTo(.34, .18); chestShape.quadraticCurveTo(.41, .15, .43, .12)
  chestShape.quadraticCurveTo(.41, .03, .37, -.04); chestShape.quadraticCurveTo(.32, -.10, .25, -.15)
  chestShape.quadraticCurveTo(.23, -.05, .25, .04); chestShape.quadraticCurveTo(.28, .12, .34, .18); chestShape.closePath()
  addLeafHole(chestShape, .33, .03, .034, .015, 1.05)
  tagShadow(cut('shadow-bird-chest', chestShape, redPaper, [0, 0, .0049], bird, {
    depth: PAPER_LAYER_T,
    uvOffset: [3.4, 2.2],
  }), 5, 'red')
  tagShadow(cut('shadow-bird-beak', shape([[.70, .28], [.92, .28], [.70, .39]]), amberPaper, [0, 0, .0049], bird, {
    depth: .0032,
    uvOffset: [1.5, 2.9],
  }), 5, 'amber')
  for (let i = 0; i < 3; i++) {
    const feather = shape([
      [-.42, .03],
      [-1.02 + i * .06, -.09 - i * .16],
      [-.93 + i * .07, -.17 - i * .155],
      [-.91 + i * .08, -.26 - i * .15],
      [-.32, -.12],
    ])
    addLeafHole(feather, -.70 + i * .055, -.145 - i * .13, .092, .020, .30 + i * .22)
    tagShadow(cut(`shadow-tail-${i}`, feather, i % 2 ? redPaper : amberPaper, [0, 0, -.0038 - i * .0036], bird, {
      depth: PAPER_LAYER_T,
      uvOffset: [2.7 + i * .6, 1.2 + i * .4],
      curl: x => (-.0075 - i * .002) * Math.pow(THREE.MathUtils.clamp((-.42 - x) / .60, 0, 1), 1.8),
    }), 2 - i, i % 2 ? 'red' : 'amber')
  }
  for (let i = 0; i < 3; i++) {
    const crest = shape([[.39 + i * .07, .48], [.28 + i * .09, .72 - i * .015], [.39 + i * .08, .66], [.47 + i * .07, .48]])
    if (i === 1) addLeafHole(crest, .44, .585, .042, .011, 1.38)
    tagShadow(cut(`shadow-crest-${i}`, crest, amberPaper, [0, 0, -.0038 - i * .0018], bird, {
      depth: .0032,
      uvOffset: [4.1 + i * .5, 2.4],
      curl: (_x, y) => (.005 + i * .0012) * Math.pow(THREE.MathUtils.clamp((y - .48) / .24, 0, 1), 1.7),
    }), 3, 'amber')
  }
  const wing = new THREE.Group(); wing.name = 'shadow-wing'; wing.position.set(-.22, .07, .0115); bird.add(wing)
  const wingShape = new THREE.Shape(); wingShape.moveTo(.09, .04); wingShape.quadraticCurveTo(-.12, .15, -.36, -.04)
  wingShape.quadraticCurveTo(-.58, -.19, -.77, -.28)
  wingShape.quadraticCurveTo(-.716, -.313, -.61, -.31)
  wingShape.lineTo(-.70, -.40)
  wingShape.quadraticCurveTo(-.627, -.418, -.53, -.38)
  wingShape.quadraticCurveTo(-.56, -.415, -.58, -.48)
  wingShape.bezierCurveTo(-.29, -.483, -.016, -.263, .09, .04); wingShape.closePath()
  addLeafHole(wingShape, -.08, -.02, .032, .015, .44)
  for (const [x, y, hl, hw, angle] of [[-.22, -.10, .086, .025, .42], [-.37, -.19, .106, .024, .42], [-.49, -.29, .104, .024, .32]]) {
    addLeafHole(wingShape, x!, y!, hl!, hw!, angle!)
  }
  tagShadow(cut('shadow-wing-feather', wingShape, redPaper, [0, 0, 0], wing, {
    depth: PAPER_MAIN_T,
    uvOffset: [1.3, 3.2],
    pinShadows: [[0, 0, .095, .17], [-.43, -.23, .08, .13]],
    curl: (x, y) => .0065 * Math.pow(THREE.MathUtils.clamp((-.08 - x - y * .25) / .72, 0, 1), 1.85),
  }), 6, 'red')
  const hinge = tagShadow(add('shadow-wing-hinge', new THREE.CylinderGeometry(.024, .024, .024, 24), brass, [0, 0, -.003], wing), 8, 'opaque'); hinge.rotation.x = Math.PI / 2; hinge.userData.toonSurface = { outline: false }
  const mainJoint = tagShadow(add('shadow-main-joint', new THREE.SphereGeometry(.021, 16, 12), brass, [.12, -.13, .016], bird), 8, 'opaque')
  const wingJoint = tagShadow(add('shadow-wing-joint', new THREE.SphereGeometry(.020, 16, 12), brass, [-.43, -.23, .014], wing), 8, 'opaque')
  const mainGrip = tagShadow(add('shadow-main-grip', new THREE.CapsuleGeometry(.075, .17, 10, 20), edges, [0, 0, 0], rig), 7, 'opaque')
  const wingGrip = tagShadow(add('shadow-wing-grip', new THREE.CapsuleGeometry(.075, .17, 10, 20), edges, [0, 0, 0], rig), 7, 'opaque')
  const rodGeometry = new THREE.CylinderGeometry(.013, .015, 1, 20)
  const mainRod = tagShadow(add('shadow-main-rod', rodGeometry, bambooRod, [0, 0, 0], rig), 7, 'opaque'), wingRod = tagShadow(add('shadow-wing-rod', rodGeometry, bambooRod, [0, 0, 0], rig), 7, 'opaque')
  for (const mesh of [mainJoint, wingJoint]) mesh.userData.toonSurface = { outline: false, shading: 'smooth' }
  const sources: THREE.Mesh[] = []; rig.traverse(o => { if ((o as THREE.Mesh).isMesh) sources.push(o as THREE.Mesh) })
  // Project actual triangles through the lamp, preserving cutouts and articulation.
  // Clip at the cloth hems; a single opaque material with micro-Z layering avoids doubled opacity and Z-fighting.
  const projectionGeometry = new THREE.BufferGeometry()
  // A triangle clipped to four sides has at most seven corners (five triangles).
  const maxProjectedVertices = sources.reduce((sum, mesh) => sum + (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) * 5, 0)
  const projectedBuffer = new Float32Array(maxProjectedVertices * 3)
  const projectedColorBuffer = new Float32Array(maxProjectedVertices * 3)
  const projectedUvBuffer = new Float32Array(maxProjectedVertices * 2)
  projectionGeometry.setAttribute('position', new THREE.BufferAttribute(projectedBuffer, 3))
  projectionGeometry.setAttribute('color', new THREE.BufferAttribute(projectedColorBuffer, 3))
  projectionGeometry.setAttribute('uv', new THREE.BufferAttribute(projectedUvBuffer, 2))
  projectionGeometry.setDrawRange(0, 0)
  const projection = add('shadow-projection', projectionGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, map: paperTextures.shadowWeaveMap, side: THREE.DoubleSide }), [0, 0, 0]); projection.castShadow = projection.receiveShadow = false; projection.userData.toonSurface = { outline: false }
  const clip = (points: THREE.Vector3[], axis: 'x' | 'y', limit: number, positive: boolean) => {
    const result: THREE.Vector3[] = []
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!, b = points[(i + 1) % points.length]!, aInside = positive ? a[axis] >= limit : a[axis] <= limit, bInside = positive ? b[axis] >= limit : b[axis] <= limit
      if (aInside) result.push(a)
      if (aInside !== bInside) result.push(a.clone().lerp(b, (limit - a[axis]) / (b[axis] - a[axis])))
    }
    return result
  }
  const shadowColor = new THREE.Color()
  const updateProjection = () => {
    let posCount = 0, uvCount = 0
    for (const sourceMesh of sources) {
      const tone = shadowTones.get(sourceMesh) ?? { layer: 7, ...paperShadow.opaque }
      const zPlane = SCREEN_Z + tone.layer * .00028
      const position = sourceMesh.geometry.getAttribute('position'), index = sourceMesh.geometry.index, length = index?.count ?? position.count
      const points = Array.from({ length: position.count }, (_, i) => {
        const p = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(sourceMesh.matrixWorld).sub(lightPosition)
        return lightPosition.clone().addScaledVector(p, (SCREEN_Z - lightPosition.z) / p.z)
      })
      for (let i = 0; i < length; i += 3) {
        let polygon = [points[index ? index.getX(i) : i]!, points[index ? index.getX(i + 1) : i + 1]!, points[index ? index.getX(i + 2) : i + 2]!]
        polygon = clip(clip(clip(clip(polygon, 'x', -1.54, true), 'x', 1.54, false), 'y', .72, true), 'y', 3.06, false)
        for (let j = 1; j < polygon.length - 1; j++) for (const p of [polygon[0]!, polygon[j]!, polygon[j + 1]!]) {
          const beamDist = Math.min(1, Math.hypot((p.x + .14) / 1.72, (p.y - 1.89) / 1.48))
          shadowColor.copy(tone.core).lerp(tone.edge, beamDist * .72)
          projectedBuffer[posCount] = p.x; projectedColorBuffer[posCount] = shadowColor.r; posCount++
          projectedBuffer[posCount] = p.y; projectedColorBuffer[posCount] = shadowColor.g; posCount++
          projectedBuffer[posCount] = zPlane; projectedColorBuffer[posCount] = shadowColor.b; posCount++
          projectedUvBuffer[uvCount++] = (p.x + 1.55) / 3.10
          projectedUvBuffer[uvCount++] = (p.y - .71) / 2.36
        }
      }
    }
    projectionGeometry.setDrawRange(0, posCount / 3)
    projectionGeometry.getAttribute('position').needsUpdate = true
    projectionGeometry.getAttribute('color').needsUpdate = true
    projectionGeometry.getAttribute('uv').needsUpdate = true
    projectionGeometry.boundingBox = new THREE.Box3(new THREE.Vector3(-1.54, .72, SCREEN_Z), new THREE.Vector3(1.54, 3.06, SCREEN_Z + .003)); projectionGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.89, SCREEN_Z), 2)
  }
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const connect = (rod: THREE.Mesh, joint: THREE.Object3D, grip: THREE.Mesh, offset: THREE.Vector3) => {
    const end = joint.getWorldPosition(new THREE.Vector3()), base = end.clone().add(offset)
    grip.position.copy(base).add(new THREE.Vector3(0, -.12, 0)); rod.position.lerpVectors(end, base, .5)
    rod.scale.y = end.distanceTo(base); rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(base).normalize())
  }
  const setShape = () => {
    bird.position.set(-.27, 1.57 + liftAmount * .45, .60); wing.rotation.z = -turnAmount * .9; matrices()
    connect(mainRod, mainJoint, mainGrip, new THREE.Vector3(0, -.94, .30))
    connect(wingRod, wingJoint, wingGrip, new THREE.Vector3(Math.sin(.98 + turnAmount * .27), -Math.cos(.98 + turnAmount * .27), .22).normalize().multiplyScalar(1.14))
    matrices(); updateProjection()
  }
  const setLift = (amount: number) => { liftAmount = amount; setShape() }
  const setTurn = (amount: number) => { turnAmount = amount; setShape() }
  const restore = () => { liftAmount = at > 0 ? 1 : 0; turnAmount = at >= 2 ? 1 : 0; setShape(); matrices() }
  const enabled = (step: number) => () => inputActive() && !motion && at === step
  const removeCues = [
    addInteractionCue(mainGrip, { kind: 'drag', direction: [0, -1], label: '向上提起主杆', anchor: GRIP_ANCHOR, priority: 3, enabled: enabled(0) }),
    addInteractionCue(wingGrip, { kind: 'drag', direction: [1, 0], label: '向右移动翼杆', anchor: GRIP_ANCHOR, priority: 3, enabled: enabled(1) }),
    addInteractionCue(body, { kind: 'tap', label: '轻点小鸟静看', anchor: QUIET_ANCHOR, priority: 3, enabled: enabled(2) }),
  ]
  const touch = createTouchTarget(canvas, camera, scene), down = new THREE.Vector2()
  const birdHit = (x: number, y: number) => touch.hit(x, y, bird, { radius: 22 })
  const reset = () => { dragging = false; maxTravel = maxCross = moved = maxAlong = minAlong = backtrack = 0; if (!motion && !disposed) restore() }
  // Guard before the pointer controller: its inactive move path would otherwise
  // cancel the original owner during synchronous prepareFeedback reentry.
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) {
      if (motion || at === 3) return false; matrices()
      return at === 0 ? touch.hit(x, y, [mainGrip, mainRod], { radius: 22 })
        : at === 1 ? touch.hit(x, y, [wingGrip, wingRod], { radius: 22, ignore: [mainGrip, mainRod] })
        : birdHit(x, y)
    },
    onStart(x, y) {
      if (!prepareInput()) { pointer.cancel(); return }
      previous.set(x,y); pathLength = 0
      down.set(x, y); dragging = at < 2; maxTravel = maxCross = moved = maxAlong = minAlong = backtrack = 0
    },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      const dx = x - down.x, dy = y - down.y
      maxTravel = Math.max(maxTravel, Math.hypot(dx, dy)); maxCross = Math.max(maxCross, Math.abs(at === 0 ? dx : dy))
      if (interactionB && dragging) {
        pathLength += Math.hypot(x-previous.x, y-previous.y)
        previous.set(x,y)
      }
      moved = at === 0 ? -dy : dx
      maxAlong = Math.max(maxAlong, moved); minAlong = Math.min(minAlong, moved); backtrack = Math.max(backtrack, maxAlong - moved)
      if (dragging && at === 0) setLift(THREE.MathUtils.clamp(moved / 60, 0, 1))
      else if (dragging && at === 1) setTurn(THREE.MathUtils.clamp(moved / 60, 0, 1))
      matrices()
    },
    onRelease(x, y) {
      matrices(); const dx = x - down.x, dy = y - down.y
      const along = at === 0 ? -dy : dx, cross = at === 0 ? Math.abs(dx) : Math.abs(dy)
      const valid = at < 2 ? dragging && completesDirectionalDrag({ along: moved, end: along, maxAlong, minAlong, backtrack, maxCross, cross, travel: interactionB ? pathLength : maxTravel })
        : maxTravel < 12 && Math.hypot(dx, dy) < 12 && (birdHit(x, y))
      dragging = false; if (valid) { if (at < 2) begin(); else finish() } else reset()
    }, onCancel: reset,
  })
  const ending = createQuietEnding(ctx, { ui, isActive: inputActive, duration: 3, motion: 'glow', targets: () => [bird], cancelInput: () => pointer.cancel(), complete: () => finish() })
  const sync = () => {
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at, 3); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !inputActive() || !!motion || at === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 3 ? 'auto' : 'none'
    wishSlot.hidden = returning || at !== 2; writer?.setEnabled(inputActive() && !returning && at === 2 && !motion)
    setSafeText(ui.actionBtn, at === 0 ? '向上提起主杆' : at === 1 ? '向右移动翼杆' : '轻点小鸟静看', safe)
    setSafeText(ui.hintEl, motion ? motion.step === 0 ? COPY.lifting : COPY.turning : at === 0 ? COPY.lift : at === 1 ? COPY.turn : at === 2 ? returning ? COPY.returning : COPY.quiet : COPY.done, safe)
    ending.sync(at === 2 && !motion)
  }
  function withHostCallbacks(work: () => void) { notifying = true; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() {
    const revision = lifecycleVersion
    withHostCallbacks(() => feedback.prepare())
    return inputActive() && revision === lifecycleVersion
  }
  function settle() {
    if (!inputActive() || !motion) return
    at = (motion.step + 1) as Checkpoint; motion = null; restore()
    withHostCallbacks(() => { ctx.onProgress?.(at); if (active()) feedback.impact({ freqs: [392, 523.25], duration: .13, gain: .008, type: 'triangle' }) })
  }
  function begin() {
    if (!inputActive() || pointer.isBusy() || motion || at >= 2) return
    motion = { step: at as 0 | 1, time: 0, lift: liftAmount, turn: turnAmount }; sync(); if (reduced()) settle()
  }
  function finish(text = '') {
    if (!inputActive() || pointer.isBusy() || motion || at !== 2) return
    if (!text.trim() && !ending.completing) return
    withHostCallbacks(() => {
      at = 3; restore(); writer?.dispose(); writer = null; wishSlot.replaceChildren(); sync()
      if (text.trim() && !returning) ctx.saveWish?.(text.trim())
      if (disposed) return
      ctx.onProgress?.(3); if (!active()) return
      feedback.impact({ freqs: [392, 587.33], duration: .20, gain: .009 }); if (!active()) return
      overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
    })
  }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return; if (at < 2) begin(); else finish() }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera), target = new THREE.Vector3(0, 1.5, .8), direction = new THREE.Vector3(.42, .24, .875).normalize()
    camera.position.copy(target).add(direction); camera.lookAt(target); camera.updateMatrixWorld(true)
    const inverseView = camera.quaternion.clone().invert(), tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), p = new THREE.Vector3()
    let distance = 5
    world.traverse(o => {
      const mesh = o as THREE.Mesh; if (!mesh.geometry || mesh === projection) return
      const vertices = mesh.geometry.getAttribute('position')
      for (let i = 0; i < vertices.count; i++) {
        p.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).sub(target).applyQuaternion(inverseView)
        distance = Math.max(distance, p.z + Math.abs(p.x) / (tangent * aspect * .91), p.z + Math.abs(p.y) / (tangent * .91))
      }
    })
    camera.position.copy(target).addScaledVector(direction, distance); camera.lookAt(target); matrices()
  }
  restore(); sync()
  subjectFinish.apply(world, 'chinese-shadow-puppet-surface', [
    [[tealPaper, redPaper, amberPaper], `
      col=mix(vec3(L),col,1.14)*1.12+.065*(wash(P.xy*122.)-.5)+.12*rim;
    `],
    [cloth, `
      float pool=oval(P.xy+vec2(.14,.02),vec2(1.34,1.07),.67);
      col*=mix(vec3(1.,.78,.67),vec3(1.15,1.04,.89),pool);
      col+=.044*(wash(P.xy*165.)-.5);
    `],
    [timber, subjectFinish.timber('y', 0x793620, 0xc47145)],
    [edges, subjectFinish.timber('x', 0x833321, 0xd99554)],
    [brass, subjectFinish.brass],
  ])
  return {
    start() {
      if (started || disposed) return
      started = true; const initial = ctx.initialProgress ?? 0; at = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
      restore(); resize(); stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      if (!returning && at < 3) { writer = gestures.createWishWrite({ maxLen: 40, saves: ctx.saveWish !== undefined, onSubmit: text => { if (!inputActive() || pointer.isBusy() || motion || at !== 2 || !text.trim() || !prepareInput()) return; finish(text) } }); writer.mount(wishSlot, {}) }
      ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) { lifecycleVersion++; pointer.cancel(); writer?.setEnabled(false); if (!suspended) { suspended = true; sync() }; return }
      if (notifying) return
      if (suspended) { suspended = false; sync() }
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      writer?.setEnabled(at === 2 && !returning && !motion); writer?.update(delta)
      if (motion) {
        motion.time = reduced() ? 1 : Math.min(1, motion.time + delta / .72); const t = ease(motion.time)
        if (motion.step === 0) setLift(THREE.MathUtils.lerp(motion.lift, 1, t))
        else setTurn(THREE.MathUtils.lerp(motion.turn, 1, t))
        if (motion.time === 1) settle()
      }
      ending.update(delta)
      if (!disposed && active()) { matrices(); style.render() }
    },
    dispose() {
      if (disposed) return
      ending.dispose(); disposed = true; lifecycleVersion++; pointer.dispose(); stopResize(); writer?.dispose(); writer = null; feedback.dispose(); removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); disposeTree(world); paperTextures.dispose(); lampLight.dispose(); screenGlowLight.dispose(); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

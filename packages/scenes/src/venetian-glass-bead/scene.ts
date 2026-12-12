import { isInteractionB } from '@wbr/shared/interaction-variant'
import * as subjectFinish from '../part-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface, createCraftMaterial } from '@wbr/scene-runtime/craft-surfaces'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { bakeCreviceAO, sampleNaturalDrapedCurve } from '@wbr/scene-runtime/prop-geometry'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import * as THREE from 'three'
import type { SceneContext, SceneInstance } from '../contract'
import { addContactShadow } from '../cozy-furniture'
import { completesDirectionalDrag } from '../directional-drag'
import { createObjectPointer } from '../object-pointer'
import {
  addStageLights,
  CEL_STYLE,
  createPointerRay,
  createSceneFeedback,
  createStepOverlay,
  createWarmStage,
  disposeTree,
  observeCanvasResize,
  setSafeText,
  sizeStage,
} from '../procedural-kit'
import { createQuietEnding } from '../quiet-ending'
import { addInteractionCue } from '../scene-localization'
import { createTouchTarget, insideCanvas } from '../touch-target'

type XYZ = [number, number, number]
type Checkpoint = 0 | 1 | 2 | 3

const COPY = {
  title: '玻珠凝彩',
  wind: '拿住左侧金属杆柄，向上短拖，让彩色细带绕上玻珠。',
  thread: '色带已凝定。拿住蓝绿色玻珠，向右轻移，让珠孔离开短杆、穿上细绳。',
  quiet: '轻点玻珠静看：透亮的颜色、绕行的细带，还有穿过珠孔的一根绳。',
  cooling: '彩带绕过珠面，暖色慢慢淡下，玻珠安静凝彩……',
  threading: '玻珠缓缓离开杆端，细绳从珠孔中穿过……',
  done: '愿日常留一点明亮。',
} as const

const GRIP: XYZ = [0, .035, .055]
const BEAD: XYZ = [0, .20, .43]
const MANDREL_Y = 1.03
const GRIP_MAX_RADIUS = .075
const CORD_RADIUS = .0175
const ease = (t: number) => t * t * (3 - 2 * t)

function seededHash(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123
  return n - Math.floor(n)
}

/** Deterministic procedural Venetian creamy champagne-gold foil textures. */
function createAventurineGoldTextures(): { colorMap: THREE.DataTexture; roughnessMap: THREE.DataTexture } {
  const size = 64
  const colorData = new Uint8Array(size * size * 4)
  const roughData = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      const idx = (y * size + x) * 4
      const foilWave = 0.5 + 0.5 * Math.sin(u * Math.PI * 10 + Math.sin(v * Math.PI * 6) * 0.9)
      const hammer = 0.5 + 0.5 * Math.cos((u * 14 - v * 9) * Math.PI)
      const speck = seededHash(x, y, 13)
      const glint = speck > 0.89 ? (speck - 0.89) / 0.11 : 0
      const copper = seededHash(x, y, 37)

      const baseR = 244 + foilWave * 8 + hammer * 4 - copper * 6
      const baseG = 230 + foilWave * 11 + hammer * 6 - copper * 8
      const baseB = 186 + foilWave * 14 - copper * 10

      colorData[idx] = Math.min(255, Math.round(baseR + glint * 12))
      colorData[idx + 1] = Math.min(255, Math.round(baseG + glint * 20))
      colorData[idx + 2] = Math.min(255, Math.round(baseB + glint * 48))
      colorData[idx + 3] = 255

      const rough = Math.round(THREE.MathUtils.clamp(0.44 - foilWave * 0.06 - glint * 0.12 + copper * 0.05, 0.28, 0.52) * 255)
      roughData[idx] = roughData[idx + 1] = roughData[idx + 2] = rough
      roughData[idx + 3] = 255
    }
  }
  const colorMap = new THREE.DataTexture(colorData, size, size)
  colorMap.colorSpace = THREE.SRGBColorSpace
  colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping
  colorMap.repeat.set(3, 2)
  colorMap.magFilter = colorMap.minFilter = THREE.LinearFilter
  colorMap.generateMipmaps = false
  colorMap.needsUpdate = true

  const roughnessMap = new THREE.DataTexture(roughData, size, size)
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping
  roughnessMap.repeat.set(3, 2)
  roughnessMap.magFilter = roughnessMap.minFilter = THREE.LinearFilter
  roughnessMap.generateMipmaps = false
  roughnessMap.needsUpdate = true

  return { colorMap, roughnessMap }
}

/** Deterministic swirled strawberry-cream, milky sugar-frosting, and butter-gold lampwork cane stripe texture. */
function createLattimoCaneTexture(): THREE.DataTexture {
  const w = 64
  const h = 32
  const data = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    const v = y / h
    for (let x = 0; x < w; x++) {
      const u = x / w
      const idx = (y * w + x) * 4
      const phase = (v + u * 3.0) * Math.PI * 2
      const frostingBand = Math.pow(0.5 + 0.5 * Math.sin(phase), 2.4)
      const butterGoldBand = Math.pow(0.5 + 0.5 * Math.sin(phase + Math.PI * 0.72), 3.0)
      // Strawberry-cream [246, 146, 160] fused with milky sugar-frosting [255, 251, 244] and butter-gold [250, 214, 132]
      let r = 246, g = 146, b = 160
      r = THREE.MathUtils.lerp(r, 255, frostingBand * 0.84)
      g = THREE.MathUtils.lerp(g, 251, frostingBand * 0.84)
      b = THREE.MathUtils.lerp(b, 244, frostingBand * 0.84)
      r = THREE.MathUtils.lerp(r, 250, butterGoldBand * 0.68)
      g = THREE.MathUtils.lerp(g, 214, butterGoldBand * 0.68)
      b = THREE.MathUtils.lerp(b, 132, butterGoldBand * 0.68)
      data[idx] = Math.round(r)
      data[idx + 1] = Math.round(g)
      data[idx + 2] = Math.round(b)
      data[idx + 3] = 255
    }
  }
  const map = new THREE.DataTexture(data, w, h)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(8, 1)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.generateMipmaps = false
  map.needsUpdate = true
  return map
}

/** Outer radius profile of the sculpted Venetian olive/barrel bead for axial x in [-0.30, +0.30]. */
function beadOuterRadius(x: number): number {
  const u = THREE.MathUtils.clamp(x / .30, -1, 1)
  const arch = Math.sqrt(Math.max(0, 1 - u * u))
  // Full classical lampwork barrel contour with gently rounded shoulders
  return .112 + .378 * Math.pow(arch, .88)
}

/** Closed lathed Murano olive/barrel bead with smooth fire-polished lip collars and open axial bore. */
function createMuranoBeadGeometry(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = []
  const boreR = .105
  // Fire-polished lower bore lip collar
  profile.push(new THREE.Vector2(boreR, -.284))
  profile.push(new THREE.Vector2(.11, -.294))
  profile.push(new THREE.Vector2(.122, -.298))
  profile.push(new THREE.Vector2(.154, -.296))
  profile.push(new THREE.Vector2(.197, -.292))
  profile.push(new THREE.Vector2(.244, -.285))
  // Sculpted outer barrel curve
  for (let i = 1; i < 42; i++) {
    const t = i / 42
    const x = THREE.MathUtils.lerp(-.288, .288, t)
    profile.push(new THREE.Vector2(beadOuterRadius(x), x))
  }
  // Fire-polished upper bore lip collar returning into open axial bore
  profile.push(new THREE.Vector2(.244, .285))
  profile.push(new THREE.Vector2(.197, .292))
  profile.push(new THREE.Vector2(.154, .296))
  profile.push(new THREE.Vector2(.122, .298))
  profile.push(new THREE.Vector2(.11, .294))
  profile.push(new THREE.Vector2(boreR, .284))
  profile.push(new THREE.Vector2(boreR, 0))
  profile.push(new THREE.Vector2(boreR, -.284))
  return new THREE.LatheGeometry(profile, 88).rotateZ(-Math.PI / 2)
}

/** Concentric inner aventurine gold-foil core sleeve enclosed inside the glass wall, leaving the bore open. */
function createGoldFoilCoreGeometry(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = []
  const innerR = .128
  profile.push(new THREE.Vector2(innerR, -.235))
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const x = THREE.MathUtils.lerp(-.245, .245, t)
    const u = x / .245
    const swell = Math.sqrt(Math.max(0, 1 - u * u))
    const outerR = .142 + .056 * Math.pow(swell, .75)
    profile.push(new THREE.Vector2(outerR, x))
  }
  profile.push(new THREE.Vector2(innerR, .235))
  profile.push(new THREE.Vector2(innerR, -.235))
  return new THREE.LatheGeometry(profile, 56).rotateZ(-Math.PI / 2)
}

/** Fluted 12-petal lotus/scallop-rimmed porcelain dish with smooth glazed inner basin and grounded foot ring. */
function createScallopedPorcelainDishGeometry(groundY: number): THREE.BufferGeometry {
  const baseProfile: [number, number][] = [
    [0, groundY + .016],
    [.52, groundY + .016],
    [.58, groundY],
    [.68, groundY],
    [.73, groundY + .020],
    [.86, groundY + .064],
    [.955, groundY + .128],
    [1.012, groundY + .180],
    [1.032, groundY + .206],
    [1.024, groundY + .221],
    [.998, groundY + .227],
    [.964, groundY + .221],
    [.908, groundY + .186],
    [.78, groundY + .112],
    [.66, groundY + .078],
    [.44, groundY + .064],
    [.18, groundY + .058],
    [0, groundY + .056],
  ]
  const radialSegs = 120
  const geom = new THREE.LatheGeometry(
    baseProfile.map(([r, y]) => new THREE.Vector2(r, y)),
    radialSegs,
  )
  const pos = geom.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i)
    const vy = pos.getY(i)
    const vz = pos.getZ(i)
    const r = Math.hypot(vx, vz)
    if (r < 1e-4) continue
    // Modulate only the outer fluted lotus lip with gentle plump scallops; keep the inner resting basin smooth.
    const radialMask = THREE.MathUtils.smoothstep(r, .76, .97)
    const heightMask = THREE.MathUtils.smoothstep(vy, groundY + .072, groundY + .178)
    const flute = radialMask * heightMask
    if (flute <= 1e-4) continue
    const theta = Math.atan2(vz, vx)
    const petal = Math.cos(theta * 12)
    const subPetal = Math.cos(theta * 24)
    const nextR = r + flute * (.022 * petal + .003 * subPetal)
    const scale = nextR / r
    pos.setXYZ(i, vx * scale, vy + flute * .010 * petal, vz * scale)
  }
  pos.needsUpdate = true
  geom.computeVertexNormals()

  // Weld radial seam normals across theta = 0 / 2pi for silky porcelain glaze highlights.
  const normals = geom.getAttribute('normal').array as Float32Array
  const rows = baseProfile.length
  const stride = radialSegs + 1
  for (let row = 0; row < rows; row++) {
    const a = row * stride * 3
    const b = (row * stride + radialSegs) * 3
    const nx = normals[a]! + normals[b]!
    const ny = normals[a + 1]! + normals[b + 1]!
    const nz = normals[a + 2]! + normals[b + 2]!
    const len = Math.hypot(nx, ny, nz) || 1
    normals[a] = normals[b] = nx / len
    normals[a + 1] = normals[b + 1] = ny / len
    normals[a + 2] = normals[b + 2] = nz / len
  }
  geom.getAttribute('normal').needsUpdate = true
  bakeCreviceAO(geom, {
    groundY,
    groundRange: .055,
    cavityCenter: [0, 0],
    cavityRadius: .84,
    cavityTopY: groundY + .226,
    strength: .13,
    tint: 0xd6c2c6,
  })
  geom.computeBoundingBox()
  geom.computeBoundingSphere()
  return geom
}

/** Turned wooden mandrel handle with flat central barrel (exact max radius = 0.075) and plump rounded end bolsters. */
function createTurnedGripGeometry(): THREE.BufferGeometry {
  const r = GRIP_MAX_RADIUS
  const profile: [number, number][] = [
    [0, -.19],
    [.036, -.19],
    [.050, -.186],
    [.061, -.177],
    [.069, -.162],
    [.0735, -.146],
    [r, -.132],
    [r, 0],
    [r, .132],
    [.0735, .146],
    [.069, .162],
    [.060, .177],
    [.048, .186],
    [.034, .19],
    [0, .19],
  ]
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 52).rotateZ(-Math.PI / 2)
}

/** Dual-tone zero-render-target pastel cel glass caustic shader (soda-mint heart + strawberry-peach rim). */
function createCausticPatchMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uPhase: { value: 0 },
      uFocus: { value: 0.72 },
      uShift: { value: new THREE.Vector2(-0.18, -0.04) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uPhase;
      uniform float uFocus;
      uniform vec2 uShift;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float discFade = 1.0 - smoothstep(0.68, 0.98, length(p));
        vec2 q = (p - uShift) * vec2(1.08, 1.24);
        float r = length(q);
        float ang = atan(q.y, q.x);
        float ripple = 0.5 + 0.5 * sin(ang * 3.0 + uPhase + r * 6.0) * cos(ang * 2.0 - uPhase * 0.7);
        float ribbonArc = 0.5 + 0.5 * sin(ang * 5.0 - uPhase * 1.2 + r * 8.5);
        // Gentle soda-mint refractive heart and strawberry-peach pastel dispersion ring
        float mintRaw = exp(-pow((r - 0.14) / (0.35 - 0.07 * uFocus), 2.0)) * (0.74 + 0.26 * ripple);
        float peachRaw = exp(-pow((r - 0.41) / 0.17, 2.0)) * (0.62 + 0.38 * ribbonArc);
        float crescentRaw = exp(-pow((r - 0.23) / 0.11, 2.0)) * smoothstep(-0.15, 0.85, cos(ang - 0.65 - uPhase * 0.25));
        // Soft stepped anime cel caustic bands
        float mintCel = smoothstep(0.24, 0.36, mintRaw) * 0.68 + smoothstep(0.56, 0.68, mintRaw) * 0.32;
        float peachCel = smoothstep(0.28, 0.40, peachRaw) * 0.72 + smoothstep(0.58, 0.70, peachRaw) * 0.28;
        float crescentCel = smoothstep(0.32, 0.46, crescentRaw);
        vec3 sodaMint = vec3(0.50, 0.91, 0.90);
        vec3 strawberryPeach = vec3(0.99, 0.68, 0.72);
        vec3 creamGlint = vec3(1.00, 0.97, 0.92);
        float mintW = mintCel * 0.65;
        float peachW = peachCel * 0.52;
        float glintW = crescentCel * 0.42;
        float totalW = max(mintW + peachW + glintW, 1e-4);
        vec3 col = (sodaMint * mintW + strawberryPeach * peachW + creamGlint * glintW) / totalW;
        float alpha = clamp((mintCel * 0.34 + peachCel * 0.28 + crescentCel * 0.22) * discFade * (0.78 + 0.22 * uFocus), 0.0, 0.48);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
  // Keep opacity strictly < 1 so pointer hit filters & grounding sweeps ignore this optical patch.
  mat.opacity = 0.85
  return mat
}

/** Original contemporary lampwork appreciation. Authored winding/cooling, not a thermal simulation or a complete craft lesson. */
export function createVenetianGlassBead(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
  const { canvas, overlay, shared } = ctx
  const safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  const groundY = getEnvironmentSurfaceY('venetian-glass-bead')

  let started = false, disposed = false, suspended = false, notifying = false, at: Checkpoint = 0
  let lifecycleVersion = 0, callbackVersion = 0, stopResize = () => {}
  let motion: { step: 0 | 1; time: number; from: number } | null = null
  let winding = 0, transfer = 0, lowering = 0, warmth = 0, dragging = false, moved = false, invalid = false
  let maxTravel = 0, pathTravel = 0, maxCross = 0, maxAlong = 0, minAlong = 0, backtrack = 0, along = 0
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const inputActive = () => active() && !notifying
  const callbackActive = () => active() && callbackVersion === lifecycleVersion
  const feedback = createSceneFeedback({ ...ctx, isSoundEnabled: () => callbackActive() && (ctx.isSoundEnabled?.() ?? true) })
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: '向上转动金属杆柄' }, safe)
  ui.actionBtn.style.minWidth = '44px'
  ui.actionBtn.style.minHeight = '44px'

  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(27, 1, .1, 60)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'venetian-glass-bead', label: COPY.title })
  style.setStyle(CEL_STYLE)
  const cueLayer = canvas.parentElement?.querySelector<HTMLElement>('.scene-object-cues')
  const lights = addStageLights(scene, ctx.stage, {
    sky: 0xf4faf8,
    ground: 0xd9d2c8,
    key: 0xfff0d6,
    rim: 0xe2f9ff,
    keyPosition: [-3.4, 4.6, 3.8],
    keyIntensity: 1.48,
    ambientIntensity: .38,
    hemiIntensity: .82,
    rimIntensity: .58,
  })
  lights.key.castShadow = true
  lights.key.shadow.mapSize.set(1024, 1024)
  lights.key.shadow.bias = -.0005
  lights.key.shadow.normalBias = .012
  lights.key.shadow.radius = 4.8
  Object.assign(lights.key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -2, near: .1, far: 15 })

  const ownedTextures: THREE.Texture[] = []
  const aventurineTex = createAventurineGoldTextures()
  const lattimoTex = createLattimoCaneTexture()
  ownedTextures.push(aventurineTex.colorMap, aventurineTex.roughnessMap, lattimoTex)

  const subject = new THREE.Group()
  subject.name = 'glass-subject'
  scene.add(subject)
  const assembly = new THREE.Group()
  assembly.name = 'glass-hero-assembly'
  subject.add(assembly)
  const spindle = new THREE.Group()
  spindle.name = 'glass-spindle'
  spindle.position.set(0, MANDREL_Y, 0)
  subject.add(spindle)

  // Creamy pastel craft & jelly-glass optical materials
  const dishPorcelain = createCraftMaterial(
    { color: 0xf9f2ec, roughness: .30, clearcoat: .56, clearcoatRoughness: .20, vertexColors: true },
    { kind: 'ceramic', scale: 1.1, strength: .34 },
  )
  const balusterPorcelain = createCraftMaterial(
    { color: 0xf7f1e7, roughness: .32, clearcoat: .54, clearcoatRoughness: .22, vertexColors: true },
    { kind: 'ceramic', scale: 1.25, strength: .34 },
  )
  const plinthPorcelain = createCraftMaterial(
    { color: 0xf7f1e7, roughness: .34, clearcoat: .50, clearcoatRoughness: .24, vertexColors: true },
    { kind: 'ceramic', scale: 1.2, strength: .32 },
  )
  const gripWoodMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xe2c399, roughness: .62 }),
    { kind: 'wood', axis: 'x', scale: 1.9, strength: .34 },
  )
  const brassMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xecd292, roughness: .44, metalness: .35, envMapIntensity: .52 }),
    { kind: 'metal', axis: 'y', scale: 2.3, strength: .36 },
  )
  const mandrelSteelMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xdce3ea, roughness: .44, metalness: .35, envMapIntensity: .52 }),
    { kind: 'metal', axis: 'x', scale: 2.4, strength: .34 },
  )
  const cordMaterial = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xf5ead8, roughness: .84 }),
    { kind: 'cord', scale: 2.2, strength: .42 },
  )
  const cordKnotMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({ color: 0xecd292, roughness: .44, metalness: .35, envMapIntensity: .52 }),
    { kind: 'metal', axis: 'x', scale: 3.0, strength: .36 },
  )
  const foilCoreMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({
      color: 0xfae09c,
      map: aventurineTex.colorMap,
      roughnessMap: aventurineTex.roughnessMap,
      roughness: .42,
      metalness: .34,
      emissive: 0xe8b86a,
      emissiveIntensity: .22,
      envMapIntensity: .55,
    }),
    { kind: 'metal', axis: 'x', scale: 4.8, strength: .44 },
  )
  const filigreeMat = applyCraftSurface(
    new THREE.MeshStandardMaterial({
      color: 0xfef0c8,
      roughness: .38,
      metalness: .30,
      emissive: 0xebc284,
      emissiveIntensity: .18,
      envMapIntensity: .52,
    }),
    { kind: 'metal', axis: 'x', scale: 3.4, strength: .38 },
  )
  const glass = (color: number, attenuation: number, transmission = .64, thickness = .48, attenuationDistance = .55) =>
    createRitualMaterial(
      {
        color,
        roughness: .09,
        metalness: 0,
        transmission,
        thickness,
        ior: 1.52,
        clearcoat: .92,
        clearcoatRoughness: .08,
        envMapIntensity: .48,
        attenuationColor: new THREE.Color(attenuation),
        attenuationDistance,
        depthWrite: true,
      },
      { kind: 'glass', thickness, strength: .28 },
    )
  const turquoise = glass(0x7ae2e4, 0x52c4cc, .64, .48, .55)
  const honeyApricot = glass(0xf9c684, 0xe8a45c, .58, .34, .65)
  const peachCoral = glass(0xf7a298, 0xe47b78, .56, .32, .65)
  const lemonButter = glass(0xfae08a, 0xe6be54, .58, .34, .65)

  const ribbonMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xfffaf6,
    map: lattimoTex,
    roughness: .16,
    clearcoat: .88,
    clearcoatRoughness: .10,
    envMapIntensity: .52,
    emissive: 0xff8f84,
    emissiveIntensity: 0,
  })
  const companionSwirlMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffaf4,
    map: lattimoTex,
    roughness: .18,
    clearcoat: .84,
    clearcoatRoughness: .12,
  })
  const caneRodMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7b6aa,
    roughness: .14,
    clearcoat: .88,
    clearcoatRoughness: .10,
    envMapIntensity: .50,
  })
  const caneTipMat = new THREE.MeshPhysicalMaterial({
    color: 0xffc69e,
    roughness: .16,
    clearcoat: .86,
    clearcoatRoughness: .10,
    emissive: 0xff9482,
    emissiveIntensity: .62,
  })
  const causticMaterial = createCausticPatchMaterial()

  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, p: XYZ = [0, 0, 0], parent: THREE.Object3D = subject) => {
    const m = new THREE.Mesh(geometry, material)
    m.name = name
    m.position.set(...p)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }

  // Layer 1 & 2: Inner aventurine gold-foil bore liner + pre-fused warm filigree wave (rendered opaque before glass transmission)
  const foilCoreGeo = createGoldFoilCoreGeometry()
  const foilCore = add('glass-foil-core', foilCoreGeo, foilCoreMat, [0, 0, 0], assembly)
  foilCore.castShadow = foilCore.receiveShadow = false
  foilCore.renderOrder = 0
  foilCore.userData.toonSurface = { outline: false }

  const filigreePts: THREE.Vector3[] = []
  for (let i = 0; i <= 72; i++) {
    const t = i / 72
    const theta = t * Math.PI * 2
    const x = Math.sin(theta * 5) * .095
    const r = .242 + .022 * Math.cos(theta * 5)
    filigreePts.push(new THREE.Vector3(x, Math.cos(theta) * r, Math.sin(theta) * r))
  }
  const baseFiligree = add(
    'glass-base-filigree',
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(filigreePts, true), 96, .0105, 8, true),
    filigreeMat,
    [0, 0, 0],
    assembly,
  )
  baseFiligree.castShadow = baseFiligree.receiveShadow = false
  baseFiligree.renderOrder = 0
  baseFiligree.userData.toonSurface = { outline: false }

  // Layer 2: Sculpted Venetian peacock-turquoise crystal glass body with open axial bore and fire-polished lips
  const beadGeometry = createMuranoBeadGeometry()
  const bead = add('glass-hero-bead', beadGeometry, turquoise, [0, 0, 0], assembly)
  bead.castShadow = false
  bead.receiveShadow = false
  bead.renderOrder = 2
  bead.userData.toonSurface = { outline: false }

  // Layer 3: Glossy lattimo & gold-amber helical cane ribbon revealed interactively by winding
  const ribbonPoints: THREE.Vector3[] = []
  for (let i = 0; i <= 200; i++) {
    const t = i / 200
    const x = -.245 + .49 * t
    const radius = beadOuterRadius(x) + .009
    const a = -.7 + t * Math.PI * 4
    ribbonPoints.push(new THREE.Vector3(x, Math.cos(a) * radius, Math.sin(a) * radius))
  }
  const ribbonGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribbonPoints), 200, .024, 8, false)
  const ribbon = add('glass-colored-ribbon', ribbonGeometry, ribbonMaterial, [0, 0, 0], assembly)
  ribbon.castShadow = false
  ribbon.receiveShadow = false
  ribbon.userData.toonSurface = { outline: false }

  // Tapered silver-steel mandrel + turned butter-maple handle + champagne-brass ferrule rings
  const mandrelGeo = new THREE.LatheGeometry(
    [
      [0, -.83], [.022, -.83], [.029, -.822], [.0335, 0], [.038, .822], [.030, .83], [0, .83],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    32,
  ).rotateZ(Math.PI / 2)
  add('glass-metal-mandrel', mandrelGeo, mandrelSteelMat, [-.51, 0, 0], spindle)
  const grip = add('glass-mandrel-grip', createTurnedGripGeometry(), gripWoodMat, [-1.24, 0, 0], spindle)
  for (const [i, xOff] of [-1.402, -1.378, -1.354, -1.126, -1.102, -1.078].entries()) {
    const ring = add(`glass-grip-ring-${i}`, new THREE.TorusGeometry(.0735, .0042, 8, 32).rotateY(Math.PI / 2), brassMat, [xOff, 0, 0], spindle)
    ring.userData.toonSurface = { outline: false }
  }

  // Artisanal turned milky-cream porcelain & champagne-brass mandrel stand grounded cleanly to veranda surfaceY
  const restHeight = MANDREL_Y - GRIP_MAX_RADIUS - groundY
  const restGroup = new THREE.Group()
  restGroup.name = 'glass-ceramic-rod-rest'
  restGroup.position.set(-1.13, groundY, -.025)
  subject.add(restGroup)

  const plinthGeo = new THREE.LatheGeometry(
    [
      [0, 0], [.255, 0], [.266, .016], [.260, .042], [.238, .064], [.212, .086], [.192, .098], [0, .098],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    56,
  )
  bakeCreviceAO(plinthGeo, { groundY: 0, groundRange: .035, strength: .12, tint: 0xcab8bc })
  add('glass-rest-plinth', plinthGeo, plinthPorcelain, [0, 0, 0], restGroup)

  const brassFootGeo = new THREE.LatheGeometry(
    [
      [.188, .092], [.204, .100], [.206, .114], [.190, .128], [.166, .140], [.148, .144],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    56,
  )
  add('glass-rest-brass-foot', brassFootGeo, brassMat, [0, 0, 0], restGroup)

  const balusterGeo = new THREE.LatheGeometry(
    [
      [0, .140], [.158, .140], [.186, .205], [.196, .285], [.176, .375], [.126, .465],
      [.092, .545], [.088, .605], [.104, .660], [.128, .710], [.118, .748], [.102, .795], [.116, .845], [0, .845],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    56,
  )
  bakeCreviceAO(balusterGeo, { groundY: .140, groundRange: .08, strength: .12, tint: 0xcab8bc })
  add('glass-rest-baluster', balusterGeo, balusterPorcelain, [0, 0, 0], restGroup)

  const cradleGeo = new THREE.LatheGeometry(
    [
      [.100, .840], [.124, .852], [.126, .872], [.106, .886], [.098, .918],
      [.124, .954], [.134, .978], [.128, restHeight], [.084, restHeight], [0, restHeight - .004],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    56,
  )
  add('glass-rest-brass-cradle', cradleGeo, brassMat, [0, 0, 0], restGroup)

  // Fluted 12-petal lotus/scallop-rimmed milky blush-cream porcelain dish grounded flush to veranda surfaceY
  const dish = add('glass-low-ceramic-dish', createScallopedPorcelainDishGeometry(groundY), dishPorcelain, [.38, 0, .09])
  dish.scale.set(1.08, 1, .85)

  // Soft stepped pastel caustic light patch on the porcelain dish inner basin
  const causticPatch = new THREE.Mesh(new THREE.CircleGeometry(.48, 40).rotateX(-Math.PI / 2), causticMaterial)
  causticPatch.name = 'glass-caustic-patch'
  causticPatch.position.set(.48, groundY + .076, .08)
  causticPatch.castShadow = causticPatch.receiveShadow = false
  causticPatch.renderOrder = 1
  causticPatch.raycast = () => {}
  causticPatch.userData.effect = true
  causticPatch.userData.toonSurface = { outline: false }
  subject.add(causticPatch)

  // Soft warm cocoa-mauve ground contact AO beneath the stand plinth and scalloped dish
  addContactShadow(subject, { name: 'glass-stand-contact-ao', width: .66, depth: .66, y: groundY + .002, center: [-1.13, -.025], shape: 'ellipse', color: 0x90777e, opacity: .14 })
  addContactShadow(subject, { name: 'glass-dish-contact-ao', width: 1.72, depth: 1.38, y: groundY + .002, center: [.38, .09], shape: 'ellipse', color: 0x90777e, opacity: .13 })

  // Companion finished pastel jelly Murano beads in the porcelain dish with champagne cores and swirl bands
  const companionSwirlPts: THREE.Vector3[] = []
  for (let i = 0; i <= 48; i++) {
    const t = i / 48
    const x = -.22 + .44 * t
    const r = beadOuterRadius(x) + .011
    const a = t * Math.PI * 3.0
    companionSwirlPts.push(new THREE.Vector3(x, Math.cos(a) * r, Math.sin(a) * r))
  }
  const companionSwirlGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(companionSwirlPts), 56, .024, 6, false)
  scene.updateMatrixWorld(true)
  const dishRay = new THREE.Raycaster()
  const companionSpecs: readonly [XYZ, number, THREE.Material, XYZ][] = [
    [[-.06, .18, .55], .40, honeyApricot, [.34, -.28, .22]],
    [[.44, .18, .56], .36, peachCoral, [.28, .42, .16]],
    [[-.22, .18, .13], .41, lemonButter, [.38, .92, -.18]],
  ]
  for (const [i, [pos, sc, mat, rot]] of companionSpecs.entries()) {
    dishRay.set(new THREE.Vector3(pos[0], 2.5, pos[2]), new THREE.Vector3(0, -1, 0))
    const dishHit = dishRay.intersectObject(dish)[0]
    const seatY = (dishHit ? dishHit.point.y : groundY + .064) + .47 * sc
    const m = add(`glass-companion-bead-${i}`, beadGeometry, mat, [pos[0], seatY, pos[2]])
    m.scale.setScalar(sc)
    m.rotation.set(...rot)
    m.castShadow = m.receiveShadow = false
    m.renderOrder = 2
    m.userData.toonSurface = { outline: false }
    const core = add(`glass-companion-core-${i}`, foilCoreGeo, foilCoreMat, [0, 0, 0], m)
    core.castShadow = core.receiveShadow = false
    core.renderOrder = 0
    core.userData.toonSurface = { outline: false }
    const swirl = add(`glass-companion-swirl-${i}`, companionSwirlGeo, companionSwirlMat, [0, 0, 0], m)
    swirl.castShadow = swirl.receiveShadow = false
    swirl.userData.toonSurface = { outline: false }
  }

  // First-frame bench warmth accent: slender amber glass cane rod resting beside the dish with a warm glowing tip
  const caneGroup = new THREE.Group()
  caneGroup.name = 'glass-cane-assembly'
  caneGroup.position.set(-.64, groundY, .66)
  caneGroup.rotation.y = -.36
  subject.add(caneGroup)
  add('glass-cane-rest', new THREE.LatheGeometry([[0, 0], [.055, 0], [.052, .014], [.046, .026], [.032, .036], [0, .036]].map(([r, y]) => new THREE.Vector2(r, y)), 28), brassMat, [.14, 0, 0], caneGroup)
  const caneRod = add('glass-cane-rod', new THREE.CylinderGeometry(.014, .016, .66, 20).rotateZ(-Math.PI / 2), caneRodMat, [-.02, .034, 0], caneGroup)
  caneRod.rotation.z = .052
  const caneTip = add('glass-cane-tip', new THREE.SphereGeometry(.020, 20, 14), caneTipMat, [.318, .052, 0], caneGroup)
  caneTip.scale.set(1.45, .95, .95)
  caneTip.userData.toonSurface = { outline: false }

  // Threading silk/leather cord + smooth tangent-aligned gravity-draped left & right runs + rounded brass end collars
  const cord = add('glass-threading-cord', new THREE.CylinderGeometry(CORD_RADIUS, CORD_RADIUS, .72, 16, 12).rotateZ(Math.PI / 2), cordMaterial, [.97, MANDREL_Y, 0])
  const cordCentre = new THREE.Object3D()
  cordCentre.name = 'glass-cord-threading-centre'
  cordCentre.position.set(.97, MANDREL_Y, 0)
  subject.add(cordCentre)

  const DRAPE_TUBULAR = 80
  const DRAPE_RADIAL = 14

  const buildLeftCurve = (height: number, low: number) =>
    sampleNaturalDrapedCurve({
      points: [
        [THREE.MathUtils.lerp(.35, .24, low), THREE.MathUtils.lerp(MANDREL_Y, groundY + .095, low), .11 * low],
        [THREE.MathUtils.lerp(.48, .42, low), THREE.MathUtils.lerp(MANDREL_Y - .006, height - .038, low), .045 * low],
        [.56, THREE.MathUtils.lerp(MANDREL_Y - .002, height - .008, low), .012 * low],
        [.61, height, 0],
      ],
      radius: CORD_RADIUS,
      sag: .008 * (1 - low * .4),
      floorY: groundY + .065,
    })

  const buildRightCurve = (height: number, low: number) =>
    sampleNaturalDrapedCurve({
      points: [
        [1.33, height, 0],
        [1.385, height - THREE.MathUtils.lerp(.016, .008, low), .015],
        [1.415, THREE.MathUtils.lerp(height - .15, height - .055, low), .058],
        [1.355, THREE.MathUtils.lerp(.58, .34, low), .18],
        [1.175, THREE.MathUtils.lerp(.28, .19, low), .36],
        [.895, THREE.MathUtils.lerp(groundY + .135, groundY + .112, low), .54],
        [.62, groundY + .096, .66],
        [.46, groundY + .098, .72],
      ],
      radius: CORD_RADIUS,
      sag: .006,
      floorY: groundY + .065,
    })

  const leftDrape = add('glass-cord-left-drape', new THREE.TubeGeometry(buildLeftCurve(MANDREL_Y, 0), DRAPE_TUBULAR, CORD_RADIUS, DRAPE_RADIAL, false), cordMaterial)
  const rightDrape = add('glass-cord-right-drape', new THREE.TubeGeometry(buildRightCurve(MANDREL_Y, 0), DRAPE_TUBULAR, CORD_RADIUS, DRAPE_RADIAL, false), cordMaterial)

  const knotGeo = new THREE.LatheGeometry(
    [
      [0, -.026], [CORD_RADIUS * .85, -.026], [CORD_RADIUS * 1.18, -.020],
      [CORD_RADIUS * 1.26, 0], [CORD_RADIUS * 1.22, .020], [CORD_RADIUS * .88, .026], [0, .026],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    20,
  )
  const leftKnot = add('glass-cord-left-knot', knotGeo, cordKnotMat)
  const rightKnot = add('glass-cord-right-knot', knotGeo, cordKnotMat)

  const cordUp = new THREE.Vector3(0, 1, 0)
  // Reuse the same buffers throughout the drape, including cancellation/restore.
  const deformCord = (mesh: THREE.Mesh, curve: THREE.Curve<THREE.Vector3>, endKnot: THREE.Mesh, knotAtStart: boolean) => {
    curve.updateArcLengths()
    const frames = curve.computeFrenetFrames(DRAPE_TUBULAR, false)
    const positions = mesh.geometry.getAttribute('position')
    const normals = mesh.geometry.getAttribute('normal')
    const ringStride = DRAPE_RADIAL + 1
    for (let i = 0; i <= DRAPE_TUBULAR; i++) {
      const t = i / DRAPE_TUBULAR
      const centre = curve.getPointAt(t)
      for (let j = 0; j <= DRAPE_RADIAL; j++) {
        const a = (j / DRAPE_RADIAL) * Math.PI * 2
        const ply = 1 + .045 * Math.cos(3 * a + t * 28)
        const n = frames.normals[i]!.clone().multiplyScalar(-Math.cos(a)).addScaledVector(frames.binormals[i]!, Math.sin(a))
        const index = i * ringStride + j
        positions.setXYZ(index, centre.x + n.x * CORD_RADIUS * ply, centre.y + n.y * CORD_RADIUS * ply, centre.z + n.z * CORD_RADIUS * ply)
        normals.setXYZ(index, n.x, n.y, n.z)
      }
    }
    positions.needsUpdate = normals.needsUpdate = true
    mesh.geometry.computeBoundingBox()
    mesh.geometry.computeBoundingSphere()

    const kt = knotAtStart ? .025 : .975
    endKnot.position.copy(curve.getPointAt(kt))
    endKnot.quaternion.setFromUnitVectors(cordUp, curve.getTangentAt(kt).normalize())
  }

  // Find the first real underside contact against the scalloped porcelain dish once.
  // The colored glass ribbon is part of the bead and can be its lowest point.
  scene.updateMatrixWorld(true)
  const supportRay = new THREE.Raycaster()
  const supportPoint = new THREE.Vector3()
  let underside = Infinity
  let restingHeight = 0
  for (const geometry of [beadGeometry, ribbonGeometry]) {
    const vertices = geometry.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) underside = Math.min(underside, vertices.getY(i))
  }
  for (const geometry of [beadGeometry, ribbonGeometry]) {
    const vertices = geometry.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      if (vertices.getY(i) > underside + .04) continue
      supportPoint.set(.97 + vertices.getX(i), 3, vertices.getZ(i))
      supportRay.set(supportPoint, new THREE.Vector3(0, -1, 0))
      const hit = supportRay.intersectObject(dish)[0]
      if (hit) restingHeight = Math.max(restingHeight, hit.point.y - vertices.getY(i))
    }
  }
  restingHeight += .0004

  let lastCordLowering = -1
  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const setPose = () => {
    const height = THREE.MathUtils.lerp(MANDREL_Y, restingHeight, lowering)
    assembly.position.set(-.38 + 1.35 * transfer, height, 0)
    assembly.rotation.set(winding * Math.PI * 2, 0, 0)
    spindle.rotation.x = winding * Math.PI * 2
    cord.position.y = cordCentre.position.y = height
    if (lastCordLowering !== lowering) {
      lastCordLowering = lowering
      deformCord(leftDrape, buildLeftCurve(height, lowering), leftKnot, true)
      deformCord(rightDrape, buildRightCurve(height, lowering), rightKnot, false)
    }
    ribbonGeometry.setDrawRange(0, Math.floor(winding * 200) * 8 * 6)
    ribbonMaterial.emissiveIntensity = warmth * .48
    // Keep bench cane tip softly warm on first frame and gently dimmed once ribbon cools
    caneTipMat.emissiveIntensity = at === 0 ? .62 - winding * .20 + warmth * .18 : .14
    // Shift and focus dual-tone caustic light patch smoothly with bead winding, transfer, and settling
    causticMaterial.uniforms.uPhase.value = winding * Math.PI * 2 + transfer * 1.8
    causticMaterial.uniforms.uFocus.value = .68 + .32 * lowering
    causticMaterial.uniforms.uShift.value.set(THREE.MathUtils.lerp(-.24, .34, transfer), THREE.MathUtils.lerp(-.06, -.02, transfer))
    matrices()
  }
  const pose = (step: 0 | 1, amount: number) => { if (step === 0) { winding = amount; warmth = amount } else { transfer = amount; lowering = 0 }; setPose() }
  const restore = () => { winding = at > 0 ? 1 : 0; transfer = lowering = at >= 2 ? 1 : 0; warmth = 0; setPose() }

  transfer = 1; lowering = 0; setPose()
  const transferGoal = bead.localToWorld(new THREE.Vector3(...BEAD))
  transfer = 0; setPose()

  const railStart = new THREE.Vector2(), railPath = new THREE.Vector2()
  let railRadius = 0, railLocked = false
  const project = (p: THREE.Vector3) => {
    const q = p.project(camera), r = canvas.getBoundingClientRect()
    return new THREE.Vector2(r.left + (q.x + 1) * r.width / 2, r.top + (1 - q.y) * r.height / 2)
  }
  const prepareRail = (x: number, y: number) => {
    const from = project(bead.localToWorld(new THREE.Vector3(...BEAD)))
    const goal = project(transferGoal.clone())
    railLocked = false; railStart.set(x, y); railPath.copy(goal).sub(from); railRadius = Math.min(22, railPath.length() * .42)
  }
  const moveRail = (x: number, y: number) => {
    if (invalid || !insideCanvas(canvas, x, y)) return false
    const displacement = new THREE.Vector2(x, y).sub(railStart)
    if (variantB) {
      if (!railLocked && displacement.length() < 8) return false
      const cross = Math.abs(displacement.cross(railPath))
      if ((!railLocked && displacement.dot(railPath) < Math.sqrt(3) * cross) || cross > 22 * railPath.length()) {
        invalid = true
        return false
      }
      railLocked = true
    }
    const n = THREE.MathUtils.clamp(displacement.dot(railPath) / Math.max(railPath.lengthSq(), 1e-9), 0, 1)
    pose(1, n)
    return n > 0 && project(bead.localToWorld(new THREE.Vector3(...BEAD))).distanceTo(project(transferGoal.clone())) <= railRadius && !touch.occluded(x, y, bead, { ignore: subject })
  }

  const enabled = (step: number) => () => inputActive() && !motion && at === step
  const removeCues = [
    addInteractionCue(grip, { kind: 'drag', direction: [0, -1], label: '向上转动金属杆柄', anchor: GRIP, priority: 3, enabled: enabled(0) }),
    addInteractionCue(bead, { kind: 'drag', destination: () => transferGoal.clone(), targetLabel: '玻珠穿绳位置', label: '穿珠上绳', anchor: BEAD, priority: 3, enabled: enabled(1) }),
    addInteractionCue(bead, { kind: 'tap', label: '轻点玻珠静观', anchor: BEAD, priority: 3, enabled: enabled(2) }),
  ]
  const ray = createPointerRay(canvas, camera), down = new THREE.Vector2(), previous = new THREE.Vector2()
  const touch = createTouchTarget(canvas, camera, scene)
  const nearestHit = (x: number, y: number) => {
    const meshes: THREE.Object3D[] = []
    scene.traverseVisible(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || mesh.userData.effect) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      // The visible glass shell is a real target. Compare it with opaque surfaces
      // by ray distance; never accept a bead through a nearer rod, dish or stripe.
      if (materials.some(m => m.visible && (!m.transparent || m.opacity >= 1 || mesh === bead))) meshes.push(o)
    })
    return ray.aim(x, y).intersectObjects(meshes, false)[0]?.object
  }
  const target = () => at === 0 ? grip : bead
  const reset = () => { dragging = moved = invalid = false; maxTravel = pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0; if (!motion && !disposed) restore() }
  const guardedEvents = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']
  const guardCallbackInput = (event: Event) => { if (notifying) event.stopImmediatePropagation() }
  guardedEvents.forEach(type => { window.addEventListener(type, guardCallbackInput, true); ui.hitLayer.addEventListener(type, guardCallbackInput, true) })

  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: inputActive,
    canStart(x, y) { if (motion || at === 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false; matrices(); return nearestHit(x, y) === target() || touch.hit(x, y, target()) },
    onStart(x, y) {
      if (!prepareInput()) { pointer.cancel(); return }
      down.set(x, y); previous.copy(down); dragging = at < 2; moved = invalid = false; maxTravel = pathTravel = maxCross = maxAlong = minAlong = backtrack = along = 0
      if (at === 1) prepareRail(x, y)
    },
    onMove(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) { invalid = true; return }
      if (at === 1) { if (moveRail(x, y) && pointer.finish()) { dragging = false; advance(true) }; return }
      pathTravel += Math.hypot(x - previous.x, y - previous.y); previous.set(x, y)
      const dx = x - down.x, dy = y - down.y
      along = at === 0 ? -dy : dx; maxAlong = Math.max(maxAlong, along); minAlong = Math.min(minAlong, along); backtrack = Math.max(backtrack, maxAlong - along)
      maxTravel = Math.max(maxTravel, Math.hypot(dx, dy)); maxCross = Math.max(maxCross, Math.abs(at === 0 ? dx : dy)); moved ||= maxTravel > 0
      if (dragging) pose(at as 0 | 1, THREE.MathUtils.clamp(along / 60, 0, 1))
    },
    onRelease(x, y) {
      if (at === 1) { const valid = dragging && moveRail(x, y); dragging = false; if (valid) advance(); else reset(); return }
      const dx = x - down.x, dy = y - down.y, end = at === 0 ? -dy : dx
      const travel = pathTravel + Math.hypot(x - previous.x, y - previous.y)
      const valid = !invalid && Number.isFinite(x) && Number.isFinite(y) && (at < 2
        ? dragging && moved && completesDirectionalDrag({ along, end, maxAlong, minAlong, backtrack, maxCross, cross: at === 0 ? dx : dy, travel })
        : travel < 12 && maxTravel < 12 && Math.hypot(dx, dy) < 12 && nearestHit(x, y) === bead)
      dragging = false; if (valid) advance(); else reset()
    },
    onCancel: reset,
  })

  const ending = createQuietEnding(ctx, {
    ui,
    isActive: () => inputActive(),
    duration: 3,
    motion: 'glow',
    targets: () => [bead],
    cancelInput: () => pointer.cancel(),
    complete: () => advance(),
  })

  const sync = () => {
    if (cueLayer) cueLayer.hidden = !active()
    ui.renderDots(at, 3); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !inputActive() || !!motion || at === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = inputActive() && !motion && at < 3 ? 'auto' : 'none'
    setSafeText(ui.actionBtn, at === 0 ? '向上转动金属杆柄' : at === 1 ? '向右穿珠上绳' : '轻点玻珠静观', safe)
    setSafeText(ui.hintEl, motion ? motion.step === 0 ? COPY.cooling : COPY.threading : at === 0 ? COPY.wind : at === 1 ? COPY.thread : at === 2 ? COPY.quiet : COPY.done, safe)
    ending.sync(at === 2 && !motion)
  }
  function withHostCallbacks(work: () => void) { notifying = true; callbackVersion = lifecycleVersion; sync(); try { work() } finally { notifying = false; if (!disposed) sync() } }
  function prepareInput() { const version = lifecycleVersion; withHostCallbacks(() => feedback.prepare()); return inputActive() && version === lifecycleVersion }
  const sound = () => feedback.impact({ freqs: [783.99], duration: .11, gain: .003, type: 'sine' })
  function settle() {
    if (!inputActive() || !motion) return
    at = (motion.step + 1) as Checkpoint; motion = null; restore()
    withHostCallbacks(() => { ctx.onProgress?.(at); if (callbackActive()) sound() })
  }
  function advance(accepted = false) {
    if (at === 2 && !ending.completing) return
    if (!inputActive() || (pointer.isBusy() && !accepted) || motion || at === 3) return
    if (at === 2) {
      at = 3; restore(); withHostCallbacks(() => { ctx.onProgress?.(3); if (!callbackActive()) return; sound(); if (callbackActive()) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true })) }); return
    }
    motion = { step: at, time: 0, from: at === 0 ? winding : transfer }; sync(); if (ctx.isReducedMotion?.()) settle()
  }
  const action = () => { if (!inputActive() || pointer.isBusy() || motion || at === 3 || !prepareInput()) return; advance() }
  const blur = () => { lifecycleVersion++; pointer.cancel(); sync() }
  const focus = () => { if (!disposed) sync() }

  // Fixed 27 deg anime telephoto low-angle (~22 deg) hero framing covering all pose vertices cleanly.
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera)
    const viewTarget = new THREE.Vector3(-.02, .64, .11)
    const direction = new THREE.Vector3(.50, .72, 1.72).normalize()
    camera.position.copy(viewTarget).add(direction)
    camera.lookAt(viewTarget)
    camera.updateMatrixWorld(true)
    const inverse = camera.quaternion.clone().invert()
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const teleScale = Math.tan(THREE.MathUtils.degToRad(18)) / Math.tan(THREE.MathUtils.degToRad(13.5))
    const p = new THREE.Vector3()
    const saved = [winding, transfer, lowering, warmth]
    let distance = 2.6 * teleScale
    // Fit every vertex of both ends of the transfer and intermediate winding within tight hero margins.
    for (const samplePose of [[0, 0, 0], [.25, 0, 0], [.5, 0, 0], [.75, 0, 0], [1, 0, 0], [1, .5, 0], [1, 1, 0], [1, 1, .5], [1, 1, 1]]) {
      ;[winding, transfer, lowering] = samplePose
      setPose()
      subject.traverse(o => {
        const m = o as THREE.Mesh
        if (!m.geometry) return
        const vertices = m.geometry.getAttribute('position')
        for (let i = 0; i < vertices.count; i++) {
          p.fromBufferAttribute(vertices, i).applyMatrix4(m.matrixWorld).sub(viewTarget).applyQuaternion(inverse)
          distance = Math.max(distance, p.z + Math.abs(p.x) / (tangent * aspect * .915), p.z + Math.abs(p.y) / (tangent * .915))
        }
      })
    }
    ;[winding, transfer, lowering, warmth] = saved
    setPose()
    camera.position.copy(viewTarget).addScaledVector(direction, distance)
    camera.lookAt(viewTarget)
    matrices()
  }

  restore(); sync()
  subjectFinish.apply(subject, 'venetian-glass-bead-surface', [
    [[turquoise, honeyApricot, peachCoral, lemonButter], `
      float gleam=ribbon(R.y+.48+.18*R.x,.045);
      col*=mix(vec3(.75,.87,.99),vec3(1.15,1.08,.96),smoothstep(-.88,.87,R.y));
      col+=vec3(.65,.96,1.)*(.34*rim*rim+.12*gleam+.11*pow(gloss,14.));
    `],
    [dishPorcelain, `
      col*=mix(vec3(1.,.98,.95),vec3(.67,.92,.98),smoothstep(.26,1.1,length(P.xz)));
      col+=.08*pow(gloss,8.);
    `],
    [gripWoodMat, subjectFinish.timber('x', 0xa05a25, 0xffcf83)],
    [mandrelSteelMat, subjectFinish.steel],
    [brassMat, subjectFinish.brass],
  ])
  return {
    start() {
      if (started || disposed) return
      started = true
      const initial = ctx.initialProgress ?? 0
      at = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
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
        if (motion.step === 0) {
          winding = THREE.MathUtils.lerp(motion.from, 1, ease(Math.min(1, motion.time / .55)))
          warmth = (1 - ease(motion.time)) * winding
          setPose()
        } else {
          transfer = THREE.MathUtils.lerp(motion.from, 1, ease(Math.min(1, motion.time / .4)))
          lowering = ease(THREE.MathUtils.clamp((motion.time - .4) / .6, 0, 1))
          setPose()
        }
        if (motion.time === 1) settle()
      }
      if (!active()) return
      ending.update(dt)
      if (!active()) return
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); style.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose(); disposed = true; lifecycleVersion++; pointer.dispose(); stopResize(); feedback.dispose()
      removeCues.forEach(remove => remove()); ui.actionBtn.removeEventListener('click', action)
      guardedEvents.forEach(type => { window.removeEventListener(type, guardCallbackInput, true); ui.hitLayer.removeEventListener(type, guardCallbackInput, true) })
      window.removeEventListener('blur', blur); window.removeEventListener('focus', focus)
      style.dispose(); disposeTree(subject); ownedTextures.forEach(tex => tex.dispose())
      Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss()
      overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

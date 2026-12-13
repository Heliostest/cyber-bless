import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, satin } from '../craft-material-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createSurfaceRipple } from '@wbr/scene-runtime/soft-plume'
import { bindSceneAttribute } from '../scene-localization'
import { graphemeLength } from '@wbr/i18n'
import { placementHit } from '../placement-hit'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import { createStylizedWater } from '@wbr/scene-runtime/stylized-water'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createTouchTarget, insideCanvas, projectTouchPoint } from '../touch-target'
import { addStageLights, CEL_STYLE, createLampHalo, createPointerRay, createSceneFeedback, createStepOverlay,
  createWarmStage, disposeTree, observeCanvasResize, portraitBoost, setSafeText, sizeStage } from '../procedural-kit'
import {
  createBananaLeafMaterial,
  createBeeswaxCandleGeometry,
  createBeeswaxCandleMaterial,
  createCalyxSeatGeometry,
  createCalyxSeatMaterial,
  createFoldedBananaLeafGeometry,
  createKrathongFlowerMaterial,
  createKrathongPetalGeometry,
  createOrganicFlowerHeartGeometry,
} from './botanical-craft'

const TITLE = '叶舟寄意'
const HINTS = ['把花朵拖到折叶灯的花座。', '轻点烛芯，让叶舟亮起一点光。',
  '带着此刻的心意，把叶舟拖到水面涟漪。', '叶舟安静地漂在水面，心意留在这一刻。']
const ACTIONS = ['安放花朵', '点亮烛芯', '轻推叶舟']
const DOCK = new THREE.Vector3(-.31, .3475, .62), WATER = new THREE.Vector3(.69, -.0425, -.42)
const FLOWER = new THREE.Vector3(-1.02, .330, .58), SEAT = new THREE.Vector3(-.19, .20, .16)
const CAMERA_TARGET = new THREE.Vector3(-0.20, 0.44, 0.14)
const TELEPHOTO_SCALE = Math.tan(THREE.MathUtils.degToRad(20)) / Math.tan(THREE.MathUtils.degToRad(14))
type Motion = { step: number; t: number; from: THREE.Vector3; text: string }

/** Original folded banana-leaf float; the Thai festival branch only. */
export function createFloatingLantern(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared, gestures } = ctx, safe = shared.assertSafeCopy
  const returning = ctx.returning === true
  const returnHint = '把叶舟拖向涟漪，以这一点光留下感谢。'
  const note = '现实漂放请遵守当地水域与清理要求。'
  ;[TITLE, ...HINTS, ...ACTIONS, returnHint, note].forEach(safe)
  let started = false, disposed = false, step = 0, motion: Motion | null = null
  let dragging = false, maxTravel = 0, inactiveRendered = false, clock = 0, stopResize = () => {}
  const night = ctx.stage !== 'day'
  const haloPeak = night ? .26 : .11
  const glowPeak = night ? 1.08 : .68
  const candleWaxPeak = night ? .26 : .12
  const dockLanternGlowBase = night ? .92 : 0
  const dockLanternHaloBase = night ? .28 : .05
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const reduced = () => ctx.isReducedMotion?.() ?? false
  const feedback = createSceneFeedback(ctx)
  const { renderer, scene } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 60)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'floating-lantern-loy-krathong', label: TITLE })
  style.setStyle(CEL_STYLE)
  const lights = addStageLights(scene, night ? 'night' : 'day', { sky: 0xeaf4f4, ground: 0xb6ccb8, key: 0xffebd0, rim: 0xdef2f0 })
  if (night) {
    lights.ambient.color.setHex(0xdfd6ff)
    lights.ambient.intensity = 0.46
    lights.hemi.color.setHex(0xd4ccff)
    lights.hemi.groundColor.setHex(0x8c78ad)
    lights.hemi.intensity = 0.68
    lights.key.color.setHex(0xe8e2ff)
    lights.key.intensity = 0.78
    lights.rim.color.setHex(0xffd8e4)
    lights.rim.intensity = 0.58
  }
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(512, 512)
  Object.assign(lights.key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2, near: .1, far: 12 })
  lights.key.shadow.normalBias = .02
  lights.key.shadow.radius = 4.8
  lights.key.shadow.intensity = night ? 0.38 : 0.44
  const world = new THREE.Group(); world.name = 'krathong-waterfront'; scene.add(world)
  const riverGeometry = new THREE.PlaneGeometry(5.4, 46, 20, 48)
  riverGeometry.rotateX(-Math.PI / 2)
  const waterEffect = createStylizedWater({
    geometry: riverGeometry,
    normal: 'y',
    depth: .24,
    color: night ? 0x6f7cc4 : 0x82d6d0,
    shallowColor: night ? 0x92dfd8 : 0xb6ebe0,
    deepColor: night ? 0x585c98 : 0x56a3aa,
    bedColor: night ? 0x67649a : 0xbec8a4,
    foamColor: night ? 0xffe4c4 : 0xfff8eb,
    opacity: night ? .74 : .48,
    waveScale: night ? 0.88 : 1.05,
    waveAmplitude: night ? 0.0055 : 0.008,
    causticScale: night ? 2.4 : 3.3,
    flowDirection: [0.12, -0.99],
    flowSpeed: night ? 0.28 : 0.40,
    rippleSpeed: 0.92,
    rippleWavelength: 0.24,
  })
  ;(waterEffect.surface.material as THREE.MeshPhysicalMaterial).envMapIntensity = night ? 0.34 : 0.44
  waterEffect.surface.position.set(0, -.045, -13)
  world.add(waterEffect.surface)
  let wakeTimer = 0
  let floatRippleTimer = 0
  const mat = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: .92 })
  const wood = mat(night ? 0xbda6c8 : 0xd9c2a2), endgrain = mat(night ? 0xd2bedb : 0xebd7ba), postWood = mat(night ? 0xa58fb4 : 0xc9af8d)
  const leafFolds = [
    createBananaLeafMaterial('fold-0'),
    createBananaLeafMaterial('fold-1'),
    createBananaLeafMaterial('fold-2'),
  ]
  const leafBaseMat = createBananaLeafMaterial('base')
  const leafLinerMat = createBananaLeafMaterial('liner')
  const leafBindingMat = createBananaLeafMaterial('binding')
  ;[wood, endgrain].forEach(material => applyCraftSurface(material, { kind: 'wood', strength: .32 }))
  applyCraftSurface(postWood, { kind: 'wood', strength: .32, axis: 'y' })
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, p: THREE.Vector3, parent: THREE.Object3D = world) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.position.copy(p)
    mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  // A short, supported landing joins the river environment bank cleanly; pilings reach into the riverbed.
  for (let i = 0; i < 6; i++) add('krathong-dock-board', new RoundedBoxGeometry(3.16, .12, .205, 4, .038), i % 2 ? wood : endgrain, new THREE.Vector3(-1.075, .29, .28 + i * .213))
  for (const x of [-2.35, -1.21, .30]) for (const z of [.36, 1.23]) add('krathong-dock-post', new THREE.CylinderGeometry(.066, .084, .72, 20), postWood, new THREE.Vector3(x, -.02, z))
  // Sculpted 2-layer tear-drop candle flame calibrated for Night Mipmap Bloom + AgX river reflection.
  const flameGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.024, 0.014),
    new THREE.Vector2(0.036, 0.044),
    new THREE.Vector2(0.028, 0.095),
    new THREE.Vector2(0.011, 0.145),
    new THREE.Vector2(0, 0.178),
  ], 24)
  // Warm dockside mooring lantern atop a rear piling (product lighting presentation for dreamy twilight balance).
  const dockLantern = new THREE.Group(); dockLantern.name = 'krathong-dock-lantern'
  dockLantern.position.set(-1.32, 0, .19); world.add(dockLantern)
  const lanternWood = new THREE.MeshStandardMaterial({ color: night ? 0x8e748c : 0x9b7e68, roughness: .78 })
  applyCraftSurface(lanternWood, { kind: 'wood', strength: .28, axis: 'y' })
  add('krathong-dock-lantern-post', new THREE.CylinderGeometry(.056, .072, 1.06, 20), postWood, new THREE.Vector3(0, .15, 0), dockLantern)
  add('krathong-dock-lantern-collar', new THREE.CylinderGeometry(.088, .074, .038, 20), lanternWood, new THREE.Vector3(0, .695, 0), dockLantern)
  add('krathong-dock-lantern-base', new RoundedBoxGeometry(.186, .036, .186, 4, .014), lanternWood, new THREE.Vector3(0, .726, 0), dockLantern)
  const mullionGeo = new RoundedBoxGeometry(.020, .185, .020, 3, .007)
  for (const mx of [-.068, .068]) for (const mz of [-.068, .068]) {
    add('krathong-dock-lantern-mullion', mullionGeo, lanternWood, new THREE.Vector3(mx, .832, mz), dockLantern)
  }
  const lanternRoofGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, -.035),
    new THREE.Vector2(.142, -.035),
    new THREE.Vector2(.154, -.026),
    new THREE.Vector2(.148, -.010),
    new THREE.Vector2(.112, .012),
    new THREE.Vector2(.062, .030),
    new THREE.Vector2(.024, .038),
    new THREE.Vector2(0, .040),
  ], 28)
  add('krathong-dock-lantern-roof', lanternRoofGeo, lanternWood, new THREE.Vector3(0, .958, 0), dockLantern)
  add('krathong-dock-lantern-finial', new THREE.SphereGeometry(.022, 16, 12), lanternWood, new THREE.Vector3(0, 1.000, 0), dockLantern)
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe4c4,
    emissive: new THREE.Color(0xffcfa2),
    emissiveIntensity: night ? 1.38 : 0.35,
    roughness: .45,
    transparent: true,
    opacity: .90,
  })
  const lanternGlass = add('krathong-dock-lantern-glass', new RoundedBoxGeometry(.124, .168, .124, 4, .020), lanternGlassMat, new THREE.Vector3(0, .832, 0), dockLantern)
  lanternGlass.castShadow = lanternGlass.receiveShadow = false
  lanternGlass.userData.toonSurface = { outline: false }
  const lanternCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.1, 1.72, 1.15),
    toneMapped: false,
  })
  const lanternCore = add('krathong-dock-lantern-core', flameGeo, lanternCoreMat, new THREE.Vector3(0, .782, 0), dockLantern)
  lanternCore.scale.set(.54, .58, .54)
  lanternCore.castShadow = lanternCore.receiveShadow = false
  lanternCore.userData.toonSurface = { outline: false }
  const dockLanternHalo = createLampHalo(0xffcfa2, .68)
  dockLanternHalo.sprite.name = 'krathong-dock-lantern-halo'
  dockLanternHalo.sprite.position.set(0, .832, 0)
  dockLanternHalo.material.opacity = dockLanternHaloBase
  dockLantern.add(dockLanternHalo.sprite)
  const dockLanternLight = new THREE.PointLight(0xffcfa2, dockLanternGlowBase, 4.2, 1.7)
  dockLanternLight.name = 'krathong-dock-lantern-light'
  dockLanternLight.castShadow = false
  dockLanternLight.position.set(.08, .84, .05)
  dockLantern.add(dockLanternLight)

  const boat = new THREE.Group(); boat.name = 'krathong-boat'; world.add(boat)
  add('krathong-banana-base', new THREE.CylinderGeometry(.40, .36, .105, 56), leafBaseMat, new THREE.Vector3(0, .055, 0), boat)
  // Lush double-tier staggered Bai Tong lotus crown: gently splayed outer leaves + taller inward-cupping inner tier.
  const outerLeafGeo = createFoldedBananaLeafGeometry({ height: 0.318, widthScale: 1.0, baseZ: 0.136, tipZ: 0.142, archZ: 0.041 })
  const innerLeafGeo = createFoldedBananaLeafGeometry({ height: 0.356, widthScale: 0.78, baseZ: 0.102, tipZ: 0.006, archZ: 0.035 })
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2
    const outerLeaf = add(`krathong-folded-leaf-${i}`, outerLeafGeo, leafFolds[i % 3], new THREE.Vector3(Math.sin(a) * .346, .088, Math.cos(a) * .346), boat)
    outerLeaf.rotation.order = 'YXZ'
    outerLeaf.rotation.y = a
    outerLeaf.rotation.x = Math.sin(i * 2.31) * 0.040
    outerLeaf.rotation.z = Math.cos(i * 2.89) * 0.048
    outerLeaf.scale.y = 0.96 + 0.07 * (0.5 + 0.5 * Math.sin(i * 4.13))

    const aInner = (i + 0.5) / 14 * Math.PI * 2
    const innerLeaf = add(`krathong-inner-leaf-${i}`, innerLeafGeo, leafFolds[(i + 1) % 3], new THREE.Vector3(Math.sin(aInner) * .284, .102, Math.cos(aInner) * .284), boat)
    innerLeaf.rotation.order = 'YXZ'
    innerLeaf.rotation.y = aInner
    innerLeaf.rotation.x = -0.055 + Math.sin(i * 2.71 + 1.3) * 0.038
    innerLeaf.rotation.z = Math.cos(i * 3.43 + 0.9) * 0.036
    innerLeaf.scale.y = 0.96 + 0.07 * (0.5 + 0.5 * Math.cos(i * 3.89))
  }
  const inner = add('krathong-leaf-liner', new THREE.CylinderGeometry(.31,.32,.06,40), leafLinerMat, new THREE.Vector3(0,.14,0), boat)
  inner.userData.toonSurface = { outline: false }
  const outerPetalMat = createKrathongFlowerMaterial('outer')
  const innerPetalMat = createKrathongFlowerMaterial('inner')
  const heartMat = createKrathongFlowerMaterial('heart')
  const outerPetalGeo = createKrathongPetalGeometry({
    length: 0.158, maxWidth: 0.118, cupDepth: 0.022, lift: 0.062, tipCurl: 0.011, thickness: 0.0082,
  })
  const innerPetalGeo = createKrathongPetalGeometry({
    length: 0.120, maxWidth: 0.092, cupDepth: 0.020, lift: 0.078, tipCurl: 0.009, thickness: 0.0072,
  })
  const flower = new THREE.Group(); flower.name = 'krathong-flower'; world.add(flower)
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + ring * (Math.PI / 9)
    const r = ring ? 0.032 : 0.044
    const y = ring ? 0.040 : 0.025
    const petal = add('krathong-flower-petal', ring ? innerPetalGeo : outerPetalGeo, ring ? innerPetalMat : outerPetalMat, new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), flower)
    petal.rotation.y = a
    petal.rotation.x = ring ? -0.10 : 0.04
  }
  const flowerSource = add('krathong-flower-source', createOrganicFlowerHeartGeometry(), heartMat, new THREE.Vector3(0,.083,0), flower)
  const calyxMat = createCalyxSeatMaterial()
  const flowerSeat = add('krathong-flower-seat', createCalyxSeatGeometry(), calyxMat, SEAT.clone(), boat)
  const candleMat = createBeeswaxCandleMaterial()
  const candle = add('krathong-candle', createBeeswaxCandleGeometry(), candleMat, new THREE.Vector3(.10,.36,-.07), boat)
  const wickSource = add('krathong-wick-source', new THREE.CylinderGeometry(.012,.016,.047,12), mat(0x6e5a52), new THREE.Vector3(.10,.606,-.07), boat)
  const flameMat = new THREE.MeshBasicMaterial({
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
  const flame = add('krathong-flame', flameGeo, flameMat, new THREE.Vector3(.10,.618,-.07), boat)
  flame.castShadow = flame.receiveShadow = false
  flame.userData.toonSurface = { outline: false }
  const flameCore = add('krathong-flame-core', flameGeo, flameCoreMat, new THREE.Vector3(0,.012,0), flame)
  flameCore.scale.set(.52, .70, .52)
  flameCore.castShadow = flameCore.receiveShadow = false
  flameCore.userData.toonSurface = { outline: false }
  const halo = createLampHalo(0xffcfa2, .52)
  halo.sprite.name = 'krathong-flame-halo'; halo.sprite.position.set(.10,.70,-.07); boat.add(halo.sprite)
  const glow = new THREE.PointLight(0xffcfa2, 0, 3.4, 1.7); glow.castShadow = false; glow.position.set(.10,.72,-.07); boat.add(glow)
  // A visible leaf binding offers a stable contact on the near folded face.
  const boatSource = add('krathong-boat-source', new RoundedBoxGeometry(.118,.052,.028,4,.014), leafBindingMat, new THREE.Vector3(0,.20,.52), boat)
  const waterTarget = add('krathong-water-target', new THREE.SphereGeometry(.30,40,12), new THREE.MeshBasicMaterial({color:night ? 0xcce2ff : 0xd2f2e8,transparent:true,opacity:night ? .18 : .26,depthWrite:false}), WATER.clone().add(new THREE.Vector3(0,.006,0)), world)
  // A shallow lens has a continuous raycast surface at the center of the ripple.
  waterTarget.scale.y = .007; waterTarget.castShadow = false
  const ripples = new THREE.Group(); ripples.position.copy(WATER); ripples.name = 'krathong-water-ripples'; world.add(ripples)
  const rippleMat = new THREE.MeshStandardMaterial({
    color: night ? 0xffe5c8 : 0xdff2e4,
    roughness: .88,
    emissive: new THREE.Color(night ? 0xcaa074 : 0x000000),
    emissiveIntensity: night ? .36 : 0,
  })
  for (const r of [.22,.35,.48]) {
    const ring = add('krathong-ripple', new THREE.TorusGeometry(r,.009,6,48), rippleMat, new THREE.Vector3(0,.006,0), ripples)
    ring.rotation.x = -Math.PI/2; ring.castShadow = false; ring.userData.toonSurface = { outline: false }
  }
  const surfaceRipple = createSurfaceRipple({ radius: 0.52, color: night ? 0xffe2ba : 0xffe9c4, opacity: night ? 0.48 : 0.40, maxRings: 3, duration: 1.9 })
  surfaceRipple.root.position.set(WATER.x, WATER.y + 0.008, WATER.z)
  world.add(surfaceRipple.root)
  const ready = () => active() && !motion
  addInteractionCue(flowerSource,{kind:'drag',label:'拖花朵到花座',priority:2,enabled:()=>ready()&&step===0,destination:flowerSeat,targetLabel:'叶舟花座'})
  addInteractionCue(wickSource,{kind:'tap',label:'轻点烛芯',priority:2,enabled:()=>ready()&&step===1})
  addInteractionCue(boatSource,{kind:'drag',label:'轻推叶舟入水',priority:2,enabled:()=>ready()&&step===2,destination:waterTarget,targetLabel:'水面涟漪'})
  const ui = createStepOverlay(overlay,{title:TITLE,stepsAria:'步骤',action:ACTIONS[0]},safe)
  const wishSlot = document.createElement('div'); wishSlot.className = 'scene-wish-slot'; overlay.append(wishSlot)
  bindSceneAttribute(ui.titleEl, "title", note)
  let writer: ReturnType<typeof gestures.createWishWrite> | undefined
  const touch = createTouchTarget(canvas, camera, scene)
  finishCraft(world,
    [leafFolds, satin(0x0a644b, 0x80d667, .13, .43) + `
      float tip=smoothstep(.015,.34,P.y);
      col*=mix(vec3(.54,.73,.74),vec3(1.26,1.2,1.03),tip);
      col+=.12*tip*vec3(.47,.83,.56);
    `],
    [[leafBaseMat, leafBindingMat], satin(0x075545, 0x36a872, .085, .59)],
    [leafLinerMat, satin(0x308058, 0xbada66, .09, .47)],
    [outerPetalMat, satin(0xe46a71, 0xffe2ac, .15, .53)],
    [innerPetalMat, satin(0xffad89, 0xfff6cf, .14, .49)],
    [candleMat, satin(0xdf984f, 0xffedaf, .1, .47)],
  )

  const ray = createPointerRay(canvas,camera), plane = new THREE.Plane(), point = new THREE.Vector3(), offset = new THREE.Vector3(), down = new THREE.Vector2()
  const matrices = () => { world.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const resetPose = () => {
    boat.position.copy(step < 3 ? DOCK : WATER); boat.rotation.set(0,0,0)
    flower.position.copy(step === 0 ? FLOWER : boat.localToWorld(SEAT.clone()).add(new THREE.Vector3(0,.017,0)))
    flame.scale.set(1,1,1); flame.rotation.set(0,0,0)
    halo.material.opacity = step >= 2 ? haloPeak : 0; flame.visible = step >= 2; glow.intensity = step >= 2 ? glowPeak : 0; candleMat.emissiveIntensity = step >= 2 ? candleWaxPeak : 0; ripples.visible = step >= 2
    dockLanternLight.intensity = dockLanternGlowBase; dockLanternHalo.material.opacity = dockLanternHaloBase
    surfaceRipple.setContinuous(step >= 3, 0, 0)
    if (step < 3) { wakeTimer = 0; floatRippleTimer = 0 }
    matrices()
  }
  const sync = () => {
    ui.renderDots(step,3); ui.actionBtn.hidden = step === 3; ui.actionBtn.disabled = !ready() || step === 3
    setSafeText(ui.actionBtn,ACTIONS[Math.min(step,2)],safe)
    setSafeText(ui.hintEl,motion ? ['花朵落在折叶之间…','烛芯亮起一点暖光…','叶舟轻轻离开岸边…'][motion.step] : step === 2 && returning ? returnHint : HINTS[step],safe)
    wishSlot.hidden = step !== 2 || returning; writer?.setEnabled(ready() && step === 2 && !returning)
  }
  function settled() {
    if (!motion) return
    const {text} = motion; step = motion.step + 1; motion = null; resetPose(); sync()
    if (step === 3 && !reduced()) {
      surfaceRipple.trigger(0, 0, 1.15)
      waterEffect.triggerRipple(WATER.x, WATER.z, 1.35, 1.85)
      floatRippleTimer = 0
    }
    // Terminal state precedes host callbacks: quiet and returning paths never submit text.
    if (step === 3 && text && !returning) ctx.saveWish?.(text)
    if (interactionB && !active()) return
    ctx.onProgress?.(step)
    if (interactionB && !active()) return
    const cue = step === 1 ? 'paper' : step === 2 ? 'air' : 'water'
    const cueStrength = step === 1 ? 0.52 : step === 2 ? 0.58 : 0.65
    feedback.impact({ freqs: step === 3 ? [392, 587] : [440, 660], duration: .25, gain: .02, cue, cueStrength })
    if (interactionB && !active()) return
    if (step === 3) overlay.dispatchEvent(new CustomEvent('scene:complete',{bubbles:true}))
  }
  function begin(text = '', arrived = false) {
    if (!ready() || step === 3 || (pointer.isBusy() && !arrived)) return
    const line = text.trim(); if (graphemeLength(line) > 40) return
    dragging = false; motion = {step,t:0,from:(step===0?flower:boat).position.clone(),text:returning?'':line}
    feedback.prepare(); sync(); if (reduced()) settled()
  }
  const trackTravel = (x:number,y:number) => { maxTravel = Math.max(maxTravel,Math.hypot(x-down.x,y-down.y)) }
  const placementReady = (x: number, y: number) => step !== 1 && maxTravel > 0
    && placementHit(canvas, camera, step === 0 ? flowerSource : boatSource, x, y, (px, py) => {
      if (ray.hits(px, py, [step === 0 ? flowerSeat : waterTarget])) return true
      if (!interactionB || step !== 0 || !insideCanvas(canvas, px, py)) return false
      const seat = projectTouchPoint(canvas, camera, flowerSeat)
      return !!seat && Math.hypot(px - seat.x, py - seat.y) <= 16
    })
  const pointer = createObjectPointer(ui.hitLayer,{
    isActive:active,
    canStart(x,y) { matrices(); return ready() && step<3 && touch.hit(x,y,step===0?flower:step===1?[wickSource,candle]:[boat,flower],{radius:22}) },
    onStart(x,y) {
      dragging=true; maxTravel=0; down.set(x,y); feedback.prepare()
      const item = step===0?flower:boat
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()),(step === 0 ? flowerSource : boatSource).getWorldPosition(new THREE.Vector3()))
      if (ray.aim(x,y).ray.intersectPlane(plane,point)) offset.copy(item.position).sub(point)
    },
    onMove(x,y) {
      trackTravel(x,y); if(!dragging || step===1)return
      if(ray.aim(x,y).ray.intersectPlane(plane,point)) {
        const item = step===0?flower:boat; item.position.copy(point).add(offset)
        if(step===2) flower.position.copy(boat.localToWorld(SEAT.clone()).add(new THREE.Vector3(0,.017,0)))
        matrices()
      }
      if (dragging && placementReady(x, y) && pointer.finish()) { dragging = false; begin('', true) }
    },
    onRelease(x,y) {
      trackTravel(x,y); matrices()
      const valid=dragging && (step===1 ? maxTravel<12 && touch.hit(x,y,[wickSource,candle],{radius:22}) : placementReady(x,y))
      dragging=false; if(valid)begin(); else resetPose()
    },
    onCancel() { dragging=false; if(!motion)resetPose() },
  })
  const action = () => begin()
  const blur = () => { pointer.cancel(); sync() }
  const focus = () => { if(!disposed)sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera)
    const boost = portraitBoost(aspect, 4.8)
    camera.position.set(
      CAMERA_TARGET.x - 0.02 * TELEPHOTO_SCALE,
      CAMERA_TARGET.y + (1.94 + boost * 0.42) * TELEPHOTO_SCALE,
      CAMERA_TARGET.z + (3.60 + boost) * TELEPHOTO_SCALE,
    )
    camera.lookAt(CAMERA_TARGET)
    camera.updateMatrixWorld(true)
  }
  resetPose(); sync()
  return {
    start() {
      if(started||disposed)return
      started=true; const n=ctx.initialProgress??0; step=Number.isFinite(n)?THREE.MathUtils.clamp(Math.floor(n),0,3):0
      if(!returning) { writer=gestures.createWishWrite({maxLen:40,saves:!!ctx.saveWish,onSubmit:begin}); writer.mount(wishSlot,{}) }
      ui.actionBtn.addEventListener('click',action); window.addEventListener('blur',blur); window.addEventListener('focus',focus)
      resize(); resetPose(); sync(); stopResize=observeCanvasResize(canvas,resize)
    },
    update(dt) {
      if(!started||disposed)return
      if(!active()) { pointer.cancel(); writer?.setEnabled(false); ui.actionBtn.disabled=true; if(!inactiveRendered){style.render();inactiveRendered=true}return }
      inactiveRendered=false; ui.actionBtn.disabled=!!motion; writer?.setEnabled(step===2&&!motion&&!returning)
      feedback.update()
      const isReduced = reduced()
      const elapsed = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0
      if (!isReduced) clock += elapsed
      waterEffect.update(dt, isReduced)
      surfaceRipple.setContinuous(step >= 3 || motion?.step === 2, 0, 0)
      surfaceRipple.update(elapsed, isReduced)
      if(motion) {
        motion.t=isReduced?1:Math.min(1,motion.t+(Number.isFinite(dt)?Math.max(0,dt):0)/.75)
        const t=motion.t,p=t*t*(3-2*t)
        if(motion.step===0) flower.position.lerpVectors(motion.from,boat.localToWorld(SEAT.clone()).add(new THREE.Vector3(0,.017,0)),p)
        if(motion.step===1) {flame.visible=true;glow.intensity=p*glowPeak;halo.material.opacity=p*haloPeak;candleMat.emissiveIntensity=p*candleWaxPeak}
        if(motion.step===2) {
          boat.position.lerpVectors(motion.from,WATER,p)
          flower.position.copy(boat.localToWorld(SEAT.clone()).add(new THREE.Vector3(0,.017,0)))
          if (!isReduced && t > 0.32) {
            wakeTimer += elapsed
            if (wakeTimer >= 0.16) {
              wakeTimer = 0
              waterEffect.triggerRipple(boat.position.x, boat.position.z, 0.52 + t * 0.48, 1.45)
            }
          }
        }
        matrices(); if(t===1)settled()
      }
      // Subtle dockside mooring lantern warm breath from frame 0.
      const dockBreath = isReduced ? 0 : Math.sin(clock * 2.1 + 0.9) * 0.038 + Math.sin(clock * 4.7 + 1.4) * 0.016
      dockLanternLight.intensity = dockLanternGlowBase * (1 + dockBreath * 0.9)
      dockLanternHalo.material.opacity = dockLanternHaloBase * (1 + dockBreath * 0.5)
      if (!motion && step >= 2) {
        const breath = isReduced ? 0 : Math.sin(clock * 2.9) * 0.042 + Math.sin(clock * 6.4) * 0.018
        const scaleY = 1 + breath
        const invW = isReduced ? 1 : 1 / Math.sqrt(scaleY)
        flame.scale.set(invW, scaleY, invW)
        flame.rotation.set(
          isReduced ? 0 : Math.cos(clock * 2.3) * 0.022,
          0,
          isReduced ? 0 : Math.sin(clock * 3.2) * 0.035 + Math.sin(clock * 6.8) * 0.015,
        )
        const waveGlint = !isReduced && step === 3
          ? Math.min(0.16, Math.hypot(waterEffect.sampleSurface(WATER.x, WATER.z).slopeX, waterEffect.sampleSurface(WATER.x, WATER.z).slopeZ) * 0.22)
          : 0
        glow.intensity = glowPeak * (1 + breath * 0.75 + waveGlint)
        halo.material.opacity = haloPeak * (1 + breath * 0.45 + waveGlint * 0.5)
        candleMat.emissiveIntensity = candleWaxPeak * (1 + breath * 0.85)
      }
      if (!motion && step === 3 && !isReduced) {
        floatRippleTimer += elapsed
        if (floatRippleTimer >= 1.8) {
          floatRippleTimer = 0
          waterEffect.triggerRipple(WATER.x, WATER.z, 0.36, 1.35)
        }
        const surf = waterEffect.sampleSurface(WATER.x, WATER.z)
        const bobY = THREE.MathUtils.clamp(surf.height * 0.25 + Math.sin(clock * 1.45) * 0.0012, -0.0014, 0.0022)
        const pitchX = THREE.MathUtils.clamp(surf.slopeZ * 0.06 + Math.sin(clock * 1.15) * 0.003, -0.0052, 0.0052)
        const rollZ = THREE.MathUtils.clamp(-surf.slopeX * 0.06 + Math.cos(clock * 1.35) * 0.0035, -0.0052, 0.0052)
        boat.position.set(WATER.x, WATER.y + bobY, WATER.z)
        boat.rotation.set(pitchX, Math.sin(clock * 0.55) * 0.026, rollZ)
        flower.position.copy(boat.localToWorld(SEAT.clone()).add(new THREE.Vector3(0,.017,0)))
        matrices()
      }
      style.render()
    },
    dispose() {
      if(disposed)return
      disposed=true;pointer.dispose();stopResize();writer?.dispose();feedback.dispose()
      ui.actionBtn.removeEventListener('click',action);window.removeEventListener('blur',blur);window.removeEventListener('focus',focus)
      style.dispose();waterEffect.dispose();surfaceRipple.root.removeFromParent();surfaceRipple.dispose();halo.sprite.removeFromParent();halo.dispose();dockLanternHalo.sprite.removeFromParent();dockLanternHalo.dispose();disposeTree(world);Object.values(lights).forEach(l=>l.dispose());glow.dispose();dockLanternLight.dispose()
      renderer.dispose();renderer.forceContextLoss();scene.clear();overlay.replaceChildren();overlay.classList.remove('scene-overlay','scene-overlay--stage')
    },
  }
}

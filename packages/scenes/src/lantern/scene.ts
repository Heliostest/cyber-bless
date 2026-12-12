import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, satin, timber, woven } from '../craft-material-finishes'
import { applyCraftSurface, createCraftMaterial } from '@wbr/scene-runtime/craft-surfaces'
import { addContactShadow } from '../cozy-furniture'
import { createQuietEnding } from '../quiet-ending'
import * as THREE from 'three'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createPosePlacement } from '../pose-placement'
import {
  addStageLights,
  CEL_STYLE,
  createLampHalo,
  createPointerRay,
  createSceneFeedback,
  createStepOverlay,
  createWarmStage,
  disposeTree,
  observeCanvasResize,
  portraitBoost,
  setSafeText,
  sizeStage,
} from '../procedural-kit'

type Step = 'light' | 'wish' | 'rest' | 'done'

const STEP_ORDER: Step[] = ['light', 'wish', 'rest']

const COPY = {
  title: '月下一灯',
  hintLight: '点按灯笼，把它慢慢点亮。',
  hintWish: '可写一句心愿，或把木牌拖到灯下挂好。',
  hintRest: '木牌已挂在灯下，点按灯笼结束静看。',
  lightTap: '点亮灯笼',
  hangTap: '挂上愿望牌',
  restTap: '静看片刻',
  done: '灯光柔和地亮着。',
  stepsAria: '步骤',
} as const

const LIGHT_SECONDS = 1.6
const LANTERN_Y = 1.45
const LANTERN_HALF_H = 0.34
const LANTERN_BAYS = 8

/** Barrel profile of the paper shade: radius at height `y` (−H..H). */
const shadeRadius = (y: number) => {
  const u = y / LANTERN_HALF_H
  const bay = (u + 1) * LANTERN_BAYS / 2
  return .2 + .1 * (1 - u * u) * (1 + .21 * u * u) + .004 * Math.sin(Math.PI * bay) ** 2
}

export function createLantern(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'light'
  let disposed = false
  let started = false
  let restoring = true
  let litT = 0
  let lit = false
  let swingVel = 0
  let swing = 0
  let grabbed = false
  let hung = false

  const handles: GestureHandle[] = []
  let dragHandle: GestureHandle | null = null
  let wishHandle: GestureHandle | null = null
  let stopResize = () => {}
  let objectPointer: ReturnType<typeof createObjectPointer> | null = null
  const fx = createSceneFeedback(ctx)

  const ui = createStepOverlay(
    overlay,
    { title: COPY.title, stepsAria: COPY.stepsAria, action: COPY.lightTap },
    assertSafeCopy,
  )
  const { hitLayer, hintEl, actionBtn } = ui
  const wishSlot = document.createElement('div')
  wishSlot.className = 'scene-wish-slot'
  overlay.append(wishSlot)

  const setHint = (text: string) => setSafeText(hintEl, text, assertSafeCopy)

  const ending = createQuietEnding(ctx, { ui: ui, isActive: () => started && !disposed && canAct(),
    duration: 3, motion: 'sway', targets: () => [pivot], cancelInput: () => { objectPointer?.cancel() }, complete: () => completeScene(),
  })
  const syncOverlayForStep = () => {
    ui.renderDots(
      step === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(step),
      STEP_ORDER.length,
    )
    actionBtn.hidden = step === 'done'
    wishSlot.hidden = step !== 'wish'
    hitLayer.style.pointerEvents = step === 'light' || step === 'wish' || step === 'rest' ? 'auto' : 'none'
    if (step === 'light') {
      setHint(COPY.hintLight)
      setSafeText(actionBtn, COPY.lightTap, assertSafeCopy)
    } else if (step === 'wish') {
      setHint(interactionB && ctx.deferWishWriting ? '把木牌拖到灯下' : COPY.hintWish)
      setSafeText(actionBtn, COPY.hangTap, assertSafeCopy)
    } else if (step === 'rest') {
      setHint(COPY.hintRest)
      setSafeText(actionBtn, COPY.restTap, assertSafeCopy)
    } else setHint(COPY.done)
    ending.sync(step === 'rest')
  }

  // Transparent over the host's stage. By day: honey key, peach rim and the
  // lantern's own glow. The App shows this scene on its night stage, where it
  // takes the moonlit rig and the lit lantern (glow, shade and halo, all
  // brighter) is the one warm light, catching the frame near it.
  const night = ctx.stage === 'night'
  const litPeak = night
    ? { glow: 3.6, shade: 0.62, halo: 0.52 }
    : { glow: 2.3, shade: 0.46, halo: 0 }
  const { renderer, scene } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
  const cameraHome = new THREE.Vector3(0.2, 1.3, 4.1)
  camera.position.copy(cameraHome)
  const cameraLookAt = new THREE.Vector3(0, 1.0, 0)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'lantern', label: COPY.title,
  })
  styleRenderer.setStyle(CEL_STYLE)

  addStageLights(scene, ctx.stage, {
    sky: 0xfff0dc,
    ground: 0xd8bea0,
    key: 0xffd6a4,
    rim: 0xffd2c0,
    keyIntensity: 1.2,
    keyPosition: [-2, 4, 3],
  })

  const world = new THREE.Group()
  scene.add(world)

  // Wooden stand: two posts, a top beam and feet — a product-original frame with grain aligned per timber.
  const postWoodMat = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xb88660, roughness: 0.80 }), {
    kind: 'wood', axis: 'y', scale: 0.90, strength: 0.30,
  })
  const footWoodMat = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xad7c58, roughness: 0.82 }), {
    kind: 'wood', axis: 'z', scale: 1.0, strength: 0.30,
  })
  const beamWoodMat = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xb88660, roughness: 0.80 }), {
    kind: 'wood', axis: 'x', scale: 0.85, strength: 0.30,
  })
  const postGeo = new RoundedBoxGeometry(0.08, 2.3, 0.08, 3, 0.022)
  const footGeo = new RoundedBoxGeometry(0.12, 0.07, 0.55, 3, 0.022)
  for (const [idx, x] of ([-0.62, 0.62] as const).entries()) {
    const post = new THREE.Mesh(postGeo, postWoodMat)
    post.position.set(x, 1.15, 0)
    world.add(post)
    const foot = new THREE.Mesh(footGeo, footWoodMat)
    foot.position.set(x, 0.035, 0)
    world.add(foot)
    addContactShadow(world, {
      name: `lantern-foot-contact-ao-${idx}`,
      width: 0.24,
      depth: 0.66,
      y: 0.0018,
      center: [x, 0],
      shape: 'rounded-rect',
      opacity: 0.18,
    })
  }
  const beam = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.09, 0.12, 3, 0.025), beamWoodMat)
  beam.position.set(0, 2.27, 0)
  world.add(beam)

  // Lantern pivots from the beam so it and the plaque can sway together.
  const pivot = new THREE.Group()
  pivot.name = 'lantern-suspension'
  pivot.position.set(0, 2.22, 0)
  world.add(pivot)
  const cordMat = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xe05d52, roughness: 0.86 }), {
    kind: 'cord', axis: 'y', scale: 1.8, strength: 0.32,
  })
  const cordLen = 2.22 - (LANTERN_Y + LANTERN_HALF_H + 0.04)
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, cordLen, 14), cordMat)
  cord.position.y = -cordLen / 2
  pivot.add(cord)

  const lantern = new THREE.Group()
  lantern.name = 'lantern-body'
  lantern.position.y = LANTERN_Y - 2.22
  pivot.add(lantern)

  // Paper shade: barrel lathe; warm-yellow paper that glows between its ribs.
  const profile: THREE.Vector2[] = []
  for (let i = 0; i <= 24; i++) {
    const y = -LANTERN_HALF_H + (i / 24) * LANTERN_HALF_H * 2
    profile.push(new THREE.Vector2(shadeRadius(y), y))
  }
  const shadeMat = createRitualMaterial({
    color: 0xf7d27a,
    emissive: 0xffa642,
    emissiveIntensity: 0.04,
    roughness: 0.94,
    side: THREE.DoubleSide,
  }, {
    kind: 'paper', strength: .65, fiber: 'paper',
    paper: {
      layout: 'bands', spacing: LANTERN_HALF_H * 2 / LANTERN_BAYS,
      width: .13, contrast: .6, halfHeight: LANTERN_HALF_H,
    },
  })
  const shade = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), shadeMat)
  // Keep the curved paper's transmitted-light falloff smooth within toon-soft.
  shade.userData.toonSurface = { shading: 'smooth' }
  lantern.add(shade)

  // Thin bamboo ribs ring the shade, drawn as crisp ink bands (linear HSL L < 0.2).
  const ribMat = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0x8c5e38, roughness: 0.72 }), {
    kind: 'bamboo', axis: 'x', scale: 1.8, strength: 0.34,
  })
  for (let i = 1; i < LANTERN_BAYS; i++) {
    const y = -LANTERN_HALF_H + (i / LANTERN_BAYS) * LANTERN_HALF_H * 2
    const rib = new THREE.Mesh(new THREE.TorusGeometry(shadeRadius(y) + 0.003, .004, 10, 48), ribMat)
    rib.rotation.x = Math.PI / 2
    rib.position.y = y
    lantern.add(rib)
  }
  // Satin lacquered top and bottom rims hold the shade without harsh plastic glare.
  const rimMat = createCraftMaterial(
    { color: 0x76503c, roughness: 0.44, clearcoat: 0.24, clearcoatRoughness: 0.38 },
    { kind: 'lacquer', scale: 1.4, strength: 0.30 },
  )
  for (const y of [-LANTERN_HALF_H - 0.02, LANTERN_HALF_H + 0.02]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 48), rimMat)
    rim.position.y = y
    lantern.add(rim)
  }
  const glow = new THREE.PointLight(0xffc278, 0, night ? 5.4 : 4.2, 1.9)
  lantern.add(glow)
  const halo = night ? createLampHalo(0xffba6a, 1.86) : null
  if (halo) lantern.add(halo.sprite)

  // Wish plaque: rests at the stand's foot, then hangs under the lantern.
  const plaque = new THREE.Group()
  plaque.name = 'lantern-plaque'
  world.add(plaque)
  const plaqueMat = applyCraftSurface(new THREE.MeshStandardMaterial({
    color: 0xf2d6aa,
    emissive: 0x7a4c2a,
    emissiveIntensity: 0.12,
    roughness: 0.80,
  }), { kind: 'wood', axis: 'y', scale: 1.5, strength: 0.28 })
  const board = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.28, 0.025, 3, 0.01), plaqueMat)
  board.position.y = -0.2
  plaque.add(board)
  const plaqueCord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 12), cordMat)
  plaqueCord.position.y = -0.03
  plaque.add(plaqueCord)
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 20), cordMat)
  tassel.position.y = -0.38
  plaque.add(tassel)
  const plaqueHome = new THREE.Vector3(0.34, 0.42, 0.3)
  const plaqueHung = new THREE.Vector3(0, LANTERN_Y - LANTERN_HALF_H - 0.05, 0)
  plaque.position.copy(plaqueHome)
  plaque.rotation.z = -0.25
  const plaqueShadow = addContactShadow(world, {
    name: 'lantern-plaque-contact-ao',
    width: 0.26,
    depth: 0.18,
    y: 0.0018,
    center: [plaqueHome.x, plaqueHome.z],
    shape: 'ellipse',
    opacity: 0.14,
  })

  const lanternZone = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.0, 0.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  lanternZone.position.set(0, LANTERN_Y, 0)
  world.add(lanternZone)
  const plaqueZone = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 12, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  plaqueZone.position.set(plaqueHome.x, plaqueHome.y - 0.2, plaqueHome.z)
  world.add(plaqueZone)

  finishCraft(world,
    [shadeMat, `
      float heart=1.-smoothstep(.0,.55,abs(U.y-.535));
      float edge=1.-smoothstep(.015,.22,min(U.y,1.-U.y));
      float fibre=wash(U*vec2(175.,65.))-.5;
      col*=mix(vec3(1.23,.68,.52),vec3(1.22,1.06,.91),heart);
      col+=vec3(.125,.08,.033)*heart+vec3(.081,.012,.0)+fibre*.055;
      col-=edge*.058;
    `],
    [ribMat, satin(0x7b331e, 0xca7d38, .07, .58)],
    [rimMat, satin(0x88201d, 0xe35a32, .22, .78)],
    [postWoodMat, timber('y', 0xc87643, .48)],
    [beamWoodMat, timber('x', 0xc57437, .49)],
    [footWoodMat, timber('z', 0xbc592b, .63)],
    [plaqueMat, timber('y', 0xffcf81, .63)],
    [cordMat, woven(0xf95232, .72)],
  )

  const pointer = createPointerRay(canvas, camera)
  const onPlaque = (x: number, y: number) => pointer.hits(x, y, [plaqueZone, board])
  /** Taps on the lantern, then drags of the plaque, are the scene's; elsewhere the page scrolls. */
  const onObject = (x: number, y: number) =>
    step === 'light' || step === 'rest' ? pointer.hits(x, y, [lanternZone]) : onPlaque(x, y)
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.3)
  const hitPoint = new THREE.Vector3()
  const dragTarget = plaqueHome.clone()
  const carried=createPosePlacement(canvas,camera,{pose(_step,n){plaque.position.lerpVectors(plaqueHome,plaqueHung,n);world.updateMatrixWorld(true)},roots:[plaque],targets:[board]},scene)
  const hangPos = new THREE.Vector3()

  const resize = () => {
    const aspect = sizeStage(canvas, renderer, styleRenderer, camera)
    cameraHome.z = 4.1 + portraitBoost(aspect, 3)
  }

  const canAct = () => restoring || !ctx.isActive || ctx.isActive()
  const canCue = () => started && !disposed && !restoring && canAct()
  const removeCues = [
    addInteractionCue(lanternZone, {
      kind: 'tap', label: '点按点亮灯笼',
      enabled: () => canCue() && step === 'light',
    }),
    addInteractionCue(board, {
      kind: 'drag', label: '把木牌拖到灯下',
      destination: () => carried.destination(0),
      targetLabel: '灯下挂点', enabled: () => canCue() && step === 'wish' && (interactionB || litT >= 1),
    }),
    addInteractionCue(lanternZone, {
      kind: 'tap', label: '点按灯笼结束静看',
      enabled: () => canCue() && step === 'rest',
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

  const goRest = () => {
    if (!canAct() || step !== 'wish') return
    step = 'rest'
    grabbed = false
    hung = true
    dragHandle?.setEnabled(false)
    wishHandle?.setEnabled(false)
    if (!restoring) {
      swingVel += (ctx.isReducedMotion?.() ?? false) ? 0.1 : 0.9
      // Small wooden knock as the plaque meets the lantern.
      fx.impact({ freqs: [660, 990], duration: 0.3, gain: 0.05, type: 'triangle', cue: 'woodTap', cueStrength: 0.62 })
      ctx.onProgress?.(2)
    } else plaque.position.copy(plaqueHung)
    syncOverlayForStep()
  }

  const goWish = () => {
    if (!canAct() || step !== 'light') return
    step = 'wish'
    lit = true
    dragHandle?.setEnabled(true)
    wishHandle?.setEnabled(true)
    if (!restoring) {
      const reduced = ctx.isReducedMotion?.() ?? false
      if (reduced) litT = 1
      fx.impact({ freqs: [392, 587.33, 784], duration: reduced ? 0.5 : 1.4, gain: 0.07, cue: 'paper', cueStrength: 0.52 })
      ctx.onProgress?.(1)
    } else litT = 1
    syncOverlayForStep()
  }

  const onActionTap = () => {
    if (disposed || objectPointer?.isBusy()) return
    fx.prepare()
    if (step === 'light') goWish()
    else if (step === 'wish') goRest()
    else if (step === 'rest') completeScene()
  }

  let downX = 0
  let downY = 0
  let tapMoved = false
  let gestureOwned = false
  const onHitDown = (x: number, y: number) => {
    gestureOwned = true
    dragHandle?.setEnabled(step === 'wish')
    fx.prepare()
    tapMoved = false
    downX = x
    downY = y
    if (step === 'wish') { grabbed = true; carried.begin(0,x,y); fx.sound('woodTap', { duration: 0.14, strength: 0.34 }) }
  }
  const onHitMove = (x: number, y: number) => {
    if (interactionB && step === 'light') tapMoved ||= Math.hypot(x-downX,y-downY) >= 12
    if (step !== 'wish' || !grabbed) return
    const ready=carried.move(x,y); dragTarget.copy(plaque.position)
    if (ready && objectPointer?.finish()) { grabbed=false; gestureOwned=false; goRest() }
  }
  const onHitUp = (x: number, y: number) => {
    if(step==='wish'&&grabbed) {
      const ready=carried.move(x,y);dragTarget.copy(plaque.position);grabbed=false;gestureOwned=false
      if(ready)goRest();else{carried.cancel();dragTarget.copy(plaqueHome)}
      return
    }
    if (step !== 'light' && step !== 'rest') return
    gestureOwned = false
    const moved = Math.hypot(x - downX, y - downY)
    if (tapMoved || moved >= 12 || !pointer.hits(x, y, [lanternZone])) return
    if (step === 'light') goWish()
    else completeScene()
  }
  const onHitCancel = () => {
    carried.cancel()
    grabbed = false
    gestureOwned = false
    dragHandle?.setEnabled(false)
    if (step === 'wish') dragTarget.copy(plaqueHome)
  }

  const wireGestures = () => {
    objectPointer = createObjectPointer(hitLayer, {
      isActive: canCue,
      canStart: (x, y) => (step === 'light' || step === 'wish' || step === 'rest') && onObject(x, y),
      onStart: onHitDown,
      onMove: onHitMove,
      onRelease: onHitUp,
      onCancel: onHitCancel,
    })
    dragHandle = gestures.createDrag({
      startsOn: (x, y) => gestureOwned && onPlaque(x, y),
      hitTest: (x, y) => grabbed && carried.ready(x,y),
      onDrop: (hit) => {
        const valid = gestureOwned
        gestureOwned = false
        if (step !== 'wish') return
        if (valid && hit) goRest()
        else dragTarget.copy(plaqueHome)
        grabbed = false
      },
    })
    dragHandle.mount(hitLayer, {})
    dragHandle.setEnabled(false)
    handles.push(dragHandle)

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
          goRest()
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
      stopResize = observeCanvasResize(canvas, () => {
        if (!disposed) resize()
      })
      wireGestures()
      const initial = ctx.initialProgress ?? 0
      if (initial >= 1) goWish()
      if (initial >= 2) goRest()
      if (initial >= 3) completeScene()
      restoring = false
      syncOverlayForStep()
    },
    update(dt: number) {
      if (disposed || !started) return
      if (!canAct()) objectPointer?.cancel()
      fx.update()
      dragHandle?.setEnabled(canAct() && gestureOwned && step === 'wish')
      for (const h of handles) h.update(dt)
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001

      // Dark → warm: the shade fills with light after the tap.
      if (lit) litT = reduced ? 1 : Math.min(1, litT + dt / LIGHT_SECONDS)
      const e = litT * litT * (3 - 2 * litT)
      const flicker = reduced ? 0 : Math.sin(t * 7.3) * 0.032 + Math.sin(t * 3.1) * 0.024
      glow.intensity = e * (litPeak.glow + flicker * 3.5)
      shadeMat.emissiveIntensity = 0.04 + e * (litPeak.shade + flicker)
      if (halo) halo.material.opacity = e * (litPeak.halo + flicker * 1.1)
      plaqueShadow.visible = !hung && !grabbed

      // Damped pendulum: breeze sway plus the nudge when the plaque is hung.
      const breeze = reduced ? 0 : Math.sin(t * 0.8) * 0.02
      swingVel += (-(swing - breeze) * 10 - swingVel * (reduced ? 6 : 1.6)) * dt
      swing += swingVel * dt
      pivot.rotation.z = swing

      const follow = reduced ? 1 : 1 - Math.exp(-dt * 10)
      if (hung) {
        // Only its free rotation lags; the upper cord stays on the lantern.
        plaque.rotation.z = THREE.MathUtils.lerp(
          plaque.rotation.z,
          swing * 1.6 + (reduced ? 0 : Math.sin(t * 1.6) * 0.08),
          follow,
        )
      } else if (step === 'wish') {
        plaque.position.lerp(grabbed ? dragTarget : plaqueHome, follow)
        plaque.rotation.z = THREE.MathUtils.lerp(plaque.rotation.z, grabbed ? 0 : -0.25, follow)
        plaqueMat.emissiveIntensity = 0.12 + (reduced ? 0 : Math.sin(t * 2.4) * 0.08)
      }

      camera.position.set(
        cameraHome.x + Math.sin(t * 0.12) * 0.08,
        cameraHome.y,
        cameraHome.z,
      )
      camera.lookAt(cameraLookAt)

      ending.update(dt)
      if (disposed || !(canAct())) return
      if (hung) {
        hangPos.copy(plaqueHung).sub(pivot.position)
        pivot.localToWorld(hangPos)
        plaque.position.copy(world.worldToLocal(hangPos))
      }
      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose()
      disposed = true
      stopResize()
      objectPointer?.dispose()
      actionBtn.removeEventListener('click', onActionTap)
      for (const h of handles) h.dispose()
      handles.length = 0
      fx.dispose()
      for (const removeCue of removeCues) removeCue()
      styleRenderer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      halo?.dispose()
      disposeTree(world)
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

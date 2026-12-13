import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, burnish } from '../craft-material-finishes'
import { createQuietEnding } from '../quiet-ending'
import { bindSceneAttribute, bindSceneText } from '../scene-localization'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import { createStylizedWater } from '@wbr/scene-runtime/stylized-water'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createTouchTarget } from '../touch-target'
import { claimObjectTouches } from '../procedural-kit'

type Step = 'gyro' | 'drag' | 'wishWrite' | 'done'

const STEP_ORDER: Step[] = ['gyro', 'drag', 'wishWrite']

const COPY = {
  title: '泉边一念',
  hintGyro: '点按泉沿，俯身一礼；也可将手机向前倾、再竖起停驻片刻，或用辅助按钮。',
  hintDrag: '拿住信物，移到泉面范围里，到位会自动放下。',
  hintWish: '信物已放在泉面，静看片刻，再点「静看片刻」结束。',
  hintHolding: '停驻片刻…',
  bowTap: '点按以鞠躬',
  dropTap: '放到泉面',
  restTap: '静看片刻',
  done: '泉边安静下来，留一刻从容。',
  stepsAria: '步骤',
  cueCarry: '拖动信物',
  cueWater: '放到泉面',
  cueBow: '点按泉沿一礼',
} as const

function setSafeText(
  el: HTMLElement,
  text: string,
  assertSafeCopy: (t: string) => void,
) {
  assertSafeCopy(text)
  bindSceneText(el, text)
  if (el.classList.contains('scene-bow-tap')) bindSceneAttribute(el, 'aria-label', text)
}

export function createCelticFolkSpring(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'gyro'
  let disposed = false
  let started = false
  let restoring = true

  const handles: GestureHandle[] = []
  let gyroHandle: GestureHandle | null = null
  let dragHandle: GestureHandle | null = null
  let wishHandle: GestureHandle | null = null
  let resizeObserver: ResizeObserver | null = null
  let stopClaim = () => {}

  overlay.replaceChildren()
  overlay.classList.add('scene-overlay', 'scene-overlay--stage')

  const hitLayer = document.createElement('div')
  hitLayer.className = 'scene-hit-layer'
  hitLayer.setAttribute('aria-hidden', 'true')

  const titleEl = document.createElement('div')
  titleEl.className = 'scene-title'
  setSafeText(titleEl, COPY.title, assertSafeCopy)

  const dotsEl = document.createElement('div')
  dotsEl.className = 'scene-step-dots'
  dotsEl.setAttribute('role', 'list')
  bindSceneAttribute(dotsEl, 'aria-label', COPY.stepsAria)

  const hintEl = document.createElement('div')
  hintEl.className = 'scene-hint'
  hintEl.setAttribute('aria-live', 'polite')

  const bowBtn = document.createElement('button')
  bowBtn.type = 'button'
  bowBtn.className = 'scene-bow-tap'
  bowBtn.dataset.gyroFallback = '1'
  setSafeText(bowBtn, COPY.bowTap, assertSafeCopy)

  const wishSlot = document.createElement('div')
  wishSlot.className = 'scene-wish-slot'

  overlay.append(hitLayer, titleEl, dotsEl, hintEl, bowBtn, wishSlot)

  const renderDots = () => {
    dotsEl.replaceChildren()
    const activeIdx =
      step === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(step)
    STEP_ORDER.forEach((_, i) => {
      const dot = document.createElement('span')
      dot.className = 'scene-step-dot'
      dot.setAttribute('role', 'listitem')
      if (step === 'done' || i < activeIdx) dot.dataset.state = 'done'
      else if (i === activeIdx) dot.dataset.state = 'active'
      else dot.dataset.state = 'todo'
      dotsEl.appendChild(dot)
    })
  }

  const setHint = (text: string) => setSafeText(hintEl, text, assertSafeCopy)
  const bow = { bowBetaDeg: 60, riseDeg: 30, holdMs: 800 }
  const hold = interactionB ? document.createElement('progress') : null
  if (hold) {
    const status = document.createElement('div')
    status.className = 'scene-ending-status'
    status.setAttribute('aria-hidden', 'true')
    status.hidden = true
    hold.max = bow.holdMs
    status.append(hold)
    overlay.append(status)
  }
  let lowestBeta = Infinity
  const clearHold = () => {
    if (!hold || hold.parentElement!.hidden) return
    hold.parentElement!.hidden = true
    delete hintEl.dataset.progress
    if (step === 'gyro') setHint(COPY.hintGyro)
  }
  // Gyro owns permissions, arming and completion. Its callbacks omit the
  // release, so observe the same tilt threshold only to retire the hint.
  const observeTilt = ({ beta }: DeviceOrientationEvent) => {
    if (step !== 'gyro' || !canAct() || beta == null) return
    lowestBeta = Math.min(lowestBeta, beta)
    if (beta < bow.bowBetaDeg || beta - lowestBeta < bow.riseDeg) clearHold()
  }

  const ending = createQuietEnding(ctx, { ui: { hitLayer, actionBtn: bowBtn, hintEl }, isActive: () => started && !disposed && canAct(),
    duration: 3, motion: 'bob', targets: () => [token], cancelInput: () => { onOverlayCancel() }, complete: () => completeScene(),
  })
  const syncOverlayForStep = () => {
    renderDots()
    bowBtn.hidden = step === 'done'
    setSafeText(bowBtn, step === 'wishWrite' ? COPY.restTap : step === 'drag' ? COPY.dropTap : COPY.bowTap, assertSafeCopy)
    wishSlot.hidden = step !== 'wishWrite'
    hitLayer.style.pointerEvents = step === 'gyro' || step === 'drag' ? 'auto' : 'none'
    if (step === 'gyro') setHint(COPY.hintGyro)
    else if (step === 'drag') setHint(COPY.hintDrag)
    else if (step === 'wishWrite') setHint(COPY.hintWish)
    else setHint(COPY.done)
    ending.sync(step === 'wishWrite')
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  const bgColor = new THREE.Color(0xc8e4ee)
  scene.background = bgColor
  scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.045)

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
  const cameraHome = new THREE.Vector3(0, 3.2, 5.7)
  camera.position.copy(cameraHome)
  const cameraLookAt = new THREE.Vector3(0, 0.15, 0)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'celtic-folk-spring', label: '泉边一念',
  })

  const ambient = new THREE.AmbientLight(0xf6f0e6, 0.56)
  const hemi = new THREE.HemisphereLight(0xeef8ff, 0xa8c8a2, 0.85)
  const key = new THREE.DirectionalLight(0xfff4de, 1.32)
  key.position.set(2, 4, 3)
  const rim = new THREE.PointLight(0xffe0b2, 0.72, 6, 2)
  rim.position.set(0, 1.1, 0)
  scene.add(ambient, hemi, key, rim)

  const waterEffect = createStylizedWater({
    geometry: new THREE.CircleGeometry(1.35, 64),
    radius: 1.35,
    depth: 0.20,
    color: 0x7fdcd4,
    shallowColor: 0xc2f5e9,
    deepColor: 0x5aaeb5,
    bedColor: 0xc6d6b0,
    foamColor: 0xfffaf0,
    opacity: 0.56,
    waveScale: 1.25,
    waveAmplitude: 0.008,
    causticScale: 4.0,
    flowDirection: [0.32, 0.95],
    flowSpeed: 0.28,
    rippleSpeed: 0.85,
    rippleWavelength: 0.22,
  })
  const water = waterEffect.surface
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.02
  scene.add(water)
  let springPulseClock = 0.9
  let dragRippleClock = 0

  const bank = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 2.1, 64),
    new THREE.MeshStandardMaterial({ color: 0xaad092, roughness: 0.90 }),
  )
  bank.rotation.x = -Math.PI / 2
  scene.add(bank)

  const token = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 32, 22),
    new THREE.MeshStandardMaterial({
      color: 0xf4cf86,
      emissive: 0xdca452,
      emissiveIntensity: 0.32,
      metalness: 0.30,
      roughness: 0.48,
      envMapIntensity: 0.42,
    }),
  )
  const tokenPos = token.geometry.getAttribute('position')
  for (let i = 0; i < tokenPos.count; i++) {
    const x = tokenPos.getX(i), y = tokenPos.getY(i), z = tokenPos.getZ(i)
    const waist = 1 - .13 * x / .18
    tokenPos.setXYZ(i, x * 1.18, y * .83 * waist, z * waist + .12 * x)
  }
  token.geometry.computeVertexNormals()
  token.position.set(1.1, 0.2, 1.1)
  scene.add(token)

  finishCraft(scene,
    [bank.material, `
      float d=length(P.xy);
      float wet=1.-smoothstep(1.35,1.53,d);
      float moss=wash(P.xy*7.)+.36*wash(P.xy*37.);
      vec3 green=mix(vec3(.21,.56,.39),vec3(.78,.92,.5),moss*.86);
      col=mix(col,green,.62);
      col*=1.-.2*smoothstep(1.95,2.1,d);
      col=mix(col,vec3(.09,.55,.47),.72*wet);
      col+=.074*(wash(P.xy*93.)-.5);
    `],
    [token.material, burnish(0xa6441a, 0xee962a, 0xffed84, .86) + `
      col+=.2*pow(gloss,6.);
    `],
  )

  const moteCount = 60
  const motePositions = new Float32Array(moteCount * 3)
  for (let i = 0; i < moteCount; i++) {
    const angle = Math.random() * Math.PI * 2
    const radius = 0.6 + Math.random() * 2.2
    motePositions[i * 3] = Math.cos(angle) * radius
    motePositions[i * 3 + 1] = 0.15 + Math.random() * 1.6
    motePositions[i * 3 + 2] = Math.sin(angle) * radius
  }
  const moteGeometry = new THREE.BufferGeometry()
  moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3))
  const moteMaterial = new THREE.PointsMaterial({
    color: 0xe6f6ff,
    size: 0.028,
    transparent: true,
    opacity: 0.50,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const motes = new THREE.Points(moteGeometry, moteMaterial)
  scene.add(motes)

  const tokenHome = token.position.clone()
  const dragTarget = tokenHome.clone()
  let grabbed = false
  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hitPoint = new THREE.Vector3()
  const waterLocalRay = new THREE.Ray()
  const waterLocalHit = new THREE.Vector3()
  const waterInverse = new THREE.Matrix4()
  const waterLocalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)

  const canAct = () => restoring || !ctx.isActive || ctx.isActive()
  addInteractionCue(bank, {
    kind: 'tap',
    label: COPY.cueBow,
    // Stay inside a face: the x=0 radial seam can miss at some camera drift phases.
    anchor: [.12, -1.65, 0],
    enabled: () => started && !disposed && !restoring && canAct() && step === 'gyro',
  })

  addInteractionCue(token, {
    kind: 'drag',
    label: COPY.cueCarry,
    enabled: () => started && !disposed && !restoring &&
      (!ctx.isActive || ctx.isActive()) && step === 'drag',
    destination: water,
    targetLabel: COPY.cueWater,
  })

  const resize = () => {
    const parent = canvas.parentElement
    const w = canvas.clientWidth || parent?.clientWidth || 1
    const h = canvas.clientHeight || parent?.clientHeight || 1
    renderer.setSize(w, h, false)
    styleRenderer.resize(w, h)
    camera.aspect = w / Math.max(h, 1)
    camera.updateProjectionMatrix()
  }

  const clientToNdc = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect()
    pointerNdc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1
    pointerNdc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1
  }

  const waterHitTest = (clientX: number, clientY: number) => {
    clientToNdc(clientX, clientY)
    raycaster.setFromCamera(pointerNdc, camera)
    water.updateWorldMatrix(true, false)
    waterLocalRay.copy(raycaster.ray).applyMatrix4(waterInverse.copy(water.matrixWorld).invert())
    // The CircleGeometry centre is shared by every fan triangle; a projected
    // centre ray can fall through their numerical seams. Test the water disk.
    const hit = waterLocalRay.intersectPlane(waterLocalPlane, waterLocalHit)
    const radius = water.geometry.parameters.radius
    return hit !== null && hit.x * hit.x + hit.y * hit.y <= radius * radius
  }

  const hitsObject = (object: THREE.Object3D, clientX: number, clientY: number) => {
    clientToNdc(clientX, clientY)
    raycaster.setFromCamera(pointerNdc, camera)
    object.updateWorldMatrix(true, false)
    return raycaster.intersectObject(object, false).length > 0
  }
  const touch = interactionB ? createTouchTarget(canvas, camera, scene) : null
  const onToken = (x: number, y: number) => touch
    ? touch.hit(x, y, token, { radius: 20 }) : hitsObject(token, x, y)
  const onBank = (x: number, y: number) => hitsObject(bank, x, y)
  const onInteractiveObject = (x: number, y: number) => !disposed && canAct() &&
    (step === 'gyro' ? onBank(x, y) : step === 'drag' && onToken(x, y))

  const grabOffset = new THREE.Vector3()
  const moveTokenTo = (clientX: number, clientY: number) => {
    clientToNdc(clientX, clientY)
    raycaster.setFromCamera(pointerNdc, camera)
    if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
      dragTarget.copy(hitPoint).add(grabOffset)
    }
  }

  const completeScene = (fromWriting = false) => {
    if (!restoring && !ending.completing && !fromWriting) return
    if (!restoring && ctx.isActive && !ctx.isActive()) return
    if (step === 'done') return
    step = 'done'
    gyroHandle?.setEnabled(false)
    dragHandle?.setEnabled(false)
    wishHandle?.setEnabled(false)
    if (!restoring) { ctx.onProgress?.(3); if (disposed || !(canAct())) return }
    syncOverlayForStep()
    if (!restoring) overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }

  const goDrag = () => {
    if (!restoring && ctx.isActive && !ctx.isActive()) return
    if (step !== 'gyro') return
    if (interactionB && tappedBank) onOverlayCancel()
    step = 'drag'
    if (interactionB) {
      clearHold()
      window.removeEventListener('deviceorientation', observeTilt)
    }
    gyroHandle?.setEnabled(false)
    bowBtn.hidden = true
    dragHandle?.setEnabled(true)
    if (!restoring && !(ctx.isReducedMotion?.() ?? false)) {
      waterEffect.triggerRipple(0, 0.72, 0.58, 1.32)
    }
    if (!restoring) ctx.onProgress?.(1)
    syncOverlayForStep()
  }

  const goWish = () => {
    if (!restoring && ctx.isActive && !ctx.isActive()) return
    if (step !== 'drag') return
    step = 'wishWrite'
    dragHandle?.setEnabled(false)
    grabbed = false
    dragTarget.set(0, 0.15, 0)
    token.position.copy(dragTarget)
    if (!restoring && !(ctx.isReducedMotion?.() ?? false)) {
      waterEffect.triggerRipple(0, 0, 1.22, 1.35)
      waterEffect.triggerRipple(0.08, -0.06, 0.52, 1.15)
      springPulseClock = 0
    }
    wishHandle?.setEnabled(true)
    if (!restoring) ctx.onProgress?.(2)
    syncOverlayForStep()
  }

  /** Keyboard/tap fallback performs the same current physical object action. */
  const onActionTap = () => {
    if (disposed || !canAct() || interactionPointerId !== null) return
    if (step === 'gyro') goDrag()
    else if (step === 'drag') goWish()
    else if (step === 'wishWrite') completeScene()
  }

  let downX = 0
  let downY = 0
  let tappedBank = false
  let interactionPointerId: number | null = null
  const onOverlayDown = (e: PointerEvent) => {
    if (interactionPointerId !== null || e === rejectedBankDown) return
    downX = e.clientX
    downY = e.clientY
    tappedBank = canAct() && step === 'gyro' && onBank(e.clientX, e.clientY)
    grabbed = canAct() && step === 'drag' && onToken(e.clientX, e.clientY)
    if(grabbed) {
      dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()),token.getWorldPosition(new THREE.Vector3()))
      clientToNdc(e.clientX,e.clientY);raycaster.setFromCamera(pointerNdc,camera)
      if(raycaster.ray.intersectPlane(dragPlane,hitPoint))grabOffset.copy(token.position).sub(hitPoint)
    }
    interactionPointerId = tappedBank || grabbed ? e.pointerId : null
    if (interactionB && tappedBank) {
      try { hitLayer.setPointerCapture?.(e.pointerId) } catch { /* Window end fallback below. */ }
    }
  }
  const carriedReady = (x:number,y:number) => {
    const rect=canvas.getBoundingClientRect()
    if(!grabbed||!canAct()||!Number.isFinite(x)||!Number.isFinite(y)||x<rect.left||x>rect.left+rect.width||y<rect.top||y>rect.top+rect.height)return false
    moveTokenTo(x,y);token.position.copy(dragTarget);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
    const contact=token.getWorldPosition(new THREE.Vector3()).project(camera)
    return waterHitTest(rect.left+(contact.x+1)*rect.width/2,rect.top+(1-contact.y)*rect.height/2)
  }
  const onOverlayMove = (e: PointerEvent) => {
    if (!canAct() || e.pointerId !== interactionPointerId || step !== 'drag' || !grabbed || e.buttons === 0) return
    if(carriedReady(e.clientX,e.clientY))goWish()
  }

  const onOverlayUp = (e: PointerEvent) => {
    if (e.pointerId !== interactionPointerId) return
    const tap=tappedBank && Math.hypot(e.clientX-downX,e.clientY-downY)<12 && onBank(e.clientX,e.clientY)
    interactionPointerId=null
    if (tap) {
      if (!interactionB) onActionTap()
      else if (step === 'gyro' && canAct()) goDrag()
    }
    tappedBank = false
    interactionPointerId = null
    grabbed = false
    if(step==='drag'){dragTarget.copy(tokenHome);token.position.copy(tokenHome)}
  }
  const onOverlayCancel = (e?: PointerEvent) => {
    if (e && e.pointerId !== interactionPointerId) return
    if (interactionB && tappedBank && interactionPointerId !== null) {
      const owner = interactionPointerId
      tappedBank = false
      try { hitLayer.releasePointerCapture?.(owner) } catch { /* Already released. */ }
    }
    tappedBank = false
    interactionPointerId = null
    grabbed = false
    if(step==='drag'){dragTarget.copy(tokenHome);token.position.copy(tokenHome)}
  }
  const onInputBlur = () => onOverlayCancel()
  const cancelOtherContact = (e: PointerEvent) => {
    if (tappedBank && e.pointerId !== interactionPointerId) {
      onOverlayCancel()
      // This down must not arm another rim tap.
      rejectedBankDown = e
    }
  }
  let rejectedBankDown: PointerEvent | undefined
  const endBankOutside = (e: PointerEvent) => {
    if (tappedBank && !e.composedPath().includes(hitLayer)) onOverlayCancel(e)
  }

  const wireGestures = () => {
    hitLayer.addEventListener('pointerdown', onOverlayDown)
    hitLayer.addEventListener('pointercancel', onOverlayCancel)
    hitLayer.addEventListener('lostpointercapture', onOverlayCancel)
    window.addEventListener('blur', onInputBlur)
    if (interactionB) {
      window.addEventListener('pointerdown', cancelOtherContact, true)
      window.addEventListener('pointerup', endBankOutside, true)
      window.addEventListener('pointercancel', endBankOutside, true)
    }
    stopClaim = claimObjectTouches(hitLayer, onInteractiveObject)
    gyroHandle = gestures.createGyro({
      // Lean forward, come back near upright and hold: a deliberate move, so
      // a phone simply held to read (beta ≈ 45–90°) never ends the step.
      ...bow,
      fallbackTapSelector: '[data-gyro-fallback]',
      onBow: () => {
        if (step !== 'gyro') return
        if (hold) {
          hold.value = 0
          hold.parentElement!.hidden = false
          hintEl.dataset.progress = 'true'
        }
        setHint(COPY.hintHolding)
      },
      onHold: () => {
        goDrag()
      },
    })
    gyroHandle.mount(overlay, {})
    if (interactionB) window.addEventListener('deviceorientation', observeTilt)
    handles.push(gyroHandle)

    bowBtn.addEventListener('click', onActionTap)

    dragHandle = gestures.createDrag({
      startsOn: (x, y) => canAct() && step === 'drag' && onToken(x, y),
      hitTest: carriedReady,
      onDrop: (hit) => {
        if (step !== 'drag' || !grabbed) return
        grabbed = false
        if (hit) goWish()
        else { dragTarget.copy(tokenHome);token.position.copy(tokenHome) }
      },
    })
    dragHandle.mount(hitLayer, {})
    dragHandle.setEnabled(false)
    handles.push(dragHandle)

    hitLayer.addEventListener('pointermove', onOverlayMove)
    hitLayer.addEventListener('pointerup', onOverlayUp)

    let submittingWish = false
    wishHandle = gestures.createWishWrite({
      maxLen: 40,
      saves: ctx.saveWish !== undefined,
      onSubmit: (text) => {
        if (submittingWish || disposed || step !== 'wishWrite' || !canAct()) return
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
      if ((ctx.initialProgress ?? 0) >= 1) goDrag()
      if ((ctx.initialProgress ?? 0) >= 2) goWish()
      if ((ctx.initialProgress ?? 0) >= 3) completeScene()
      restoring = false
      syncOverlayForStep()
    },
    update(dt: number) {
      if (disposed || !started) return
      if (!canAct()) {
        onOverlayCancel()
        if (interactionB) { lowestBeta = Infinity; clearHold() }
        gyroHandle?.setEnabled(false)
        dragHandle?.setEnabled(false)
        return
      }
      gyroHandle?.setEnabled(step === 'gyro')
      dragHandle?.setEnabled(step === 'drag')
      for (const h of handles) h.update(dt)
      if (hold && !disposed && !hold.parentElement!.hidden) hold.value += dt * 1000
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001
      const visualDt = reduced ? 0 : dt
      waterEffect.update(dt, reduced)
      if (!reduced && visualDt > 0) {
        springPulseClock += visualDt
        if (springPulseClock >= 2.35) {
          springPulseClock = 0
          const wellX = Math.sin(t * 0.7) * 0.14
          const wellZ = Math.cos(t * 0.5) * 0.14
          const wellStrength = step === 'wishWrite' || step === 'done' ? 0.42 : 0.34
          waterEffect.triggerRipple(wellX, wellZ, wellStrength, 1.25)
        }
        if (step === 'drag' && grabbed) {
          const distToCenter = Math.hypot(token.position.x, token.position.z)
          if (distToCenter < 1.32 && token.position.y < 0.78) {
            dragRippleClock += visualDt
            if (dragRippleClock >= 0.22) {
              dragRippleClock = 0
              waterEffect.triggerRipple(token.position.x, token.position.z, 0.45, 0.95)
            }
          }
        } else {
          dragRippleClock = 0.22
        }
      }
      motes.rotation.y += visualDt * 0.02

      const followRate = 1 - Math.exp(-dt * 14)
      if (step === 'drag') {
        token.position.lerp(dragTarget, followRate)
      } else if (step === 'gyro') {
        token.position.y = tokenHome.y + Math.sin(t * 1.6) * 0.025
        token.rotation.y += visualDt * 0.5
      }
      const scaleTarget = grabbed ? 1.25 : 1
      token.scale.setScalar(
        THREE.MathUtils.lerp(token.scale.x, scaleTarget, 1 - Math.exp(-dt * 12)),
      )

      camera.position.set(
        cameraHome.x + Math.sin(t * 0.15) * 0.12,
        cameraHome.y + Math.sin(t * 0.11) * 0.05,
        cameraHome.z + Math.cos(t * 0.15) * 0.12,
      )
      camera.lookAt(cameraLookAt)

      ending.update(dt)
      if (disposed || !(canAct())) return
      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose()
      disposed = true
      resizeObserver?.disconnect()
      resizeObserver = null
      stopClaim()
      bowBtn.removeEventListener('click', onActionTap)
      hitLayer.removeEventListener('pointerdown', onOverlayDown)
      hitLayer.removeEventListener('pointermove', onOverlayMove)
      hitLayer.removeEventListener('pointerup', onOverlayUp)
      hitLayer.removeEventListener('pointercancel', onOverlayCancel)
      hitLayer.removeEventListener('lostpointercapture', onOverlayCancel)
      window.removeEventListener('blur', onInputBlur)
      if (interactionB) {
        onOverlayCancel()
        window.removeEventListener('deviceorientation', observeTilt)
        window.removeEventListener('pointerdown', cancelOtherContact, true)
        window.removeEventListener('pointerup', endBankOutside, true)
        window.removeEventListener('pointercancel', endBankOutside, true)
      }
      for (const h of handles) h.dispose()
      handles.length = 0
      styleRenderer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      waterEffect.dispose()
      bank.geometry.dispose()
      ;(bank.material as THREE.Material).dispose()
      token.geometry.dispose()
      ;(token.material as THREE.Material).dispose()
      moteGeometry.dispose()
      moteMaterial.dispose()
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

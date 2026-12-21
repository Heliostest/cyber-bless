import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, burnish, satin } from '../craft-material-finishes'
import { bindSceneAttribute, bindSceneText } from '../scene-localization'
import { createObjectPointer } from '../object-pointer'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import { createStylizedWater } from '@wbr/scene-runtime/stylized-water'
import { createLivingPourStream } from '@wbr/scene-runtime/vessel-liquid'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { CEL_STYLE, claimObjectTouches } from '../procedural-kit'
import { createTouchTarget } from '../touch-target'

type Step = 'tilt' | 'drag' | 'anjali' | 'done'

const STEP_ORDER: Step[] = ['tilt', 'drag', 'anjali']

const COPY = {
  title: '花水位一倾',
  hintTilt: '按住水壶上下拖动，让清水注入水面。',
  hintDrag: '拿住花瓣，移到水面范围里，到位会自动放下。',
  hintAnjali: '点按水面，合十致意；也可用辅助按钮。',
  hintPouring: '倾注中…',
  anjaliTap: '点按以合十',
  pourTap: '倾注清水',
  dropTap: '放上花瓣',
  done: '清水与花瓣相伴，留一刻安静。',
  stepsAria: '步骤',
  cueTilt: '上下拖动水壶',
  cueCarry: '拖动花瓣',
  cueWater: '放到水面',
  cueAnjali: '点按水面合十',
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

export function createTheravadaWater(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'tilt'
  let disposed = false
  let started = false
  let restoring = true
  let pourProgress = 0
  let tilting = false

  const handles: GestureHandle[] = []
  let tiltHandle: GestureHandle | null = null
  let dragHandle: GestureHandle | null = null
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

  const anjaliBtn = document.createElement('button')
  anjaliBtn.type = 'button'
  anjaliBtn.className = 'scene-bow-tap'
  anjaliBtn.hidden = true
  setSafeText(anjaliBtn, COPY.anjaliTap, assertSafeCopy)

  overlay.append(hitLayer, titleEl, dotsEl, hintEl, anjaliBtn)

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

  const syncOverlayForStep = () => {
    renderDots()
    anjaliBtn.hidden = step === 'done'
    anjaliBtn.classList.toggle('scene-step-action', step === 'anjali')
    setSafeText(anjaliBtn, step === 'tilt' ? COPY.pourTap : step === 'drag' ? COPY.dropTap : COPY.anjaliTap, assertSafeCopy)
    hitLayer.style.pointerEvents =
      step === 'tilt' || step === 'drag' || step === 'anjali' ? 'auto' : 'none'
    if (step === 'tilt') setHint(COPY.hintTilt)
    else if (step === 'drag') setHint(COPY.hintDrag)
    else if (step === 'anjali') setHint(COPY.hintAnjali)
    else setHint(COPY.done)
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  const bgColor = new THREE.Color(0xf4efe4)
  scene.background = bgColor
  scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.045)

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
  const cameraBase = new THREE.Vector3(0, 2.4, 4.1)
  const cameraHome = cameraBase.clone()
  camera.position.copy(cameraHome)
  const cameraLookAt = new THREE.Vector3(0, 0.25, 0)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'theravada-water', label: '花水位一倾',
  })
  styleRenderer.setStyle(CEL_STYLE)

  const ambient = new THREE.AmbientLight(0xf6ecd8, 0.45)
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0xcabca4, 0.65)
  const key = new THREE.DirectionalLight(0xfff2dc, 1.15)
  key.position.set(2.2, 4.2, 2.5)
  const fill = new THREE.PointLight(0xbbe0ec, 0.55, 6, 2)
  fill.position.set(-1.6, 1.4, 0.6)
  scene.add(ambient, hemi, key, fill)

  // Solid turned basin with a softly rounded rim enclosing the water surface
  const basinGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, -0.175),
    new THREE.Vector2(1.33, -0.175),
    new THREE.Vector2(1.35, -0.155),
    new THREE.Vector2(1.22, 0.155),
    new THREE.Vector2(1.19, 0.175),
    new THREE.Vector2(1.12, 0.175),
    new THREE.Vector2(1.10, 0.155),
    new THREE.Vector2(1.10, -0.12),
    new THREE.Vector2(0, -0.12),
  ], 64)
  const basin = new THREE.Mesh(
    basinGeo,
    new THREE.MeshStandardMaterial({
      color: 0xdec49e,
      metalness: 0.20,
      roughness: 0.52,
    }),
  )
  basin.position.y = 0.1
  scene.add(basin)

  const waterEffect = createStylizedWater({
    geometry: new THREE.CircleGeometry(1.1, 64),
    radius: 1.1,
    depth: 0.16,
    color: 0x7cd4d0,
    shallowColor: 0xb4ede5,
    deepColor: 0x488c96,
    bedColor: 0xcfc7a4,
    foamColor: 0xfff5de,
    opacity: 0.44,
    waveScale: 1.15,
    waveAmplitude: 0.007,
    causticScale: 4.3,
    flowDirection: [0.65, 0.76],
    flowSpeed: 0.22,
    rippleSpeed: 0.82,
    rippleWavelength: 0.20,
  })
  const water = waterEffect.surface
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.22
  scene.add(water)

  const anjaliGlow = new THREE.PointLight(0xffe2b4, 0, 5, 2)
  anjaliGlow.position.set(0, 0.9, 0)
  scene.add(anjaliGlow)

  // Pitcher / pour vessel (tilts with gesture)
  const pitcherGroup = new THREE.Group()
  pitcherGroup.position.set(-1.255, 1.1, .19)
  scene.add(pitcherGroup)

  const pitcherGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, -0.35),
    new THREE.Vector2(.197, -.35),
    new THREE.Vector2(.225, -.345),
    new THREE.Vector2(.266, -.315),
    new THREE.Vector2(.301, -.257),
    new THREE.Vector2(.318, -.176),
    new THREE.Vector2(.315, -.09),
    new THREE.Vector2(.292, .01),
    new THREE.Vector2(.25, .128),
    new THREE.Vector2(.222, .202),
    new THREE.Vector2(.211, .258),
    new THREE.Vector2(.214, .30),
    new THREE.Vector2(.231, .33),
    new THREE.Vector2(.23, .34),
    new THREE.Vector2(0.215, 0.35),
    new THREE.Vector2(0.195, 0.34),
    new THREE.Vector2(0.195, 0.24),
    new THREE.Vector2(0, 0.24),
  ], 56)
  const pitcher = new THREE.Mesh(
    pitcherGeo,
    new THREE.MeshStandardMaterial({
      color: 0xd2dce6,
      metalness: 0.34,
      roughness: 0.40,
    }),
  )
  pitcher.position.y = 0
  pitcherGroup.add(pitcher)

  // Local -Y follows the pour direction. Roll the mouth into a short inner wall.
  const neck = [[.112, .158], [.10, .11], [.077, .055], [.055, -.018], [.043, -.07],
    [.046, -.106], [.043, -.11], [.031, -.11], [.029, -.082], [.04, -.018], [.064, .055], [.09, .15]]
  const spoutGeo = new THREE.LatheGeometry(neck.reverse().map(([r, y]) => new THREE.Vector2(r, y)), 32)
  const spoutPos = spoutGeo.getAttribute('position')
  for (let i = 0; i < spoutPos.count; i++) {
    const t = (spoutPos.getY(i) + .11) / .268
    spoutPos.setX(i, spoutPos.getX(i) - .128 * t - .025 * Math.sin(Math.PI * t))
  }
  spoutGeo.computeVertexNormals()
  const spout = new THREE.Mesh(
    spoutGeo,
    new THREE.MeshStandardMaterial({ color: 0xc2ced8, metalness: 0.32, roughness: 0.42 }),
  )
  spout.rotation.z = Math.PI / 2
  spout.position.set(0.35, 0.15, 0)
  pitcherGroup.add(spout)

  // Living gravity-tapered pour stream with splash crown from spout tip into basin.
  const pourStream = createLivingPourStream({
    preset: 'clear-water',
    topRadius: 0.022,
    bottomRadius: 0.011,
    segments: 18,
    radialSegments: 12,
    arcForward: 0.38,
    showSplashCrown: true,
    splashRadius: 0.068,
    color: 0x98dcf0,
    opacity: 0.68,
    roughness: 0.16,
    name: 'theravada-pour-stream',
  })
  scene.add(pourStream.root)
  const spoutWorldPos = new THREE.Vector3()
  const streamImpactPos = new THREE.Vector3()
  let pourFlow = 0
  let pourTail = 0
  let pourRippleTimer = 0.16
  let dragRippleTimer = 0.22

  // Petal token to drag
  const petal = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 24, 16),
    new THREE.MeshStandardMaterial({
      color: 0xf4b4ca,
      emissive: 0x9c4c68,
      emissiveIntensity: 0.28,
      metalness: 0.06,
      roughness: 0.54,
    }),
  )
  petal.scale.set(1.2, 0.35, 0.9)
  petal.position.set(1.25, 0.35, 1.15)
  petal.visible = false
  scene.add(petal)

  finishCraft(scene,
    [basin.material, burnish(0xb36425, 0xe9ab52, 0xffe6a5, .66) + `
      col*=.79+.22*smoothstep(-.171,.02,P.y);
      col+=.09*ribbon(P.y-.163,.011);
      col+=.041*(wash(vec2(length(P.xz)*72.,P.x*6.))-.5);
    `],
    [[pitcher.material, spout.material], burnish(0x45667f, 0x83b7c6, 0xedf8ff, .81)],
    [petal.material, satin(0xdc3e67, 0xffb9c8, .16) + `col+=.11*U.y;`],
  )

  const moteCount = 55
  const motePositions = new Float32Array(moteCount * 3)
  for (let i = 0; i < moteCount; i++) {
    const angle = Math.random() * Math.PI * 2
    const radius = 0.6 + Math.random() * 2.1
    motePositions[i * 3] = Math.cos(angle) * radius
    motePositions[i * 3 + 1] = 0.15 + Math.random() * 1.6
    motePositions[i * 3 + 2] = Math.sin(angle) * radius
  }
  const moteGeometry = new THREE.BufferGeometry()
  moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3))
  const moteMaterial = new THREE.PointsMaterial({
    color: 0xffe6c8,
    size: 0.028,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const motes = new THREE.Points(moteGeometry, moteMaterial)
  scene.add(motes)

  const petalHome = petal.position.clone()
  const dragTarget = petalHome.clone()
  let grabbed = false
  let petalScale = 1
  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.22)
  const hitPoint = new THREE.Vector3()
  const waterLocalRay = new THREE.Ray()
  const waterLocalHit = new THREE.Vector3()
  const waterInverse = new THREE.Matrix4()
  const waterLocalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)

  const canShowCue = () => started && !disposed && !restoring &&
    (!ctx.isActive || ctx.isActive())
  const canAct = () => restoring || !ctx.isActive || ctx.isActive()
  addInteractionCue(pitcherGroup, {
    kind: 'rotate', direction: [0, -1],
    label: COPY.cueTilt,
    enabled: () => canShowCue() && step === 'tilt' && !tilting,
  })
  addInteractionCue(petal, {
    kind: 'drag',
    label: COPY.cueCarry,
    enabled: () => canShowCue() && step === 'drag',
    destination: water,
    targetLabel: COPY.cueWater,
  })
  addInteractionCue(water, {
    kind: 'tap',
    label: COPY.cueAnjali,
    enabled: () => canShowCue() && step === 'anjali',
  })

  const resize = () => {
    const parent = canvas.parentElement
    const w = canvas.clientWidth || parent?.clientWidth || 1
    const h = canvas.clientHeight || parent?.clientHeight || 1
    renderer.setSize(w, h, false)
    styleRenderer.resize(w, h)
    camera.aspect = w / Math.max(h, 1)
    camera.updateProjectionMatrix()
    // Pull back along the same view direction on portrait screens, keeping
    // the pitcher and petal within the frame while preserving desktop views.
    const distanceScale = camera.aspect < 1 ? 1.3 / camera.aspect : 1
    cameraHome.copy(cameraBase).sub(cameraLookAt).multiplyScalar(distanceScale).add(cameraLookAt)
    camera.position.copy(cameraHome)
    camera.lookAt(cameraLookAt)
    camera.updateMatrixWorld()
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
    // Avoid numerical gaps at the water mesh's shared centre vertex.
    const hit = waterLocalRay.intersectPlane(waterLocalPlane, waterLocalHit)
    const radius = water.geometry.parameters.radius
    return hit !== null && hit.x * hit.x + hit.y * hit.y <= radius * radius
  }

  const touch = createTouchTarget(canvas, camera, scene)
  const hitsObject = (object: THREE.Object3D, clientX: number, clientY: number) => {
    clientToNdc(clientX, clientY)
    raycaster.setFromCamera(pointerNdc, camera)
    object.updateWorldMatrix(true, true)
    return raycaster.intersectObject(object, true).length > 0
  }
  const onPitcher = (x: number, y: number) => hitsObject(pitcherGroup, x, y) || touch.hit(x, y, pitcherGroup)
  const onPetal = (x: number, y: number) => hitsObject(petal, x, y) || touch.hit(x, y, petal)
  const onOffering = (x: number, y: number) => waterHitTest(x, y) || hitsObject(basin, x, y)
  const onInteractiveObject = (x: number, y: number) => !disposed && canAct() &&
    (step === 'tilt' ? onPitcher(x, y) : step === 'drag' ? onPetal(x, y) :
      step === 'anjali' && onOffering(x, y))

  const grabOffset = new THREE.Vector3()
  const movePetalTo = (clientX: number, clientY: number) => {
    clientToNdc(clientX, clientY)
    raycaster.setFromCamera(pointerNdc, camera)
    if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
      dragTarget.copy(hitPoint).add(grabOffset)
    }
  }

  const completeScene = () => {
    if (!restoring && ctx.isActive && !ctx.isActive()) return
    if (step === 'done') return
    step = 'done'
    tiltHandle?.setEnabled(false)
    dragHandle?.setEnabled(false)
    if (!restoring && !(ctx.isReducedMotion?.() ?? false)) {
      waterEffect.triggerRipple(0, 0, 0.72, 1.08)
    }
    if (!restoring) ctx.onProgress?.(3)
    syncOverlayForStep()
    overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }

  const goDrag = () => {
    if (!restoring && ctx.isActive && !ctx.isActive()) return
    if (step !== 'tilt') return
    step = 'drag'
    tilting = false
    tiltHandle?.setEnabled(false)
    pourProgress = 1
    pourFlow = 0
    if (!restoring && !(ctx.isReducedMotion?.() ?? false)) {
      pourTail = 0.48
      waterEffect.triggerRipple(-0.56, 0.28, 1.08, 1.08)
    } else {
      pourTail = 0
      pourStream.reset()
    }
    petal.visible = true
    dragHandle?.setEnabled(true)
    if (!restoring) ctx.onProgress?.(1)
    syncOverlayForStep()
  }

  const goAnjali = () => {
    if (!restoring && ctx.isActive && !ctx.isActive()) return
    if (step !== 'drag') return
    step = 'anjali'
    dragHandle?.setEnabled(false)
    grabbed = false
    dragTarget.set(0, 0.28, 0)
    petal.position.copy(dragTarget)
    if (!restoring && !(ctx.isReducedMotion?.() ?? false)) {
      waterEffect.triggerRipple(0, 0, 0.88, 1.06)
    }
    if (!restoring) ctx.onProgress?.(2)
    syncOverlayForStep()
  }

  const onActionTap = () => {
    if (disposed || !canAct() || interactionPointerId !== null || tapPointer?.isBusy() || pourPointer?.isBusy()) return
    if (step === 'tilt') goDrag()
    else if (step === 'drag') goAnjali()
    else if (step === 'anjali') completeScene()
  }

  let downX = 0
  let downY = 0
  let tappedOffering = false
  let interactionPointerId: number | null = null
  const resetUnfinishedPour = () => {
    if (step !== 'tilt') return
    pourProgress = 0
    pourFlow = 0
    pourTail = 0
    pitcherGroup.rotation.z = 0
    pourStream.reset()
    setHint(COPY.hintTilt)
  }
  let pourPointer: ReturnType<typeof createObjectPointer> | undefined
  let tapPointer: ReturnType<typeof createObjectPointer> | undefined
  let tapMoved = false
  const onHitDown = (e: PointerEvent) => {
    if (interactionB && step !== 'drag') return
    if (interactionPointerId !== null) return
    downX = e.clientX
    downY = e.clientY
    tilting = canAct() && step === 'tilt' && onPitcher(e.clientX, e.clientY)
    grabbed = canAct() && step === 'drag' && onPetal(e.clientX, e.clientY)
    if(grabbed) {
      dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()),petal.getWorldPosition(new THREE.Vector3()))
      clientToNdc(e.clientX,e.clientY);raycaster.setFromCamera(pointerNdc,camera)
      if(raycaster.ray.intersectPlane(dragPlane,hitPoint))grabOffset.copy(petal.position).sub(hitPoint)
    }
    tappedOffering = canAct() && step === 'anjali' && onOffering(e.clientX, e.clientY)
    interactionPointerId = tappedOffering || tilting || grabbed ? e.pointerId : null
  }
  const carriedReady = (x:number,y:number) => {
    const rect=canvas.getBoundingClientRect()
    if(!grabbed||!canAct()||!Number.isFinite(x)||!Number.isFinite(y)||x<rect.left||x>rect.left+rect.width||y<rect.top||y>rect.top+rect.height)return false
    movePetalTo(x,y);petal.position.copy(dragTarget);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
    const contact=petal.getWorldPosition(new THREE.Vector3()).project(camera)
    return waterHitTest(rect.left+(contact.x+1)*rect.width/2,rect.top+(1-contact.y)*rect.height/2)
  }
  const onHitMove = (e: PointerEvent) => {
    if (!canAct() || e.pointerId !== interactionPointerId || step !== 'drag' || !grabbed || e.buttons === 0) return
    if(carriedReady(e.clientX,e.clientY))goAnjali()
  }

  const onHitUp = (e: PointerEvent) => {
    if (e.pointerId !== interactionPointerId) return
    const tap=tappedOffering && Math.hypot(e.clientX-downX,e.clientY-downY)<12 && onOffering(e.clientX,e.clientY)
    interactionPointerId=null
    if(tap)onActionTap()
    tappedOffering = false
    interactionPointerId = null
    tilting = false
    grabbed = false
    resetUnfinishedPour()
    if(step==='drag'){dragTarget.copy(petalHome);petal.position.copy(petalHome)}
  }
  const onHitCancel = (e?: PointerEvent) => {
    if (e && e.pointerId !== interactionPointerId) return
    tappedOffering = false
    interactionPointerId = null
    tilting = false
    grabbed = false
    resetUnfinishedPour()
    if(step==='drag'){dragTarget.copy(petalHome);petal.position.copy(petalHome)}
  }
  const onInputBlur = () => onHitCancel()

  const wireGestures = () => {
    if (interactionB) tapPointer = createObjectPointer(hitLayer, {
      isActive: () => !disposed && canAct() && step === 'anjali',
      canStart: onOffering,
      onStart(x,y) {
        downX = x
        downY = y
        tapMoved = false
      },
      onMove(x,y) { tapMoved ||= Math.hypot(x-downX, y-downY) >= 12 },
      onRelease(x,y) { if (!tapMoved && onOffering(x,y)) completeScene() },
    })
    hitLayer.addEventListener('pointerdown', onHitDown)
    hitLayer.addEventListener('pointercancel', onHitCancel)
    hitLayer.addEventListener('lostpointercapture', onHitCancel)
    window.addEventListener('blur', onInputBlur)
    stopClaim = claimObjectTouches(hitLayer, onInteractiveObject)
    const previewPour = (deg: number) => {
      if (!canAct() || step !== 'tilt') return
      const t = Math.min(1, Math.abs(deg) / 40)
      pourProgress = t
      pitcherGroup.rotation.z = -THREE.MathUtils.degToRad(Math.min(Math.abs(deg), 70) * 0.7)
      pourFlow = t > 0.45 ? THREE.MathUtils.clamp((t - 0.45) / 0.55, 0, 1) : 0
      if (t > 0.6) setHint(COPY.hintPouring)
    }
    if (interactionB) {
      pourPointer = createObjectPointer(hitLayer, {
        isActive: () => !disposed && canAct() && step === 'tilt',
        canStart: onPitcher,
        onStart(x,y) { downX = x; downY = y; tilting = true },
        onMove(x,y) {
          const dy = Math.abs(y-downY)
          if (Math.abs(x-downX) > Math.max(20, dy/2)) { resetUnfinishedPour(); return }
          previewPour(dy)
          if (dy >= 40 && pourPointer?.finish()) goDrag()
        },
        onRelease: () => onHitCancel(),
        onCancel: () => onHitCancel(),
      })
    } else {
      tiltHandle = gestures.createTilt({
        startsOn: (x, y) => canAct() && step === 'tilt' && onPitcher(x, y),
        pourAngleDeg: 40,
        holdMs: 0,
        onAngle: previewPour,
        onPour: () => {
          if (step !== 'tilt') return
          goDrag()
        },
      })
      tiltHandle.mount(hitLayer, {})
      handles.push(tiltHandle)
    }

    dragHandle = gestures.createDrag({
      startsOn: (x, y) => canAct() && step === 'drag' && onPetal(x, y),
      hitTest: carriedReady,
      onDrop: (hit) => {
        if (step !== 'drag' || !grabbed) return
        grabbed = false
        if (hit) goAnjali()
        else { dragTarget.copy(petalHome);petal.position.copy(petalHome) }
      },
    })
    dragHandle.mount(hitLayer, {})
    dragHandle.setEnabled(false)
    handles.push(dragHandle)

    hitLayer.addEventListener('pointermove', onHitMove)
    hitLayer.addEventListener('pointerup', onHitUp)
    anjaliBtn.addEventListener('click', onActionTap)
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
      if ((ctx.initialProgress ?? 0) >= 2) goAnjali()
      if ((ctx.initialProgress ?? 0) >= 3) completeScene()
      restoring = false
      syncOverlayForStep()
    },
    update(dt: number) {
      if (disposed || !started) return
      if (!canAct()) {
        tapPointer?.cancel()
        pourPointer?.cancel()
        onHitCancel()
        tiltHandle?.setEnabled(false)
        dragHandle?.setEnabled(false)
        return
      }
      tiltHandle?.setEnabled(step === 'tilt')
      dragHandle?.setEnabled(step === 'drag')
      for (const h of handles) h.update(dt)
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001
      const visualDt = reduced ? 0 : dt
      waterEffect.update(dt, reduced)
      motes.rotation.y += visualDt * 0.02

      if (step !== 'tilt') {
        pitcherGroup.rotation.z = THREE.MathUtils.lerp(
          pitcherGroup.rotation.z,
          THREE.MathUtils.degToRad(-35),
          Math.min(1, dt * 4),
        )
      }
      pitcherGroup.updateMatrixWorld(true)
      spout.localToWorld(spoutWorldPos.set(0, -0.11, 0))
      if (pourTail > 0) {
        pourTail = reduced ? 0 : Math.max(0, pourTail - visualDt * 1.4)
      }
      const activeFlow = step === 'tilt' ? pourFlow : Math.min(1, pourTail * 2.2)
      const waterY = water.position.y
      const impactX = THREE.MathUtils.clamp(spoutWorldPos.x + 0.36, -0.82, 0.82)
      const impactZ = THREE.MathUtils.clamp(spoutWorldPos.z * 0.72, -0.78, 0.78)
      streamImpactPos.set(impactX, waterY, impactZ)
      pourStream.updateArc(spoutWorldPos, streamImpactPos, activeFlow, t, reduced)
      if (activeFlow > 0.05 && !reduced) {
        pourRippleTimer += visualDt
        if (pourRippleTimer >= 0.14) {
          pourRippleTimer = 0
          waterEffect.triggerRipple(impactX, impactZ, 0.48 + activeFlow * 0.48, 1.06)
        }
      } else {
        pourRippleTimer = 0.14
      }

      const followRate = 1 - Math.exp(-dt * 14)
      if (step === 'drag') {
        petal.position.lerp(dragTarget, followRate)
        petal.rotation.y += visualDt * 0.6
        if (grabbed && !reduced && Math.hypot(petal.position.x, petal.position.z) < 1.05 && petal.position.y < 0.72) {
          dragRippleTimer += visualDt
          if (dragRippleTimer >= 0.24) {
            dragRippleTimer = 0
            waterEffect.triggerRipple(petal.position.x, petal.position.z, 0.38, 0.88)
          }
        } else {
          dragRippleTimer = 0.24
        }
      } else if ((step === 'anjali' || step === 'done') && !reduced) {
        const surf = waterEffect.sampleSurface(petal.position.x, petal.position.z)
        petal.position.y = 0.275 + THREE.MathUtils.clamp(surf.height * 0.65, -0.010, 0.010)
        petal.rotation.x = THREE.MathUtils.clamp(surf.slopeZ * 0.24, -0.10, 0.10)
        petal.rotation.z = THREE.MathUtils.clamp(-surf.slopeX * 0.24, -0.10, 0.10)
      }
      const scaleTarget = grabbed ? 1.25 : 1
      petalScale = THREE.MathUtils.lerp(petalScale, scaleTarget, 1 - Math.exp(-dt * 12))
      petal.scale.set(1.2 * petalScale, 0.35 * petalScale, 0.9 * petalScale)

      anjaliGlow.intensity =
        step === 'anjali'
          ? THREE.MathUtils.lerp(anjaliGlow.intensity, 1.1 + Math.sin(t * 3) * 0.25, 1 - Math.exp(-dt * 6))
          : THREE.MathUtils.lerp(anjaliGlow.intensity, 0, 1 - Math.exp(-dt * 6))

      camera.position.set(
        cameraHome.x + Math.sin(t * 0.13) * 0.12,
        cameraHome.y + Math.sin(t * 0.1) * 0.05,
        cameraHome.z + Math.cos(t * 0.13) * 0.12,
      )
      camera.lookAt(cameraLookAt)

      styleRenderer.render()
    },
    dispose() {
      if (disposed) return
      disposed = true
      resizeObserver?.disconnect()
      resizeObserver = null
      stopClaim()
      tapPointer?.dispose()
      pourPointer?.dispose()
      hitLayer.removeEventListener('pointerdown', onHitDown)
      hitLayer.removeEventListener('pointermove', onHitMove)
      hitLayer.removeEventListener('pointerup', onHitUp)
      hitLayer.removeEventListener('pointercancel', onHitCancel)
      hitLayer.removeEventListener('lostpointercapture', onHitCancel)
      window.removeEventListener('blur', onInputBlur)
      anjaliBtn.removeEventListener('click', onActionTap)
      for (const h of handles) h.dispose()
      handles.length = 0
      styleRenderer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      basin.geometry.dispose()
      ;(basin.material as THREE.Material).dispose()
      waterEffect.dispose()
      pitcher.geometry.dispose()
      ;(pitcher.material as THREE.Material).dispose()
      spout.geometry.dispose()
      ;(spout.material as THREE.Material).dispose()
      pourStream.dispose()
      petal.geometry.dispose()
      ;(petal.material as THREE.Material).dispose()
      moteGeometry.dispose()
      moteMaterial.dispose()
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

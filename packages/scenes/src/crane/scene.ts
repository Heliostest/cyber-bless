import { isInteractionB } from '@wbr/shared/interaction-variant'
import { createQuietEnding } from '../quiet-ending'
import { bindSceneAttribute } from '../scene-localization'
import * as THREE from 'three'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue, sceneJoin } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createPosePlacement } from '../pose-placement'
import {
  addCelLights,
  CEL_STYLE,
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
import { FORM_COUNT } from './fold-kinematics'
import { createOrigamiSheet } from './origami-sheet'

type Step = 'fold' | 'lift' | 'wish' | 'done'

const STEP_ORDER: Step[] = ['fold', 'lift', 'wish']

const COPY = {
  title: '折一只纸鹤',
  hintFold: '为和平折一只纸鹤。点按纸面开始折叠。',
  folding1: '收成方形底…',
  fold1: '方形底收好了，再点按继续。',
  folding2: '拉长成鸟形底…',
  fold2: '鸟形底拉好了，再点按继续。',
  folding3: '折起颈与尾…',
  fold3: '颈与尾折好了，再点按翻出鹤首、展开双翼。',
  folding4: '翻出鹤首，展开双翼…',
  hintLift: '纸鹤折好了。把整只纸鹤托到上方提示标记处。',
  hintWish: '纸鹤停在眼前。把和平的祝愿留在心里，再静看片刻。',
  foldTap: '折一下',
  liftTap: '托起纸鹤',
  wishTap: '静看片刻',
  done: '纸鹤已折好，愿世界和平。',
  wishLabel: '留一句和平祝愿',
  wishPlaceholder: '愿孩子们生活在和平之中…',
  stepsAria: '步骤',
} as const

/**
 * Hints at rest before each fold, and while each fold is under way. They name
 * no count of their own: the step dots and 已完成 n/3 count the three steps.
 */
const FOLD_HINTS = [COPY.hintFold, COPY.fold1, COPY.fold2, COPY.fold3] as const
const FOLDING_HINTS = [COPY.folding1, COPY.folding2, COPY.folding3, COPY.folding4] as const

const FOLD_COUNT = FORM_COUNT - 1
/** Seconds per fold, by the form it folds into. */
const FOLD_SECONDS = [0, 1.6, 2.2, 2.9, 2.3] as const
const REST_Y = 0.9
const LIFT_Y = 1.3
const PREVIEW_FLAP_SECONDS = 1.8

/**
 * How each form faces the camera, in the sheet's bird-base axes (right, up,
 * front): the flat square lies back like paper on a table, the bases stand
 * up, and the crane is seen as in the finished diagram — from above its near
 * side, head to the left and turned a little toward the viewer — so the near
 * wing reaches toward the camera, the far wing rises behind, and the neck,
 * head and tail stand clear of both. `size` is the form's larger side on
 * screen (world units), small enough for a portrait phone.
 */
const VIEWS: readonly { tilt: number; yaw: number; size: number }[] = [
  { tilt: 1.02, yaw: 0, size: 1.2 },
  { tilt: 0.18, yaw: -0.18, size: 1.2 },
  { tilt: 0.12, yaw: -0.22, size: 1.55 },
  { tilt: 0.1, yaw: 0.42, size: 1.4 },
  { tilt: -0.65, yaw: 0.3, size: 1.0 },
]

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

export function createCrane(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx
  const { assertSafeCopy } = shared

  for (const t of Object.values(COPY)) assertSafeCopy(t)

  let step: Step = 'fold'
  let disposed = false
  let started = false
  let restoring = true
  // Form the paper is folding toward and the progress of that fold (1 = at rest).
  let form = 0
  let foldK = 1
  let posed = ''
  let liftT = 0
  let grabbed = false
  let previewFlapT = PREVIEW_FLAP_SECONDS

  const handles: GestureHandle[] = []
  let dragHandle: GestureHandle | null = null
  let wishHandle: GestureHandle | null = null
  let stopResize = () => {}
  let objectPointer: ReturnType<typeof createObjectPointer> | null = null
  const fx = createSceneFeedback(ctx)

  const ui = createStepOverlay(
    overlay,
    { title: COPY.title, stepsAria: COPY.stepsAria, action: COPY.foldTap },
    assertSafeCopy,
  )
  const { hitLayer, hintEl, actionBtn } = ui
  const wishSlot = document.createElement('div')
  wishSlot.className = 'scene-wish-slot'
  overlay.append(wishSlot)

  const setHint = (text: string) => setSafeText(hintEl, text, assertSafeCopy)

  const ending = createQuietEnding(ctx, { ui: ui, isActive: () => started && !disposed && canAct(),
    duration: 3, motion: 'glow', targets: () => [sheet.object], cancelInput: () => { objectPointer?.cancel() }, complete: () => completeScene(),
    onFrame: (p, _time, reduced) => { if (reduced) sheet.pose(form, foldK); else sheet.poseWingFlap(Math.sin(p * Math.PI * 4) * Math.sin(p * Math.PI) * .65) },
  })
  const syncOverlayForStep = () => {
    ui.renderDots(
      step === 'done' ? STEP_ORDER.length : STEP_ORDER.indexOf(step),
      STEP_ORDER.length,
    )
    actionBtn.hidden = step === 'done'
    wishSlot.hidden = step !== 'wish'
    hitLayer.style.pointerEvents = step === 'fold' || step === 'lift' ? 'auto' : 'none'
    // While a fold is under way the button waits with the paper (taps are ignored).
    const folding = step === 'fold' && foldK < 1
    actionBtn.setAttribute('aria-disabled', String(folding))
    if (step === 'fold') {
      setHint(
        folding
          ? FOLDING_HINTS[form - 1]
          : FOLD_HINTS[Math.min(form, FOLD_HINTS.length - 1)],
      )
      setSafeText(actionBtn, COPY.foldTap, assertSafeCopy)
    } else if (step === 'lift') {
      setHint(COPY.hintLift)
      setSafeText(actionBtn, COPY.liftTap, assertSafeCopy)
    } else if (step === 'wish') {
      setHint(COPY.hintWish)
      setSafeText(actionBtn, COPY.wishTap, assertSafeCopy)
    } else setHint(COPY.done)
    ending.sync(step === 'wish')
  }

  // Transparent over the island stage: morning key, soft rim along the paper edges.
  const { renderer, scene } = createWarmStage(canvas)
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
  const cameraHome = new THREE.Vector3(0, 1.75, 2.6)
  camera.position.copy(cameraHome)
  const cameraLookAt = new THREE.Vector3(0, 1.0, 0)
  camera.lookAt(cameraLookAt)
  const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
    id: ctx.sceneId ?? 'crane', label: COPY.title,
  })
  styleRenderer.setStyle(CEL_STYLE)

  addCelLights(scene, {
    sky: 0xfff6e6,
    ground: 0xd6c8ae,
    key: 0xffe6c0,
    rim: 0xb8d4e8,
    keyIntensity: 1.55,
    keyPosition: [1.5, 4, 2.5],
  })
  const glow = new THREE.PointLight(0xffe2b0, 0, 2.5, 2)
  glow.position.set(0, 1.5, 0.6)
  scene.add(glow)

  const world = new THREE.Group()
  scene.add(world)

  // One square of paper folded along explicit creases (see fold-kinematics).
  const sheet = createOrigamiSheet()
  // `paper` carries the lift; `holder` turns and scales the sheet for each form;
  // `sheet.object` is shifted so the folded paper sits on the holder's origin.
  const paper = new THREE.Group(); paper.name='crane-held-paper'
  paper.position.set(0, REST_Y, 0)
  world.add(paper)
  const holder = new THREE.Group()
  paper.add(holder)
  holder.add(sheet.object)

  // Rest framing of every form: orientation, then scale and centre from its
  // bounds as the camera sees them (turned to the view; the flat square's
  // diagonal, not its side, spans the screen).
  const birdAxes = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(-1, 1, 0).normalize(),
    new THREE.Vector3(-1, -1, 0).normalize(),
    new THREE.Vector3(0, 0, 1),
  )
  const birdToWorld = new THREE.Quaternion().setFromRotationMatrix(birdAxes).invert()
  const box = new THREE.Box3()
  const frames = VIEWS.map((view, f) => {
    sheet.pose(f, 1)
    const q = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(-view.tilt, view.yaw, 0, 'YXZ'))
      .multiply(birdToWorld)
    sheet.bounds(box, q)
    const size = box.getSize(new THREE.Vector3())
    return {
      q,
      scale: view.size / Math.max(size.x, size.y),
      centre: box.getCenter(new THREE.Vector3()).applyQuaternion(q.clone().invert()),
    }
  })
  sheet.pose(0, 1)
  const centre = new THREE.Vector3()

  // Generous invisible tap target around the paper.
  const tapZone = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 12, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  paper.add(tapZone)
  const placement=createPosePlacement(canvas,camera,{roots:[paper],targets:[paper],anchors:[[0,0,0]],pose(_step,n){paper.position.set(0,THREE.MathUtils.lerp(REST_Y,LIFT_Y,n),0);paper.updateWorldMatrix(true,true)}},scene)
  const liftFrom=new THREE.Vector3(0,REST_Y,0)

  const pointer = createPointerRay(canvas, camera)
  /** Taps and drags that start on the paper are the scene's; elsewhere the page scrolls. */
  const onPaper = (x: number, y: number) => pointer.hits(x, y, [tapZone])
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const hitPoint = new THREE.Vector3()
  const dragTarget = new THREE.Vector3(0, REST_Y, 0)
  let downY = 0

  const resize = () => {
    const aspect = sizeStage(canvas, renderer, styleRenderer, camera)
    cameraHome.z = 2.6 + portraitBoost(aspect, 4.5)
  }

  const canAct = () => restoring || !ctx.isActive || ctx.isActive()
  const canCue = () => started && !disposed && !restoring && canAct()
  // A face point near the visible paper edge, recalculated from the current
  // folded mesh. A fixed flat-square point would float away as the bases fold.
  const foldAnchor: [number, number, number] = [0, 0, 0]
  const anchorPoint = new THREE.Vector3()
  const anchorWorld = new THREE.Vector3()
  const anchorScreen = new THREE.Vector3()
  let anchorPose = ''
  const refreshFoldAnchor = () => {
    sheet.mesh.updateWorldMatrix(true, false)
    const vertices = sheet.mesh.geometry.getAttribute('position')
    const faceVertices = sheet.kinematics.render.faceTris * 3
    const paperWorld = paper.getWorldPosition(new THREE.Vector3())
    let best = -Infinity
    for (let i = 0; i < faceVertices; i += 3) {
      anchorPoint.set(
        (vertices.getX(i) + vertices.getX(i + 1) + vertices.getX(i + 2)) / 3,
        (vertices.getY(i) + vertices.getY(i + 1) + vertices.getY(i + 2)) / 3,
        (vertices.getZ(i) + vertices.getZ(i + 1) + vertices.getZ(i + 2)) / 3,
      )
      anchorWorld.copy(anchorPoint).applyMatrix4(sheet.mesh.matrixWorld)
      // Stay inside the same generous sphere used by onPaper, even for a
      // long bird base whose tips extend beyond its action region.
      if (anchorWorld.distanceToSquared(paperWorld) > 0.54 ** 2) continue
      anchorScreen.copy(anchorWorld).project(camera)
      const score = anchorScreen.x - Math.abs(anchorScreen.y) * 0.15
      if (score <= best) continue
      best = score
      anchorPoint.toArray(foldAnchor)
    }
  }
  const removeCues = [
    addInteractionCue(sheet.mesh, {
      kind: 'tap', get label() {
        return interactionB ? sceneJoin('点按纸边折叠', ` ${Math.min(form+1,FOLD_COUNT)}/${FOLD_COUNT}`) : '点按纸边折叠'
      }, anchor: foldAnchor,
      enabled: () => canCue() && step === 'fold' && foldK >= 1 && form < FOLD_COUNT,
    }),
    addInteractionCue(tapZone, {
      kind: 'drag', label: '向上托起纸鹤',
      destination: () => placement.destination(0),
      targetLabel: '向上托起', enabled: () => canCue() && step === 'lift',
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

  const goWish = () => {
    if (!canAct() || step !== 'lift') return
    liftFrom.copy(paper.position);liftT=0
    step = 'wish'
    grabbed = false
    dragHandle?.setEnabled(false)
    wishHandle?.setEnabled(true)
    if (!restoring) {
      const reduced = ctx.isReducedMotion?.() ?? false
      fx.impact({ freqs: [659.25, 987.77, 1318.5], duration: reduced ? 0.4 : 1.0, gain: 0.07 })
      ctx.onProgress?.(2)
    } else liftT = 1
    syncOverlayForStep()
  }

  const goLift = () => {
    if (!canAct() || step !== 'fold') return
    step = 'lift'
    dragHandle?.setEnabled(true)
    if (!restoring) ctx.onProgress?.(1)
    syncOverlayForStep()
  }

  /**
   * One fold of the sequence. A tap while the paper is still folding is
   * ignored, so a quick double tap folds once; the lift step begins only when
   * the last fold has settled (see update).
   */
  function saveForm() {
    if (interactionB && !restoring) ctx.onVariantChange?.(`crane-fold-${form % FOLD_COUNT}`)
  }
  const foldOnce = () => {
    if (!canAct() || step !== 'fold' || form >= FOLD_COUNT || foldK < 1) return
    form += 1
    foldK = restoring || (ctx.isReducedMotion?.() ?? false) ? 1 : 0
    if (!restoring) {
      fx.impact()
      fx.sound('paper', { duration: ctx.isReducedMotion?.() ? .12 : .22, strength: .55 })
    }
    if (foldK >= 1) saveForm()
    if (form >= FOLD_COUNT && foldK >= 1) goLift()
    else syncOverlayForStep()
  }

  const onActionTap = () => {
    if (disposed || objectPointer?.isBusy()) return
    fx.prepare()
    if (step === 'fold') foldOnce()
    else if (step === 'lift') goWish()
    else if (step === 'wish') completeScene()
  }

  let downX = 0
  let tapMoved = false
  let gestureOwned = false
  const onHitDown = (x: number, y: number) => {
    gestureOwned = true
    dragHandle?.setEnabled(step === 'lift')
    fx.prepare()
    tapMoved = false
    downX = x
    downY = y
    if (step === 'lift') {grabbed = true;if(!placement.begin(0,x,y))objectPointer?.cancel()}
  }
  const onHitMove = (x: number, y: number) => {
    if (interactionB && step === 'fold') tapMoved ||= Math.hypot(x-downX,y-downY) >= 12
    if (step !== 'lift' || !grabbed) return
    const ready=placement.move(x,y);dragTarget.copy(paper.position)
    if(ready && objectPointer?.finish()){placement.capture();gestureOwned=false;grabbed=false;goWish()}
  }
  const onHitUp = (x: number, y: number) => {
    grabbed = false
    if (step !== 'fold') return
    gestureOwned = false
    const moved = Math.hypot(x - downX, y - downY)
    if (!tapMoved && moved < 12 && onPaper(x, y)) foldOnce()
  }
  const onHitCancel = () => {
    placement.cancel()
    grabbed = false
    gestureOwned = false
    dragHandle?.setEnabled(false)
    if (step === 'lift') dragTarget.set(0, REST_Y, 0)
  }

  const wireGestures = () => {
    objectPointer = createObjectPointer(hitLayer, {
      isActive: canCue,
      canStart: (x, y) => ((step === 'fold' && foldK >= 1) || step === 'lift') && onPaper(x, y),
      onStart: onHitDown,
      onMove: onHitMove,
      onRelease: onHitUp,
      onCancel: onHitCancel,
    })
    // Lift: a drag that starts on the crane and is released well above where
    // it began carries it up; a stray swipe elsewhere on the stage does not.
    dragHandle = gestures.createDrag({
      startsOn: (x, y) => gestureOwned && onPaper(x, y),
      hitTest: (x, y) => placement.move(x,y),
      onDrop: (hit) => {
        const valid = gestureOwned
        gestureOwned = false
        if (step !== 'lift') return
        grabbed = false
        if (valid && hit) goWish()
        else dragTarget.set(0, REST_Y, 0)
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
          completeScene(true)
        } finally {
          submittingWish = false
        }
      },
    })
    wishHandle.mount(wishSlot, {})
    const input = wishSlot.querySelector('input')
    if (input) { bindSceneAttribute(input, 'aria-label', COPY.wishLabel); bindSceneAttribute(input, "placeholder", COPY.wishPlaceholder) }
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
      if (interactionB && initial === 0) {
        form = Number(/^crane-fold-([0-3])$/.exec(ctx.initialVariant ?? '')?.[1] ?? 0)
        foldK = 1
      }
      if (initial >= 1) for (let i = 0; i < FOLD_COUNT; i++) foldOnce()
      if (initial >= 2) goWish()
      if (initial >= 3) completeScene()
      restoring = false
      syncOverlayForStep()
    },
    tapPreview() {
      if (!started || disposed || restoring || !canAct() || step !== 'done') return false
      // Two small wing beats are display feedback only. A fresh tap restarts
      // this bounded pose; it never changes the fold/lift/wish state.
      previewFlapT = ctx.isReducedMotion?.() ? PREVIEW_FLAP_SECONDS : 0
      if (previewFlapT === PREVIEW_FLAP_SECONDS) {
        sheet.pose(form, foldK)
        posed = `${form}:${foldK}:0`
      }
      return true
    },
    update(dt: number) {
      if (disposed || !started) return
      fx.update()
      if (!canAct()) objectPointer?.cancel()
      dragHandle?.setEnabled(canAct() && gestureOwned && step === 'lift')
      for (const h of handles) h.update(dt)
      const reduced = ctx.isReducedMotion?.() ?? false
      const t = reduced ? 0 : performance.now() * 0.001

      // Fold: advance the tap and pose the sheet from its crease angles. Once
      // it settles, the next fold may start, or the crane is ready to lift.
      if (foldK < 1) {
        foldK = reduced ? 1 : Math.min(1, foldK + dt / FOLD_SECONDS[form])
        if (foldK >= 1) {
          saveForm()
          if (form >= FOLD_COUNT) goLift()
          else syncOverlayForStep()
        }
      }
      if (reduced || !canAct()) previewFlapT = PREVIEW_FLAP_SECONDS
      else previewFlapT = Math.min(PREVIEW_FLAP_SECONDS, previewFlapT + Math.max(0, dt))
      const flapK = previewFlapT / PREVIEW_FLAP_SECONDS
      const flap = flapK < 1 ? Math.sin(flapK * Math.PI * 4) * Math.sin(flapK * Math.PI) : 0
      const key = `${form}:${foldK}`
      const poseKey = `${key}:${flap}`
      if (poseKey !== posed) {
        if (flap !== 0) sheet.poseWingFlap(flap)
        else sheet.pose(form, foldK)
        posed = poseKey
      }
      // Turn, scale and centre between the two forms' rest framings.
      const from = frames[foldK < 1 ? form - 1 : form]
      const to = frames[form]
      const e = smooth(foldK)
      holder.quaternion.slerpQuaternions(from.q, to.q, e)
      holder.scale.setScalar(THREE.MathUtils.lerp(from.scale, to.scale, e))
      sheet.object.position.copy(centre.lerpVectors(from.centre, to.centre, e)).negate()
      if (foldK >= 1 && key !== anchorPose) {
        refreshFoldAnchor()
        anchorPose = key
      }

      // Lift: drag follows the pointer, then settles at the raised perch.
      if (step === 'lift') {
        const follow = reduced ? 1 : 1 - Math.exp(-dt * 10)
        paper.position.lerp(dragTarget, follow)
      } else if (step === 'wish' || step === 'done') {
        liftT = reduced ? 1 : Math.min(1, liftT + dt / 1.2)
        const lift = liftT * liftT * (3 - 2 * liftT)
        paper.position.lerpVectors(liftFrom,new THREE.Vector3(0,LIFT_Y,0),lift);paper.position.y+=Math.sin(t*1.4)*.03*lift
      } else {
        paper.position.set(0, REST_Y + Math.sin(t * 1.1) * 0.015, 0)
      }
      // A slow idle turn, so the folded layers catch the light.
      paper.rotation.y = reduced ? 0 : Math.sin(t * 0.4) * 0.1
      const lifted = step === 'wish' || step === 'done' ? liftT : 0
      glow.intensity = lifted * 0.9
      sheet.setGlow(lifted * 0.1)
      // Subtle breathing scale when complete, gentle grab scale during drag
      let targetScale = 1.0
      if (grabbed) targetScale = 1.08
      else if (lifted > 0.8 && !reduced) targetScale = 1.0 + Math.sin(t * 0.8) * 0.015
      paper.scale.setScalar(THREE.MathUtils.lerp(paper.scale.x, targetScale, 1 - Math.exp(-dt * 12)))

      cameraLookAt.y = THREE.MathUtils.lerp(1.0, 1.25, lifted)
      camera.position.set(
        cameraHome.x + Math.sin(t * 0.13) * 0.08,
        cameraHome.y,
        cameraHome.z,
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
      stopResize()
      objectPointer?.dispose()
      actionBtn.removeEventListener('click', onActionTap)
      for (const h of handles) h.dispose()
      handles.length = 0
      fx.dispose()
      for (const removeCue of removeCues) removeCue()
      sheet.dispose()
      styleRenderer.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      disposeTree(world)
      overlay.replaceChildren()
      overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

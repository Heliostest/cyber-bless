import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, burnish, satin, timber, woven } from '../craft-material-finishes'
import { createQuietEnding } from '../quiet-ending'
import { sceneTemplate } from '../scene-localization'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { placementHit } from '../placement-hit'
import { createPathSweep } from '../path-sweep'
import { createTouchTarget, insideCanvas, projectTouchPoint } from '../touch-target'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay,
  createWarmStage, disposeTree, observeCanvasResize, portraitBoost, setSafeText, sizeStage } from '../procedural-kit'
import {
  arcPoint,
  CLASP_HOME_POS,
  createBraidedBraceletStrandGeometry,
  createHelicalSpoolLayerGeometry,
  createRedStringCordSim,
  RING_CENTER,
  setBraceletArcReveal,
  SOCKET_POS,
  SPOOL_POS,
} from './cord-sim'

const COPY = {
  title: '红绳自持', wind: '从红绳端出发，沿支架上的浅色圆点顺序绕一圈。',
  clasp: '把松开的扣头拖到绳环下方的合扣点，轻轻收拢。',
  quiet: '轻点红绳环静看，或写一句照看自己的话后点「写好了」。',
  returning: '轻点红绳环，回看这一段对自己的照顾。',
  done: '心意相连，各自安好。把这一分照看留给自己。',
  moving: '红绳慢慢落稳…', windAction: '沿支架绕一圈', claspAction: '收拢合扣', quietAction: '轻点绳环静看',
  literary: '绕线成环', literaryText: '沿浅色圆点，慢慢绕好红绳。',
  contemporary: '留句心意', contemporaryText: '把照看自己的心意系在红绳上。',
} as const
type Checkpoint = 0 | 1 | 2 | 3
type Motion = { step: 0 | 1; time: number; guided: boolean; from: THREE.Vector3 }
const CENTER = RING_CENTER
const CLASP_HOME = CLASP_HOME_POS
const SOCKET = SOCKET_POS
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Personal red-cord handwork, without a traditional ritual provenance claim. */
export function createHongshengRedString(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, gestures, shared } = ctx, safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  let started = false, disposed = false, inactiveRendered = false, checkpoint: Checkpoint = 0
  let motion: Motion | null = null, dragging = false, nextBead = 1, maxTravel = 0, currentWind = 0
  let writer: GestureHandle | null = null, stopResize = () => {}
  const returning = ctx.returning === true
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const reduced = () => ctx.isReducedMotion?.() ?? false
  const feedback = createSceneFeedback(ctx)
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: COPY.windAction }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const layers = document.createElement('div'); layers.className = 'red-string-context-layers'
  layers.style.cssText = 'position:absolute;top:52px;left:12px;right:12px;display:flex;gap:8px;justify-content:center;pointer-events:none;font-size:11px;line-height:1.45;color:#634c42;'
  for (const [label, detail] of [[COPY.literary, COPY.literaryText], [COPY.contemporary, COPY.contemporaryText]]) {
    const card = document.createElement('div'); card.style.cssText = 'max-width:185px;flex:1;padding:6px 9px;border-radius:12px;background:rgba(255,247,230,.91);border:1px solid rgba(122,77,61,.14);'
    const tag = document.createElement('strong'), text = document.createElement('div')
    setSafeText(tag, label, safe); setSafeText(text, detail, safe); card.append(tag, text); layers.append(card)
  }
  overlay.append(layers)
  const wishSlot = document.createElement('div'); wishSlot.className = 'scene-wish-slot'; overlay.append(wishSlot)
  const { renderer, scene } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'hongsheng-red-string', label: COPY.title }); style.setStyle(CEL_STYLE)
  const lights = addStageLights(scene, ctx.stage, { sky: 0xfff6e8, ground: 0xcdc0b8, key: 0xfff2e0, rim: 0xf3eae4,
    keyPosition: [-3, 5, 3], keyIntensity: 1.20, rimIntensity: .46 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(512, 512)
  Object.assign(lights.key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: .1, far: 12 })
  lights.key.shadow.bias = -.0007; lights.key.shadow.normalBias = .025; lights.key.shadow.radius = 4.8
  const world = new THREE.Group(); world.name = 'red-string-handwork'; scene.add(world)
  const mat = (color: number, roughness = .86) => new THREE.MeshStandardMaterial({ color, roughness })
  const maple = applyCraftSurface(mat(0xdfb990, .82), { kind: 'wood', scale: 1.25, strength: .24 })
  const mapleLight = applyCraftSurface(mat(0xf2dbba, .80), { kind: 'wood', scale: 1.25, strength: .22 })
  const padMat = applyCraftSurface(mat(0xeae0d4, .92), { kind: 'fabric', scale: 2.1, strength: .20 })
  const cream = mat(0xfcf0d6, .84)
  const red = applyCraftSurface(mat(0xe05d5c, .88), { kind: 'cord', scale: 2.1, strength: .24 })
  const redTwist = applyCraftSurface(mat(0xc84e4e, .90), { kind: 'cord', scale: 2.2, strength: .24 })
  const brass = applyCraftSurface(new THREE.MeshStandardMaterial({ color: 0xe8cc86, roughness: .46, metalness: .32, envMapIntensity: .42 }), { kind: 'metal', scale: 1.4, strength: .26 })
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], p: THREE.Vector3 | [number, number, number], parent: THREE.Object3D = world, name = '') => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name
    if (Array.isArray(p)) mesh.position.set(...p); else mesh.position.copy(p)
    mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  function tube(points: THREE.Vector3[], radius: number, material: THREE.Material, parent: THREE.Object3D, name: string, origin = new THREE.Vector3()) {
    const local = points.map(p => p.clone().sub(origin))
    return add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(local), Math.max(16, points.length * 2), radius, 12, false), material, origin, parent, name)
  }

  add(new RoundedBoxGeometry(2.85, .17, 1.32, 5, .08), mapleLight, [0, .085, 0], world, 'red-string-workboard')
  for (const x of [-1.07, 1.07]) add(new RoundedBoxGeometry(.24, .075, .8, 3, .025), maple, [x, .013, 0])
  add(new RoundedBoxGeometry(.76, .025, .67, 4, .07), padMat, [-.96, .185, .08], world, 'red-string-spool-pad')

  // Wooden spool with continuous cross-laid helical crimson cord windings that rotate on payout.
  const spool = new THREE.Group(); spool.name = 'red-string-spool'; spool.position.copy(SPOOL_POS); world.add(spool)
  const flange = new THREE.LatheGeometry([
    [0, -.035], [.262, -.035], [.288, -.03], [.303, -.019], [.307, -.005],
    [.302, .008], [.28, .02], [.237, .029], [.16, .035], [0, .035],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 48)
  for (const y of [.036, .56]) {
    const rim = add(flange, mapleLight, [0, y, 0], spool)
    if (y < .1) rim.rotation.x = Math.PI
  }
  add(new THREE.CylinderGeometry(.12, .12, .49, 32), maple, [0, .29, 0], spool)
  const spoolWinding = new THREE.Group(); spoolWinding.name = 'red-string-spool-winding'; spool.add(spoolWinding)
  add(new THREE.CylinderGeometry(.226, .226, .42, 40), redTwist, [0, .30, 0], spoolWinding)
  const windingLayer0 = add(createHelicalSpoolLayerGeometry(0, 15, 220, 7), red, [0, 0, 0], spoolWinding, 'red-string-spool-helix-0')
  const windingLayer1 = add(createHelicalSpoolLayerGeometry(1, 15, 220, 7), redTwist, [0, 0, 0], spoolWinding, 'red-string-spool-helix-1')
  windingLayer0.userData.toonSurface = windingLayer1.userData.toonSurface = { outline: false, roughness: .90 }
  const spoolHole = add(new THREE.CylinderGeometry(.061, .061, .005, 24), mat(0xbc9e7c), [0, .598, 0], spool)
  spoolHole.userData.toonSurface = { outline: false }

  const holder = new THREE.Group(); holder.name = 'red-string-upright-holder'; holder.position.set(CENTER.x, CENTER.y, -.015); world.add(holder)
  add(new RoundedBoxGeometry(.83, .14, .71, 4, .06), maple, [0, -.91, 0], holder, 'red-string-holder-foot')
  add(new RoundedBoxGeometry(.19, .47, .20, 4, .06), maple, [0, -.66, -.09], holder)
  add(new THREE.TorusGeometry(.63, .125, 16, 72), mapleLight, [0, 0, .11], holder, 'red-string-rounded-upright')
  add(new THREE.TorusGeometry(.64, .055, 14, 72), maple, [0, 0, .255], holder, 'red-string-winding-groove')
  for (const x of [-.25, .25]) add(new THREE.SphereGeometry(.035, 16, 12), brass, [x, -.85, .31], holder)

  // Lazy Rapier soft-body controller for the feed cord (p0) and dangling clasp tail (p1).
  // Constructor never initializes WASM; active non-reduced start() triggers lazy loading.
  const cordSim = createRedStringCordSim(red, redTwist, {
    isActive: active,
    isReducedMotion: reduced,
  })
  const feed = cordSim.feedGroup
  world.add(feed)

  const guides = new THREE.Group(); guides.name = 'red-string-winding-guides'; world.add(guides)
  tube(Array.from({ length: 97 }, (_, i) => arcPoint(i / 96)), .012, cream, guides, 'red-string-guide-track')
  const beads = Array.from({ length: 12 }, (_, i) => add(new THREE.SphereGeometry(.057, 20, 14), cream.clone(), arcPoint((i + 1) / 12), guides, `red-string-guide-${i + 1}`))

  // Seamless continuous 2-strand twisted crimson bracelet built across the 12 arc segments
  // with identical global-frame boundary vertices/normals and smooth per-segment reveal.
  const ring = new THREE.Group(); ring.name = 'red-string-bracelet'; world.add(ring)
  const strands = Array.from({ length: 12 }, (_, i) => {
    const origin = arcPoint((i + .5) / 12)
    const mesh = add(
      createBraidedBraceletStrandGeometry(i, 0, 12, 22, 10, 24),
      red,
      origin,
      ring,
      i === 2 ? 'red-string-quiet-strand' : `red-string-strand-${i + 1}`,
    )
    mesh.userData.toonSurface = { roughness: .88 }
    return mesh
  })
  const twistStrands = Array.from({ length: 12 }, (_, i) => {
    const origin = arcPoint((i + .5) / 12)
    const mesh = add(
      createBraidedBraceletStrandGeometry(i, 1, 12, 22, 10, 24),
      redTwist,
      origin,
      ring,
      `red-string-twist-strand-${i + 1}`,
    )
    mesh.userData.toonSurface = { roughness: .90 }
    return mesh
  })

  // Crimson whipped cord binding wraps flanking the brass clasp union (visible once wound).
  const claspWraps = new THREE.Group(); claspWraps.name = 'red-string-clasp-wraps'; ring.add(claspWraps)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const wrap = add(
        new THREE.TorusGeometry(.040 - k * .0028, .0095, 12, 28),
        k === 1 ? redTwist : red,
        [SOCKET.x + side * (.112 + k * .018), SOCKET.y + .004, .312],
        claspWraps,
        `red-string-socket-wrap-${side > 0 ? 'r' : 'l'}-${k}`,
      )
      wrap.rotation.y = Math.PI / 2
      wrap.userData.toonSurface = { outline: false, roughness: .90 }
    }
  }

  // Compact braided stopper-knot tip for dragging the cord end cleanly around the groove.
  const tip = add(new THREE.SphereGeometry(.062, 24, 16), red, arcPoint(0), world, 'red-string-tip')
  tip.scale.set(1.15, .94, 1)
  for (const [rx, ry] of [[-.58, -.42], [.58, .42], [Math.PI * .5, .18]] as const) {
    const band = add(new THREE.TorusGeometry(.052, .013, 12, 28), redTwist, [0, 0, 0], tip, 'red-string-tip-braid')
    band.rotation.set(rx, ry, 0)
    band.userData.toonSurface = { outline: false, roughness: .90 }
  }

  const claspHead = add(new RoundedBoxGeometry(.17, .125, .09, 4, .035), brass, CLASP_HOME, world, 'red-string-clasp-head')
  // Whipped cord collar seated cleanly at the lower underside entry where the braided tail joins the brass clasp.
  const headWrap = add(new THREE.TorusGeometry(.024, .0095, 12, 28), redTwist, [-.012, -.058, 0], claspHead, 'red-string-clasp-ferrule')
  headWrap.rotation.x = Math.PI / 2
  headWrap.userData.toonSurface = { outline: false, roughness: .90 }

  const claspSocket = add(new RoundedBoxGeometry(.20, .14, .1, 4, .035), brass, SOCKET, world, 'red-string-clasp-socket')
  const tail = cordSim.tailGroup
  world.add(tail)

  const activeCue = (at: number) => () => active() && !motion && checkpoint === at
  addInteractionCue(tip, { kind: 'drag', label: '沿支架绕红绳', enabled: activeCue(0), destination: () => beads[Math.min(nextBead - 1, 11)].getWorldPosition(new THREE.Vector3()), targetLabel: '沿弧线到这里' })
  addInteractionCue(claspHead, { kind: 'drag', label: '拖扣头收拢', enabled: activeCue(1), destination: claspSocket, targetLabel: '绳环合扣点' })
  addInteractionCue(strands[2], { kind: 'tap', label: '轻点红绳环静看', enabled: activeCue(2) })
  function matrices() { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  function winding(t: number) {
    currentWind = THREE.MathUtils.clamp(t, 0, 1)
    strands.forEach((strand, i) => {
      const frac = THREE.MathUtils.clamp(currentWind * 12 - i, 0, 1)
      const shown = frac > .01
      strand.visible = shown
      setBraceletArcReveal(strand.geometry, frac)
      const twin = twistStrands[i]!
      twin.visible = shown
      setBraceletArcReveal(twin.geometry, frac)
    })
    spoolWinding.rotation.y = -currentWind * Math.PI * 3.5
    tip.position.copy(arcPoint(currentWind))
    matrices()
  }
  function pose() {
    winding(checkpoint === 0 ? 0 : 1)
    tip.visible = checkpoint === 0; guides.visible = checkpoint === 0; feed.visible = checkpoint === 0
    claspHead.visible = checkpoint === 1; claspSocket.visible = checkpoint >= 1; tail.visible = checkpoint === 1
    claspWraps.visible = checkpoint >= 1
    claspHead.position.copy(CLASP_HOME)
    cordSim.snap(checkpoint, claspHead.position, currentWind)
    matrices()
  }
  const ending = createQuietEnding(ctx, { ui, isActive: active, duration: 3, motion: 'glow',
    targets: () => [ring], cancelInput: () => pointer.cancel(), complete: () => finish() })
  function sync() {
    delete ui.hintEl.dataset.progress
    ui.renderDots(checkpoint, 3); ui.actionBtn.hidden = checkpoint === 3; ui.actionBtn.disabled = !active() || !!motion || checkpoint === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled))
    wishSlot.hidden = returning || checkpoint !== 2; writer?.setEnabled(active() && checkpoint === 2 && !returning && !motion)
    setSafeText(ui.actionBtn, [COPY.windAction, COPY.claspAction, COPY.quietAction, COPY.quietAction][checkpoint], safe)
    setSafeText(ui.hintEl, motion ? COPY.moving : [COPY.wind, COPY.clasp, returning ? COPY.returning : COPY.quiet, COPY.done][checkpoint], safe)
    ending.sync(checkpoint === 2 && !motion)
  }
  finishCraft(world,
    [red, woven(0xff382f, .57) + `col+=.18*pow(gloss,4.)+.06*keyLight;`],
    [redTwist, woven(0xb4153d, .71)],
    [maple, timber('x', 0xbd632e, .69)],
    [mapleLight, timber('x', 0xf8bd66, .55)],
    [cream, satin(0xf0b168, 0xfff8dc, .18)],
    [brass, burnish(0xac4a18, 0xffad35, 0xffeb8d)],
    [padMat, woven(0x82b6ae, .73, 'P.xz')],
  )

  const ray = createPointerRay(canvas, camera), plane = new THREE.Plane(), dragPoint = new THREE.Vector3(), offset = new THREE.Vector3(), down = new THREE.Vector2()
  const touch = createTouchTarget(canvas, camera, scene)
  const braceletStrands = [...strands, ...twistStrands], windIgnore = [tip, feed, ring], claspIgnore = [claspHead, tail]
  const windPath = createPathSweep(Array.from({ length: 13 }, (_, i) => { const p = arcPoint(i / 12); return [p.x, p.y] as const }), .18)
  const windReady = (x: number, y: number) => {
    if (!insideCanvas(canvas, x, y) || touch.occluded(x, y, beads[11]!, { ignore: windIgnore })) return false
    const contact = interactionB ? projectTouchPoint(canvas, camera, tip) : { x, y }
    if (!contact || (interactionB && touch.occluded(contact.x, contact.y, beads[11]!, { ignore: windIgnore }))) return false
    return windPath.complete(undefined, .32) || (windPath.progress === 1 && touch.hit(contact.x, contact.y, beads[11]!, { ignore: windIgnore }))
  }
  const claspReady = (x: number, y: number) => maxTravel > 0
    && placementHit(canvas, camera, claspHead, x, y, (px, py) => !touch.occluded(px, py, claspSocket, { ignore: claspIgnore }) && touch.hit(px, py, claspSocket, { ignore: claspIgnore }))
  const resetDrag = () => { dragging = false; windPath.reset(); nextBead = 1; maxTravel = 0; beads.forEach(bead => (bead.material as THREE.MeshStandardMaterial).color.setHex(0xfcf0d6)); if (!motion) { pose(); sync() } }
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: active,
    canStart(x, y) {
      matrices()
      return !motion && checkpoint < 3 && touch.hit(
        x,
        y,
        checkpoint === 0 ? [tip] : checkpoint === 1 ? [claspHead] : braceletStrands,
        { ignore: checkpoint === 0 ? feed : checkpoint === 1 ? tail : [] },
      )
    },
    onStart(x, y) {
      dragging = true; windPath.reset(); nextBead = 1; maxTravel = 0; down.set(x, y); feedback.prepare()
      if (checkpoint === 0) {
        plane.set(new THREE.Vector3(0, 0, 1), -CENTER.z)
        if (interactionB) {
          if (!ray.aim(x, y).ray.intersectPlane(plane, dragPoint)) { pointer.cancel(); return }
          offset.copy(tip.position).sub(dragPoint)
        }
      }
      else if (checkpoint === 1) {
        plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), claspHead.position)
        if (ray.aim(x, y).ray.intersectPlane(plane, dragPoint)) offset.copy(claspHead.position).sub(dragPoint)
      }
    },
    onMove(x, y) {
      if (!dragging) return
      maxTravel = Math.max(maxTravel, Math.hypot(x - down.x, y - down.y))
      if (checkpoint === 0) {
        if (!ray.aim(x, y).ray.intersectPlane(plane, dragPoint)) return
        if (interactionB) dragPoint.add(offset)
        windPath.sample([dragPoint.x, dragPoint.y]); nextBead = windPath.next
        winding(windPath.progress)
        cordSim.update(0, { checkpoint, claspPos: claspHead.position, windProgress: currentWind, windingActive: true, claspMoving: false })
        beads.forEach((bead, i) => (bead.material as THREE.MeshStandardMaterial).color.setHex(i < nextBead - 1 ? 0x8ec498 : 0xfcf0d6))
        ui.hintEl.dataset.progress = 'true'
        if (interactionB) tip.position.copy(dragPoint)
        setSafeText(ui.hintEl, windReady(x, y) ? '红绳已绕好，松手即可。' : windPath.progress === 1 ? '红绳已绕好，回到最后一处圆点附近松手。' : sceneTemplate("已绕好 {p0}%，沿浅色圆点继续。", { p0: Math.round(windPath.progress * 100) }), safe)
        tip.position.copy(dragPoint); matrices()
      } else if (checkpoint === 1 && ray.aim(x, y).ray.intersectPlane(plane, dragPoint)) {
        claspHead.position.copy(dragPoint).add(offset)
        claspHead.position.x = THREE.MathUtils.clamp(claspHead.position.x, -1.3, 1.3)
        claspHead.position.y = THREE.MathUtils.clamp(claspHead.position.y, .25, 1.9)
        cordSim.update(0, { checkpoint, claspPos: claspHead.position, windProgress: currentWind, windingActive: false, claspMoving: true })
        matrices()
        if (claspReady(x, y) && pointer.finish()) { dragging = false; begin(true, true) }
      }
    },
    onRelease(x, y) {
      if (dragging && checkpoint === 0 && Number.isFinite(x) && Number.isFinite(y) && ray.aim(x, y).ray.intersectPlane(plane, dragPoint)) {
        if (interactionB) tip.position.copy(dragPoint.add(offset))
        windPath.sample([dragPoint.x, dragPoint.y]); nextBead = windPath.next
      } else if (dragging && checkpoint === 1 && ray.aim(x, y).ray.intersectPlane(plane, dragPoint)) {
        claspHead.position.copy(dragPoint).add(offset)
        claspHead.position.x = THREE.MathUtils.clamp(claspHead.position.x, -1.3, 1.3)
        claspHead.position.y = THREE.MathUtils.clamp(claspHead.position.y, .25, 1.9)
        cordSim.update(0, { checkpoint, claspPos: claspHead.position, windProgress: currentWind, windingActive: false, claspMoving: true })
      }
      maxTravel = Math.max(maxTravel, Math.hypot(x - down.x, y - down.y)); matrices()
      const valid = Number.isFinite(x) && Number.isFinite(y) && dragging && !motion && (checkpoint === 0 ? windReady(x, y)
        : checkpoint === 1 ? claspReady(x, y)
          : checkpoint === 2 && maxTravel < 12 && touch.hit(x, y, braceletStrands) && !touch.occluded(x, y, braceletStrands))
      dragging = false
      if (valid) { if (checkpoint < 2) begin(true); else finish() } else resetDrag()
    },
    onCancel: resetDrag,
  })
  function settled() {
    if (!active() || !motion) return
    checkpoint = (motion.step + 1) as Checkpoint; motion = null; nextBead = 1; pose(); sync()
    ctx.onProgress?.(checkpoint); feedback.impact({ freqs: [330, 495], duration: .22, gain: .017, type: 'triangle' })
  }
  function begin(guided = false, placed = false) {
    if (!active() || (pointer.isBusy() && !placed) || motion || checkpoint >= 2) return
    motion = { step: checkpoint as 0 | 1, time: 0, guided, from: (checkpoint === 0 ? tip : claspHead).position.clone() }
    dragging = false; sync(); if (reduced()) settled()
  }
  function finish(text = '') {
    if (!active() || pointer.isBusy() || motion || checkpoint !== 2) return
    if (!text.trim() && !ending.completing) return
    const line = text.trim()
    // Set terminal state before host callbacks so reentrant submissions cannot save twice.
    checkpoint = 3; pose(); sync()
    if (line && !returning) ctx.saveWish?.(line)
    if (disposed) return; ctx.onProgress?.(3); if (!active()) return; feedback.impact({ freqs: [330, 495], duration: .3, gain: .017 })
    if (!active()) return; overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }
  const action = () => { if (!active() || pointer.isBusy() || motion || checkpoint === 3) return; feedback.prepare(); if (checkpoint < 2) begin(); else finish() }
  const blur = () => { pointer.cancel(); sync() }
  const focus = () => { if (!disposed) sync() }
  const resize = () => {
    const aspect = sizeStage(canvas, renderer, style, camera)
    // The library names the scene above its canvas; use that freed top strip for both context layers.
    layers.style.top = overlay.closest('.library-scene-stage') ? '10px' : '52px'
    camera.position.set(0, 2.55, 5.0 + portraitBoost(aspect, 4.8)); camera.lookAt(0, 1.0, 0); matrices()
  }
  pose(); sync()
  return {
    start() {
      if (started || disposed) return
      started = true
      const initial = ctx.initialProgress ?? 0
      checkpoint = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
      pose(); resize(); stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      cordSim.start(checkpoint, claspHead.position)
      if (!returning) {
        writer = gestures.createWishWrite({ maxLen: 40, saves: ctx.saveWish !== undefined,
          onSubmit: text => { if (!active() || pointer.isBusy() || motion || checkpoint !== 2 || !text.trim()) return; feedback.prepare(); finish(text) } })
        writer.mount(wishSlot, {})
      }
      ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) {
        pointer.cancel(); writer?.setEnabled(false); ui.actionBtn.disabled = true; ui.actionBtn.setAttribute('aria-disabled', 'true')
        if (!inactiveRendered) { style.render(); inactiveRendered = true }
        return
      }
      if (inactiveRendered) { inactiveRendered = false; sync() }
      writer?.setEnabled(checkpoint === 2 && !returning && !motion); writer?.update(dt)
      const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0
      if (motion) {
        motion.time = reduced() ? 1 : Math.min(1, motion.time + delta / (motion.step === 0 && !motion.guided ? 1.2 : .65))
        const t = smooth(motion.time)
        if (motion.step === 0) {
          if (motion.guided) tip.position.lerpVectors(motion.from, arcPoint(1), t)
          else winding(t)
        } else {
          claspHead.position.lerpVectors(motion.from, SOCKET, t)
        }
        matrices(); if (motion.time === 1) settled()
      }
      if (!disposed && active()) {
        cordSim.update(delta, {
          checkpoint,
          claspPos: claspHead.position,
          windProgress: currentWind,
          windingActive: (checkpoint === 0 && (dragging || motion?.step === 0)),
          claspMoving: (checkpoint === 1 && (dragging || motion?.step === 1)),
        })
      }
      ending.update(dt)
      if (disposed || !active()) return
      matrices()
      style.render()
    },
    dispose() {
      if (disposed) return
      ending.dispose()
      cordSim.dispose()
      disposed = true; pointer.dispose(); stopResize(); writer?.dispose(); feedback.dispose()
      ui.actionBtn.removeEventListener('click', action); window.removeEventListener('blur', blur); window.removeEventListener('focus', focus)
      style.dispose(); disposeTree(scene); Object.values(lights).forEach(l => l.dispose()); renderer.dispose(); renderer.forceContextLoss()
      scene.clear(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage')
    },
  }
}

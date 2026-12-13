import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, burnish, satin, timber, woven } from '../craft-material-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createQuietEnding } from '../quiet-ending'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { GestureHandle } from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createTouchTarget, projectTouchPoint } from '../touch-target'
import { createDropFeedback } from '../drop-feedback'
import { placementHit } from '../placement-hit'
import { createPosePlacement } from '../pose-placement'
import { addCraftTable } from '../cozy-furniture'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay,
  createWarmStage, disposeTree, observeCanvasResize, portraitBoost, setSafeText, sizeStage } from '../procedural-kit'

const COPY = {
  title: '彩心相赠', decorateAction: '给红心添上糖霜', hangAction: '把彩心挂上木钉', quietAction: '轻点彩心细看',
  decorate: '握住桌前裱花袋，把袋口送到红心，为准备赠人的彩心添上糖霜花纹。',
  hang: '轻托红心，把它送到右侧展架的木钉，让布带挂环稳稳挂好。',
  quiet: '想着在意的人，轻点彩心细看，留一刻祝愿。',
  returning: '轻点彩心，回看为在意之人准备的礼物。', decorating: '糖霜花纹慢慢显现在红心表面…', hanging: '彩心缓缓移向展架，布带挂环落在木钉上…',
  done: '彩心已挂好，留一份准备赠人的爱意与祝愿。',
} as const
type Checkpoint = 0 | 1 | 2 | 3
const HUNG = new THREE.Vector3(.80, .96, .015), CONE_HOME = new THREE.Vector3(-.93, .937, .58)
const HEART_ANCHOR: [number, number, number] = [.20, -.10, .158]
const ease = (t: number) => t * t * (3 - 2 * t)

/** Original licitar-inspired gift craft; no borrowed workshop motif or enacted religious rite. */
export function createCroatianLicitarHeart(ctx: SceneContext): SceneInstance {
  const variantB = isInteractionB()
  const { canvas, overlay, shared, gestures } = ctx, safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  let started = false, disposed = false, at: Checkpoint = 0, inactiveRendered = false
  let dragging = false, travel = 0, stopResize = () => {}, writer: GestureHandle | null = null
  const returning = ctx.returning === true
  let motion: { step: 0 | 1; time: number; from: THREE.Vector3 } | null = null
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const reduced = () => ctx.isReducedMotion?.() ?? false
  const feedback = createSceneFeedback(ctx)
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: COPY.decorateAction }, safe)
  ui.actionBtn.style.minWidth = '44px'; ui.actionBtn.style.minHeight = '44px'
  const wishSlot = document.createElement('div'); wishSlot.className = 'scene-wish-slot'; overlay.append(wishSlot)
  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'croatian-licitar-heart', label: COPY.title }); style.setStyle(CEL_STYLE)
  const lights = addStageLights(scene, ctx.stage, { sky: 0xfff5e4, ground: 0xc8c0b4, key: 0xfff4e4, rim: 0xdff2f7,
    keyPosition: [-3, 5, 4], keyIntensity: 1.25, rimIntensity: .44 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(512, 512)
  Object.assign(lights.key.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -1, near: .1, far: 12 })
  lights.key.shadow.bias = -.0007; lights.key.shadow.normalBias = .02; lights.key.shadow.radius = 4.8
  const world = new THREE.Group(); world.name = 'licitar-courtyard-workbench'; scene.add(world)
  const material = (color: number, roughness = .82) => new THREE.MeshStandardMaterial({ color, roughness })
  const red = material(0xe85866, .62), cream = material(0xfff4db), green = material(0x88b89b), blue = material(0x9ac0ce)
  const oak = material(0xdfc092), oakVertical = material(0xdfc092), walnut = material(0xb3906e), linen = material(0xdce8e1), paleMirror = material(0xdcf0f6, .42)
  const ribbonMaterial = applyCraftSurface(cream.clone(), { kind: 'fabric', strength: .18 })
  const pegCapWood = applyCraftSurface(cream.clone(), { kind: 'wood', axis: 'y', scale: .9, strength: .24 })
  ;[oak, walnut].forEach(mat => applyCraftSurface(mat, { kind: 'wood', strength: .28 }))
  applyCraftSurface(oakVertical, { kind: 'wood', axis: 'y', strength: .28 })
  applyCraftSurface(linen, { kind: 'fabric', strength: .20 })
  const add = (name: string, geometry: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], parent: THREE.Object3D = world) => {
    const mesh = new THREE.Mesh(geometry, mat); mesh.name = name; mesh.position.set(...p); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  const box = (name: string, size: [number, number, number], p: [number, number, number], mat: THREE.Material = oak, parent: THREE.Object3D = world) =>
    add(name, new RoundedBoxGeometry(...size, 3, Math.min(.025, ...size.map(v => v / 3))), mat, p, parent)
  const tube = (name: string, points: THREE.Vector3[], radius: number, mat: THREE.Material, parent: THREE.Object3D, closed = false, outline = false) => {
    const mesh = add(name, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), Math.max(24, points.length * 2), radius, 12, closed), mat, [0, 0, 0], parent)
    if (!outline) mesh.userData.toonSurface = { outline: false }
    return mesh
  }
  addCraftTable(world, { name: 'licitar-table', topName: 'licitar-table-top', width: 3.24, depth: 1.66, surfaceY: .76, thickness: .12, center: [0,.04], support: 'joined', finish: 'birch' })
  const ground = add('licitar-contact-shadow', new THREE.PlaneGeometry(3.8, 2.1), new THREE.ShadowMaterial({ opacity: .10 }), [0, getEnvironmentSurfaceY('croatian-licitar-heart') + .001, .1]); ground.rotation.x = -Math.PI / 2; ground.castShadow = false
  box('licitar-heart-rest', [1.26, .05, .42], [-.66, .785, .01], linen)
  box('licitar-heart-back-rest', [.32, .38, .065], [-.66, .98, -.19], walnut)
  box('licitar-cone-rest', [.91, .035, .37], [-.94, .7775, .58], linen)
  add('licitar-icing-bowl', new THREE.LatheGeometry([[0, 0], [.155, 0], [.165, .008], [.19, .095], [.188, .122], [.176, .13], [.162, .128], [.152, .118], [.13, .052], [0, .05]].map(p => new THREE.Vector2(...p as [number, number])), 56), blue, [-1.17, .76, -.49])
  add('licitar-icing-in-bowl', new THREE.CylinderGeometry(.144, .13, .025, 40), cream, [-1.17, .835, -.49])

  const stand = new THREE.Group(); stand.name = 'licitar-display-stand'; world.add(stand)
  box('licitar-stand-base', [.85, .10, .62], [.8, .81, -.15], walnut, stand)
  box('licitar-stand-upright', [.105, 1.68, .11], [.8, 1.70, -.22], oakVertical, stand)
  box('licitar-stand-crossbar', [.37, .10, .105], [.8, 2.47, -.22], oak, stand)
  // The inside ceiling of the .022-radius ribbon contacts this .036-radius shaft.
  const pegY = HUNG.y + 1.45 - .022 - .036
  const shaft = add('licitar-stand-peg-shaft', new THREE.CylinderGeometry(.036, .036, .37, 32), oak, [.8, pegY, -.065], stand); shaft.rotation.x = Math.PI / 2
  const pegCapGeo = new THREE.LatheGeometry([[0, -.0225], [.067, -.0225], [.074, -.0155], [.074, .0155], [.067, .0225], [0, .0225]].map(p => new THREE.Vector2(...p as [number, number])), 56)
  const peg = add('licitar-stand-peg-cap', pegCapGeo, pegCapWood, [.8, pegY, .1425], stand); peg.rotation.x = Math.PI / 2

  const heart = new THREE.Group(); heart.name = 'licitar-heart'; world.add(heart)
  const shape = new THREE.Shape()
  shape.moveTo(0, -.55)
  shape.bezierCurveTo(-.068, -.428, -.59, -.093, -.59, .19)
  shape.bezierCurveTo(-.59, .616, -.202, .669, 0, .37)
  shape.bezierCurveTo(.202, .669, .59, .616, .59, .19)
  shape.bezierCurveTo(.59, -.093, .068, -.428, 0, -.55)
  const heartGeometry = new THREE.ExtrudeGeometry(shape, { depth: .20, bevelEnabled: true, bevelThickness: .06, bevelSize: .045, bevelSegments: 5, curveSegments: 32 })
  heartGeometry.translate(0, 0, -.10); heartGeometry.computeBoundingBox()
  const body = add('licitar-heart-body', heartGeometry, red, [0, .55, 0], heart)
  // Mesh bounds, rather than an approximate outline, determine real table contact.
  const home = new THREE.Vector3(-.66, .81 - (heartGeometry.boundingBox!.min.y + .55), .015)
  const motif = new THREE.Group(); motif.name = 'licitar-original-icing'; heart.add(motif)
  const border = shape.getSpacedPoints(100).slice(0, -1).map(p => new THREE.Vector3(p.x * .82, .55 + p.y * .82, .168))
  tube('licitar-piped-cream-border', border, .018, cream, motif, true)
  const beadGeometry = new THREE.SphereGeometry(1, 12, 8)
  for (let i = 0; i < border.length; i += 4) {
    const p = border[i], bead = add('licitar-icing-border-bead', beadGeometry, cream, [p.x * .95, .55 + (p.y - .55) * .95, .166], motif)
    bead.scale.set(.016, .016, .015); bead.userData.toonSurface = { outline: false }
  }
  // Three invented flowers and two sprigs use ordinary piping shapes, not a copied artisan motif.
  for (const [x, y, radius] of [[-.26, .82, .07], [.26, .82, .07], [0, .27, .06]]) {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2
      const petal = add('licitar-floral-icing-petal', beadGeometry, cream, [x + Math.sin(a) * radius * .62, y + Math.cos(a) * radius * .62, .166], motif)
      petal.scale.set(.026, radius * .72, .018); petal.rotation.z = -a; petal.userData.toonSurface = { outline: false }
    }
    const center = add('licitar-flower-blue-center', beadGeometry, blue, [x, y, .168], motif); center.scale.set(.028, .028, .022); center.userData.toonSurface = { outline: false }
  }
  for (const side of [-1, 1]) {
    tube('licitar-icing-sprig-stem', [[side * .22, .54, .166], [side * .32, .60, .166], [side * .32, .68, .166]].map(p => new THREE.Vector3(...p as [number, number, number])), .010, green, motif)
    for (const [x, y, angle] of [[.27, .58, -.65], [.34, .62, .45]]) {
      const leaf = add('licitar-icing-sprig-leaf', beadGeometry, green, [side * x, y, .166], motif); leaf.scale.set(.020, .041, .016); leaf.rotation.z = side * angle; leaf.userData.toonSurface = { outline: false }
    }
  }
  const inset = add('licitar-small-mirror-inset', new THREE.CylinderGeometry(.092, .092, .012, 48), paleMirror, [0, .66, .163], motif); inset.rotation.x = Math.PI / 2; inset.scale.z = .84; inset.userData.toonSurface = { outline: false }
  const frame = add('licitar-mirror-icing-frame', new THREE.TorusGeometry(.098, .011, 12, 56), cream, [0, .66, .165], motif); frame.scale.y = .84; frame.userData.toonSurface = { outline: false }

  const ribbonPoints = Array.from({ length: 80 }, (_, i) => { const a = i / 80 * Math.PI * 2; return new THREE.Vector3(.115 * Math.cos(a), 1.23 + .22 * Math.sin(a), .015) })
  tube('licitar-ribbon-loop', ribbonPoints, .022, ribbonMaterial, heart, true, true)
  for (const side of [-1, 1]) tube('licitar-ribbon-tie', [[side * .14, .86, -.085], [side * .12, 1.025, .015], [side * .112, 1.20, .015]].map(p => new THREE.Vector3(...p as [number, number, number])), .022, ribbonMaterial, heart, false, true)

  const cone = new THREE.Group(); cone.name = 'licitar-icing-cone'; world.add(cone)
  const grip = add('licitar-icing-grip', new THREE.CylinderGeometry(.057, .142, .43, 32, 5), cream, [0, 0, 0], cone); grip.rotation.z = -Math.PI / 2
  const nozzle = add('licitar-icing-nozzle', new THREE.CylinderGeometry(.009, .055, .15, 24), paleMirror, [.29, 0, 0], cone); nozzle.rotation.z = -Math.PI / 2
  const knot = add('licitar-icing-bag-twist', new THREE.SphereGeometry(.08, 20, 14), cream, [-.24, 0, 0], cone); knot.scale.set(.65, 1, .8)
  const band = add('licitar-icing-bag-band', new THREE.TorusGeometry(.079, .012, 12, 36), red, [-.24, 0, 0], cone); band.rotation.y = Math.PI / 2

  const matrices = () => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) }
  const restore = () => { heart.position.copy(at >= 2 ? HUNG : home); cone.position.copy(CONE_HOME); motif.visible = at >= 1; matrices() }
  const carry=createPosePlacement(canvas,camera,{pose(_step,n){heart.position.lerpVectors(home,HUNG,n);matrices()},roots:[heart],targets:[body],anchors:[HEART_ANCHOR]},scene)
  const enabled = (step: number) => () => active() && !motion && at === step
  const heartPoint = () => body.localToWorld(new THREE.Vector3(...HEART_ANCHOR))
  addInteractionCue(grip, { kind: 'drag', label: '握住裱花袋', priority: 3, enabled: enabled(0), destination: heartPoint, targetLabel: '红心表面' })
  addInteractionCue(body, { kind: 'drag', label: '轻托彩心', priority: 3, anchor: HEART_ANCHOR, enabled: enabled(1), destination: () => carry.destination(0), targetLabel: '展架木钉' })
  addInteractionCue(body, { kind: 'tap', label: '轻点彩心细看', priority: 3, anchor: HEART_ANCHOR, enabled: enabled(2) })
  finishCraft(world,
    [red, satin(0xa61436, 0xff4549, .12, .62) + `
      float crown=smoothstep(-.5,.57,P.y);
      col*=mix(vec3(.8,.39,.65),vec3(1.06,1.21,1.),crown);
      col+=vec3(.1,.14,.088)*smoothstep(.16,.56,P.y);
      col+=.27*oval(P.xy-vec2(-.327,.436),vec2(.102,.049),.77);
      col+=.18*oval(P.xy-vec2(.275,.451),vec2(.08,.034),.83);
      col+=.032*(wash(P.xy*88.)-.5);
    `],
    [cream, satin(0xe8b791, 0xfffce8, .17, .48)],
    [paleMirror, burnish(0x63899c, 0x8bced5, 0xfffef7) + `col+=.21*ribbon(P.x-P.z*.53,.016);`],
    [oakVertical, timber('y', 0xb66a32, .67)],
    [walnut, timber('x', 0x974729)],
    [linen, woven(0x84c5b6, .58, 'P.xz')],
  )

  const ray = createPointerRay(canvas, camera), down = new THREE.Vector2(), plane = new THREE.Plane(), point = new THREE.Vector3(), offset = new THREE.Vector3()
  const moving = () => at === 0 ? cone : heart
  const touch = createTouchTarget(canvas, camera, scene), dropFeedback = createDropFeedback(ui.hintEl, safe)
  const visibleHit = (x: number, y: number, targets: THREE.Object3D | THREE.Object3D[], held?: THREE.Object3D) => touch.hit(x, y, targets, { ignore: held })
  let snapRadius = 0
  const icingGap = () => {
    const source = projectTouchPoint(canvas, camera, grip)
    const goal = projectTouchPoint(canvas, camera, body, HEART_ANCHOR)
    return source && goal ? Math.hypot(source.x - goal.x, source.y - goal.y) : Infinity
  }
  const placementReady = (x: number, y: number) => at === 1 ? carry.move(x,y) : at === 0
    && (!variantB || at !== 0 || (Math.hypot(x - down.x, y - down.y) >= 8 && icingGap() <= snapRadius))
    && !touch.occluded(x, y, at === 0 ? body : peg, { ignore: moving() })
    && placementHit(canvas, camera, at === 0 ? grip : body, x, y, (px, py) => visibleHit(px, py, at === 0 ? body : peg, moving()), at === 0 ? [0, 0, 0] : HEART_ANCHOR)
  const reset = () => { carry.cancel(); dropFeedback.clear(); dragging = false; travel = 0; if (!motion) restore() }
  const pointer = createObjectPointer(ui.hitLayer, {
    isActive: active,
    canStart(x, y) { if (motion || at === 3) return false; matrices(); return visibleHit(x, y, at === 0 ? grip : heart) },
    onStart(x, y) {
      if (variantB && at === 0) snapRadius = Math.min(22, .42 * icingGap())
      dropFeedback.clear(); feedback.prepare(); down.set(x, y); travel = 0; dragging = at < 2; if(at===1)carry.begin(0,x,y); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), moving().position); if (ray.aim(x, y).ray.intersectPlane(plane, point)) offset.copy(moving().position).sub(point) },
    onMove(x, y) {
      travel = Math.max(travel, Math.hypot(x - down.x, y - down.y))
      if (!dragging || !ray.aim(x, y).ray.intersectPlane(plane, point)) return
      if(at===1)carry.move(x,y); else moving().position.copy(point).add(offset); if(at===0){moving().position.x = THREE.MathUtils.clamp(moving().position.x, -1.5, 1.5); moving().position.y = THREE.MathUtils.clamp(moving().position.y, .80, 2.3)}; matrices()
      dropFeedback.setReady(placementReady(x, y))
      if (at < 2 && placementReady(x,y) && pointer.finish()) { dragging = false; dropFeedback.clear(); begin(true) }
    },
    onRelease(x, y) {
      travel = Math.max(travel, Math.hypot(x - down.x, y - down.y))
      if (dragging && at === 0 && ray.aim(x, y).ray.intersectPlane(plane, point)) {
        moving().position.copy(point).add(offset); moving().position.x = THREE.MathUtils.clamp(moving().position.x, -1.5, 1.5); moving().position.y = THREE.MathUtils.clamp(moving().position.y, .80, 2.3)
      }
      matrices()
      const valid = at < 2 ? dragging && placementReady(x, y)
        : at === 2 && travel < 12 && Math.hypot(x - down.x, y - down.y) < 12 && visibleHit(x, y, heart)
      dropFeedback.clear(); dragging = false
      if (valid) { if (at < 2) begin(); else finish() } else reset()
    }, onCancel: reset,
  })
  const ending = createQuietEnding(ctx, { ui, isActive: active, duration: 3, motion: 'glow',
    targets: () => [heart], cancelInput: () => pointer.cancel(), complete: () => finish() })
  const sync = () => {
    dropFeedback.clear()
    ui.renderDots(at, 3); ui.actionBtn.hidden = at === 3; ui.actionBtn.disabled = !active() || !!motion || at === 3
    ui.actionBtn.setAttribute('aria-disabled', String(ui.actionBtn.disabled)); ui.hitLayer.style.pointerEvents = !motion && at < 3 ? 'auto' : 'none'
    wishSlot.hidden = returning || at !== 2; writer?.setEnabled(active() && !returning && at === 2 && !motion)
    setSafeText(ui.actionBtn, at === 0 ? COPY.decorateAction : at === 1 ? COPY.hangAction : COPY.quietAction, safe)
    setSafeText(ui.hintEl, motion ? motion.step === 0 ? COPY.decorating : COPY.hanging : at === 0 ? COPY.decorate : at === 1 ? COPY.hang : at === 2 ? returning ? COPY.returning : COPY.quiet : COPY.done, safe)
    ending.sync(at === 2 && !motion)
  }
  function settle() { if (!active() || !motion) return; at = (motion.step + 1) as Checkpoint; motion = null; restore(); sync(); ctx.onProgress?.(at); feedback.impact({ freqs: [392, 523.25], duration: .19, gain: .012, type: 'triangle' }) }
  function begin(placed = false) { if (!active() || (pointer.isBusy() && !placed) || motion || at >= 2) return; motion = { step: at as 0 | 1, time: 0, from: moving().position.clone() }; sync(); if (reduced()) settle() }
  function finish(text = '') {
    if (!active() || pointer.isBusy() || motion || at !== 2) return
    if (!text.trim() && !ending.completing) return
    at = 3; restore(); writer?.dispose(); writer = null; wishSlot.replaceChildren(); sync()
    if (text.trim() && !returning) ctx.saveWish?.(text.trim())
    if (disposed) return; ctx.onProgress?.(3); if (!active()) return; feedback.impact({ freqs: [392, 587.33], duration: .24, gain: .012 }); if (!active()) return; overlay.dispatchEvent(new CustomEvent('scene:complete', { bubbles: true }))
  }
  const action = () => { if (!active() || pointer.isBusy() || motion || at === 3) return; feedback.prepare(); if (at < 2) begin(); else finish() }
  const blur = () => { pointer.cancel(); sync() }, focus = () => { if (!disposed) sync() }
  const resize = () => { const aspect = sizeStage(canvas, renderer, style, camera); camera.position.set(0, 3.20, 5.75 + portraitBoost(aspect, 7)); camera.lookAt(0, 1.30, 0); matrices() }
  restore(); sync()
  return {
    start() {
      if (started || disposed) return
      started = true; const initial = ctx.initialProgress ?? 0; at = (Number.isFinite(initial) ? THREE.MathUtils.clamp(Math.floor(initial), 0, 3) : 0) as Checkpoint
      restore(); resize(); stopResize = observeCanvasResize(canvas, () => { if (!disposed) resize() })
      if (!returning && at < 3) { writer = gestures.createWishWrite({ maxLen: 40, saves: ctx.saveWish !== undefined,
        onSubmit: text => { if (!active() || pointer.isBusy() || motion || at !== 2 || !text.trim()) return; feedback.prepare(); finish(text) } }); writer.mount(wishSlot, {}) }
      ui.actionBtn.addEventListener('click', action); window.addEventListener('blur', blur); window.addEventListener('focus', focus); sync()
    },
    update(dt) {
      if (!started || disposed) return
      if (!active()) { pointer.cancel(); writer?.setEnabled(false); ui.actionBtn.disabled = true; ui.actionBtn.setAttribute('aria-disabled', 'true'); if (!inactiveRendered) { style.render(); inactiveRendered = true }; return }
      if (inactiveRendered) { inactiveRendered = false; sync() }
      writer?.setEnabled(at === 2 && !returning && !motion); writer?.update(dt)
      if (motion) {
        const delta = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .05) : 0; motion.time = reduced() ? 1 : Math.min(1, motion.time + delta / .8); const t = ease(motion.time)
        if (motion.step === 0) {
          const target = heartPoint().add(new THREE.Vector3(-.365, 0, .02))
          if (t < .66) { cone.position.lerpVectors(motion.from, target, Math.min(1, t / .3)); cone.position.y += Math.sin(t / .66 * Math.PI * 2) * .025 }
          else cone.position.lerpVectors(target, CONE_HOME, (t - .66) / .34)
          motif.visible = t > .35
        } else { heart.position.lerpVectors(motion.from, HUNG, t); if (!reduced()) heart.position.y += .14 * Math.sin(Math.PI * t) }
        if (motion.time === 1) settle()
      }
      ending.update(dt)
      if (disposed || !active()) return
      matrices(); style.render()
    },
    dispose() { if (disposed) return; ending.dispose(); disposed = true; pointer.dispose(); dropFeedback.dispose(); stopResize(); writer?.dispose(); writer = null; feedback.dispose(); ui.actionBtn.removeEventListener('click', action); window.removeEventListener('blur', blur); window.removeEventListener('focus', focus); style.dispose(); disposeTree(world); Object.values(lights).forEach(light => light.dispose()); scene.clear(); renderer.dispose(); renderer.forceContextLoss(); overlay.replaceChildren(); overlay.classList.remove('scene-overlay', 'scene-overlay--stage') },
  }
}

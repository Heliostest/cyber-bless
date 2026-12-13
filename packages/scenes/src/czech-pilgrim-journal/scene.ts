import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, burnish, paper, timber, woven } from '../craft-material-finishes'
import { createQuietEnding } from '../quiet-ending'
import { createVesselLiquid } from '@wbr/scene-runtime/vessel-liquid'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { createTouchTarget, insideCanvas, projectTouchPoint } from '../touch-target'
import { addCraftTable } from '../cozy-furniture'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay, createWarmStage, disposeTree, observeCanvasResize, portraitBoost, setSafeText, sizeStage } from '../procedural-kit'
import { createJournalPaperMaterials, createLeftPageGeometry, createPageSealGeometry, createRightPageGeometry } from './pages'

const COPY = {
  title: '旅途一页',
  open: '握住封面书角，向左拖动，翻开山路手记。',
  ribbon: '把布书签拖入页边的黄铜夹口，为走过的一段路留一处标记。',
  rest: '轻点页上的叶形记号，静看山路与书签。',
  opening: '封面缓缓翻开，纸上的山路露出来…',
  placing: '布书签在这一页停下…',
  done: '停留片刻，再带着从容继续走。',
} as const
type Checkpoint = 0 | 1 | 2 | 3
const RIBBON_HOME = new THREE.Vector3(-.85, .838, .80)
const RIBBON_REST = new THREE.Vector3(.86, 1.001, -.25)
const smooth = (t: number) => t * t * (3 - 2 * t)

/** A contemporary traveller's book, not a historic liturgical object or prayer script. */
export function createCzechPilgrimJournal(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared } = ctx, safe = shared.assertSafeCopy
  Object.values(COPY).forEach(safe)
  let started = false, disposed = false, checkpoint: Checkpoint = 0, inactiveRendered = false
  let transition: { step: 0 | 1; time: number; angle: number; from: THREE.Vector3; ribbonAngle: number } | null = null
  let stopResize = () => {}, dragging = false, maxTravel = 0, elapsed = 0
  const active = () => started && !disposed && (ctx.isActive?.() ?? true)
  const feedback = createSceneFeedback(ctx)
  const ui = createStepOverlay(overlay, { title: COPY.title, stepsAria: '步骤', action: '向左翻开手记' }, safe)
  const { scene, renderer } = createWarmStage(canvas)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 40)
  const style = createDebugRenderStyle(renderer, scene, camera, { id: ctx.sceneId ?? 'czech-pilgrim-journal', label: COPY.title }); style.setStyle(CEL_STYLE)
  const lights = addStageLights(scene, ctx.stage, { sky: 0xfff8eb, ground: 0xd0d4c2, key: 0xfff2dc, rim: 0xe2f0eb, keyPosition: [-3, 5, 3], keyIntensity: 1.25, rimIntensity: .45 })
  lights.key.castShadow = true; lights.key.shadow.mapSize.set(512, 512)
  Object.assign(lights.key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: .1, far: 12 })
  lights.key.shadow.bias = -.0007; lights.key.shadow.normalBias = .02; lights.key.shadow.radius = 4.8
  const world = new THREE.Group(); world.name = 'journal-reading-table'; scene.add(world)
  const material = (color: number, roughness = .86) => new THREE.MeshStandardMaterial({ color, roughness })
  const oak = material(0xdfc096), leather = material(0x8eb0a4), leatherEdge = material(0x75998f)
  const brass = new THREE.MeshStandardMaterial({ color: 0xedd088, metalness: .30, roughness: .48, envMapIntensity: .42 })
  const ribbonMat = material(0xe4988a), ribbonStitch = material(0xfbf0da)
  const pencilWood = material(0xe0b78d)
  const paperMats = createJournalPaperMaterials()
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], name = '', parent: THREE.Object3D = world) => {
    const mesh = new THREE.Mesh(geo, mat); mesh.position.set(...p); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  const box = (w: number, h: number, d: number, mat: THREE.Material, p: [number, number, number], name = '', parent: THREE.Object3D = world) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(.035, h / 3)), mat, p, name, parent)
  const tube = (points: number[][], radius: number, mat: THREE.Material, parent: THREE.Object3D = world) => {
    const mesh = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p as [number,number,number]))), 44, radius, 10, false), mat, [0, 0, 0], '', parent)
    mesh.userData.toonSurface = { outline: false }; return mesh
  }
  addCraftTable(world, { name: 'journal-table', topName: 'journal-table-top', width: 3.15, depth: 1.9, surfaceY: .775, thickness: .13, center: [0,0], support: 'joined', finish: 'honey' })
  const shadow = add(new THREE.PlaneGeometry(3.8, 2.6), new THREE.ShadowMaterial({ opacity: .10 }), [0,.005,0]); shadow.rotation.x=-Math.PI/2;shadow.castShadow=false
  box(2.90, .026, 1.62, leatherEdge, [0,.792,0], 'journal-reading-mat')
  // Stacked page edges, an actual hinge and a cloth-bound cover are independently modelled.
  box(1.13,.07,1.31,leather,[.565,.844,0],'journal-back-cover')
  for (let i=0;i<5;i++) box(1.07,.022,1.25,i%2?paperMats.stackLightMat:paperMats.stackWarmMat,[.553,.89+i*.019,0],`journal-page-edge-${i}`)
  // Opened spread pages carry paper optics, gentle bound-leaf curvature, and hand-painted ink & wash art.
  add(createRightPageGeometry(), paperMats.rightPageMat, [0, 0, 0], 'journal-right-page')
  const hinge=new THREE.Group();hinge.name='journal-hinge';hinge.position.set(0,.995,0);world.add(hinge)
  box(1.15,.055,1.34,leather,[.575,.028,0],'journal-front-cover',hinge)
  const insideCover = add(createLeftPageGeometry(), paperMats.leftPageMat, [0, 0, 0], 'journal-inside-cover', hinge)
  for(const z of [-.49,.49])box(.9,.006,.018,brass,[.575,.059,z],'',hinge)
  for(const x of [.14,1.01])box(.018,.006,.98,brass,[x,.059,0],'',hinge)
  const cornerShape = new THREE.Shape()
  cornerShape.moveTo(.101, -.112)
  cornerShape.lineTo(.101, .079)
  cornerShape.quadraticCurveTo(.101, .097, .083, .097)
  cornerShape.lineTo(-.124, .097)
  cornerShape.bezierCurveTo(-.128, .032, .028, -.119, .101, -.112)
  const cornerGeo = new THREE.ExtrudeGeometry(cornerShape, { depth: .008, bevelSize: .004, bevelThickness: .004, bevelSegments: 2 })
  cornerGeo.translate(0, 0, -.004); cornerGeo.rotateX(Math.PI / 2)
  const corner = add(cornerGeo, brass, [.987,.075,.50], 'journal-cover-corner', hinge)
  // Simple original hills on the cover; no saint or replicated sacred art.
  tube([[.26,.063,.165],[.39,.063,-.038],[.455,.063,-.096],[.57,.063,.018],[.723,.063,-.19],[.80,.063,-.052],[.91,.063,.17]],.012,brass,hinge)
  const binding = [[0, -.68], [.052, -.68], [.063, -.672], [.068, -.65], [.066, -.60],
    [.065, 0], [.066, .60], [.068, .65], [.063, .672], [.052, .68], [0, .68]]
  const spineGeo = new THREE.LatheGeometry(binding.map(([r, y]) => new THREE.Vector2(r, y)), 32)
  spineGeo.scale(1.18, 1, .95)
  const spine = add(spineGeo, leatherEdge, [0, .925, 0], 'journal-spine')
  spine.rotation.x = Math.PI / 2
  const coverRest=box(.23,.035,.23,brass,[-1.07,.922,.50],'journal-cover-rest')
  box(.23,.1,.23,oak,[-1.07,.855,.50])
  box(.23,.135,.23,oak,[-1.07,.872,-.50])
  const slot=box(.19,.022,.24,brass,[.86,1.014,-.45],'journal-ribbon-slot')
  box(.13,.024,.028,leatherEdge,[.86,1.03,-.54])
  const ribbon=new THREE.Group();ribbon.name='journal-ribbon';world.add(ribbon)
  box(.135,.014,.53,ribbonMat,[0,0,0],'journal-ribbon-cloth',ribbon)
  const grip=box(.165,.026,.13,brass,[0,.019,-.20],'journal-ribbon-grip',ribbon)
  for(const x of [-.045,.045])box(.006,.003,.44,ribbonStitch,[x,.010,-.01],'',ribbon)
  const sealSpec = createPageSealGeometry()
  const seal = add(sealSpec.geometry, paperMats.sealMat, sealSpec.position, 'journal-page-seal')
  seal.castShadow = false
  seal.userData.toonSurface = { outline: false }
  // A closed pencil on a rest and a small travel cup make this a contemporary pause.
  box(.18,.035,.60,oak,[-1.25,.827,-.49],'journal-pencil-rest')
  const pencil=add(new THREE.CylinderGeometry(.023,.023,.58,20),pencilWood,[-1.25,.862,-.49]);pencil.rotation.x=Math.PI/2
  add(new THREE.LatheGeometry([[0,0],[.095,0],[.106,.006],[.14,.038],[.168,.196],[.164,.210],[.15,.215],[.136,.208],[.129,.19],[.10,.052],[0,.05]].map(([x,y])=>new THREE.Vector2(x,y)),48),leather,[1.33,.805,-.59],'journal-travel-cup')
  const travelTea = createVesselLiquid({
    preset: 'amber-tea', radius: .125, radialSegments: 10, angularSegments: 32, deformMode: 'gpu',
    color: 0xdca05a, edgeColor: 0xf8dfb2, deepColor: 0xb06c34, foamColor: 0xfff0d8, foamStrength: .14,
    opacity: .84, roughness: .14, meniscusHeight: .0055, maxAmplitude: .010, seed: 5023, name: 'journal-travel-tea',
  })
  travelTea.mesh.position.set(1.33, .973, -.59); world.add(travelTea.mesh)
  const syncInsideLeaf = () => { insideCover.scale.y = THREE.MathUtils.lerp(.28, 1, THREE.MathUtils.smoothstep(hinge.rotation.z, .25, Math.PI * .85)) }
  const matrices=()=>{scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)}
  const restorePose=(resetFluid=true)=>{hinge.rotation.z=checkpoint>=1?Math.PI:0;syncInsideLeaf();ribbon.position.copy(checkpoint>=2?RIBBON_REST:RIBBON_HOME);ribbon.rotation.y=checkpoint>=2?0:Math.PI/2;if(resetFluid)travelTea.reset();matrices()}
  const enabled=(at:number)=>()=>active()&&!transition&&checkpoint===at
  addInteractionCue(corner,{kind:'drag',label:'向左翻开书角',priority:3,enabled:enabled(0),destination:coverRest,targetLabel:'翻到左侧'})
  addInteractionCue(grip,{kind:'drag',label:'放入布书签',priority:3,enabled:enabled(1),destination:slot,targetLabel:'页边夹口'})
  addInteractionCue(seal,{kind:'tap',label:'轻点这一页',priority:3,enabled:enabled(2)})
  const source=()=>checkpoint===0?corner:checkpoint===1?grip:seal
  finishCraft(world,
    [leather, woven(0x259a8e, .64, 'P.xz') + `
      float edge=max(abs(P.x)/.575,abs(P.z)/.67);
      col+=.08*(.2-P.z)-.135*smoothstep(.82,1.,edge);
    `],
    [leatherEdge, woven(0x76a893, .49, 'P.xz')],
    [brass, burnish(0xb65221, 0xf4ae4e, 0xffed92, .68)],
    [ribbonMat, woven(0xff5941, .72, 'P.xz')],
    [oak, timber('x', 0xd18947, .62)],
    [paperMats.stackWarmMat, paper(0xf0bc82, 0xffefc4)],
  )

  const touchTarget=createTouchTarget(canvas,camera,scene)
  const ray=createPointerRay(canvas,camera),down=new THREE.Vector2(),plane=new THREE.Plane(),point=new THREE.Vector3(),offset=new THREE.Vector3()
  const coverReady = (x: number, y: number) => {
    if (maxTravel < 8) return false
    if (interactionB && insideCanvas(canvas,x,y) && hinge.rotation.z >= Math.PI * .95) {
      const target = projectTouchPoint(canvas,camera,coverRest)
      if (target && Math.abs(target.y-y) <= 32) return true
    }
    return touchTarget.hit(x,y,coverRest,{ignore:hinge})
  }
  const automaticReady = (x: number, y: number) => {
    const contact=projectTouchPoint(canvas,camera,grip)
    return checkpoint===1 && insideCanvas(canvas,x,y) && !!contact && !touchTarget.occluded(x,y,slot,{ignore:ribbon}) && touchTarget.hit(contact.x,contact.y,slot,{ignore:ribbon})
  }
  const reset=()=>{dragging=false;maxTravel=0;if(!transition)restorePose()}
  const pointer=createObjectPointer(ui.hitLayer,{
    isActive:active,
    canStart(x,y){if(transition||checkpoint===3)return false;matrices();return touchTarget.hit(x,y,source())},
    onStart(x,y){down.set(x,y);maxTravel=0;dragging=checkpoint<2;feedback.prepare();plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()),ribbon.position);if(ray.aim(x,y).ray.intersectPlane(plane,point))offset.copy(ribbon.position).sub(point)},
    onMove(x,y){
      maxTravel=Math.max(maxTravel,Math.hypot(x-down.x,y-down.y))
      if(!dragging)return
      if(checkpoint===0){
        const target=coverRest.getWorldPosition(new THREE.Vector3()).project(camera),rect=canvas.getBoundingClientRect(),targetX=rect.left+(target.x+1)*rect.width/2
        hinge.rotation.z=THREE.MathUtils.clamp((down.x-x)/Math.max(1,down.x-targetX),0,1)*Math.PI;syncInsideLeaf()
      }else if(ray.aim(x,y).ray.intersectPlane(plane,point))ribbon.position.copy(point).add(offset)
      matrices()
      if(automaticReady(x,y)&&pointer.finish()){dragging=false;advance(true)}
    },
    onRelease(x,y){
      maxTravel=Math.max(maxTravel,Math.hypot(x-down.x,y-down.y));matrices()
      const valid=checkpoint<2?dragging&&(checkpoint===1?automaticReady(x,y):coverReady(x,y)):maxTravel<12&&touchTarget.hit(x,y,seal)
      dragging=false;if(valid)advance();else reset()
    },onCancel:reset,
  })
  const ending = createQuietEnding(ctx, { ui, isActive: () => active(), duration: 3, motion: 'glow',
    targets: () => [hinge], cancelInput: () => pointer.cancel(), complete: () => advance(),
  })
  const sync=()=>{
    ui.renderDots(checkpoint,3);ui.actionBtn.hidden=checkpoint===3;ui.actionBtn.disabled=!active()||!!transition||checkpoint===3
    ui.actionBtn.setAttribute('aria-disabled',String(ui.actionBtn.disabled));ui.hitLayer.style.pointerEvents=checkpoint<3&&!transition?'auto':'none'
    setSafeText(ui.actionBtn,checkpoint===0?'向左翻开手记':checkpoint===1?'放入布书签':'轻点这一页',safe)
    setSafeText(ui.hintEl,transition?transition.step===0?COPY.opening:COPY.placing:checkpoint===0?COPY.open:checkpoint===1?COPY.ribbon:checkpoint===2?COPY.rest:COPY.done,safe)
    ending.sync(checkpoint === 2 && !transition)
  }
  function settled(){
    if(!active()||!transition)return
    checkpoint=(transition.step+1) as Checkpoint;transition=null;restorePose(false);sync();ctx.onProgress?.(checkpoint)
    if(!(ctx.isReducedMotion?.()??false)){travelTea.triggerRipple(0,0,.24);travelTea.addTiltImpulse(.16,-.12)}
    feedback.impact({freqs:[392,523.25],duration:.18,gain:.014})
  }
  function advance(placed=false){
    if (checkpoint === 2 && !ending.completing) return
    if(!active()||(pointer.isBusy()&&!placed)||transition||checkpoint===3)return
    if(checkpoint===2){checkpoint=3;restorePose(false);sync();ctx.onProgress?.(3);if(!active())return;feedback.impact({freqs:[392,587.33],duration:.23,gain:.014});if(active())overlay.dispatchEvent(new CustomEvent('scene:complete',{bubbles:true}));return}
    transition={step:checkpoint,time:0,angle:hinge.rotation.z,from:ribbon.position.clone(),ribbonAngle:ribbon.rotation.y};sync();if(ctx.isReducedMotion?.())settled()
  }
  const action=()=>{if(!active()||pointer.isBusy()||transition||checkpoint===3)return;feedback.prepare();advance()}
  const blur=()=>{pointer.cancel();sync()},focus=()=>{if(!disposed)sync()}
  const resize=()=>{const aspect=sizeStage(canvas,renderer,style,camera),boost=portraitBoost(aspect,10);camera.position.set(0,4.2+boost*.45,5.2+boost);camera.lookAt(0,.95,0);matrices()}
  restorePose();sync()
  return {
    start(){if(started||disposed)return;started=true;const initial=ctx.initialProgress??0;checkpoint=(Number.isFinite(initial)?THREE.MathUtils.clamp(Math.floor(initial),0,3):0) as Checkpoint;restorePose();resize();stopResize=observeCanvasResize(canvas,()=>{if(!disposed)resize()});ui.actionBtn.addEventListener('click',action);window.addEventListener('blur',blur);window.addEventListener('focus',focus);sync()},
    update(dt){
      if(!started||disposed)return
      if(!active()){pointer.cancel();ui.actionBtn.disabled=true;ui.actionBtn.setAttribute('aria-disabled','true');if(!inactiveRendered){style.render();inactiveRendered=true}return}
      if(inactiveRendered){inactiveRendered=false;sync()}
      const delta=Number.isFinite(dt)?THREE.MathUtils.clamp(dt,0,.05):0
      const reducedNow=ctx.isReducedMotion?.()??false
      if(!reducedNow)elapsed+=delta
      if(transition){transition.time=reducedNow?1:Math.min(1,transition.time+delta/.7);const t=smooth(transition.time)
        if(transition.step===0){hinge.rotation.z=THREE.MathUtils.lerp(transition.angle,Math.PI,t);syncInsideLeaf()}
        else {ribbon.position.lerpVectors(transition.from,RIBBON_REST,t);ribbon.rotation.y=THREE.MathUtils.lerp(transition.ribbonAngle,0,t);if(!reducedNow)ribbon.position.y+=Math.sin(t*Math.PI)*.2}
        if(transition.time===1)settled()
      }
      if (!active()) return
      travelTea.update(delta,elapsed,reducedNow)
      ending.update(dt)
      if (!active()) return
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); style.render()
    },
    dispose(){if(disposed)return;ending.dispose(); disposed=true;pointer.dispose();stopResize();feedback.dispose();ui.actionBtn.removeEventListener('click',action);window.removeEventListener('blur',blur);window.removeEventListener('focus',focus);style.dispose();travelTea.dispose();disposeTree(world);Object.values(lights).forEach(l=>l.dispose());scene.clear();renderer.dispose();renderer.forceContextLoss();overlay.replaceChildren();overlay.classList.remove('scene-overlay','scene-overlay--stage')},
  }
}

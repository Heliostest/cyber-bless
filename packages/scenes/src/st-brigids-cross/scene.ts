import { isInteractionB } from '@wbr/shared/interaction-variant'
import { finishCraft, timber as woodFinish, woven as rushFibre } from '../craft-material-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createQuietEnding } from '../quiet-ending'
import {
  applyArmRushShading,
  applyCenterInterlockShading,
  applyLooseRushShading,
  createBrigidRushMaterials,
} from './rush-material'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createDebugRenderStyle } from '@wbr/scene-runtime/debug-render-style'
import { addInteractionCue, sceneJoin } from '../scene-localization'
import type { SceneContext, SceneInstance } from '../contract'
import { createObjectPointer } from '../object-pointer'
import { placementHit } from '../placement-hit'
import { createTouchTarget } from '../touch-target'
import { addStageLights, CEL_STYLE, createPointerRay, createSceneFeedback, createStepOverlay,
  createWarmStage, disposeTree, observeCanvasResize, portraitBoost, setSafeText, sizeStage } from '../procedural-kit'

const COPY = {
  title: '草编迎春', weave: '编入一束草', hang: '挂上草编', rest: '静看草编',
  hints: ['按住桌边草束，依次拖到折编点，让四束草交织成小十字。',
    '把编好的草十字拖到门楣挂点。', '轻点挂着的草编，留一会儿安静。', '草编已挂在门楣，留一刻安静。'],
} as const
const HELD = new THREE.Vector3(-0.32, 1.04, 0.52)
const CROSS_SCALE = 0.78
const HUNG = new THREE.Vector3(0, 1.98 - 0.98 * CROSS_SCALE, 0.25)
const HANG_ANCHOR = new THREE.Vector3(0, .98, .02).multiplyScalar(CROSS_SCALE)
const LOOSE = new THREE.Vector3(0.75, 0.435, 0.83)
const FOLDS: [number,number,number][] = [[-.08,-.15,.11],[.15,-.08,.11],[.08,.15,.11],[-.15,.08,.11]]

/** Four simplified rush placements, followed by hanging and a quiet viewing. */
export function createBrigidsCross(ctx: SceneContext): SceneInstance {
  const interactionB = isInteractionB()
  const { canvas, overlay, shared } = ctx
  for (const text of [COPY.title,COPY.weave,COPY.hang,COPY.rest,...COPY.hints]) shared.assertSafeCopy(text)
  let step=0, woven=0, started=false, disposed=false, completed=false, clock=0
  let settling=0, dragging=false, pressX=0, pressY=0
  let stopResize=()=>{}
  const active=()=>started&&!disposed&&(ctx.isActive?.()??true)
  const reduced=()=>ctx.isReducedMotion?.()??false
  const { renderer, scene }=createWarmStage(canvas)
  const camera=new THREE.PerspectiveCamera(40,1,.1,60), look=new THREE.Vector3(0,1.08,0)
  camera.position.set(0,1.7,5.05); camera.lookAt(look)
  const style=createDebugRenderStyle(renderer,scene,camera,{id:ctx.sceneId??'st-brigids-cross',label:COPY.title})
  style.setStyle(CEL_STYLE)
  const lights=addStageLights(scene,ctx.stage,{sky:0xfff5de,ground:0xcdd4ae,key:0xffe6c4,rim:0xe8f0da})
  const world=new THREE.Group(); scene.add(world)
  const mat=(color:number)=>new THREE.MeshStandardMaterial({color,roughness:.94})
  const timber=mat(0xd0a47e), postTimber=mat(0xd0a47e), edge=mat(0xad8d6c), postEdge=mat(0xad8d6c), cream=mat(0xfaf0d2), cord=mat(0xe0c99e)
  applyCraftSurface(timber, { kind: 'wood', strength: .4 })
  applyCraftSurface(postTimber, { kind: 'wood', strength: .4, axis: 'y' })
  applyCraftSurface(edge, { kind: 'wood', strength: .4 })
  applyCraftSurface(postEdge, { kind: 'wood', strength: .4, axis: 'y' })
  applyCraftSurface(cord, { kind: 'cord', strength: .3 })

  const rushSuite=createBrigidRushMaterials()
  const rushes=rushSuite.rushes
  const add=(geometry:THREE.BufferGeometry,material:THREE.Material,p:[number,number,number],parent:THREE.Object3D=world)=>{
    const mesh=new THREE.Mesh(geometry,material); mesh.position.set(...p); parent.add(mesh); return mesh
  }
  const stalk=(points:[number,number,number][],material:THREE.Material,parent:THREE.Object3D,radius=.014)=>{
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)))
    return add(new THREE.TubeGeometry(curve,Math.max(12,points.length*5),radius,10,false),material,[0,0,0],parent)
  }
  // A small working table in front of an original cottage lintel.
  const groundY = getEnvironmentSurfaceY('st-brigids-cross')
  const postTop = 2.2
  const postH = postTop - groundY
  const footTop = 0.05
  const footH = footTop - groundY
  const tableLegTop = 0.215
  const tableLegH = tableLegTop - groundY
  add(new RoundedBoxGeometry(2.58,.14,1.3,3,.05),timber,[0,.27,.3])
  add(new RoundedBoxGeometry(2.4,.022,1.14,3,.015),cream,[0,.35,.32]).userData.toonSurface={outline:false}
  for(const x of [-1.05,1.05]) {
    add(new RoundedBoxGeometry(.17,postH,.2,3,.04),postTimber,[x,(groundY+postTop)/2,-.18]).name='brigid-door-post'
    add(new RoundedBoxGeometry(.28,footH,.52,3,.02),edge,[x,(groundY+footTop)/2,-.1]).name='brigid-door-foot'
    for(const z of [.06,.78]) {
      add(new RoundedBoxGeometry(.14,tableLegH,.14,3,.03),postEdge,[x,(groundY+tableLegTop)/2,z]).name='brigid-table-leg'
    }
  }
  add(new RoundedBoxGeometry(2.35,.2,.25,3,.045),timber,[0,2.07,-.13])
  add(new RoundedBoxGeometry(.11,.12,.08,3,.018),edge,[0,1.965,-.01]).name='brigid-peg-bracket'
  const peg=add(new THREE.CylinderGeometry(.020,.025,.285,24),edge,[0,1.951,.1575]); peg.rotation.x=Math.PI/2; peg.name='brigid-lintel-peg'
  const pegTip=add(new THREE.SphereGeometry(.028,16,12),edge,[0,1.958,.302]); pegTip.scale.z=.65; pegTip.name='brigid-peg-tip'
  const invisible=new THREE.MeshBasicMaterial({visible:false})
  const hangTarget=add(new THREE.SphereGeometry(.21,16,12),invisible,[0,1.98,.24]); hangTarget.name='brigid-hang-target'
  const hookRing=add(new THREE.TorusGeometry(.1,.012,14,40),cord,[0,1.96,.2656])

  const suspension=new THREE.Group(); suspension.name='brigid-suspension'; world.add(suspension)
  const cross=new THREE.Group(); cross.name='brigid-cross'; cross.scale.setScalar(CROSS_SCALE); suspension.add(cross)
  const center=new THREE.Group(); cross.add(center)
  // Raised concentric interlocks and four offset rush bundles follow the local reference.
  for(let i=0;i<6;i++) {
    const r=.06+i*.028, z=.018+(i%2)*.012
    const flat = r - .024
    const mesh=stalk([[-r,-flat,z],[-flat,-r,z],[flat,-r,z],[r,-flat,z],[r,flat,z],[flat,r,z],[-flat,r,z],[-r,flat,z],[-r,-flat,z]],rushes[i%3]!,center,.017)
    applyCenterInterlockShading(mesh.geometry,i)
  }
  const arms:THREE.Group[]=[]
  for(let side=0;side<4;side++) {
    const arm=new THREE.Group(); arm.rotation.z=side*Math.PI/2; cross.add(arm); arms.push(arm)
    for(let i=0;i<7;i++) {
      const y=-.16+i*.044
      const bow=.014*Math.sin(side*1.74+i*1.31)
      const mesh=stalk([[.13,y,.01],[.36,y*.84+bow,.014+(i%2)*.008],[.64,y*.61+bow*.4,.01],[.859+.014*Math.cos(i*2.7+side),y*.55,.01]],rushes[(side+i)%3]!,arm)
      applyArmRushShading(mesh.geometry,i)
    }
    for(const x of [.66,.70]) stalk([[x,-.12,.04],[x,.09,.04],[x,.09,-.04],[x,-.12,-.04],[x,-.12,.04]],cord,arm,.013)
  }
  const loop=stalk([[-.12,.66,.05],[-.13,.91,.02],[0,.98,.02],[.13,.91,.02],[.12,.66,.05]],cord,cross,.012)
  const crossHit=add(new THREE.SphereGeometry(.27,16,12),invisible,[0,0,.065],cross); crossHit.name='brigid-cross-hit'
  const loose=new THREE.Group(); loose.name='brigid-loose-rush'; world.add(loose)
  for(let i=0;i<5;i++) {
    const mesh=stalk([[-.34,i*.028-.056,0],[0,i*.028-.056,.007],[.36,i*.023-.046,.016]],rushes[i%3]!,loose,.018)
    applyLooseRushShading(mesh.geometry,i)
  }
  const looseHit=add(new THREE.SphereGeometry(.23,16,12),invisible,[0,0,.025],loose); looseHit.name='brigid-reed-hit'
  const weaveTarget=add(new THREE.SphereGeometry(.18,16,12),invisible,[0,0,0]); weaveTarget.name='brigid-weave-target'
  const guide=add(new THREE.TorusGeometry(.075,.009,12,32),new THREE.MeshBasicMaterial({color:0xb8d6b3,transparent:true,opacity:.65,depthWrite:false}),[0,0,0])
  guide.userData.toonSurface={outline:false}
  const canCue=()=>active()&&!settling&&step<3
  addInteractionCue(looseHit,{kind:'drag',get label() { return interactionB ? sceneJoin('拖草束到折编点', ` ${Math.min(4,woven+1)}/4`) : '拖草束到折编点' },enabled:()=>canCue()&&step===0,destination:weaveTarget,targetLabel:'当前折编点'})
  addInteractionCue(crossHit,{kind:'drag',label:'把草编挂上门楣',enabled:()=>canCue()&&step===1,destination:hangTarget,targetLabel:'门楣挂点'})
  addInteractionCue(crossHit,{kind:'tap',label:'轻点草编静看',enabled:()=>canCue()&&step===2})
  const ui=createStepOverlay(overlay,{title:COPY.title,stepsAria:'步骤',action:COPY.weave},shared.assertSafeCopy)
  finishCraft(world,
    [rushes[0]!, rushFibre(0xd8b43f, .5) + `col+=.14*keyLight;`],
    [rushes[1]!, rushFibre(0xa6b94a, .62) + `col+=.13*keyLight;`],
    [rushes[2]!, rushFibre(0xffdd65, .52) + `col+=.12*keyLight;`],
    [cord, rushFibre(0xffdf96, .66)],
    [[timber, edge], woodFinish('x', 0xb26132, .62)],
    [[postTimber, postEdge], woodFinish('y', 0xa35429, .59)],
  )

  const feedback=createSceneFeedback(ctx), ray=createPointerRay(canvas,camera), touch=createTouchTarget(canvas,camera,scene)
  const plane=new THREE.Plane(), dragPoint=new THREE.Vector3(), offset=new THREE.Vector3()
  const carried=()=>step===0?loose:cross
  function pose() {
    suspension.rotation.set(0,0,0)
    suspension.position.set(0,0,0)
    if(step>=2) suspension.position.copy(HUNG).add(HANG_ANCHOR)
    cross.position.copy(step>=2?HANG_ANCHOR:HELD)
    if(step>=2) cross.position.negate()
    loose.position.copy(LOOSE)
    cross.rotation.set(0,0,0)
    for(let i=0;i<4;i++) arms[i].visible=i<woven
    loop.visible=step>=1
    loose.visible=step===0; guide.visible=step===0; hookRing.visible=step===1
    if(step===0) { weaveTarget.position.copy(HELD).add(new THREE.Vector3(...FOLDS[Math.min(3,woven)]).multiplyScalar(CROSS_SCALE)); guide.position.copy(weaveTarget.position).add(new THREE.Vector3(0,0,.01)) }
    world.updateMatrixWorld(true)
  }
  const ending = createQuietEnding(ctx, { ui, isActive: () => active(), duration: 3, motion: 'sway',
    targets: () => [suspension], cancelInput: () => pointer.cancel(), complete: () => advance(),
  })
  function sync() {
    ui.renderDots(step,3); ui.actionBtn.hidden=step===3; ui.actionBtn.disabled=settling>0
    setSafeText(ui.actionBtn,[COPY.weave,COPY.hang,COPY.rest,COPY.rest][step],shared.assertSafeCopy)
    setSafeText(ui.hintEl,COPY.hints[step],shared.assertSafeCopy)
    ending.sync(step === 2 && !settling)
  }
  function advance() {
    if (step === 2 && !ending.completing) return
    if(!active()||settling||step===3) return
    if(step===0) {
      woven++
      if (interactionB) ctx.onVariantChange?.(`brigid-bundle-${woven % 4}`)
      if(woven===4) { step=1; ctx.onProgress?.(1) }
    }
    else { step++; ctx.onProgress?.(step) }
    if (!active()) return
    settling=reduced()?0:.18
    pose(); sync()
    feedback.impact({freqs:step===3?[264,396]:[220,330],duration:.18,gain:.025})
    if(step===3&&!completed) { completed=true; if (active()) overlay.dispatchEvent(new CustomEvent('scene:complete',{bubbles:true})) }
  }
  const arrivedAtTarget = (x: number, y: number) => {
    if (step === 0) {
      return placementHit(canvas, camera, looseHit, x, y, (cx, cy) =>
        !touch.occluded(cx, cy, guide, { ignore: loose })
        && (touch.hit(cx, cy, guide, { radius: 18, ignore: loose }) || ray.hits(cx, cy, [weaveTarget])))
    }
    return placementHit(canvas, camera, crossHit, x, y, (cx, cy) =>
      !touch.occluded(cx, cy, [peg, pegTip, hookRing], { ignore: cross })
      && (touch.hit(cx, cy, [peg, pegTip, hookRing], { radius: 18, ignore: cross }) || ray.hits(cx, cy, [hangTarget])))
      || placementHit(canvas, camera, cross, x, y, (cx, cy) =>
        !touch.occluded(cx, cy, [peg, pegTip], { ignore: cross })
        && touch.hit(cx, cy, [peg, pegTip], { radius: 18, ignore: cross }), [0, .98, .02])
  }
  const pointer=createObjectPointer(ui.hitLayer,{
    isActive:active,
    canStart:(x,y)=>!settling&&step<3&&touch.hit(x,y,step===0?loose:cross,{radius:22}),
    onStart(x,y) {
      dragging=true; pressX=x; pressY=y; feedback.prepare()
      const object=carried(); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()),(step===0?looseHit:crossHit).getWorldPosition(new THREE.Vector3()))
      if(ray.aim(x,y).ray.intersectPlane(plane,dragPoint)) offset.copy(object.position).sub(dragPoint)
    },
    onMove(x,y) {
      if(!dragging||step===2) return
      if(ray.aim(x,y).ray.intersectPlane(plane,dragPoint)) {
        carried().position.copy(dragPoint).add(offset)
        carried().position.x=THREE.MathUtils.clamp(carried().position.x,-1.15,1.15)
        carried().position.y=THREE.MathUtils.clamp(carried().position.y,.4,2.12)
        world.updateMatrixWorld(true)
        if ((x!==pressX||y!==pressY) && arrivedAtTarget(x,y) && pointer.finish()) { dragging=false; advance() }
      }
    },
    onRelease(x,y) {
      if(dragging&&step<2&&ray.aim(x,y).ray.intersectPlane(plane,dragPoint)) {
        carried().position.copy(dragPoint).add(offset)
        carried().position.x=THREE.MathUtils.clamp(carried().position.x,-1.15,1.15)
        carried().position.y=THREE.MathUtils.clamp(carried().position.y,.4,2.12);world.updateMatrixWorld(true)
      }
      const valid=dragging&&(step===2?Math.hypot(x-pressX,y-pressY)<12&&touch.hit(x,y,cross,{radius:22}):(x!==pressX||y!==pressY)&&arrivedAtTarget(x,y))
      dragging=false
      if(valid) advance(); else pose()
    },
    onCancel() { dragging=false; pose() },
  })
  const action=()=>{if(!active()||pointer.isBusy()||settling||step===3)return;feedback.prepare();advance()}
  const resize=()=>{if(disposed)return;const aspect=sizeStage(canvas,renderer,style,camera);camera.position.set(0,1.7,5.05+portraitBoost(aspect,4));camera.lookAt(look);camera.updateMatrixWorld(true)}
  return {
    start() {
      if(started||disposed)return
      started=true
      const initial=ctx.initialProgress??0; step=Number.isFinite(initial)?THREE.MathUtils.clamp(Math.floor(initial),0,3):0
      const partial = interactionB ? Number(/^brigid-bundle-([0-3])$/.exec(ctx.initialVariant ?? '')?.[1] ?? 0) : 0
      woven=step>=1?4:partial; completed=step===3
      pose(); sync(); resize(); stopResize=observeCanvasResize(canvas,resize); ui.actionBtn.addEventListener('click',action)
    },
    update(dt) {
      if(!started||disposed)return
      if(!active()) {pointer.cancel();style.render();return}
      const delta=Number.isFinite(dt)?Math.max(0,dt):0
      if(settling) {settling=Math.max(0,settling-delta);if(reduced())settling=0;sync()}
      if(!reduced())clock+=delta
      if(step>=2&&!dragging)suspension.rotation.z=reduced()?0:Math.sin(clock*1.15)*.015
      if (!active()) return
      ending.update(dt)
      if (!active()) return
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); style.render()
    },
    dispose() {
      if(disposed)return
      ending.dispose(); disposed=true;pointer.dispose();stopResize();ui.actionBtn.removeEventListener('click',action);feedback.dispose()
      style.dispose();disposeTree(world);rushSuite.dispose()
      for(const light of Object.values(lights))light.dispose()
      scene.clear();renderer.dispose();renderer.forceContextLoss()
      overlay.replaceChildren();overlay.classList.remove('scene-overlay','scene-overlay--stage')
    },
  }
}

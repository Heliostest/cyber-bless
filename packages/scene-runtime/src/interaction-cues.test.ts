// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import * as THREE from 'three'
import type { Line2 } from 'three/addons/lines/Line2.js'
import type { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CUE_LEADER_STANDOFF_PX } from './cue-placard'
import { addInteractionCue, createInteractionCues } from './interaction-cues'
import { bindSceneMotion } from './scene-motion'
const handles: ReturnType<typeof createInteractionCues>[]=[]
// Geometry and lifecycle tests do not rasterize fonts; the browser verifies the actual texture.
beforeEach(()=>{ vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null) })
afterEach(()=>{ handles.splice(0).forEach(h=>h.dispose()); document.body.replaceChildren(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
function mount(motion?: { active: boolean; reducedMotion: boolean }, redraw: () => void = () => {}) {
  const host=document.createElement('div'), canvas=document.createElement('canvas'), hit=document.createElement('div'), overlay=document.createElement('div')
  overlay.className='scene-overlay-host'; hit.className='scene-hit-layer'; overlay.append(hit); host.append(canvas,overlay); document.body.append(host)
  Object.defineProperties(canvas,{clientWidth:{value:320},clientHeight:{value:400}})
  canvas.getBoundingClientRect=()=>({left:10,top:20,width:320,height:400}) as DOMRect
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(40,.8,.1,20)
  camera.position.z=4; camera.lookAt(0,0,0); camera.updateMatrixWorld()
  const source=new THREE.Mesh(new THREE.SphereGeometry(.2),new THREE.MeshBasicMaterial())
  const target=new THREE.Object3D(); target.position.x=.6; scene.add(source,target)
  let enabled=true
  const remove=addInteractionCue(source,{kind:'drag',label:'拖起小物',enabled:()=>enabled,destination:target,targetLabel:'放到这里'})
  if(motion) bindSceneMotion(host,()=>motion)
  const cues=createInteractionCues(canvas,scene,camera,redraw); handles.push(cues)
  const update=()=>{scene.updateMatrixWorld(true); cues.update()}; update()
  return {host,hit,canvas,scene,camera,source,target,cues,update,remove,disable:()=>{enabled=false},enable:()=>{enabled=true}}
}
const lineStart = (line: Line2) => new THREE.Vector3().fromBufferAttribute(line.geometry.getAttribute('instanceStart'), 0)
const lineEnd = (line: Line2) => new THREE.Vector3().fromBufferAttribute(line.geometry.getAttribute('instanceEnd'), 0)
const toScreen = (point: THREE.Vector3, camera: THREE.Camera, width = 320, height = 400) => {
  const ndc = point.clone().project(camera)
  return { x: (ndc.x + 1) * width / 2, y: (1 - ndc.y) * height / 2 }
}
it('draws the connector toward the exact touch point before revealing that point',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),s=mount({active:true,reducedMotion:false})
  const line=s.scene.getObjectByName('interaction-cue-leader') as Line2
  const point=s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!
  const length=()=>lineStart(line).distanceTo(lineEnd(line))
  expect(length()).toBeCloseTo(0)
  expect(Number(point.style.getPropertyValue('--cue-reveal'))).toBe(0)
  clock.mockReturnValue(200);s.update();const middleLength=length()
  expect(middleLength).toBeGreaterThan(0)
  expect(Number(point.style.getPropertyValue('--cue-reveal'))).toBe(0)
  clock.mockReturnValue(400);s.update()
  expect(Number(point.style.getPropertyValue('--cue-reveal'))).toBeGreaterThan(0)
  clock.mockReturnValue(700);s.update()
  expect(length()).toBeGreaterThan(middleLength)
  expect(Number(point.style.getPropertyValue('--cue-reveal'))).toBe(1)
  expect(lineEnd(line).project(s.camera).x).toBeCloseTo(0)
})
it('fades the touch point and retracts its connector before releasing the departing group',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),s=mount({active:true,reducedMotion:false})
  clock.mockReturnValue(700);s.update()
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  const point=s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!,released=vi.fn()
  board.material.map!.addEventListener('dispose',released)
  s.disable();s.update()
  expect(board.parent).not.toBeNull();expect(released).not.toHaveBeenCalled()
  expect(s.host.querySelector('.scene-cue-guide')).toBeNull()
  clock.mockReturnValue(760);s.update()
  expect(Number(point.style.getPropertyValue('--cue-reveal'))).toBeLessThan(1)
  clock.mockReturnValue(1000);s.update()
  expect(board.parent).toBeNull();expect(point.isConnected).toBe(false);expect(released).toHaveBeenCalledOnce()
})
it('revives an interrupted exit without replacing the label texture or touch point',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),s=mount({active:true,reducedMotion:false})
  clock.mockReturnValue(700);s.update()
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite,texture=board.material.map
  const point=s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!
  s.disable();s.update();clock.mockReturnValue(760);s.update();s.enable();s.update()
  clock.mockReturnValue(1400);s.update()
  expect(s.scene.getObjectByName('interaction-cue-placard')).toBe(board)
  expect(board.material.map).toBe(texture)
  expect(s.host.querySelector('[data-cue-role="source"]')).toBe(point)
  expect(board.material.opacity).toBe(1)
  expect(Number(point.style.getPropertyValue('--cue-reveal'))).toBe(1)
})
it('revives every selected cue before trimming the retiring-group budget',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),s=mount({active:true,reducedMotion:false})
  let first=true
  for (let i=0;i<5;i++) {
    const object=new THREE.Object3D();object.position.x=(i-2)*.1;s.scene.add(object)
    addInteractionCue(object,{kind:'tap',label:`小物 ${i}`,enabled:()=>i<2?first:!first})
  }
  s.update();clock.mockReturnValue(700);s.update()
  const root=s.scene.getObjectByName('interaction-cue-presentations')!
  const original=root.children.filter(n=>n.name==='interaction-cue-placard')
  expect(original).toHaveLength(3)
  first=false;s.disable();s.update();clock.mockReturnValue(760);s.update()
  first=true;s.enable();s.update()
  expect(original.every(board=>board.parent===root)).toBe(true)
  expect(root.children.filter(n=>n.name==='interaction-cue-placard')).toHaveLength(6)
  clock.mockReturnValue(1400);s.update()
  expect(root.children.filter(n=>n.name==='interaction-cue-placard')).toHaveLength(3)
})
it('keeps a departing connector and touch point anchored while its object moves',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),s=mount({active:true,reducedMotion:false})
  clock.mockReturnValue(700);s.update();s.disable();s.update()
  s.source.position.set(-.4,.2,0);clock.mockReturnValue(730);s.update()
  const projected=s.source.getWorldPosition(new THREE.Vector3()).project(s.camera)
  const point=s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!
  expect(Number(point.dataset.x)).toBeCloseTo((projected.x+1)*160)
  expect(Number(point.dataset.y)).toBeCloseTo((1-projected.y)*200)
  const line=s.scene.getObjectByName('interaction-cue-leader') as Line2
  // The leader has not begun retracting at 30ms, so it still tracks the moving point at its screen-space standoff.
  const endPx=toScreen(lineEnd(line),s.camera), anchorPx={x:(projected.x+1)*160,y:(1-projected.y)*200}
  expect(Math.hypot(endPx.x-anchorPx.x,endPx.y-anchorPx.y)).toBeCloseTo(CUE_LEADER_STANDOFF_PX,1)
})
it('keeps the connector and point established while changing only the current instruction',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),s=mount({active:true,reducedMotion:false})
  clock.mockReturnValue(700);s.update()
  const line=s.scene.getObjectByName('interaction-cue-leader') as Line2
  s.source.userData.interactionCues[0].label='下一步，请继续';s.update()
  expect(lineStart(line).distanceTo(lineEnd(line))).toBeGreaterThan(0)
  expect(Number(s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!.style.getPropertyValue('--cue-reveal'))).toBe(1)
})
it('preserves the visible text composite when exit interrupts a crossfade',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),s=mount({active:true,reducedMotion:false})
  clock.mockReturnValue(700);s.update();s.source.userData.interactionCues[0].label='下一步';s.update()
  clock.mockReturnValue(720);s.update()
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  const ghost=s.scene.getObjectByName('interaction-cue-retiring') as THREE.Sprite
  const composite=board.material.opacity+ghost.material.opacity
  expect(composite).toBeCloseTo(1)
  s.disable();s.update()
  expect(ghost.parent!==null).toBe(true)
  expect(board.material.opacity+ghost.material.opacity).toBeCloseTo(composite)
  clock.mockReturnValue(870);s.update()
  expect(board.material.opacity+ghost.material.opacity).toBeLessThan(composite)
  clock.mockReturnValue(1020);s.update();expect(ghost.parent).toBeNull();expect(board.parent).toBeNull()
})
it('immediately clears departing GPU resources when motion is reduced, paused or disposed',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),motion={active:true,reducedMotion:false},s=mount(motion)
  clock.mockReturnValue(700);s.update()
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite,released=vi.fn()
  board.material.map!.addEventListener('dispose',released)
  s.disable();s.update();motion.reducedMotion=true;s.update()
  expect(board.parent).toBeNull();expect(released).toHaveBeenCalledOnce()
  expect(s.host.querySelector('[data-retiring]')).toBeNull()
  motion.reducedMotion=false;s.enable();s.update();clock.mockReturnValue(1400);s.update();s.disable();s.update()
  s.cues.dispose();s.cues.dispose()
  expect(s.scene.getObjectByName('interaction-cue-presentations')).toBeUndefined()
})
it('hands over different cues without leaving the old instruction in the current guide',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0),s=mount({active:true,reducedMotion:false})
  clock.mockReturnValue(700);s.update()
  addInteractionCue(s.target,{kind:'tap',label:'轻点新的小物',enabled:()=>true})
  s.disable();s.update()
  expect(s.host.querySelector('.scene-cue-guides')!.textContent).toBe('轻点新的小物')
  expect(s.host.querySelector('[data-retiring="true"]')).not.toBeNull()
  clock.mockReturnValue(1500);s.update()
  expect(s.host.querySelector('[data-retiring="true"]')).toBeNull()
  expect(s.host.querySelectorAll('[data-cue-role="source"]')).toHaveLength(1)
})
it('reveals a new placard gently without moving its actual manipulation point',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0)
  const s=mount({active:true,reducedMotion:false})
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  expect(board.material.opacity).toBe(0)
  clock.mockReturnValue(180); s.update()
  expect(board.material.opacity).toBeGreaterThan(0)
  expect(board.material.opacity).toBeLessThan(1)
  expect(Number(s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!.dataset.y)).toBeCloseTo(200)
  clock.mockReturnValue(700); s.update()
  expect(board.material.opacity).toBe(1)
})
it('crossfades changed instructions and releases each retired texture, including rapid replacements',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0)
  const s=mount({active:true,reducedMotion:false})
  clock.mockReturnValue(700); s.update()
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  const oldMap=board.material.map!, retired=vi.fn(); oldMap.addEventListener('dispose',retired)
  s.source.userData.interactionCues[0].label='下一步'; s.update()
  expect(s.scene.getObjectByName('interaction-cue-retiring')).toBeDefined()
  expect(retired).not.toHaveBeenCalled()
  clock.mockReturnValue(760); s.source.userData.interactionCues[0].label='最后一步'; s.update()
  expect(retired).toHaveBeenCalledOnce()
  expect(s.scene.getObjectByName('interaction-cue-presentations')!.children.filter(n=>n.name==='interaction-cue-retiring')).toHaveLength(1)
  clock.mockReturnValue(1500); s.update()
  expect(s.scene.getObjectByName('interaction-cue-retiring')).toBeUndefined()
  expect(board.material.opacity).toBe(1)
})
it('settles an in-flight reveal and stops requesting frames when motion is reduced or the scene pauses',async()=>{
  vi.spyOn(performance,'now').mockReturnValue(0)
  vi.spyOn(window,'requestAnimationFrame').mockReturnValue(73)
  const cancel=vi.spyOn(window,'cancelAnimationFrame')
  const motion={active:true,reducedMotion:false},s=mount(motion)
  await Promise.resolve()
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  motion.reducedMotion=true; s.update()
  expect(board.material.opacity).toBe(1)
  expect(cancel).toHaveBeenCalledWith(73)
  expect(s.host.querySelector<HTMLElement>('.scene-object-cues')!.dataset.motion).toBe('still')
  motion.active=false; s.update()
  expect(s.scene.getObjectByName('interaction-cue-presentations')!.visible).toBe(false)
})
it('shares an existing scene frame and only redraws the world itself for an on-demand owner',async()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0)
  const callbacks: FrameRequestCallback[]=[]
  vi.spyOn(window,'requestAnimationFrame').mockImplementation(callback=>{callbacks.push(callback);return callbacks.length})
  const redraw=vi.fn()
  const s=mount({active:true,reducedMotion:false},redraw)
  await Promise.resolve()
  clock.mockReturnValue(16); s.update(); callbacks.shift()!(16)
  expect(redraw).not.toHaveBeenCalled()
  await Promise.resolve()
  clock.mockReturnValue(32); callbacks.shift()!(32)
  expect(redraw).toHaveBeenCalledOnce()
})
it('keeps live progress fully readable instead of restarting a reveal on every numeric update',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0)
  const s=mount({active:true,reducedMotion:false})
  const hint=document.createElement('p'); hint.className='scene-hint'; hint.dataset.progress='true'
  s.host.querySelector('.scene-overlay-host')!.append(hint)
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  for(let progress=1;progress<=40;progress++) {
    clock.mockReturnValue(progress*16); hint.textContent=`刷印 ${progress}%，抬手后也可以接着擦。`; s.update()
    expect(board.material.opacity).toBe(1)
    expect(s.scene.getObjectByName('interaction-cue-retiring')).toBeUndefined()
  }
})
it('projects the actual source and target with passive labels',()=>{
  const s=mount(), source=s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!, target=s.host.querySelector<HTMLElement>('[data-cue-role="target"]')!
  expect(source).not.toBeNull(); expect(target).not.toBeNull()
  expect(source.textContent).toBe(''); expect(target.textContent).toBe('')
  const guide=s.host.querySelector('.scene-overlay-host .scene-cue-guides')!
  expect(guide.textContent).toContain('拖起小物'); expect(guide.textContent).toContain('放到这里')
  expect(Number(source.dataset.x)).toBeCloseTo(160); expect(Number(source.dataset.y)).toBeCloseTo(200)
  expect(Number(target.dataset.x)).toBeGreaterThan(160)
  expect(s.host.querySelector('.scene-object-cues')!.getAttribute('aria-hidden')).toBe('true')
})
it('keeps optional inspection help visible in the guide shelf and follows its current locale and phase',()=>{
  const s=mount(), hint=document.createElement('div')
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  const originalHeight=(board.material.map!.image as HTMLCanvasElement).height
  hint.className='scene-hint'; hint.dataset.placementInspection='true'; hint.title='Two fingers turn the object.'
  s.host.querySelector('.scene-overlay-host')!.append(hint); s.update()
  const help=s.host.querySelector('.scene-cue-guides .scene-inspection-help')!
  expect(help?.textContent).toBe(hint.title)
  expect((board.material.map!.image as HTMLCanvasElement).height).toBeGreaterThan(originalHeight)
  expect(s.hit.contains(help)).toBe(false)
  hint.title='Deux doigts pour tourner.'; s.update()
  expect(help.textContent).toBe(hint.title)
  delete hint.dataset.placementInspection; s.update()
  expect(s.host.querySelector('.scene-inspection-help')).toBeNull()
  expect((board.material.map!.image as HTMLCanvasElement).height).toBe(originalHeight)
})
it('shows direction in the separate guide and follows a moving destination without drawing across the object',()=>{
  const s=mount()
  const direction=s.host.querySelector<HTMLElement>('.scene-cue-direction')!
  expect(direction.style.getPropertyValue('--cue-angle')).toBe('0deg')
  s.target.position.set(0,.6,0); s.update()
  expect(direction.style.getPropertyValue('--cue-angle')).toBe('-90deg')
  expect(s.host.querySelector('.scene-object-cue-path')).toBeNull()
})
it('uses the shared tray for a woodfish hit layer too',()=>{
  const s=mount()
  s.host.className='library-scene-stage woodfish-stage'
  s.hit.classList.add('woodfish-object'); s.update()
  const overlay=s.host.querySelector('.scene-overlay-host')!
  expect(overlay.querySelector('.scene-cue-guides')?.textContent).toContain('拖起小物')
  expect(s.hit.querySelector('.scene-cue-guides')).toBeNull()
  s.cues.dispose(); expect(overlay.querySelector('.scene-cue-guides')).toBeNull()
})
it('follows movement and hides completed or unavailable cues',()=>{
  const s=mount(); s.source.position.x=-.4; s.update()
  expect(Number(s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!.dataset.x)).toBeLessThan(160)
  s.disable(); s.update(); expect(s.host.querySelector('.scene-object-cues')!.childElementCount).toBe(0)
})
it('does not move offscreen points to a misleading position inside the canvas',()=>{
  const s=mount(); s.source.position.x=100; s.update()
  expect(s.host.querySelector('[data-cue-role="source"]')).toBeNull()
  s.source.position.set(0,0,5); s.update(); expect(s.host.querySelector('[data-cue-role="source"]')).toBeNull()
})
it('hides a source whose parent is invisible and survives overlay resets',()=>{
  const s=mount(); const parent=new THREE.Group(); s.scene.add(parent); parent.add(s.source); parent.visible=false; s.update()
  expect(s.host.querySelector('[data-cue-role="source"]')).toBeNull()
  parent.visible=true; s.hit.replaceChildren(); s.update()
  expect(s.host.querySelector('[data-cue-role="source"]')).not.toBeNull()
})
it('uses the real object ray to choose cursor without changing game callbacks',()=>{
  const s=mount(); const move=(x:number)=>s.hit.dispatchEvent(new MouseEvent('pointermove',{bubbles:true,clientX:x,clientY:220}))
  move(170); expect(s.hit.style.cursor).toBe('grab')
  move(20); expect(s.hit.style.cursor).toBe('')
  const cue=s.source.userData.interactionCues[0]; cue.kind='tap'; s.update(); move(170); expect(s.hit.style.cursor).toBe('pointer')
})
it('releases DOM/listeners, restores cursor and handles detached canvases',()=>{
  const s=mount(); s.cues.dispose(); s.cues.dispose(); s.update()
  expect(s.host.querySelector('.scene-object-cues')).toBeNull()
  s.hit.dispatchEvent(new MouseEvent('pointermove',{bubbles:true,clientX:170,clientY:220})); expect(s.hit.style.cursor).toBe('')
  expect(()=>createInteractionCues(undefined,s.scene,new THREE.Camera()).dispose()).not.toThrow()
})
it('shows the destination while a real drag is active and clears presentation on cancellation',()=>{
  const s=mount()
  s.hit.dispatchEvent(new MouseEvent('pointerdown',{bubbles:true,clientX:170,clientY:220}))
  expect(s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!.dataset.dragging).toBe('true')
  expect(s.host.querySelector('[data-cue-role="target"]')).not.toBeNull()
  window.dispatchEvent(new MouseEvent('pointercancel'))
  expect(s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!.dataset.dragging).toBeUndefined()
  expect(s.hit.style.cursor).toBe('')
})
it('uses a direct tap marker when it is also a drag destination, then restores the destination when the tap is unavailable',()=>{
  const s=mount()
  const removeTap=addInteractionCue(s.target,{kind:'tap',label:'点这里',enabled:()=>true})
  s.update()
  expect(s.host.querySelector<HTMLElement>('[data-cue-role="target"]')!.hidden).toBe(true)
  expect(s.host.querySelectorAll('[data-cue-role="source"]')).toHaveLength(2)
  removeTap(); s.update()
  expect(s.host.querySelector<HTMLElement>('[data-cue-role="target"]')!.hidden).toBe(false)
  s.scene.remove(s.source); s.update()
  expect(s.host.querySelector('.scene-object-cues')!.childElementCount).toBe(0)
})
it('keeps a nearby drag destination visible while following closely spaced path points',()=>{
  const s=mount(); s.target.position.x=.08; s.update()
  const source=s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!
  const target=s.host.querySelector<HTMLElement>('[data-cue-role="target"]')!
  expect(Math.abs(Number(source.dataset.x)-Number(target.dataset.x))).toBeLessThan(24)
  expect(target.hidden).toBe(false)
  s.hit.dispatchEvent(new MouseEvent('pointerdown',{bubbles:true,clientX:170,clientY:220}))
  s.source.position.copy(s.target.position); s.target.position.x+=.08; s.update()
  expect(target.hidden).toBe(false)
})
it('keeps cue coordinates on the canvas when its positioned host has a border',()=>{
  const s=mount()
  s.host.getBoundingClientRect=()=>({left:5,top:15,width:330,height:410}) as DOMRect
  Object.defineProperties(s.host,{clientLeft:{value:5},clientTop:{value:5}})
  s.update()
  const layer=s.host.querySelector<HTMLElement>('.scene-object-cues')!
  expect(layer.style.left).toBe('0px');expect(layer.style.top).toBe('0px')
  expect(Number(s.host.querySelector<HTMLElement>('[data-cue-role="source"]')!.dataset.x)).toBeCloseTo(160)
})

it('puts the instruction in the Three scene and aims its leader toward the actual moving white point with standoff',()=>{
  const s=mount()
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  const leader=s.scene.getObjectByName('interaction-cue-leader') as Line2
  expect(board?.isSprite).toBe(true); expect(leader?.isLine2).toBe(true)
  expect(board.layers.test(s.source.layers)).toBe(false)
  const standoffFrom = (targetWorld: THREE.Vector3) => {
    const startPx = toScreen(lineStart(leader), s.camera)
    const endPx = toScreen(lineEnd(leader), s.camera)
    const anchorPx = toScreen(targetWorld, s.camera)
    const dist = Math.hypot(endPx.x - anchorPx.x, endPx.y - anchorPx.y)
    // End lies along the ray from startPx toward anchorPx, stopping short by CUE_LEADER_STANDOFF_PX.
    const total = Math.hypot(anchorPx.x - startPx.x, anchorPx.y - startPx.y)
    const seg = Math.hypot(endPx.x - startPx.x, endPx.y - startPx.y)
    return { dist, aligned: Math.abs(seg + dist - total) }
  }
  const initial = standoffFrom(new THREE.Vector3(0, 0, 0))
  expect(initial.dist).toBeCloseTo(CUE_LEADER_STANDOFF_PX, 1)
  expect(initial.aligned).toBeLessThan(0.25)
  s.source.position.set(-.4,.2,0); s.update()
  const moved = standoffFrom(s.source.getWorldPosition(new THREE.Vector3()))
  expect(moved.dist).toBeCloseTo(CUE_LEADER_STANDOFF_PX, 1)
  expect(moved.aligned).toBeLessThan(0.25)
  expect(s.host.style.getPropertyValue('--cue-guide-height')).toBe('')
})

it('keeps a long localized placard within the canvas and releases all of its GPU resources',()=>{
  const s=mount(), cue=s.source.userData.interactionCues[0]
  cue.label='Déplacez délicatement le petit objet vers le repère indiqué'; s.source.position.set(.9,.9,0); s.update()
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  const leader=s.scene.getObjectByName('interaction-cue-leader') as Line2
  const center=board.position.clone().project(s.camera)
  const right=board.position.clone().add(new THREE.Vector3(board.scale.x/2,0,0)).project(s.camera)
  expect(center.x-(right.x-center.x)).toBeGreaterThanOrEqual(-1)
  expect(right.x).toBeLessThanOrEqual(1)
  const texture=board.material.map!, disposeMap=vi.fn(), disposeMat=vi.fn(), disposeLine=vi.fn()
  texture.addEventListener('dispose',disposeMap); board.material.addEventListener('dispose',disposeMat); leader.geometry.addEventListener('dispose',disposeLine)
  s.disable(); s.update()
  expect(s.scene.getObjectByName('interaction-cue-placard')).toBeUndefined()
  expect(disposeMap).toHaveBeenCalledOnce(); expect(disposeMat).toHaveBeenCalledOnce(); expect(disposeLine).toHaveBeenCalledOnce()
})

it('hides the Three placard for a paused overlay and never creates one for compact instrument points',()=>{
  const s=mount(), layer=s.host.querySelector<HTMLElement>('.scene-object-cues')!
  layer.hidden=true; s.update()
  const root=s.scene.getObjectByName('interaction-cue-presentations')!
  expect(root.visible).toBe(false)
  layer.hidden=false; s.source.userData.interactionCues[0].compact=true; s.update()
  expect(s.scene.getObjectByName('interaction-cue-placard')).toBeUndefined()
  expect(s.host.querySelector('[data-cue-role="source"]')).not.toBeNull()
})

it('uses a clearly legible cased warm-ivory leader that stops short of the marker dot and hides when crowded',()=>{
  const s=mount()
  const leader=s.scene.getObjectByName('interaction-cue-leader') as Line2
  const mat=leader.material as LineMaterial
  expect(mat.linewidth).toBeGreaterThanOrEqual(3.5)
  expect(mat.linewidth).toBeLessThanOrEqual(5.0)
  expect(mat.color.getHex()).toBe(0xfff8ea)
  expect(mat.color.r).toBeGreaterThan(mat.color.g)
  expect(mat.color.g).toBeGreaterThan(mat.color.b)
  expect(mat.vertexColors).toBe(true)
  expect(mat.opacity).toBeCloseTo(0.95, 2)
  expect(mat.customProgramCacheKey()).toBe('cue-parchment-gold-leader-v2')

  const shader = { fragmentShader: 'void main() {\n\tgl_FragColor = vec4( diffuseColor.rgb, alpha );\n}' }
  mat.onBeforeCompile(shader as never, {} as never)
  expect(shader.fragmentShader).toContain('cueBorderMix')
  expect(shader.fragmentShader).toContain('cueStrokeAlpha')

  const colorStart = leader.geometry.getAttribute('instanceColorStart') as THREE.InterleavedBufferAttribute
  const colorEnd = leader.geometry.getAttribute('instanceColorEnd') as THREE.InterleavedBufferAttribute
  expect(colorStart.getX(0)).toBeGreaterThan(colorEnd.getX(0))
  expect(colorStart.getZ(0)).toBeGreaterThan(colorEnd.getZ(0))

  // On a very short canvas where the placard sits within 18px of the anchor, hide the leader so it never pokes through.
  s.canvas.getBoundingClientRect=()=>({left:10,top:20,width:140,height:72}) as DOMRect
  s.update()
  expect(leader.visible).toBe(false)
})

it('starts first-mount affordance immediately on mobile (entranceDelay = 0) with a short warm fade-in',()=>{
  const clock=vi.spyOn(performance,'now').mockReturnValue(0)
  const s=mount({active:true,reducedMotion:false})
  const board=s.scene.getObjectByName('interaction-cue-placard') as THREE.Sprite
  // Immediately starts fading in without any 0.9s blank delay.
  expect(board.material.opacity).toBe(0)
  clock.mockReturnValue(40); s.update()
  expect(board.material.opacity).toBeGreaterThan(0.25)
  // Placard fade-in completes smoothly within ~200-240ms.
  clock.mockReturnValue(240); s.update()
  expect(board.material.opacity).toBeCloseTo(1, 3)

  // Step crossfade with an active retiring placard still keeps a brief handover delay.
  clock.mockReturnValue(700); s.update()
  addInteractionCue(s.target,{kind:'tap',label:'下一步小物',enabled:()=>true})
  s.disable(); s.update()
  const placards=s.scene.getObjectByName('interaction-cue-presentations')!.children.filter(n=>n.name==='interaction-cue-placard') as THREE.Sprite[]
  const nextBoard=placards.find(p=>p!==board)!
  clock.mockReturnValue(750); s.update()
  expect(nextBoard.material.opacity).toBe(0)
  clock.mockReturnValue(900); s.update()
  expect(nextBoard.material.opacity).toBeGreaterThan(0)
})

it('paints a coral-source to mint-target arrow glyph when a drag cue has a destination',()=>{
  vi.stubGlobal('CanvasRenderingContext2D', class {})
  const strokes: string[]=[], fills: string[]=[]
  const ctx={
    font:'', textBaseline:'', lineWidth:1, lineCap:'', lineJoin:'', shadowColor:'', shadowBlur:0, shadowOffsetY:0,
    set fillStyle(v: string | CanvasGradient){ if(typeof v==='string') fills.push(v) },
    set strokeStyle(v: string | CanvasGradient){ if(typeof v==='string') strokes.push(v) },
    setTransform(){}, clearRect(){}, createLinearGradient(){ return { addColorStop(){} } as unknown as CanvasGradient },
    beginPath(){}, roundRect(){}, fill(){}, stroke(){}, save(){}, restore(){}, translate(){}, rotate(){},
    moveTo(){}, lineTo(){}, arc(){}, fillText(){},
    measureText(t: string){ return { width: t.length*12, actualBoundingBoxAscent:9, actualBoundingBoxDescent:3 } as TextMetrics },
  } as unknown as CanvasRenderingContext2D
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx as never)
  const s=mount()
  expect(fills).toContain('#f47e42')
  expect(strokes).toContain('#0b8779')

  fills.length=0; strokes.length=0
  s.source.userData.interactionCues[0].destination=undefined
  s.source.userData.interactionCues[0].direction=[0, 1]
  s.update()
  expect(fills).not.toContain('#f47e42')
  expect(strokes).toContain('#6e5148')
})

it('B changes only the held tap placard when two objects share a ready hint', () => {
  setInteractionVariant('B')
  try {
    const s = mount(), hint = document.createElement('p')
    const spec = s.source.userData.interactionCues[0]
    spec.kind = 'tap'; spec.destination = undefined
    addInteractionCue(s.target,{ kind:'tap',label:'第二个',enabled:()=>true })
    hint.className = 'scene-hint'; hint.textContent = '可以松手'
    s.hit.after(hint); s.update()
    const boards = s.scene.getObjectByName('interaction-cue-presentations')!.children
      .filter(n => n.name === 'interaction-cue-placard') as THREE.Sprite[]
    expect(boards.length).toBe(2)
    const textures = boards.map(b => b.material.map)
    s.hit.dispatchEvent(new MouseEvent('pointerdown',{bubbles:true,clientX:170,clientY:220}))
    hint.dataset.ready = 'true'; s.update()
    expect(boards[0]!.material.map).not.toBe(textures[0])
    expect(boards[1]!.material.map).toBe(textures[1])
  } finally { setInteractionVariant('A') }
})

it('B keeps the destination visible for 150ms after automatic handoff and cleans up on disposal', () => {
  setInteractionVariant('B')
  vi.useFakeTimers()
  try {
    const s = mount(), hint = document.createElement('p')
    s.hit.after(hint)
    const target = s.host.querySelector<HTMLElement>('[data-cue-role="target"]')!
    const arrive = () => hint.dispatchEvent(new Event('scene:drop-ready', {bubbles:true}))
    arrive(); s.disable(); s.update()
    const pulse = s.host.querySelector<HTMLElement>('[data-arrival]')!
    expect(pulse).not.toBeNull()
    expect(pulse.style.left).toBe(target.style.left)
    vi.advanceTimersByTime(149); expect(pulse.isConnected).toBe(true)
    vi.advanceTimersByTime(1); expect(pulse.isConnected).toBe(false)
    s.enable(); s.update(); arrive(); s.cues.dispose()
    expect(s.host.querySelector('[data-arrival]')).toBeNull()
  } finally { vi.useRealTimers(); setInteractionVariant('A') }
})

describe('idle gesture hints', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  const hand = () => document.querySelector<SVGSVGElement>('.scene-idle-gesture')
  const press = (el: Element, pointerId = 1) =>
    el.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true, clientX: 170, clientY: 220 }), { pointerId }))
  const release = (type = 'pointerup', pointerId = 1) =>
    window.dispatchEvent(Object.assign(new MouseEvent(type), { pointerId }))

  it('waits for three idle seconds, then follows the live source and destination without restarting', () => {
    const s = mount({ active: true, reducedMotion: false })
    vi.advanceTimersByTime(2000)
    s.source.position.x = -.2
    s.update()
    vi.advanceTimersByTime(999)
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(1)
    const hint = hand()!
    expect(hint.dataset.kind).toBe('drag')
    expect(hint.getAttribute('aria-hidden')).toBe('true')
    expect(hint.textContent?.trim()).toBe('')
    expect(hint.querySelector('.scene-idle-sign > path:last-child')?.getAttribute('stroke')).toBe('#08776d')
    expect(hint.querySelector('.scene-idle-slide > .scene-idle-palm > .scene-idle-press > rect')?.namespaceURI).toBe('http://www.w3.org/2000/svg')
    expect(hint.parentElement).toBe(s.host.querySelector('[data-cue-role="source"]'))
    expect(hint.style.getPropertyValue('--drag-x')).toBe('42px')
    expect(hint.style.getPropertyValue('--drag-y')).toBe('0px')
    s.source.position.set(0, 0, 0)
    s.target.position.set(0, .2, 0)
    s.update()
    expect(hand()).toBe(hint)
    expect(hint.style.getPropertyValue('--drag-x')).toBe('0px')
    const distance = 200 - Number(s.host.querySelector<HTMLElement>('[data-cue-role="target"]')!.dataset.y)
    expect(parseFloat(hint.style.getPropertyValue('--drag-y'))).toBeCloseTo(-distance)
    expect(hint.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('uses a declared screen direction, and never invents an upward path when the destination disappears', () => {
    const s = mount()
    const cue = s.source.userData.interactionCues[0]
    cue.direction = [-2, 0]
    s.update()
    vi.advanceTimersByTime(3000)
    expect(hand()!.style.getPropertyValue('--drag-x')).toBe('-42px')
    s.target.visible = false
    s.update()
    expect(hand()!.style.getPropertyValue('--drag-x')).toBe('-42px')
    delete cue.direction
    s.update()
    expect(hand()!.style.getPropertyValue('--drag-y')).toBe('0px')
    expect(hand()!.dataset.directed).toBe('false')
  })

  it('shows only the priority tap on a shared drop target, also in still mode, and resets on either action', () => {
    const s = mount()
    const remove = addInteractionCue(s.target, { kind: 'tap', label: '轻点眼圈', priority: 2, enabled: () => true })
    s.update()
    vi.advanceTimersByTime(3000)
    expect(s.host.querySelectorAll('.scene-idle-gesture')).toHaveLength(1)
    expect(hand()!.dataset.kind).toBe('tap')
    expect(hand()!.querySelector('.scene-idle-sign > path:last-child')?.getAttribute('stroke')).toBe('#b34b20')
    expect(hand()!.parentElement!.dataset.x).toBe(s.host.querySelector<HTMLElement>('[data-cue-role="target"]')!.dataset.x)
    expect(hand()!.closest('.scene-object-cues')!.getAttribute('data-motion')).toBe('still')
    press(s.hit)
    expect(hand()).toBeNull()
    s.update()
    vi.advanceTimersByTime(4000)
    expect(hand()).toBeNull()
    release('pointercancel')
    vi.advanceTimersByTime(2999)
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(1)
    expect(hand()!.dataset.kind).toBe('tap')
    remove()
    s.update()
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(3000)
    expect(hand()!.dataset.kind).toBe('drag')
  })

  it('stays off throughout tap contact, assisted starts and a handover with a second finger still down', () => {
    const s = mount()
    s.source.userData.interactionCues[0].kind = 'tap'
    s.update()
    vi.advanceTimersByTime(3000)
    press(s.hit)
    expect(hand()).toBeNull()
    s.hit.addEventListener('pointerdown', e => e.stopPropagation(), { once: true })
    press(s.hit, 2)
    s.disable()
    addInteractionCue(s.target, { kind: 'drag', direction: [-1, 0], label: '穿环左绕', enabled: () => true })
    s.update()
    release()
    vi.advanceTimersByTime(5000)
    expect(hand()).toBeNull()
    release('pointerup', 2)
    vi.advanceTimersByTime(2999)
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(1)
    expect(hand()!.style.getPropertyValue('--drag-x')).toBe('-42px')
    release('pointerup', 3)
    expect(hand()).not.toBeNull()
  })

  it('waits again when the same cue changes instruction or switches from drag to tap to rotate', () => {
    const s = mount()
    const cue = s.source.userData.interactionCues[0]
    vi.advanceTimersByTime(2900)
    cue.label = '下一步'
    s.update()
    vi.advanceTimersByTime(2999)
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(1)
    expect(hand()).not.toBeNull()
    cue.kind = 'tap'
    s.update()
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(3000)
    expect(hand()!.dataset.kind).toBe('tap')
    cue.kind = 'rotate'
    s.update()
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(2999)
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(1)
    expect(hand()!.dataset.kind).toBe('rotate')
    expect(hand()!.dataset.directed).toBe('false')
    expect(hand()!.querySelector('.scene-idle-sign path')!.getAttribute('d')).toContain('A18 18')
    expect(hand()!.closest('.scene-object-cues')!.getAttribute('data-motion')).toBe('still')
  })

  it('keeps a single rotation on the moving primary point and withdraws it during contact and handover', () => {
    const s = mount({ active: true, reducedMotion: false })
    const turn = { kind: 'rotate' as const, label: '转动', priority: 3, enabled: () => true, direction: [-1, 0] as [number, number] }
    const remove = addInteractionCue(s.target, turn)
    s.update()
    vi.advanceTimersByTime(3000)
    const svg = hand()!
    expect(s.host.querySelectorAll('.scene-idle-gesture')).toHaveLength(1)
    expect(svg.dataset.kind).toBe('rotate')
    expect(svg.dataset.directed).toBe('true')
    const arrow = svg.querySelector('.scene-idle-sign')!
    expect(arrow.getAttribute('transform')).toBe('rotate(180)')
    expect(arrow.querySelector('path')!.getAttribute('d')).toContain('A35 35')
    const x = svg.parentElement!.dataset.x
    s.target.position.x -= .2
    turn.direction = [0, -1]
    s.update()
    expect(hand()).toBe(svg)
    expect(svg.parentElement!.dataset.x).not.toBe(x)
    expect(arrow.getAttribute('transform')).toBe('rotate(-90)')
    press(s.hit)
    expect(hand()).toBeNull()
    release()
    vi.advanceTimersByTime(3000)
    expect(hand()!.dataset.kind).toBe('rotate')
    remove()
    s.update()
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(3000)
    expect(hand()!.dataset.kind).toBe('drag')
  })

  it('keeps both placards clear of a central umbrella handle and its turning hand', () => {
    const s = mount()
    const width = 346, height = 332
    s.canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width, height }) as DOMRect
    const location = (y: number) => new THREE.Vector3(0, 1 - 2 * y / height, .95).unproject(s.camera)
    s.source.position.copy(location(128))
    s.target.position.copy(location(187))
    const handle = new THREE.Object3D()
    handle.position.copy(location(252))
    s.scene.add(handle)
    addInteractionCue(handle, {
      kind: 'rotate', direction: [1, 0], priority: 3, enabled: () => true,
      label: '按住伞柄自由转动查看；也可直接沿伞轴把木环移到下方提示标记，收拢纸伞。',
    })
    const hint = document.createElement('p')
    hint.className = 'scene-hint'
    hint.dataset.placementInspection = 'true'
    hint.title = '双指拖动可转动查看。'
    s.hit.after(hint)
    s.update()
    vi.advanceTimersByTime(3000)
    expect(hand()!.dataset.kind).toBe('rotate')
    const boards = s.scene.getObjectByName('interaction-cue-presentations')!.children
      .filter(node => node.name === 'interaction-cue-placard')
    expect(boards).toHaveLength(2)
    for (const board of boards) {
      const edge = board.position.clone().addScaledVector(new THREE.Vector3(0, 1, 0), -board.scale.y / 2)
      expect(toScreen(edge, s.camera, width, height).y).toBeLessThan(252 - 10)
    }
  })

  it('does not carry idle time across an exit, pause, hidden layer, ready feedback or quiet ending', () => {
    const motion = { active: true, reducedMotion: false }
    const s = mount(motion)
    const overlay = s.host.querySelector<HTMLElement>('.scene-overlay-host')!
    const layer = s.host.querySelector<HTMLElement>('.scene-object-cues')!
    const hint = document.createElement('p')
    hint.className = 'scene-hint'
    overlay.append(hint)
    vi.advanceTimersByTime(3000)
    for (const block of [
      (v: boolean) => v ? s.disable() : s.enable(),
      (v: boolean) => { motion.active = !v },
      (v: boolean) => { layer.hidden = v },
      (v: boolean) => { s.source.visible = !v },
      (v: boolean) => { s.source.position.x = v ? 100 : 0 },
      (v: boolean) => overlay.toggleAttribute('inert', v),
      (v: boolean) => overlay.toggleAttribute('data-quiet-ending', v),
      (v: boolean) => { hint.dataset.ready = String(v) },
      (v: boolean) => { hint.dataset.dropReady = String(v) },
    ]) {
      expect(hand()).not.toBeNull()
      block(true)
      s.update()
      expect(hand()).toBeNull()
      vi.advanceTimersByTime(3500)
      expect(hand()).toBeNull()
      block(false)
      s.update()
      vi.advanceTimersByTime(2999)
      expect(hand()).toBeNull()
      vi.advanceTimersByTime(1)
    }
  })

  it('rechecks eligibility on a stopped render loop and cleans up delayed work on disposal', () => {
    const s = mount()
    s.disable()
    vi.advanceTimersByTime(3000)
    expect(hand()).toBeNull()
    s.enable()
    s.update()
    vi.advanceTimersByTime(3000)
    expect(hand()).not.toBeNull()
    window.dispatchEvent(new Event('blur'))
    s.update()
    vi.advanceTimersByTime(3000)
    expect(hand()).toBeNull()
    window.dispatchEvent(new Event('focus'))
    vi.advanceTimersByTime(2999)
    expect(hand()).toBeNull()
    s.cues.dispose()
    vi.advanceTimersByTime(3000)
    expect(hand()).toBeNull()
  })

  it('handles visibility loss during contact and quiet overlays even without another scene frame', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    const s = mount()
    const overlay = s.host.querySelector<HTMLElement>('.scene-overlay-host')!
    press(s.hit)
    hidden.mockReturnValue(true)
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(4000)
    expect(hand()).toBeNull()
    hidden.mockReturnValue(false)
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(2999)
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(1)
    expect(hand()).not.toBeNull()
    overlay.dataset.quietEnding = 'true'
    await Promise.resolve()
    expect(hand()).toBeNull()
    vi.advanceTimersByTime(4000)
    expect(hand()).toBeNull()
    delete overlay.dataset.quietEnding
    await Promise.resolve()
    vi.advanceTimersByTime(3000)
    expect(hand()).not.toBeNull()
  })

  it('keeps one static hint under system reduced motion and stops immediately on a press before the deadline', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    const s = mount({ active: true, reducedMotion: false })
    vi.advanceTimersByTime(2900)
    press(s.hit)
    vi.advanceTimersByTime(3100)
    expect(hand()).toBeNull()
    release()
    vi.advanceTimersByTime(3000)
    expect(hand()!.closest('.scene-object-cues')!.getAttribute('data-motion')).toBe('still')
    s.cues.dispose()
    expect(hand()).toBeNull()
    window.dispatchEvent(new Event('focus'))
    expect(vi.getTimerCount()).toBe(0)
  })
})

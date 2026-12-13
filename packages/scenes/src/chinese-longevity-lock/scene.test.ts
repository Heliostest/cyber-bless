// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import * as Gestures from '@wbr/gestures'
import * as Shared from '@wbr/shared'
import type { SceneContext, SceneInstance } from '../contract'
import type { InteractionCue } from '@wbr/scene-runtime/interaction-cues'
import * as mod from './index'
import { createLongevityLockModel } from './model'


// Keep real Three geometry, intersections and cues; replace only GPU work.
const rendered = vi.hoisted(() => ({ scene: null as unknown, camera: null as unknown, renderer: null as unknown, render: vi.fn(), metadata: null as null | {id:string;label:string} }))
vi.mock('three', async original => {
  const actual = await original<typeof import('three')>()
  class WebGLRenderer {
    domElement: HTMLCanvasElement
    shadowMap = { enabled: false, type: 0 }
    dispose = vi.fn(); forceContextLoss = vi.fn()
    constructor({ canvas }: { canvas: HTMLCanvasElement }) { this.domElement = canvas; rendered.renderer = this }
    setSize() {} setPixelRatio() {} setClearColor() {}
  }
  return { ...actual, WebGLRenderer }
})
vi.mock('@wbr/scene-runtime/debug-render-style', async () => {
  const { createInteractionCues } = await import('@wbr/scene-runtime/interaction-cues')
  return { createDebugRenderStyle(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, metadata:{id:string;label:string}) {
    rendered.metadata=metadata
    rendered.scene = scene; rendered.camera = camera
    const cues = createInteractionCues(renderer.domElement, scene, camera)
    const render = vi.fn(() => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); cues.update() }); rendered.render = render
    return { setStyle() {}, resize() {}, render, dispose() { cues.dispose() } }
  } }
})
const instances: SceneInstance[] = []
afterEach(() => { instances.splice(0).forEach(s => s.dispose()); document.body.replaceChildren(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
function mount(at = 0, extra: Partial<SceneContext> = {}, width = 390, completeInspection = true, stageHeight?: number) {
  const height = stageHeight ?? (width === 1280 ? 600 : width === 284 ? 390 : 408), left = 17, top = 91
  const host = document.createElement('div'), canvas = document.createElement('canvas'), overlay = document.createElement('div')
  host.append(canvas, overlay); document.body.append(host)
  Object.defineProperties(canvas, { clientWidth: { value: width }, clientHeight: { value: height } })
  canvas.getBoundingClientRect = () => ({ left, top, width, height }) as DOMRect
  const progress: number[] = [], saveWish = vi.fn(), complete = vi.fn(), haptic = vi.fn()
  overlay.addEventListener('scene:complete', complete)
  let resizeObserved = () => {}
  vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resizeObserved = callback } observe() {} disconnect() {} })
  const instance = mod.create({ canvas, overlay, gestures: Gestures, shared: Shared, initialProgress: at,
    onProgress: n => progress.push(n), saveWish, haptic, isSoundEnabled: () => false, ...extra })
  instances.push(instance); instance.start(); instance.update(.025)
  const scene = rendered.scene as THREE.Scene, camera = rendered.camera as THREE.Camera
  const hit = overlay.querySelector<HTMLElement>('.scene-hit-layer')!, button = overlay.querySelector<HTMLButtonElement>('button')!
  if (hit) { hit.setPointerCapture = () => {}; hit.releasePointerCapture = () => {} }
  const point = (name: string, anchor: [number, number, number] = [0, 0, 0]): [number, number] => {
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true)
    const p = scene.getObjectByName(name)!.localToWorld(new THREE.Vector3(...anchor)).project(camera)
    return [left + (p.x + 1) * width / 2, top + (1 - p.y) * height / 2]
  }
  const run = (seconds = 2.8) => { for (let t = 0; t < seconds; t += .025) instance.update(.025) }
  // Placement regressions traverse the real closeup before testing the original carry flow.
  if (completeInspection && !(Number.isFinite(at) && Math.floor(at) >= 3)) { button.click(); run(.7); button.click(); run(.6) }
  return { instance, scene, camera, host, overlay, hit, button, point, run, progress, saveWish, complete, haptic, resize: () => resizeObserved() }
}
function event(el: HTMLElement, type: string, [clientX, clientY]: [number, number], pointerId = 1) {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(e, { clientX, clientY, pointerId, pointerType: 'touch', button: 0 }); el.dispatchEvent(e)
}
const targetName = (at: number) => ['longevity-carrier','longevity-carrier','longevity-carrier'][at]!
// The carrier's real contact anchor on the lock face, as the scene's drag cue uses it.
const LOCK_ANCHOR = createLongevityLockModel().anchors[2]!
const anchor = (at: number): [number, number, number] => LOCK_ANCHOR
const delta = (at: number): [number, number] => [[0,-60],[60,0],[0,60]][at] as [number,number]
function drag(s: ReturnType<typeof mount>, at: number, dx: number, dy: number, run = true) {
  const p = s.point(targetName(at), anchor(at)); event(s.hit, 'pointerdown', p)
  for (let i = 1; i <= 8; i++) event(s.hit, 'pointermove', [p[0] + dx * i / 8, p[1] + dy * i / 8])
  event(s.hit, 'pointerup', [p[0] + dx, p[1] + dy]); if (run) s.run()
}
function step(s: ReturnType<typeof mount>, at: number, run = true) { if(at < 3) drag(s, at, ...placementDelta(s, at), run) }
function placementDelta(s: ReturnType<typeof mount>, at: number): [number,number] {
  let cue = cues(s).find(item => item.cue.destination)?.cue
  if (!cue) s.scene.traverse(object => { cue ??= (object.userData.interactionCues as InteractionCue[] | undefined)?.find(item => item.destination) })
  if (!cue?.destination) return [0, 0]
  const destination = typeof cue.destination === 'function' ? cue.destination() : cue.destination.getWorldPosition(new THREE.Vector3())
  const goal = destination.clone().project(s.camera), rect = s.host.querySelector('canvas')!.getBoundingClientRect(), source = s.point(targetName(at), anchor(at))
  return [rect.left + (goal.x + 1) * rect.width / 2 - source[0], rect.top + (1 - goal.y) * rect.height / 2 - source[1]]
}

function cues(s: ReturnType<typeof mount>) {
  const list: { object: THREE.Object3D; cue: InteractionCue }[] = []
  s.scene.traverse(object => { for (const cue of object.userData.interactionCues ?? []) if (cue.enabled()) list.push({ object, cue }) })
  return list
}
// Destination input replaces the former fixed-direction test driver.
function spatialDelta(s: ReturnType<typeof mount>, at: number): [number, number] {
  const cue = cues(s).find(x => x.cue.destination)?.cue
  if (!cue?.destination) return placementDelta(s, at)
  const destination = typeof cue.destination === 'function' ? cue.destination() : cue.destination.getWorldPosition(new THREE.Vector3())
  const q = destination.clone().project(s.camera), rect = s.host.querySelector('canvas')!.getBoundingClientRect(), p = s.point(targetName(at), anchor(at))
  return [rect.left + (q.x + 1) * rect.width / 2 - p[0], rect.top + (1 - q.y) * rect.height / 2 - p[1]]
}

function first(s: ReturnType<typeof mount>, p: THREE.Vector3) {
  const q = p.clone().project(s.camera), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(q.x, q.y), s.camera)
  const meshes: THREE.Object3D[] = []
  s.scene.traverseVisible(o => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    if (materials.some(m => m.visible && (!m.transparent || m.opacity >= 1))) meshes.push(o)
  })
  return { q, object: ray.intersectObjects(meshes, false)[0]?.object }
}


describe('Silver longevity lock gift presentation', () => {
  it('uses Longevity lock blessing identity for the visible title, accessible steps and default style registration',()=>{
    const s=mount()
    expect(s.overlay.querySelector('.scene-title')?.textContent).toBe('银锁寄安')
    expect(s.overlay.querySelector('[aria-label="银锁寄安步骤"]')).not.toBeNull()
    expect(rendered.metadata).toEqual({id:'chinese-longevity-lock',label:'银锁寄安'})
  })
  it.each([false,true])('lifts the prepared necklace, moves it right into the case and sets it down, reduced=%s', reduced => {
    const s=mount(0,{isReducedMotion:()=>reduced})
    step(s,0,false); if(!reduced) expect(s.progress).toEqual([]); s.run(); expect(s.progress).toEqual([3])
    s.button.click(); s.run(); expect(s.complete).toHaveBeenCalledOnce(); expect(s.saveWish).not.toHaveBeenCalled()
  })
  it('completes every legacy checkpoint into identical final transforms', () => {
    for (const checkpoint of [0,1,2]) {
      const normal = mount(checkpoint), reduced = mount(checkpoint, { isReducedMotion: () => true }), restored = mount(3)
      step(normal,checkpoint); step(reduced,checkpoint)
      normal.scene.updateMatrixWorld(true); reduced.scene.updateMatrixWorld(true); restored.scene.updateMatrixWorld(true)
      normal.scene.getObjectByName('longevity-subject')!.traverse(object => {
        for (const other of [reduced,restored]) {
          const counterpart = other.scene.getObjectByName(object.name)!
          object.matrixWorld.elements.forEach((value,index) => expect(value,object.name).toBeCloseTo(counterpart.matrixWorld.elements[index],9))
          const geometry = (object as THREE.Mesh).geometry, otherGeometry = (counterpart as THREE.Mesh).geometry
          if (geometry?.attributes.position) expect(Array.from(geometry.attributes.position.array),object.name).toEqual(Array.from(otherGeometry.attributes.position!.array))
        }
      })
      normal.instance.dispose(); reduced.instance.dispose(); restored.instance.dispose()
    }
  })

  it('offers 44px native keyboard actions, physical input and no wish form or entry feedback', () => {
    const s = mount(); expect(s.hit).not.toBeNull(); expect(s.button.type).toBe('button')
    expect(s.button.style.minWidth).toBe('44px'); expect(s.button.style.minHeight).toBe('44px'); expect(s.overlay.querySelector('input,form')).toBeNull()
    expect(s.progress).toEqual([]); expect(s.haptic).not.toHaveBeenCalled(); expect(s.saveWish).not.toHaveBeenCalled()
    s.button.click(); expect(s.progress).toEqual([]); s.run(); expect(s.progress).toEqual([3])
  })
  it('plays one optional terminal acceptance tone and closes audio once', () => {
    const frequencies: number[] = [], peaks: number[] = []; let closed = 0
    class AudioBoundary {
      state = 'running'; currentTime = 0; destination = {}
      close() { closed++; return Promise.resolve() }
      createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(n: number) { if(n > .0001) peaks.push(n) } }, connect(next: unknown) { return next } } }
      createOscillator() { return { type: 'sine', frequency: { setValueAtTime(n: number) { frequencies.push(n) } }, connect(next: unknown) { return next }, start() {}, stop() {} } }
    }
    vi.stubGlobal('AudioContext',AudioBoundary)
    const silent = mount(0,{isSoundEnabled:()=>false}); step(silent,0); expect(frequencies).toEqual([])
    const audible = mount(1,{isSoundEnabled:()=>true}); step(audible,1,false); expect(frequencies).toEqual([]); audible.run()
    expect(frequencies).toEqual([440]); expect(peaks).toEqual([.003])
    const returning = mount(3,{returning:true,isSoundEnabled:()=>true}); returning.run(); expect(frequencies).toEqual([440])
    audible.button.click(); audible.run(); expect(frequencies).toEqual([440])
    silent.instance.dispose(); audible.instance.dispose(); audible.instance.dispose(); returning.instance.dispose(); expect(closed).toBe(1)
  })

  it.each([0, 1, 2])('rejects a nonfinite move even when the final release is valid at %i', at => {
    const s = mount(at, { isReducedMotion: () => true }), p = s.point(targetName(at), anchor(at)), [dx, dy] = placementDelta(s, at)
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [NaN, p[1]])
    event(s.hit, 'pointermove', [p[0] + dx, p[1] + dy]); event(s.hit, 'pointerup', [p[0] + dx, p[1] + dy]); s.run()
    expect(s.progress).toEqual([]); expect(s.button.disabled).toBe(false); step(s, at); expect(s.progress).toEqual([3])
  })
  it.each([0, 1, 2, 3])('silently restores ordinary and returning checkpoint %i', at => {
    for (const returning of [false, true]) {
      const s = mount(at, { returning, isReducedMotion: () => true }, 390, false); s.run()
      expect(s.progress).toEqual([]); expect(s.complete).not.toHaveBeenCalled(); expect(s.haptic).not.toHaveBeenCalled(); expect(s.saveWish).not.toHaveBeenCalled()
      expect(cues(s).map(x => x.cue.kind)).toEqual(at < 3 ? ['tap'] : []); expect(s.button.hidden).toBe(at === 3)
      if (at < 3) { s.button.click(); s.run(.7); s.button.click(); s.run(.6) }
      for (let i = at; i < 3; i++) s.button.click()
      expect(s.progress).toEqual(at < 3 ? [3] : []); expect(s.saveWish).not.toHaveBeenCalled(); s.instance.dispose()
    }
  })
  it.each([284, 350, 1280])('frames every subject vertex and exposes the first reachable material cue at width %i', width => {
    for (const at of [0, 1, 2, 3]) {
      const s = mount(at, { isReducedMotion: () => true }, width); s.scene.updateMatrixWorld(true)
      s.scene.getObjectByName('longevity-subject')!.traverse(o => {
        const m = o as THREE.Mesh; if (!m.geometry) return
        const pos = m.geometry.getAttribute('position'), bounds = new THREE.Box3(), p = new THREE.Vector3()
        for (let i = 0; i < pos.count; i++) bounds.expandByPoint(p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).project(s.camera))
        expect(Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x), Math.abs(bounds.min.y), Math.abs(bounds.max.y)), m.name).toBeLessThan(.97)
      })
      for (const { object, cue } of cues(s)) {
        const hit = first(s, object.localToWorld(new THREE.Vector3(...(cue.anchor ?? [0, 0, 0]))))
        expect(hit.object && (object === hit.object || object.getObjectById(hit.object.id) === hit.object), `first reachable material cue ${object.name}`).toBe(true); expect(Math.abs(hit.q.x)).toBeLessThan(.97); expect(Math.abs(hit.q.y)).toBeLessThan(.97)
      }
      if (at < 3) step(s, at); expect(s.progress).toEqual(at < 3 ? [3] : []); s.instance.dispose()
    }
  })
  it.each(['pointercancel', 'lostpointercapture', 'blur', 'pause'])('cancels %s without progress or stale position/rotation', kind => {
    for (const at of [0, 1, 2]) {
      let active = true; const s = mount(at, { isActive: () => active }), pivot = s.scene.getObjectByName(targetName(at))!, home = pivot.position.clone(), scale = pivot.scale.clone(), rotation = pivot.quaternion.clone(), p = s.point(targetName(at), anchor(at)), [dx, dy] = placementDelta(s, at)
      // Sample a small held displacement of the held necklace carrier before release.
      const fraction=.5
      event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + dx * fraction, p[1] + dy * fraction]); const frames = rendered.render.mock.calls.length
      expect(pivot.position.distanceTo(home)+pivot.quaternion.angleTo(rotation)).toBeGreaterThan(.002)
      if (kind === 'pause') { active = false; s.instance.update(.05); s.instance.update(.05); expect(rendered.render.mock.calls.length).toBe(frames) }
      else if (kind === 'blur') window.dispatchEvent(new Event('blur')); else event(s.hit, kind, p)
      event(s.hit, 'pointerup', [p[0] + dx, p[1] + dy]); s.run(); expect(s.progress).toEqual([]); expect(pivot.position.distanceTo(home)).toBeLessThan(.00001); expect(pivot.quaternion.angleTo(rotation)).toBeLessThan(.00001); expect(pivot.scale.distanceTo(scale)).toBeLessThan(.00001)
      if (kind === 'blur') window.dispatchEvent(new Event('focus')); active = true; s.instance.update(.025); step(s, at); expect(s.progress).toEqual([3]); s.instance.dispose()
    }
  })
  it.each([284, 350, 1280])('keeps all subject vertices in frame during each three gift placement paths at width %i', width => {
    for (const at of [0, 1, 2]) {
      const s = mount(at, {}, width), p = s.point(targetName(at), anchor(at)), [dx, dy] = placementDelta(s, at)
      const check = () => {
        s.scene.updateMatrixWorld(true); let extent = 0
        s.scene.getObjectByName('longevity-subject')!.traverse(o => {
          const m = o as THREE.Mesh; if (!m.geometry) return
          const positions = m.geometry.getAttribute('position'), vertex = new THREE.Vector3()
          for (let i = 0; i < positions.count; i++) { vertex.fromBufferAttribute(positions, i).applyMatrix4(m.matrixWorld).project(s.camera); extent = Math.max(extent, Math.abs(vertex.x), Math.abs(vertex.y)) }
        })
        expect(extent).toBeLessThan(.97)
      }
      event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + dx / 2, p[1] + dy / 2]); check()
      event(s.hit, 'pointermove', [p[0] + dx, p[1] + dy]); check(); event(s.hit, 'pointerup', [p[0] + dx, p[1] + dy])
      for (let i = 0; i < 115; i++) { s.instance.update(.025); check() }
      expect(s.progress).toEqual([3]); s.instance.dispose()
    }
  })
  it.each([0, 1, 2])('freezes accepted motion and input while paused at %i', at => {
    let active = true; const s = mount(at, { isActive: () => active }); step(s, at, false); expect(s.button.disabled).toBe(true); expect(s.hit.style.pointerEvents).toBe('none')
    s.button.click(); for (const dt of [NaN, Infinity, -10, 100000]) s.instance.update(dt); expect(s.progress).toEqual([])
    active = false; const pivot = s.scene.getObjectByName(targetName(at))!, pose = pivot.position.clone(), rotation = pivot.quaternion.clone(), frames = rendered.render.mock.calls.length
    s.run(2); expect(rendered.render.mock.calls.length).toBe(frames); expect(pivot.position.distanceTo(pose)).toBeLessThan(.00001); expect(pivot.quaternion.angleTo(rotation)).toBeLessThan(.00001); expect(s.progress).toEqual([])
    active = true; s.run(); expect(s.progress).toEqual([3])
  })
  it.each([0, 1, 2])('rejects a target behind another opaque object at %i', at => {
    const s = mount(at, { isReducedMotion: () => true }), blocker = new THREE.Mesh(new THREE.PlaneGeometry(.85, .85), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    blocker.position.lerpVectors(s.scene.getObjectByName(targetName(at))!.localToWorld(new THREE.Vector3(...anchor(at))), s.camera.position, .15)
    blocker.quaternion.copy(s.camera.quaternion); s.scene.add(blocker); s.scene.updateMatrixWorld(true); step(s, at); expect(s.progress).toEqual([])
    blocker.removeFromParent(); blocker.geometry.dispose(); blocker.material.dispose(); step(s, at); expect(s.progress).toEqual([3])
  })
  it.each([0, 1, 2])('preserves pointer ownership through prepareFeedback input on and outside the hit layer at %i', at => {
    for (const outside of [false, true]) for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) {
      let attack = () => {}; const s = mount(at, { isReducedMotion: () => true, prepareFeedback: () => attack() })
      attack = () => event(outside ? document.body : s.hit, type, [1, 1]); step(s, at); expect(s.progress, `${outside} ${type}`).toEqual([3]); s.instance.dispose()
    }
  })
  it.each([0, 1, 2])('invalidates prepared pointer and keyboard input on every pause/resume boundary at %i', at => {
    for (const keyboard of [false, true]) {
      let attack = () => {}, active = true; const s = mount(at, { isReducedMotion: () => true, isActive: () => active, prepareFeedback: () => attack() })
      attack = () => { active = false; s.instance.update(0); active = true; s.instance.update(0) }
      for (let i = 0; i < 2; i++) { keyboard ? s.button.click() : step(s, at); expect(s.progress).toEqual([]) }
      attack = () => {}; keyboard ? s.button.click() : step(s, at); expect(s.progress).toEqual([3]); s.instance.dispose()
    }
  })
  it.each(['prepareFeedback', 'haptic', 'onProgress'] as const)('blocks synchronous %s step skipping and update reentry', callback => {
    let attack = () => {}; const seen: number[] = [], s = mount(0, { isReducedMotion: () => true, [callback]: () => attack(), onProgress: n => { seen.push(n); if (callback === 'onProgress') attack() } })
    attack = () => { s.button.click(); step(s, 0); step(s, 1); s.instance.update(100) }
    s.button.click(); expect(seen).toEqual([3]); s.button.click(); expect(seen).toEqual([3]); s.button.click(); expect(seen).toEqual([3]); expect(s.complete).toHaveBeenCalledOnce()
  })
  it.each([0,1,2])('rejects a second touch outside the picked object at %i', at => {
    const s = mount(at, { isReducedMotion: () => true }), p = s.point(targetName(at), anchor(at))
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointerdown', [1, 1], 2); event(s.hit, 'pointermove', [p[0]+placementDelta(s, at)[0], p[1]+placementDelta(s, at)[1]]); event(s.hit, 'pointerup', [p[0]+placementDelta(s, at)[0], p[1]+placementDelta(s, at)[1]]); event(s.hit, 'pointerup', [1, 1], 2)
    expect(s.progress).toEqual([]); step(s, at); expect(s.progress).toEqual([3])
  })
  it.each(['prepareFeedback', 'haptic', 'onProgress'] as const)('stops after %s pauses or disposes the scene', callback => {
    for (const mode of ['pause', 'dispose']) {
      let active = true, destroy = () => {}; const s = mount(0, { isReducedMotion: () => true, isActive: () => active, [callback]: () => { if (mode === 'pause') active = false; else destroy() } })
      destroy = () => s.instance.dispose(); const frames = rendered.render.mock.calls.length; s.button.click(); s.instance.update(.1); s.button.click(); expect(rendered.render.mock.calls.length).toBe(frames)
      if (mode === 'dispose') expect(s.overlay.childElementCount).toBe(0); s.instance.dispose()
    }
  })
  it.each(['onProgress', 'haptic'] as const)('invalidates terminal completion after a synchronous %s pause/resume', callback => {
    let active = true, attack = () => {}; const s = mount(2, { isActive: () => active, [callback]: () => attack() })
    attack = () => { active = false; s.instance.update(0); active = true; s.instance.update(0) }
    step(s, 2); expect(s.complete).not.toHaveBeenCalled(); expect(s.button.hidden).toBe(true)
    if (callback === 'onProgress') expect(s.haptic).not.toHaveBeenCalled()
  })
  it.each([NaN, Infinity, -9])('normalizes invalid restoration %s without reporting progress', initial => {
    const s = mount(initial, { isReducedMotion: () => true }); s.instance.start(); s.instance.update(NaN); expect(s.progress).toEqual([]); s.button.click(); expect(s.progress).toEqual([3])
  })
  it('removes all matching pointer callback guards exactly once', () => {
    const added = vi.spyOn(EventTarget.prototype, 'addEventListener'), removed = vi.spyOn(EventTarget.prototype, 'removeEventListener'), windowAdded = vi.spyOn(window, 'addEventListener'), windowRemoved = vi.spyOn(window, 'removeEventListener'), s = mount()
    const guards = added.mock.calls.filter(([type, , options], i) => added.mock.contexts[i] === s.hit && options === true && ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'].includes(type))
    expect(guards).toHaveLength(5); s.instance.dispose(); s.instance.dispose()
    for (const [type, listener, options] of guards) {
      expect(removed.mock.calls.filter(([t, l, o], i) => removed.mock.contexts[i] === s.hit && t === type && l === listener && o === options)).toHaveLength(1)
      expect(windowAdded.mock.calls.filter(([t, l, o]) => t === type && l === listener && o === options)).toHaveLength(1)
      expect(windowRemoved.mock.calls.filter(([t, l, o]) => t === type && l === listener && o === options)).toHaveLength(1)
    }
  })
  it('releases capture, geometry, materials, cues and DOM once and rejects retained inputs after disposal', () => {
    const s = mount(2), resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>(), cued: THREE.Object3D[] = []
    s.scene.traverse(o => { if (o.userData.interactionCues?.length) cued.push(o); const m = o as THREE.Mesh; if (m.geometry) resources.add(m.geometry); for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) { resources.add(mat); const map = (mat as THREE.MeshStandardMaterial).map; if (map) resources.add(map) } })
    const freed = new Map<unknown, number>(); resources.forEach(r => r.addEventListener('dispose', () => freed.set(r, (freed.get(r) ?? 0) + 1)))
    const p = s.point(targetName(2), anchor(2)), release = vi.fn(); s.hit.releasePointerCapture = release; event(s.hit, 'pointerdown', p)
    const renderer = rendered.renderer as THREE.WebGLRenderer, frames = rendered.render.mock.calls.length; s.instance.dispose(); s.instance.dispose(); s.button.click(); event(s.hit, 'pointerup', p); s.instance.start(); s.instance.update(10)
    expect(release).toHaveBeenCalledExactlyOnceWith(1); expect(s.progress).toEqual([]); expect(s.saveWish).not.toHaveBeenCalled(); expect(rendered.render.mock.calls.length).toBe(frames)
    expect(freed.size).toBe(resources.size); expect([...freed.values()].every(n => n === 1)).toBe(true); expect(renderer.dispose).toHaveBeenCalledOnce(); expect(renderer.forceContextLoss).toHaveBeenCalledOnce()
    expect(s.overlay.childElementCount).toBe(0); expect(s.host.querySelector('.scene-object-cues')).toBeNull(); for (const o of cued) expect(o.userData.interactionCues).toEqual([])
  })
})


describe('continuous final placement', () => {
  it.each([0,1,2])('places directly at the final destination from legacy checkpoint %i', at => {
    const s = mount(at, { isReducedMotion: () => true });
    step(s, at);
    expect(s.progress).toEqual([3]);
    expect(s.complete).toHaveBeenCalledOnce();
  });
  it.each([0,1,2])('keeps a released inspection position without advancing checkpoint %i', at => {
    const s = mount(at, { isReducedMotion: () => true });
    const object = s.scene.getObjectByName(targetName(at))!, home = object.getWorldPosition(new THREE.Vector3()), p = s.point(targetName(at), anchor(at));
    const [dx,dy] = placementDelta(s,at), end: [number,number] = [p[0]+dx*.1,p[1]+dy*.1];
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', end); event(s.hit, 'pointerup', end);
    expect(s.progress).toEqual([]);
    expect(object.getWorldPosition(new THREE.Vector3()).distanceTo(home)).toBeGreaterThan(.001);
  });
});


describe('inspection and parked input safety', () => {
  it.each([0,1,2])('turns a picked object freely without committing legacy checkpoint %i', at => {
    const s=mount(at,{isReducedMotion:()=>true}), object=s.scene.getObjectByName(targetName(at))!, before=object.getWorldQuaternion(new THREE.Quaternion()), p=s.point(targetName(at),anchor(at))
    const inspect=(type:string,x:number,y:number)=>{const e=new Event(type,{bubbles:true,cancelable:true});Object.assign(e,{clientX:x,clientY:y,pointerId:1,pointerType:'mouse',button:0,shiftKey:true});s.hit.dispatchEvent(e)}
    // Turn toward the canvas centre so the release stays on the stage (an inspection ending outside it cancels).
    const dx=p[0]>17+195?-140:140
    inspect('pointerdown',p[0],p[1]);inspect('pointermove',p[0]+dx,p[1]+35);inspect('pointerup',p[0]+dx,p[1]+35)
    expect(object.getWorldQuaternion(new THREE.Quaternion()).angleTo(before)).toBeGreaterThan(.2)
    expect(s.progress).toEqual([]);s.run();expect(s.progress).toEqual([])
    step(s,at);expect(s.progress).toEqual([3]);expect(s.complete).toHaveBeenCalledOnce()
  })
  it.each(['blur','pause','resize'])('restores a released parked object on %s', kind => {
    let active=true;const s=mount(0,{isActive:()=>active}), object=s.scene.getObjectByName(targetName(0))!, home=object.getWorldPosition(new THREE.Vector3()), p=s.point(targetName(0),anchor(0)),[dx,dy]=placementDelta(s,0),end:[number,number]=[p[0]+dx*.1,p[1]+dy*.1]
    event(s.hit,'pointerdown',p);event(s.hit,'pointermove',end);event(s.hit,'pointerup',end)
    expect(object.getWorldPosition(new THREE.Vector3()).distanceTo(home)).toBeGreaterThan(.001)
    if(kind==='pause'){active=false;s.instance.update(.025)}else if(kind==='resize')s.resize();else window.dispatchEvent(new Event(kind))
    expect(object.getWorldPosition(new THREE.Vector3()).distanceTo(home)).toBeLessThan(.00001);expect(s.progress).toEqual([])
    if(kind==='blur')window.dispatchEvent(new Event('focus'));active=true;s.instance.update(.025);step(s,0);expect(s.progress).toEqual([3])
  })
})


it('uses two fingers on the same object for inspection without implicit placement', () => {
  const s=mount(0,{isReducedMotion:()=>true}), object=s.scene.getObjectByName(targetName(0))!, before=object.getWorldQuaternion(new THREE.Quaternion()), p=s.point(targetName(0),anchor(0))
  event(s.hit,'pointerdown',p,1);event(s.hit,'pointerdown',p,2);event(s.hit,'pointermove',[p[0]+80,p[1]+20],2)
  event(s.hit,'pointerup',[p[0]+80,p[1]+20],2);event(s.hit,'pointerup',p,1)
  expect(object.getWorldQuaternion(new THREE.Quaternion()).angleTo(before)).toBeGreaterThan(.1);expect(s.progress).toEqual([])
  step(s,0);expect(s.progress).toEqual([3]);expect(s.complete).toHaveBeenCalledOnce()
})


describe('close inspection before placement', () => {
  it.each([284, 350, 1280])('frames closeup inspection inside NDC < 0.97 with telephoto FOV 28 at width %i', width => {
    const s = mount(0, { isReducedMotion: () => true }, width, false)
    const cam = s.camera as THREE.PerspectiveCamera
    expect(cam.fov).toBe(28)
    s.button.click(); s.run(1); s.scene.updateMatrixWorld(true); cam.updateMatrixWorld(true)
    const actor = s.scene.getObjectByName('longevity-carrier')!
    let extent = 0
    actor.traverse(o => {
      const m = o as THREE.Mesh; if (!m.geometry) return
      const pos = m.geometry.getAttribute('position'), p = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).project(cam)
        extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y))
      }
    })
    expect(extent).toBeLessThan(.97)
    s.instance.dispose()
  })

  it('uses the first action to lift and view the complete object without completing placement', () => {
    const s = mount(0, {}, 390, false), actor = s.scene.getObjectByName('longevity-carrier')!
    const before = actor.position.clone(), rotation = actor.quaternion.clone()
    s.button.click(); s.run(1)
    expect(s.progress).toEqual([])
    expect(s.complete).not.toHaveBeenCalled()
    expect(actor.position.y).toBeGreaterThan(before.y)
    expect(actor.quaternion.angleTo(rotation)).toBeLessThan(1e-8)
    s.run(8)
    expect(actor.position.y).toBeGreaterThan(before.y)
    expect(s.overlay.getAttribute('data-close-inspection')).toBe('viewing')
    s.button.click(); s.run(.6)
    expect(actor.position.distanceTo(before)).toBeLessThan(1e-8)
    expect(s.progress).toEqual([])
    s.button.click(); s.run()
    expect(s.progress).toEqual([3])
    expect(s.complete).toHaveBeenCalledOnce()
  })

  it.each([0, 1, 2])('opens close viewing from a physical tap at legacy checkpoint %i without placing', at => {
    const s = mount(at, {}, 390, false), p = s.point(targetName(at), anchor(at))
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointerup', p); s.run(1)
    expect(s.progress).toEqual([])
    expect(s.complete).not.toHaveBeenCalled()
    expect(s.button.textContent).toContain('\u7ee7\u7eed\u5b89\u653e')
    s.button.click(); s.run(.6)
    s.button.click(); s.run()
    expect(s.progress).toEqual([3])
  })
  it('keeps reduced motion viewing stable until the explicit continue action', () => {
    const s = mount(0, { isReducedMotion: () => true }, 390, false)
    s.button.click(); s.run(1)
    const camera = s.camera.position.clone()
    s.run(8)
    expect(s.camera.position.distanceTo(camera)).toBeLessThan(1e-8)
    expect(s.progress).toEqual([])
    s.button.click(); s.run(.6)
    expect(s.progress).toEqual([])
    s.button.click(); s.run()
    expect(s.progress).toEqual([3])
  })

  it.each(['blur', 'pause', 'resize'])('restores the closeup camera, object and scene on %s without progress', kind => {
    let active = true, resized = () => {}
    vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resized = callback } observe() {} disconnect() {} })
    const s = mount(0, { isActive: () => active }, 390, false), actor = s.scene.getObjectByName('longevity-carrier')!
    const position = actor.position.clone(), rotation = actor.quaternion.clone(), camera = s.camera.position.clone(), cameraRotation = s.camera.quaternion.clone()
    const visibility = new Map<THREE.Object3D, boolean>(); s.scene.traverse(object => visibility.set(object, object.visible))
    s.button.click(); s.run(.9)
    if (kind === 'blur') window.dispatchEvent(new Event('blur'))
    else if (kind === 'pause') { active = false; s.instance.update(.025) }
    else if ('resize' in s) (s.resize as () => void)()
    else resized()
    expect(actor.position.distanceTo(position)).toBeLessThan(1e-8)
    expect(actor.quaternion.angleTo(rotation)).toBeLessThan(1e-7)
    expect(s.camera.position.distanceTo(camera)).toBeLessThan(1e-8)
    expect(s.camera.quaternion.angleTo(cameraRotation)).toBeLessThan(1e-7)
    visibility.forEach((visible, object) => expect(object.visible, object.name).toBe(visible))
    expect(s.progress).toEqual([]); expect(s.complete).not.toHaveBeenCalled()
    active = true; window.dispatchEvent(new Event('focus')); s.instance.update(.025)
    expect(s.overlay.getAttribute('data-close-inspection')).toBe('ready')
    s.button.click(); s.run(1); expect(s.progress).toEqual([])
  })
})


describe('restrained silver light and settle rebound', () => {
  const parts = (s: ReturnType<typeof mount>) => {
    const motion = s.scene.getObjectByName('longevity-carrier-motion')!, plate = s.scene.getObjectByName('longevity-silver-lock') as THREE.Mesh
    const uniforms = (plate.material as THREE.ShaderMaterial).uniforms
    return { motion, gain: () => uniforms.uSweepGain!.value as number, sweep: () => uniforms.uSweep!.value as number }
  }
  const atRest = (motion: THREE.Object3D) => { expect(motion.position.lengthSq()).toBe(0); expect(motion.quaternion.angleTo(new THREE.Quaternion())).toBe(0); expect(motion.scale.toArray()).toEqual([1, 1, 1]) }

  it('keeps every product micro-motion off with reduced motion, through idle and completion', () => {
    const s = mount(0, { isReducedMotion: () => true }), { motion, gain } = parts(s)
    for (let i = 0; i < 480; i++) { s.instance.update(.025); atRest(motion); expect(gain()).toBe(0) }
    step(s, 0, false)
    for (let i = 0; i < 480; i++) { s.instance.update(.025); atRest(motion); expect(gain()).toBe(0) }
    expect(s.progress).toEqual([3])
  })

  it('shows a faint idle light now and then, and stops it while the carrier is held', () => {
    const s = mount(0), { motion, gain, sweep } = parts(s)
    let peak = 0, seen = 0
    for (let t = 0; t < 9.5; t += .025) { s.instance.update(.025); peak = Math.max(peak, gain()); if (gain() > 0) seen++; atRest(motion) }
    expect(peak).toBeGreaterThan(.08); expect(peak).toBeLessThanOrEqual(.24 + 1e-9)
    // It is an occasional pass of about a second, not a constant glow.
    expect(seen * .025).toBeLessThan(1.5)
    let t = 0; while (gain() < .05 && t < 9) { s.instance.update(.025); t += .025 }
    expect(gain()).toBeGreaterThan(.05)
    const p = s.point(targetName(0), anchor(0)); event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + 10, p[1] - 4]); s.instance.update(.025)
    expect(gain()).toBe(0); expect(sweep()).toBe(-1)
    event(s.hit, 'pointercancel', [p[0] + 10, p[1] - 4]); s.instance.update(.025); expect(gain()).toBe(0)
  })

  it('starts one short rebound with the completion tone, never sinking, turning or scaling the carrier', () => {
    const tones: number[] = []
    class AudioBoundary {
      state = 'running'; currentTime = 0; destination = {}
      close() { return Promise.resolve() }
      createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect(next: unknown) { return next } } }
      createOscillator() { return { type: 'sine', frequency: { setValueAtTime(n: number) { tones.push(n) } }, connect(next: unknown) { return next }, start() {}, stop() {} } }
    }
    vi.stubGlobal('AudioContext', AudioBoundary)
    const s = mount(0, { isSoundEnabled: () => true }), { motion } = parts(s), actor = s.scene.getObjectByName('longevity-carrier')!
    step(s, 0, false)
    let toneFrame = -1, riseFrame = -1, peak = 0
    for (let i = 0; i < 80; i++) {
      s.instance.update(.025)
      if (toneFrame < 0 && tones.length) toneFrame = i
      if (riseFrame < 0 && motion.position.y > 0) riseFrame = i
      peak = Math.max(peak, motion.position.y)
      expect(motion.position.y).toBeGreaterThanOrEqual(0); expect(motion.position.x).toBe(0); expect(motion.position.z).toBe(0)
      expect(motion.quaternion.angleTo(new THREE.Quaternion())).toBe(0); expect(motion.scale.toArray()).toEqual([1, 1, 1]); expect(actor.scale.toArray()).toEqual([1, 1, 1])
    }
    expect(s.progress).toEqual([3]); expect(tones).toEqual([440])
    expect(riseFrame).toBe(toneFrame); expect(peak).toBeGreaterThan(.015); expect(peak).toBeLessThan(.05)
    atRest(motion)
  })

  it.each(['blur', 'pause', 'resize'] as const)('returns the idle light and the rebound to rest at once on %s', kind => {
    let active = true; const s = mount(0, { isActive: () => active }), { motion, gain, sweep } = parts(s)
    const interrupt = () => { if (kind === 'blur') window.dispatchEvent(new Event('blur')); else if (kind === 'pause') { active = false; s.instance.update(.025) } else s.resize() }
    const resume = () => { if (kind === 'blur') window.dispatchEvent(new Event('focus')); active = true; s.instance.update(.025) }
    let t = 0; while (gain() < .05 && t < 12) { s.instance.update(.025); t += .025 }
    expect(gain()).toBeGreaterThan(.05)
    interrupt(); expect(gain()).toBe(0); expect(sweep()).toBe(-1); atRest(motion); resume()
    step(s, 0, false)
    for (let i = 0; i < 200 && !(s.progress.length && motion.position.y > .005); i++) s.instance.update(.025)
    expect(s.progress).toEqual([3]); expect(motion.position.y).toBeGreaterThan(.005)
    interrupt(); atRest(motion); expect(gain()).toBe(0); resume()
    for (let i = 0; i < 40; i++) { s.instance.update(.025); atRest(motion) }
  })

  it.each(['pause', 'dispose'] as const)('keeps the carrier motion at rest when onProgress %ss during completion', mode => {
    let active = true, destroy = () => {}
    const s = mount(0, { isActive: () => active, onProgress: () => { if (mode === 'pause') active = false; else destroy() } })
    destroy = () => s.instance.dispose()
    const { motion, gain } = parts(s)
    step(s, 0, false)
    for (let i = 0; i < 40; i++) s.instance.update(.025)
    atRest(motion); expect(gain()).toBe(0)
  })
})


describe('whole-carrier pickup', () => {
  it('picks up the complete carrier from its bare velvet corners, not only from the lock', () => {
    for (const at of [0, 1, 2]) for (const corner of [[-.62, .07, .80], [-.62, .07, -.80]] as [number, number, number][]) {
      const s = mount(at, { isReducedMotion: () => true }), p = s.point('longevity-carrier', corner), carrier = s.scene.getObjectByName('longevity-carrier')!
      const hit = first(s, carrier.localToWorld(new THREE.Vector3(...corner)))
      expect(hit.object?.name).toMatch(/^longevity-carrier-(velvet|board)$/)
      const home = carrier.position.clone(), [dx, dy] = placementDelta(s, at)
      event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + dx / 3, p[1] + dy / 3])
      // The whole carrier follows the finger from a bare corner.
      expect(carrier.position.distanceTo(home), `checkpoint ${at}`).toBeGreaterThan(.02)
      for (let i = 1; i <= 8; i++) event(s.hit, 'pointermove', [p[0] + dx * i / 8, p[1] + dy * i / 8])
      event(s.hit, 'pointerup', [p[0] + dx, p[1] + dy]); s.run()
      // From the back corner the finger ends over the case behind the goal, so the drop is accepted there too.
      if (corner[2] < 0) expect(s.progress, `checkpoint ${at}`).toEqual([3])
      else {
        // From the front corner the finger can end over the case's near wall, which the shared clear-path rule
        // treats as foreground: then the carrier is parked where it was let go and the assist button finishes.
        if (!s.progress.length) { expect(carrier.position.distanceTo(home)).toBeGreaterThan(.02); s.button.click(); s.run() }
        expect(s.progress).toEqual([3])
      }
      s.instance.dispose()
    }
  })
  it('ignores a press on the empty case or the bare stand', () => {
    const s = mount(1, { isReducedMotion: () => true }), carrier = s.scene.getObjectByName('longevity-carrier')!, before = carrier.position.clone()
    for (const name of ['longevity-case-inner-pad', 'longevity-preparation-stand']) {
      const target = s.scene.getObjectByName(name)!, box = new THREE.Box3().setFromObject(target)
      const spot = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, box.max.z - .15)
      const q = spot.project(s.camera), p: [number, number] = [17 + (q.x + 1) * 390 / 2, 91 + (1 - q.y) * 408 / 2]
      event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + 30, p[1]]); event(s.hit, 'pointerup', [p[0] + 30, p[1]]); s.run(.2)
      expect(carrier.position.distanceTo(before), name).toBeLessThan(1e-9); expect(s.progress).toEqual([])
    }
  })
})

it('B uses the long pickup span for the placement radius on a short canvas', () => {
  setInteractionVariant('B')
  try {
    const s = mount(0, { isReducedMotion: () => true }, 320, true, 224)
    const [dx, dy] = placementDelta(s, 0)
    const fraction = 1 - 18 / Math.hypot(dx, dy)
    drag(s, 0, dx * fraction, dy * fraction, false)
    expect(s.progress).toEqual([3])
  } finally { setInteractionVariant('A') }
})

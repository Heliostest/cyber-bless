// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
// jsdom has no Canvas 2D; exercise the explicit unavailable-texture fallback quietly.
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null) })

// Isolate spatial gestures, geometry and save callbacks from shared ending scheduling.
// The real automatic timer, animation and lifecycle contract are covered across all
// 20 scenes in ../quiet-ending-workshop-scenes.test.ts without this mock.
vi.mock('../quiet-ending', () => ({
  createQuietEnding: () => ({ sync() {}, update() {}, dispose() {}, completing: true, running: false }),
}))

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import type { InteractionCue } from '@wbr/scene-runtime/interaction-cues'
import * as Shared from '@wbr/shared'
import * as Gestures from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import * as mod from './index'

const rendered = vi.hoisted(() => ({ scene: null as unknown, camera: null as unknown, renderer: null as unknown }))
vi.mock('three', async original => {
  const actual = await original<typeof import('three')>()
  class WebGLRenderer {
    domElement: HTMLCanvasElement
    shadowMap = { enabled: false, type: 0 }
    dispose = vi.fn(); forceContextLoss = vi.fn()
    constructor({ canvas }: { canvas: HTMLCanvasElement }) { this.domElement = canvas; rendered.renderer = this }
    setClearColor() {} setPixelRatio() {} setSize() {}
  }
  return { ...actual, WebGLRenderer }
})
vi.mock('@wbr/scene-runtime/debug-render-style', async () => {
  const { createInteractionCues } = await import('@wbr/scene-runtime/interaction-cues')
  return { createDebugRenderStyle: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => {
    rendered.scene = scene; rendered.camera = camera
    const cues = createInteractionCues(renderer.domElement, scene, camera)
    return { setStyle() {}, resize() {}, dispose() { cues.dispose() }, render() { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); cues.update() } }
  } }
})
const instances: SceneInstance[] = []
afterEach(() => { instances.splice(0).forEach(s => s.dispose()); document.body.replaceChildren(); vi.restoreAllMocks() })
function mount(at = 0, extra: Partial<SceneContext> = {}, width = 390, stageHeight?: number) {
  const host = document.createElement('div'), canvas = document.createElement('canvas'), overlay = document.createElement('div')
  host.append(canvas, overlay); document.body.append(host)
  const height = stageHeight ?? (width === 1280 ? 408 : 390), left = 17, top = 89
  Object.defineProperties(canvas, { clientWidth: { value: width }, clientHeight: { value: height } })
  canvas.getBoundingClientRect = () => ({ left, top, width, height }) as DOMRect
  const progress: number[] = [], saveWish = vi.fn(), complete = vi.fn(), haptic = vi.fn()
  overlay.addEventListener('scene:complete', complete)
  const instance = mod.create({ canvas, overlay, shared: Shared, gestures: Gestures, initialProgress: at, isSoundEnabled: () => false,
    onProgress: n => progress.push(n), saveWish, haptic, ...extra })
  instances.push(instance); instance.start(); instance.update(.025)
  const scene = rendered.scene as THREE.Scene, camera = rendered.camera as THREE.Camera
  const hit = overlay.querySelector<HTMLElement>('.scene-hit-layer')!, button = overlay.querySelector<HTMLButtonElement>('.scene-bow-tap')!
  if (hit) { hit.setPointerCapture = () => {}; hit.releasePointerCapture = () => {} }
  const point = (name: string): [number, number] => {
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true)
    const p = scene.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()).project(camera)
    return [left + (p.x + 1) * width / 2, top + (1 - p.y) * height / 2]
  }
  const run = (seconds = 1) => { for (let t = 0; t < seconds; t += .025) instance.update(.025) }
  return { instance, scene, camera, overlay, host, hit, button, point, run, progress, saveWish, complete, haptic }
}
function pointer(el: HTMLElement, type: string, [clientX, clientY]: [number, number], pointerId = 1) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(event, { clientX, clientY, pointerId, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 }); el.dispatchEvent(event)
}
function drag(s: ReturnType<typeof mount>, source: string, target: string) {
  const a = s.point(source), b = s.point(target)
  pointer(s.hit, 'pointerdown', a); pointer(s.hit, 'pointermove', b); pointer(s.hit, 'pointerup', b); s.run()
}
function tap(s: ReturnType<typeof mount>) { const p = s.point('house-base-grip'); pointer(s.hit, 'pointerdown', p); pointer(s.hit, 'pointerup', p) }
function block(s: ReturnType<typeof mount>, name: string) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.4, .4), new THREE.MeshBasicMaterial({ color: 0x775533, side: THREE.DoubleSide }))
  s.scene.updateMatrixWorld(true)
  mesh.position.lerpVectors(s.scene.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()), s.camera.position, .15)
  mesh.quaternion.copy(s.camera.quaternion); s.scene.add(mesh); s.scene.updateMatrixWorld(true)
  return () => { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose() }
}

function beforeArrival(s: ReturnType<typeof mount>, goal: [number, number]): [number, number] {
  let selected: { object: THREE.Object3D; cue: InteractionCue } | undefined
  s.scene.traverse(object => { for (const cue of object.userData.interactionCues ?? []) if (cue.enabled() && cue.kind === 'drag' && cue.destination) selected = { object, cue } })
  if (!selected) return goal
  const { object, cue } = selected, canvas = s.overlay.parentElement!.querySelector('canvas')!, rect = canvas.getBoundingClientRect()
  const source = object.localToWorld(new THREE.Vector3(...(cue.anchor ?? [0, 0, 0]))).project(s.camera)
  const x = rect.left + (source.x + 1) * rect.width / 2, y = rect.top + (1 - source.y) * rect.height / 2
  return [Math.max(rect.left + 2, x - 48), Math.max(rect.top + 2, y - 48)]
}

describe('an original painted miniature house', () => {
  it('offers a visible assembly action without persisting a checkpoint on mount', () => {
    const s = mount(); expect(s.button).not.toBeNull(); expect(s.button.textContent).toBeTruthy(); expect(s.progress).toEqual([])
  })
  it('attaches the colored panel, seats the entire house and finishes once without creating a wish', () => {
    const s = mount(0, { isReducedMotion: () => true })
    drag(s, 'house-color-panel', 'house-facade-slot'); expect(s.progress).toEqual([1])
    drag(s, 'house-base-grip', 'house-display-seat'); expect(s.progress).toEqual([1, 2])
    tap(s); tap(s); s.button.click()
    expect(s.progress).toEqual([1, 2, 3]); expect(s.complete).toHaveBeenCalledOnce(); expect(s.saveWish).not.toHaveBeenCalled()
    const figure = s.scene.getObjectByName('house-miniature')!
    const rosette = s.scene.getObjectByName('house-paint-panel')!
    expect(rosette.parent?.name).toBe('house-miniature')
    const base = new THREE.Box3().setFromObject(s.scene.getObjectByName('house-base')!)
    const seat = new THREE.Box3().setFromObject(s.scene.getObjectByName('house-display-seat')!)
    expect(Math.abs(base.min.y - seat.max.y)).toBeLessThan(.008)
    expect(figure.position.x).toBeGreaterThan(.5)
  })
  it('rejects the wrong source, wrong drop and a quiet tap that travels away and returns', () => {
    const s = mount(0, { isReducedMotion: () => true })
    drag(s, 'house-display-seat', 'house-base-grip')
    pointer(s.hit, 'pointerdown', s.point('house-color-panel')); pointer(s.hit, 'pointermove', [1, 1]); pointer(s.hit, 'pointerup', [1, 1])
    expect(s.progress).toEqual([])
    s.button.click(); s.button.click(); const p = s.point('house-base-grip')
    pointer(s.hit, 'pointerdown', p); pointer(s.hit, 'pointermove', [p[0] + 35, p[1]]); pointer(s.hit, 'pointermove', p); pointer(s.hit, 'pointerup', p)
    expect(s.progress).toEqual([1, 2]); tap(s); expect(s.progress).toEqual([1, 2, 3])
  })
  it.each([0, 1, 2])('does not start through an opaque foreground surface at step %i', at => {
    const s = mount(at, { isReducedMotion: () => true }), source = at === 0 ? 'house-color-panel' : 'house-base-grip'
    const clear = block(s, source)
    if (at < 2) drag(s, source, at === 0 ? 'house-facade-slot' : 'house-display-seat'); else tap(s)
    expect(s.progress).toEqual([]); clear()
    if (at < 2) drag(s, source, at === 0 ? 'house-facade-slot' : 'house-display-seat'); else tap(s)
    expect(s.progress).toEqual([at + 1])
  })
  it.each([0, 1])('rejects a drop hidden behind another object at step %i', at => {
    const s = mount(at, { isReducedMotion: () => true }), source = at === 0 ? 'house-color-panel' : 'house-base-grip', target = at === 0 ? 'house-facade-slot' : 'house-display-seat'
    const a = s.point(source), b = s.point(target)
    pointer(s.hit, 'pointerdown', a); pointer(s.hit, 'pointermove', beforeArrival(s, b))
    const clear = block(s, target); pointer(s.hit, 'pointerup', b); s.run()
    expect(s.progress).toEqual([]); clear(); drag(s, source, target); expect(s.progress).toEqual([at + 1])
  })
  it.each([0, 1, 2, 3])('restores checkpoint %i silently and shares its native action path', at => {
    const s = mount(at, { isReducedMotion: () => true }); s.run()
    expect(s.progress).toEqual([]); expect(s.complete).not.toHaveBeenCalled(); expect(s.haptic).not.toHaveBeenCalled()
    expect(s.overlay.querySelector('input')).toBeNull(); expect(s.button.hidden).toBe(at === 3)
    for (let i = at; i < 3; i++) s.button.click()
    expect(s.progress).toEqual([1, 2, 3].filter(n => n > at)); expect(s.saveWish).not.toHaveBeenCalled()
  })
  it.each(['pointercancel', 'lostpointercapture'])('discards a colored panel drag on %s', event => {
    const s = mount(0, { isReducedMotion: () => true }), initial = s.scene.getObjectByName('house-paint-panel')!.position.clone()
    const a = s.point('house-color-panel'), b = s.point('house-facade-slot')
    pointer(s.hit, 'pointerdown', a); pointer(s.hit, 'pointermove', beforeArrival(s, b)); pointer(s.hit, event, b); pointer(s.hit, 'pointerup', b)
    expect(s.progress).toEqual([]); expect(s.scene.getObjectByName('house-paint-panel')!.position.equals(initial)).toBe(true)
    drag(s, 'house-color-panel', 'house-facade-slot'); expect(s.progress).toEqual([1])
  })
  it.each([true, false])('rejects mixed pointer input with outside-first=%s', outsideFirst => {
    const s = mount(0, { isReducedMotion: () => true }), a = s.point('house-color-panel'), b = s.point('house-facade-slot')
    if (outsideFirst) pointer(document.body, 'pointerdown', [1, 1], 2)
    pointer(s.hit, 'pointerdown', a)
    if (!outsideFirst) pointer(document.body, 'pointerdown', [1, 1], 2)
    s.button.click(); pointer(s.hit, 'pointerup', b); pointer(document.body, 'pointerup', [1, 1], 2)
    expect(s.progress).toEqual([]); drag(s, 'house-color-panel', 'house-facade-slot'); expect(s.progress).toEqual([1])
  })
  it('cancels pending input and freezes accepted motion on host pause while keeping cues visible on blur', () => {
    let active = true
    const s = mount(0, { isActive: () => active }), a = s.point('house-color-panel'), b = s.point('house-facade-slot')
    pointer(s.hit, 'pointerdown', a); pointer(s.hit, 'pointermove', beforeArrival(s, b)); active = false; s.run(); active = true; pointer(s.hit, 'pointerup', b); s.run()
    expect(s.progress).toEqual([])
    window.dispatchEvent(new Event('blur')); s.run(.05)
    expect(s.button.disabled).toBe(false); expect(s.host.querySelector('[data-cue-role="source"]')).not.toBeNull()
    s.button.click(); s.run(.1); const pose = s.scene.getObjectByName('house-paint-panel')!.position.clone()
    active = false; s.run(2)
    expect(s.scene.getObjectByName('house-paint-panel')!.position.equals(pose)).toBe(true); expect(s.progress).toEqual([])
    expect(s.button.disabled).toBe(true); expect(s.host.querySelector('[data-cue-role="source"]')).toBeNull()
    active = true; s.run(2); expect(s.progress).toEqual([1])
  })
  it.each([320, 390, 1280])('hits the first visible source and destination at %ipx', width => {
    const s = mount(0, { isReducedMotion: () => true }, width)
    for (const names of [['house-color-panel', 'house-facade-slot'], ['house-base-grip', 'house-display-seat'], ['house-base-grip']]) {
      s.scene.updateMatrixWorld(true); s.camera.updateMatrixWorld(true)
      for (const name of names) {
        const object = s.scene.getObjectByName(name)!, p = object.getWorldPosition(new THREE.Vector3()).project(s.camera)
        const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(p.x, p.y), s.camera)
        const visible: THREE.Object3D[] = []; s.scene.traverseVisible(o => { if ((o as THREE.Mesh).isMesh) visible.push(o) })
        expect(Math.abs(p.x)).toBeLessThan(.94); expect(Math.abs(p.y)).toBeLessThan(.94)
        expect(ray.intersectObjects(visible, false)[0]?.object, name).toBe(object)
      }
      if (names.length === 2) drag(s, names[0], names[1]); else tap(s)
    }
    expect(s.progress).toEqual([1, 2, 3])
  })
  it('rests the miniature and loose panel on actual workshop supports', () => {
    const s = mount()
    const bounds = (name: string) => new THREE.Box3().setFromObject(s.scene.getObjectByName(name)!)
    expect(Math.abs(bounds('house-base').min.y - bounds('house-table').max.y)).toBeLessThan(.008)
    expect(Math.abs(bounds('house-paint-panel').min.y - bounds('house-panel-pad').max.y)).toBeLessThan(.008)
  })
  it('has substantial side walls and a recessed doorway distinct from the paint destination', () => {
    const s = mount(), house = s.scene.getObjectByName('house-miniature')!
    s.scene.updateMatrixWorld(true)
    const visible: THREE.Object3D[] = []; house.traverseVisible(o => { if ((o as THREE.Mesh).isMesh) visible.push(o) })
    const hitAt = (x: number, y: number) => new THREE.Raycaster(house.localToWorld(new THREE.Vector3(x, y, 2)), new THREE.Vector3(0, 0, -1)).intersectObjects(visible, false)[0]
    const wall = hitAt(-.44, .65), door = hitAt(.10, .43)
    expect(wall.object.name).toBe('house-facade-slot')
    expect(house.worldToLocal(wall.point.clone()).z).toBeGreaterThan(.45)
    expect(door.object.name).toBe('house-door-recess')
    expect(house.worldToLocal(door.point.clone()).z).toBeLessThan(.23)
    const left = new THREE.Box3().setFromObject(s.scene.getObjectByName('house-left-wall')!)
    expect(left.max.z - left.min.z).toBeGreaterThan(.7)
  })
  it('attaches the whole colored panel flush to the facade and carries it with the house', () => {
    const s = mount(0, { isReducedMotion: () => true })
    drag(s, 'house-color-panel', 'house-facade-slot')
    const panel = s.scene.getObjectByName('house-paint-panel')!, slot = s.scene.getObjectByName('house-facade-slot')!
    const panelBox = new THREE.Box3().setFromObject(panel), slotBox = new THREE.Box3().setFromObject(slot)
    expect(Math.abs(panelBox.min.z - slotBox.max.z)).toBeLessThan(.005)
    const local = panel.position.clone(), world = panel.getWorldPosition(new THREE.Vector3())
    drag(s, 'house-base-grip', 'house-display-seat')
    expect(panel.parent?.name).toBe('house-miniature'); expect(panel.position.equals(local)).toBe(true)
    expect(panel.getWorldPosition(new THREE.Vector3()).distanceTo(world)).toBeGreaterThan(1)
  })
  it.each(['pointercancel', 'lostpointercapture', 'blur', 'pause'])('returns the whole painted house after %s', event => {
    let active = true
    const s = mount(1, { isReducedMotion: () => true, isActive: () => active })
    const house = s.scene.getObjectByName('house-miniature')!, panel = s.scene.getObjectByName('house-paint-panel')!
    const origin = house.position.clone(), panelOrigin = panel.getWorldPosition(new THREE.Vector3())
    const a = s.point('house-base-grip'), b = s.point('house-display-seat')
    pointer(s.hit, 'pointerdown', a); pointer(s.hit, 'pointermove', beforeArrival(s, b))
    expect(house.position.distanceTo(origin)).toBeGreaterThan(.1)
    if (event === 'blur') window.dispatchEvent(new Event('blur'))
    else if (event === 'pause') { active = false; s.run() }
    else pointer(s.hit, event, b)
    pointer(s.hit, 'pointerup', b)
    expect(house.position.equals(origin)).toBe(true)
    s.scene.updateMatrixWorld(true)
    expect(panel.getWorldPosition(new THREE.Vector3()).distanceTo(panelOrigin)).toBeLessThan(.0001)
    expect(s.progress).toEqual([])
  })
  it('cannot treat the doorway as the paint destination or accept a stationary drag', () => {
    const s = mount(0, { isReducedMotion: () => true })
    drag(s, 'house-color-panel', 'house-door-recess')
    const p = s.point('house-color-panel'); pointer(s.hit, 'pointerdown', p); pointer(s.hit, 'pointerup', p)
    expect(s.progress).toEqual([])
  })
  it('guards completion before a reentrant progress callback and never exposes a writer', () => {
    let action: (() => void) | undefined
    const onProgress = vi.fn(() => action?.()), s = mount(2, { isReducedMotion: () => true, onProgress })
    action = () => s.button.click()
    tap(s); s.button.click()
    expect(onProgress).toHaveBeenCalledOnce(); expect(s.complete).toHaveBeenCalledOnce()
    expect(s.overlay.querySelector('input, textarea, form')).toBeNull(); expect(s.saveWish).not.toHaveBeenCalled()
  })
  it('disposes all mesh resources and owned window listeners once', () => {
    const added = vi.spyOn(window, 'addEventListener'), removed = vi.spyOn(window, 'removeEventListener'), s = mount()
    const resources = new Set<THREE.BufferGeometry | THREE.Material>(), freed = new Map<unknown, number>()
    s.scene.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) resources.add(m.geometry); for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) resources.add(mat) })
    resources.forEach(r => r.addEventListener('dispose', () => freed.set(r, (freed.get(r) ?? 0) + 1)))
    const registrations = [...added.mock.calls], renderer = rendered.renderer as THREE.WebGLRenderer
    s.instance.dispose(); s.instance.dispose(); s.button.click()
    expect(freed.size).toBe(resources.size); expect([...freed.values()].every(n => n === 1)).toBe(true)
    expect(renderer.dispose).toHaveBeenCalledOnce(); expect(renderer.forceContextLoss).toHaveBeenCalledOnce(); expect(s.overlay.childElementCount).toBe(0)
    const capture = (o: boolean | EventListenerOptions | undefined) => typeof o === 'boolean' ? o : o?.capture ?? false
    for (const [type, listener, opts] of registrations) expect(removed.mock.calls.some(([t, l, o]) => t === type && l === listener && capture(o) === capture(opts)), type).toBe(true)
  })
})

it('B rejects a stationary panel and accepts the marked drag', () => {
  setInteractionVariant('B')
  try {
    const s = mount(0, { isReducedMotion: () => true }, 320, 224)
    const start = s.point('house-color-panel')
    pointer(s.hit, 'pointerdown', start)
    pointer(s.hit, 'pointerup', start)
    expect(s.progress).toEqual([])
    drag(s, 'house-color-panel', 'house-facade-slot')
    expect(s.progress).toEqual([1])
  } finally { setInteractionVariant('A') }
})

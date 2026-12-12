// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import * as Gestures from '@wbr/gestures'
import * as Shared from '@wbr/shared'
import type { SceneContext, SceneInstance } from '../contract'
import type { InteractionCue } from '@wbr/scene-runtime/interaction-cues'
import * as mod from './index'

// Keep real Three geometry, intersections and cues; replace only GPU work.
const rendered = vi.hoisted(() => ({ scene: null as unknown, camera: null as unknown, renderer: null as unknown, render: vi.fn() }))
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
  return { createDebugRenderStyle(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    rendered.scene = scene; rendered.camera = camera
    const cues = createInteractionCues(renderer.domElement, scene, camera)
    const render = vi.fn(() => { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true); cues.update() }); rendered.render = render
    return { setStyle() {}, resize() {}, render, dispose() { cues.dispose() } }
  } }
})
const instances: SceneInstance[] = []
afterEach(() => { instances.splice(0).forEach(s => s.dispose()); document.body.replaceChildren(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
function mount(at = 0, extra: Partial<SceneContext> = {}, width = 390) {
  const height = width === 1280 ? 600 : width === 284 ? 390 : 408, left = 17, top = 91
  const host = document.createElement('div'), canvas = document.createElement('canvas'), overlay = document.createElement('div')
  host.append(canvas, overlay); document.body.append(host)
  Object.defineProperties(canvas, { clientWidth: { value: width, configurable: true }, clientHeight: { value: height, configurable: true } })
  canvas.getBoundingClientRect = () => ({ left, top, width, height }) as DOMRect
  const progress: number[] = [], saveWish = vi.fn(), complete = vi.fn(), haptic = vi.fn()
  overlay.addEventListener('scene:complete', complete)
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
  const run = (seconds = 1.2) => { for (let t = 0; t < seconds; t += .025) instance.update(.025) }
  return { instance, scene, camera, host, overlay, hit, button, point, run, progress, saveWish, complete, haptic }
}
function event(el: HTMLElement, type: string, [clientX, clientY]: [number, number], pointerId = 1) {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(e, { clientX, clientY, pointerId, pointerType: 'touch', button: 0 }); el.dispatchEvent(e)
}
const headAnchor: [number, number, number] = [0, .035, .13]
const wingAnchor: [number, number, number] = [1.18, -.14, .545]
const targetName = (at: number) => at === 1 ? 'dragonfly-wing-front-right' : 'dragonfly-head'
const anchor = (at: number): [number, number, number] => at === 1 ? wingAnchor : headAnchor
const originalDelta = (at: number): [number, number] => at === 0 ? [0, -60] : [60, 0]
function delta(at: number,s: ReturnType<typeof mount>): [number,number] {
  const cue=cues(s)[0]?.cue
  if(at!==0 || typeof cue?.destination !== 'function') return originalDelta(at)
  const rect=s.host.querySelector('canvas')!.getBoundingClientRect(), goal=cue.destination().project(s.camera), source=s.point(targetName(at),anchor(at))
  return [rect.left+(goal.x+1)*rect.width/2-source[0],rect.top+(1-goal.y)*rect.height/2-source[1]]
}
function drag(s: ReturnType<typeof mount>, at: number, dx: number, dy: number, run = true) {
  const p = s.point(targetName(at), anchor(at)); event(s.hit, 'pointerdown', p)
  for (let i = 1; i <= 8; i++) event(s.hit, 'pointermove', [p[0] + dx * i / 8, p[1] + dy * i / 8])
  event(s.hit, 'pointerup', [p[0] + dx, p[1] + dy]); if (run) s.run()
}
function step(s: ReturnType<typeof mount>, at: number, run = true) {
  if (at < 2) drag(s, at, ...delta(at,s), run)
  else s.button.click()
}
function cues(s: ReturnType<typeof mount>) {
  const list: { object: THREE.Object3D; cue: InteractionCue }[] = []
  s.scene.traverse(object => { for (const cue of object.userData.interactionCues ?? []) if (cue.enabled()) list.push({ object, cue }) })
  return list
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


describe('an original painted bamboo balancing dragonfly', () => {
  it('keeps the upright clear of the dragonfly before and throughout placement', () => {
    const s = mount(), start = new THREE.Vector3(-.045, .91, .065), end = new THREE.Vector3(0, 1.58, .10), direction = end.clone().sub(start)
    const ray = new THREE.Raycaster(start, direction.clone().normalize(), .001, direction.length() - .002)
    s.button.click()
    for (let i = 0; i <= 12; i++) {
      if(i)s.instance.update(.05)
      s.scene.updateMatrixWorld(true)
      expect(ray.intersectObject(s.scene.getObjectByName('dragonfly-balance-pivot')!, true), `placement ${i}/12`).toHaveLength(0)
    }
  })
  it.each([
    ['dragonfly-wing-front-left', [-1.18, -.14, .545]], ['dragonfly-wing-front-right', [1.18, -.14, .545]],
    ['dragonfly-wing-rear-left', [-.9, -.10, -.05]], ['dragonfly-wing-rear-right', [.9, -.10, -.05]],
    ['dragonfly-head', headAnchor], ['dragonfly-thorax', [0, .06, 0]], ['dragonfly-tail', [0, .20, -.95]],
  ] as [string, [number, number, number]][])('allows repeated pokes on %s without auto-completing', (name, anchor) => {
    const s = mount(1), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!
    for (let n = 0; n < 3; n++) {
      const p = s.point(name, anchor); event(s.hit, 'pointerdown', p); event(s.hit, 'pointerup', p); s.instance.update(.05)
      expect(pivot.quaternion.angleTo(new THREE.Quaternion()), name).toBeGreaterThan(.001)
      expect(s.complete).not.toHaveBeenCalled(); s.run(.15)
    }
    expect(s.progress).toEqual([2]); expect(s.haptic).toHaveBeenCalledTimes(3)
    s.button.click(); expect(s.progress).toEqual([2, 3]); expect(s.complete).toHaveBeenCalledOnce()
  })
  it('responds differently to opposite wings and decays over time while its beak stays fixed', () => {
    const rotations: number[] = []
    for (const side of [-1, 1]) {
      const s = mount(1), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!, p = s.point(`dragonfly-wing-front-${side < 0 ? 'left' : 'right'}`, [side * 1.18, -.14, .545])
      event(s.hit, 'pointerdown', p); event(s.hit, 'pointerup', p); s.run(.1); rotations.push(pivot.rotation.z)
      let peak = 0
      for (let n = 0; n < 120; n++) {
        s.instance.update(.025); peak = Math.max(peak, Math.abs(pivot.rotation.z))
        expect(pivot.getWorldPosition(new THREE.Vector3()).distanceTo(s.scene.getObjectByName('dragonfly-support-tip')!.getWorldPosition(new THREE.Vector3()))).toBeLessThan(1e-8)
      }
      expect(peak).toBeGreaterThan(.02); s.run(60); expect(pivot.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(.001)
    }
    expect(rotations[0]! * rotations[1]!).toBeLessThan(0)
  })
  it('keeps the same released motion at 30, 60 and 120 frames per second', () => {
    const poses: THREE.Quaternion[] = []
    for (const fps of [30, 60, 120]) {
      const s = mount(1), p = s.point('dragonfly-wing-front-right', wingAnchor)
      event(s.hit, 'pointerdown', p); event(s.hit, 'pointerup', p)
      for (let n = 0; n < fps * 2; n++) s.instance.update(1 / fps)
      poses.push(s.scene.getObjectByName('dragonfly-balance-pivot')!.quaternion.clone())
    }
    for (const pose of poses) expect(pose.angleTo(poses[0]!)).toBeLessThan(.001)
  })
  it('freezes a released free wobble through pause and continues momentum through both resume and blur', () => {
    let active = true
    const s = mount(1, { isActive: () => active }), p = s.point('dragonfly-wing-front-left', [-1.18, -.14, .545]), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointerup', p); s.run(.15)
    active = false
    const frozen = pivot.quaternion.clone(); s.run(2)
    expect(pivot.quaternion.toArray()).toEqual(frozen.toArray()); expect(s.progress).toEqual([2])
    active = true; window.dispatchEvent(new Event('blur'))
    s.run(.15); expect(pivot.quaternion.angleTo(frozen)).toBeGreaterThan(.001)
    expect(s.progress).toEqual([2]); expect(s.haptic).toHaveBeenCalledOnce(); expect(s.complete).not.toHaveBeenCalled()
  })
  it.each(['pointercancel', 'lostpointercapture', 'nan', 'multitouch'])('cancels a free poke on %s without feedback or advancement', boundary => {
    const s = mount(1), p = s.point('dragonfly-tail', [0, .20, -.95]), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!, home = pivot.quaternion.clone()
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + 25, p[1] + 20])
    if (boundary === 'nan') event(s.hit, 'pointerup', [NaN, p[1]])
    else if (boundary === 'multitouch') { event(s.hit, 'pointerdown', [18, 92], 2); event(s.hit, 'pointerup', [18, 92], 2) }
    else event(s.hit, boundary, p)
    event(s.hit, 'pointerup', p); s.run()
    expect(pivot.quaternion.angleTo(home)).toBeLessThan(1e-8); expect(s.progress).toEqual([]); expect(s.haptic).not.toHaveBeenCalled()
  })
  it('keeps an active free drag and its later swing unchanged through resizing', () => {
    let resize = () => {}
    vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resize = callback } observe() {} disconnect() {} })
    const s = mount(1), p = s.point('dragonfly-wing-rear-left', [-.9, -.10, -.05]), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] - 35, p[1] + 25])
    const held = pivot.quaternion.clone(); resize(); expect(pivot.quaternion.toArray()).toEqual(held.toArray())
    event(s.hit, 'pointerup', [p[0] - 35, p[1] + 25]); s.run(.1); const moving = pivot.quaternion.clone(); resize()
    expect(pivot.quaternion.toArray()).toEqual(moving.toArray()); s.run(.1); expect(pivot.quaternion.angleTo(moving)).toBeGreaterThan(.001)
    expect(s.progress).toEqual([2])
  })
  it('rebases the held pointer when the canvas really changes size, without a jump on its next small move', () => {
    let resize = () => {}
    vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resize = callback } observe() {} disconnect() {} })
    const s = mount(1), p = s.point('dragonfly-wing-front-left', [-1.18, -.14, .545]), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + 20, p[1] - 10])
    const held = pivot.quaternion.clone(), canvas = s.host.querySelector('canvas')!
    Object.defineProperties(canvas, { clientWidth: { value: 680 }, clientHeight: { value: 500 } })
    canvas.getBoundingClientRect = () => ({ left: 17, top: 91, width: 680, height: 500 }) as DOMRect
    resize(); expect(pivot.quaternion.angleTo(held)).toBeLessThan(1e-7)
    event(s.hit, 'pointermove', [p[0] + 21, p[1] - 9]); expect(pivot.quaternion.angleTo(held)).toBeLessThan(.025)
    event(s.hit, 'pointercancel', p); expect(pivot.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-8)
  })
  it.each([false, true])('places, gently sways and quietly completes once, reduced=%s', reduced => {
    const s = mount(0, { isReducedMotion: () => reduced })
    step(s, 0, false); if (!reduced) expect(s.progress).toEqual([]); s.run(); expect(s.progress).toEqual([1])
    step(s, 1, false); expect(s.progress).toEqual([1, 2]); s.run(); expect(s.progress).toEqual([1, 2])
    step(s, 2); step(s, 2); s.button.click(); expect(s.progress).toEqual([1, 2, 3]); expect(s.complete).toHaveBeenCalledOnce(); expect(s.saveWish).not.toHaveBeenCalled()
  })
  it('models four slender swept painted wings, a narrow tail and a single beak contact above a rounded stone', () => {
    const s = mount(1), wings: THREE.Mesh[] = []
    s.scene.traverse(o => { if (/^dragonfly-wing-(front|rear)-(left|right)$/.test(o.name)) wings.push(o as THREE.Mesh) })
    expect(wings).toHaveLength(4)
    for (const wing of wings) {
      wing.geometry.computeBoundingBox(); const size = wing.geometry.boundingBox!.getSize(new THREE.Vector3())
      expect(size.x).toBeGreaterThan(1); expect(size.y).toBeLessThan(.60); expect(size.z).toBeGreaterThan(.35)
      expect((wing.material as THREE.MeshStandardMaterial).roughness).toBeGreaterThan(.6)
      const vertices = wing.geometry.getAttribute('position'), tip = new THREE.Vector3()
      let lowest = 1; for (let i = 0; i < vertices.count; i++) { tip.fromBufferAttribute(vertices, i); if (Math.abs(tip.x) > 1.25) lowest = Math.min(lowest, tip.y) }
      expect(lowest).toBeLessThan(-.10)
    }
    const tail = s.scene.getObjectByName('dragonfly-tail') as THREE.Mesh; tail.geometry.computeBoundingBox()
    const size = tail.geometry.boundingBox!.getSize(new THREE.Vector3()); expect(size.z).toBeGreaterThan(1); expect(size.x).toBeLessThan(.20)
    expect(s.scene.getObjectByName('dragonfly-eye-left')).toBeDefined(); expect(s.scene.getObjectByName('dragonfly-eye-right')).toBeDefined()
    expect(s.scene.getObjectByName('dragonfly-stone-foot')).toBeDefined(); expect(s.scene.getObjectByName('dragonfly-table')).toBeUndefined()
  })
  it('keeps the real beak vertex joined to the twig tip throughout all sway frames without changing geometry', () => {
    const s = mount(1), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!, geometry = new Map<THREE.Mesh, THREE.BufferGeometry>()
    s.scene.getObjectByName('dragonfly-subject')!.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) geometry.set(m, m.geometry) })
    const check = () => {
      s.scene.updateMatrixWorld(true)
      const tip = s.scene.getObjectByName('dragonfly-support-tip')!.getWorldPosition(new THREE.Vector3())
      const beak = s.scene.getObjectByName('dragonfly-beak') as THREE.Mesh, vertices = beak.geometry.getAttribute('position')
      let closest = Infinity; for (let i = 0; i < vertices.count; i++) closest = Math.min(closest, beak.localToWorld(new THREE.Vector3().fromBufferAttribute(vertices, i)).distanceTo(tip))
      expect(closest).toBeLessThan(.000001)
      expect(s.scene.getObjectByName('dragonfly-beak-contact')!.getWorldPosition(new THREE.Vector3()).distanceTo(tip)).toBeLessThan(.000001)
      geometry.forEach((g, m) => expect(m.geometry).toBe(g))
    }
    check(); const p = s.point(targetName(1), anchor(1)); event(s.hit, 'pointerdown', p)
    event(s.hit, 'pointermove', [p[0] + 30, p[1]]); check(); expect(Math.abs(pivot.rotation.y)).toBeGreaterThan(.04)
    event(s.hit, 'pointermove', [p[0] + 60, p[1]]); event(s.hit, 'pointerup', [p[0] + 60, p[1]])
    const rotations: number[] = []; for (let i = 0; i < 50; i++) { s.instance.update(.025); check(); rotations.push(pivot.rotation.y) }
    expect(Math.min(...rotations)).toBeLessThan(0); expect(Math.max(...rotations)).toBeGreaterThan(.04); s.run(60); expect(pivot.rotation.y).toBeCloseTo(0, 9)
    expect(s.progress).toEqual([2]); step(s, 2); check()
  })
  it('follows the held head on the camera plane and delays progress until it settles on the real tip', () => {
    const s = mount(), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!, initial = pivot.position.clone()
    const p = s.point(targetName(0), anchor(0)),[dx,dy]=delta(0,s); event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0]+dx*.25,p[1]+dy*.25])
    const held = s.point(targetName(0), anchor(0))
    expect(held[0]).toBeCloseTo(p[0]+dx*.25, 5); expect(held[1]).toBeCloseTo(p[1]+dy*.25, 5)
    expect(pivot.position.distanceTo(initial)).toBeGreaterThan(.001); expect(s.progress).toEqual([])
    event(s.hit, 'pointermove', [p[0]+dx,p[1]+dy]); const before = pivot.position.clone(); event(s.hit, 'pointerup', [p[0]+dx,p[1]+dy])
    expect(pivot.position.distanceTo(before)).toBeLessThan(.000001); expect(s.progress).toEqual([])
    s.run(); expect(pivot.position.distanceTo(new THREE.Vector3(0, 1.58, .10))).toBeLessThan(.000001); expect(s.progress).toEqual([1])
  })
  it('places the volume-weighted carved bamboo centre below and close to the beak pivot without concealed ballast', () => {
    const s = mount(1), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!, total = new THREE.Vector3(); let mass = 0
    s.scene.updateMatrixWorld(true); const inverse = pivot.matrixWorld.clone().invert()
    pivot.traverse(o => {
      const mesh = o as THREE.Mesh; if (!mesh.geometry) return
      const position = mesh.geometry.getAttribute('position'), indices = mesh.geometry.getIndex(), matrix = inverse.clone().multiply(mesh.matrixWorld), sum = new THREE.Vector3()
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let volume = 0
      for (let i = 0; i < (indices?.count ?? position.count); i += 3) {
        a.fromBufferAttribute(position, indices ? indices.getX(i) : i).applyMatrix4(matrix)
        b.fromBufferAttribute(position, indices ? indices.getX(i + 1) : i + 1).applyMatrix4(matrix)
        c.fromBufferAttribute(position, indices ? indices.getX(i + 2) : i + 2).applyMatrix4(matrix)
        const tetra = a.dot(b.clone().cross(c)) / 6; volume += tetra; sum.addScaledVector(a.clone().add(b).add(c), tetra / 4)
      }
      if (Math.abs(volume) > 1e-9) { sum.divideScalar(volume); total.addScaledVector(sum, Math.abs(volume)); mass += Math.abs(volume) }
    })
    total.divideScalar(mass)
    expect(total.y, `carved volume centroid ${total.toArray()}`).toBeLessThan(0)
    expect(Math.abs(total.x)).toBeLessThan(.001); expect(Math.abs(total.z)).toBeLessThan(.18)
  })
  it('presents an opaque outward-facing bamboo tail from either side between its painted bands', () => {
    const s = mount(1), tail = s.scene.getObjectByName('dragonfly-tail') as THREE.Mesh, pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!
    const normal = tail.geometry.getAttribute('normal'); expect(normal.getX(15 * 12)).toBeGreaterThan(.8)
    for (const side of [-1, 1]) {
      const origin = pivot.localToWorld(new THREE.Vector3(side * .4, .1755, -.985)), ray = new THREE.Raycaster(origin, new THREE.Vector3(-side, 0, 0))
      const hit = ray.intersectObject(tail)[0]; expect(hit).toBeDefined(); expect(side * pivot.worldToLocal(hit.point.clone()).x).toBeGreaterThan(.025)
    }
  })
  it('uses identical final subject transforms for ordinary, reduced motion and silently restored checkpoints', () => {
    for (const checkpoint of [1, 2, 3]) {
      const normal = mount(), reduced = mount(0, { isReducedMotion: () => true }), restored = mount(checkpoint)
      for (let at = 0; at < checkpoint; at++) { step(normal, at); step(reduced, at) }
      normal.run(60); normal.scene.updateMatrixWorld(true); reduced.scene.updateMatrixWorld(true); restored.scene.updateMatrixWorld(true)
      normal.scene.getObjectByName('dragonfly-subject')!.traverse(o => {
        for (const other of [reduced, restored]) { const m = other.scene.getObjectByName(o.name)!.matrixWorld; o.matrixWorld.elements.forEach((v, i) => expect(v, o.name).toBeCloseTo(m.elements[i], 9)) }
      })
      normal.instance.dispose(); reduced.instance.dispose(); restored.instance.dispose()
    }
  })
  it('offers 44px native keyboard actions, physical input and no wish form or entry feedback', () => {
    const s = mount(); expect(s.hit).not.toBeNull(); expect(s.button.type).toBe('button')
    expect(s.button.style.minWidth).toBe('44px'); expect(s.button.style.minHeight).toBe('44px'); expect(s.overlay.querySelector('input,form')).toBeNull()
    expect(s.progress).toEqual([]); expect(s.haptic).not.toHaveBeenCalled(); expect(s.saveWish).not.toHaveBeenCalled()
    s.button.click(); expect(s.progress).toEqual([]); s.run(); expect(s.progress).toEqual([1])
  })
  it('plays quiet optional tones on placement, each accepted poke and manual finish and closes audio once', () => {
    const frequencies: number[] = [], peaks: number[] = []; let closed = 0, soundEnabled = false
    class AudioBoundary {
      state = 'running'; currentTime = 0; destination = {}
      close() { closed++; return Promise.resolve() }
      createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(n: number) { if (n > .0001) peaks.push(n) } }, connect(next: unknown) { return next } } }
      createOscillator() { return { type: 'sine', frequency: { setValueAtTime(n: number) { frequencies.push(n) } }, connect(g: { connect(next: unknown): unknown }) { return g }, start() {}, stop() {} } }
    }
    vi.stubGlobal('AudioContext', AudioBoundary)
    const s = mount(0, { isSoundEnabled: () => soundEnabled })
    expect(frequencies).toEqual([]); step(s, 0); expect(frequencies).toEqual([])
    soundEnabled = true; step(s, 1, false); expect(frequencies).toEqual([659.25]); s.run(); expect(frequencies).toEqual([659.25])
    const returning = mount(2, { returning: true, isSoundEnabled: () => true }); returning.run(); expect(frequencies).toEqual([659.25])
    step(s, 2); expect(frequencies).toEqual([659.25, 659.25]); expect(peaks).toEqual([.003, .003])
    s.instance.dispose(); s.instance.dispose(); returning.instance.dispose(); expect(closed).toBe(1)
  })
  it.each([0])('rejects wrong surfaces, orphan release, reverse, short, cross-axis and backtracked placement at %i', at => {
    const s = mount(at, { isReducedMotion: () => true }), p = s.point(targetName(at), anchor(at)), [dx, dy] = delta(at,s), end: [number, number] = [p[0] + dx, p[1] + dy]
    event(s.hit, 'pointerdown', [1, 1]); event(s.hit, 'pointermove', end); event(s.hit, 'pointerup', end)
    event(s.hit, 'pointerup', end)
    for (const [x, y] of [[dx / 8, dy / 8], [-dx, -dy], [-dy, dx]]) drag(s, at, x, y)
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', at===0 ? [p[0]+dx*.25,p[1]+dy*.25] : end); event(s.hit, 'pointermove', [p[0] + dx * .4, p[1] + dy * .4]); event(s.hit, 'pointerup', [p[0] + dx * .4, p[1] + dy * .4])
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', at===0 ? [p[0]+dx*.25,p[1]+dy*.25] : end); event(s.hit, 'pointermove', p); event(s.hit, 'pointerup', p)
    expect(s.progress).toEqual([]); step(s, at); expect(s.progress).toEqual([at + 1])
  })
  it.each([0])('checks terminal placement release coordinates for reverse, cross-axis and nonfinite displacement at %i', at => {
    const s = mount(at, { isReducedMotion: () => true })
    for (const kind of ['back', 'cross', 'nan']) {
      const p = s.point(targetName(at), anchor(at)), [dx, dy] = delta(at,s); event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + dx*.25, p[1] + dy*.25])
      const end: [number, number] = kind === 'back' ? [p[0] + dx * .25, p[1] + dy * .25] : kind === 'cross' ? [p[0] + dx - dy, p[1] + dy + dx] : [NaN, p[1]]
      event(s.hit, 'pointerup', end); expect(s.progress, kind).toEqual([])
    }
    step(s, at); expect(s.progress).toEqual([at + 1])
  })
  it.each([0, 1, 2, 3])('silently restores ordinary and returning checkpoint %i', at => {
    for (const returning of [false, true]) {
      const s = mount(at, { returning, isReducedMotion: () => true }); s.run()
      expect(s.progress).toEqual([]); expect(s.complete).not.toHaveBeenCalled(); expect(s.haptic).not.toHaveBeenCalled(); expect(s.saveWish).not.toHaveBeenCalled()
      expect(cues(s).map(x => x.cue.kind)).toEqual(at < 3 ? ['drag'] : []); expect(s.button.hidden).toBe(at === 3)
      for (let i = at; i < 3; i++) s.button.click()
      expect(s.progress).toEqual([1, 2, 3].filter(n => n > at)); expect(s.saveWish).not.toHaveBeenCalled(); s.instance.dispose()
    }
  })
  it.each([284, 350, 1280])('frames every subject vertex and exposes the first opaque cue at width %i', width => {
    for (const at of [0, 1, 2, 3]) {
      const s = mount(at, { isReducedMotion: () => true }, width); s.scene.updateMatrixWorld(true)
      s.scene.getObjectByName('dragonfly-subject')!.traverse(o => {
        const m = o as THREE.Mesh; if (!m.geometry) return
        const pos = m.geometry.getAttribute('position'), bounds = new THREE.Box3(), p = new THREE.Vector3()
        for (let i = 0; i < pos.count; i++) bounds.expandByPoint(p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).project(s.camera))
        expect(Math.max(Math.abs(bounds.min.x), Math.abs(bounds.max.x), Math.abs(bounds.min.y), Math.abs(bounds.max.y)), m.name).toBeLessThan(.97)
      })
      for (const { object, cue } of cues(s)) {
        const hit = first(s, object.localToWorld(new THREE.Vector3(...(cue.anchor ?? [0, 0, 0]))))
        expect(hit.object?.name, `first opaque cue ${object.name}`).toBe(object.name); expect(Math.abs(hit.q.x)).toBeLessThan(.97); expect(Math.abs(hit.q.y)).toBeLessThan(.97)
      }
      if (at < 3) step(s, at); expect(s.progress).toEqual(at < 3 ? [at + 1] : []); s.instance.dispose()
    }
  })
  it.each(['pointercancel', 'lostpointercapture', 'blur', 'pause'])('cancels %s without progress or stale position/rotation', kind => {
    for (const at of [0, 1]) {
      let active = true; const s = mount(at, { isActive: () => active }), pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!, home = pivot.position.clone(), rotation = pivot.quaternion.clone(), p = s.point(targetName(at), anchor(at)), [dx, dy] = delta(at,s)
      event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + dx * (at===0 ? .25 : .5), p[1] + dy * (at===0 ? .25 : .5)]); const frames = rendered.render.mock.calls.length
      expect(pivot.position.distanceTo(home) + pivot.quaternion.angleTo(rotation)).toBeGreaterThan(.04)
      if (kind === 'pause') { active = false; s.instance.update(.05); s.instance.update(.05); expect(rendered.render.mock.calls.length).toBe(frames) }
      else if (kind === 'blur') window.dispatchEvent(new Event('blur')); else event(s.hit, kind, p)
      event(s.hit, 'pointerup', [p[0] + dx, p[1] + dy]); s.run(); expect(s.progress).toEqual([]); expect(pivot.position.distanceTo(home)).toBeLessThan(.00001); expect(pivot.quaternion.angleTo(rotation)).toBeLessThan(.00001)
      if (kind === 'blur') window.dispatchEvent(new Event('focus')); active = true; s.instance.update(.025); step(s, at); expect(s.progress).toEqual([at + 1]); s.instance.dispose()
    }
  })
  it.each([284, 350, 1280])('keeps all subject vertices in frame during placement and every sway sample at width %i', width => {
    for (const at of [0, 1]) {
      const s = mount(at, {}, width), p = s.point(targetName(at), anchor(at)), [dx, dy] = delta(at,s)
      const check = () => {
        s.scene.updateMatrixWorld(true); let extent = 0
        s.scene.getObjectByName('dragonfly-subject')!.traverse(o => {
          const m = o as THREE.Mesh; if (!m.geometry) return
          const positions = m.geometry.getAttribute('position'), vertex = new THREE.Vector3()
          for (let i = 0; i < positions.count; i++) { vertex.fromBufferAttribute(positions, i).applyMatrix4(m.matrixWorld).project(s.camera); extent = Math.max(extent, Math.abs(vertex.x), Math.abs(vertex.y)) }
        })
        expect(extent).toBeLessThan(.97)
      }
      event(s.hit, 'pointerdown', p); event(s.hit, 'pointermove', [p[0] + dx / 2, p[1] + dy / 2]); check()
      event(s.hit, 'pointermove', [p[0] + dx, p[1] + dy]); check(); event(s.hit, 'pointerup', [p[0] + dx, p[1] + dy])
      for (let i = 0; i < 40; i++) { s.instance.update(.025); check() }
      expect(s.progress).toEqual([at + 1]); s.instance.dispose()
    }
  })
  it.each([0])('freezes accepted placement and input while paused at %i', at => {
    let active = true; const s = mount(at, { isActive: () => active }); step(s, at, false); expect(s.button.disabled).toBe(true); expect(s.hit.style.pointerEvents).toBe('none')
    s.button.click(); for (const dt of [NaN, Infinity, -10, 100000]) s.instance.update(dt); expect(s.progress).toEqual([])
    active = false; const pivot = s.scene.getObjectByName('dragonfly-balance-pivot')!, pose = pivot.position.clone(), rotation = pivot.quaternion.clone(), frames = rendered.render.mock.calls.length
    s.run(2); expect(rendered.render.mock.calls.length).toBe(frames); expect(pivot.position.distanceTo(pose)).toBeLessThan(.00001); expect(pivot.quaternion.angleTo(rotation)).toBeLessThan(.00001); expect(s.progress).toEqual([])
    active = true; s.run(); expect(s.progress).toEqual([at + 1])
  })
  it.each([0, 1])('rejects a target behind another opaque object at %i', at => {
    const s = mount(at, { isReducedMotion: () => true }), blocker = new THREE.Mesh(new THREE.PlaneGeometry(.85, .85), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    blocker.position.lerpVectors(s.scene.getObjectByName(targetName(at))!.localToWorld(new THREE.Vector3(...anchor(at))), s.camera.position, .15)
    blocker.quaternion.copy(s.camera.quaternion); s.scene.add(blocker); s.scene.updateMatrixWorld(true); step(s, at); expect(s.progress).toEqual([])
    blocker.removeFromParent(); blocker.geometry.dispose(); blocker.material.dispose(); step(s, at); expect(s.progress).toEqual([at + 1])
  })
  it.each([0, 1, 2])('preserves pointer ownership through prepareFeedback input on and outside the hit layer at %i', at => {
    for (const outside of [false, true]) for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) {
      let attack = () => {}; const s = mount(at, { isReducedMotion: () => true, prepareFeedback: () => attack() })
      attack = () => event(outside ? document.body : s.hit, type, [1, 1]); step(s, at); expect(s.progress, `${outside} ${type}`).toEqual([at + 1]); s.instance.dispose()
    }
  })
  it.each([0, 1, 2])('invalidates prepared pointer and keyboard input on every pause/resume boundary at %i', at => {
    for (const keyboard of [false, true]) {
      let attack = () => {}, active = true; const s = mount(at, { isReducedMotion: () => true, isActive: () => active, prepareFeedback: () => attack() })
      attack = () => { active = false; s.instance.update(0); active = true; s.instance.update(0) }
      for (let i = 0; i < 2; i++) { keyboard ? s.button.click() : step(s, at); expect(s.progress).toEqual([]) }
      attack = () => {}; keyboard ? s.button.click() : step(s, at); expect(s.progress).toEqual([at + 1]); s.instance.dispose()
    }
  })
  it.each(['prepareFeedback', 'haptic', 'onProgress'] as const)('blocks synchronous %s step skipping and update reentry', callback => {
    let attack = () => {}; const seen: number[] = [], s = mount(0, { isReducedMotion: () => true, [callback]: () => attack(), onProgress: n => { seen.push(n); if (callback === 'onProgress') attack() } })
    attack = () => { s.button.click(); step(s, 0); step(s, 1); s.instance.update(100) }
    s.button.click(); expect(seen).toEqual([1]); s.button.click(); expect(seen).toEqual([1, 2]); s.button.click(); expect(seen).toEqual([1, 2, 3]); expect(s.complete).toHaveBeenCalledOnce()
  })
  it('rejects multitouch and tap backtracking', () => {
    const s = mount(0, { isReducedMotion: () => true }), p = s.point(targetName(0), anchor(0))
    event(s.hit, 'pointerdown', p); event(s.hit, 'pointerdown', [1, 1], 2); event(s.hit, 'pointermove', [p[0], p[1] - 60]); event(s.hit, 'pointerup', [p[0], p[1] - 60]); event(s.hit, 'pointerup', [1, 1], 2)
    expect(s.progress).toEqual([]); step(s, 0); step(s, 1)
    const q = s.point(targetName(2), anchor(2)); event(s.hit, 'pointerdown', q); event(s.hit, 'pointermove', [q[0] + 18, q[1]]); event(s.hit, 'pointerup', q); expect(s.progress).toEqual([1, 2]); step(s, 2); expect(s.progress).toEqual([1, 2, 3])
  })
  it.each(['prepareFeedback', 'haptic', 'onProgress'] as const)('stops after %s pauses or disposes the scene', callback => {
    for (const mode of ['pause', 'dispose']) {
      let active = true, destroy = () => {}; const s = mount(0, { isReducedMotion: () => true, isActive: () => active, [callback]: () => { if (mode === 'pause') active = false; else destroy() } })
      destroy = () => s.instance.dispose(); const frames = rendered.render.mock.calls.length; s.button.click(); s.instance.update(.1); s.button.click(); expect(rendered.render.mock.calls.length).toBe(frames)
      if (mode === 'dispose') expect(s.overlay.childElementCount).toBe(0); s.instance.dispose()
    }
  })
  it.each([NaN, Infinity, -9])('normalizes invalid restoration %s without reporting progress', initial => {
    const s = mount(initial, { isReducedMotion: () => true }); s.instance.start(); s.instance.update(NaN); expect(s.progress).toEqual([]); s.button.click(); expect(s.progress).toEqual([1])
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
    const s = mount(2), resources = new Set<THREE.BufferGeometry | THREE.Material>(), cued: THREE.Object3D[] = []
    s.scene.traverse(o => { if (o.userData.interactionCues?.length) cued.push(o); const m = o as THREE.Mesh; if (m.geometry) resources.add(m.geometry); for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) resources.add(mat) })
    const freed = new Map<unknown, number>(); resources.forEach(r => r.addEventListener('dispose', () => freed.set(r, (freed.get(r) ?? 0) + 1)))
    const p = s.point(targetName(2), anchor(2)), release = vi.fn(); s.hit.releasePointerCapture = release; event(s.hit, 'pointerdown', p)
    const renderer = rendered.renderer as THREE.WebGLRenderer, frames = rendered.render.mock.calls.length; s.instance.dispose(); s.instance.dispose(); s.button.click(); event(s.hit, 'pointerup', p); s.instance.start(); s.instance.update(10)
    expect(release).toHaveBeenCalledExactlyOnceWith(1); expect(s.progress).toEqual([]); expect(s.saveWish).not.toHaveBeenCalled(); expect(rendered.render.mock.calls.length).toBe(frames)
    expect(freed.size).toBe(resources.size); expect([...freed.values()].every(n => n === 1)).toBe(true); expect(renderer.dispose).toHaveBeenCalledOnce(); expect(renderer.forceContextLoss).toHaveBeenCalledOnce()
    expect(s.overlay.childElementCount).toBe(0); expect(s.host.querySelector('.scene-object-cues')).toBeNull(); for (const o of cued) expect(o.userData.interactionCues).toEqual([])
  })
})

it('B cancels off-stage play and accepts a near-wing tap', () => {
  setInteractionVariant('B')
  try {
    const s = mount(1, { isReducedMotion: () => true })
    const p = s.point(targetName(1), anchor(1))
    event(s.hit, 'pointerdown', p)
    event(s.hit, 'pointerup', [p[0], 81])
    expect(s.progress).toEqual([])
    const q: [number, number] = [p[0], p[1] + 15]
    event(s.hit, 'pointerdown', q)
    event(s.hit, 'pointerup', q)
    expect(s.progress).toEqual([2])
  } finally { setInteractionVariant('A') }
})

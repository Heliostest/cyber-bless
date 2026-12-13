// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import * as Shared from '@wbr/shared'
import * as Gestures from '@wbr/gestures'
import type { SceneContext, SceneInstance } from '../contract'
import * as mod from './index'

const rendered = vi.hoisted(() => ({ scene: null as unknown, camera: null as unknown }))
vi.mock('three', async original => {
  const actual = await original<typeof import('three')>()
  class WebGLRenderer {
    domElement: HTMLCanvasElement
    toneMapping = 0
    toneMappingExposure = 1
    outputColorSpace = ''
    dispose = vi.fn(); forceContextLoss = vi.fn()
    constructor({ canvas }: { canvas: HTMLCanvasElement }) { this.domElement = canvas }
    setPixelRatio() {} setSize() {}
  }
  return { ...actual, WebGLRenderer }
})
vi.mock('@wbr/scene-runtime/debug-render-style', () => ({
  createDebugRenderStyle: (_renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => {
    rendered.scene = scene; rendered.camera = camera
    return { setStyle() {}, resize() {}, dispose() {}, render() { scene.updateMatrixWorld(true); camera.updateMatrixWorld(true) } }
  },
}))

const instances: SceneInstance[] = []
afterEach(() => { instances.splice(0).forEach(s => s.dispose()); document.body.replaceChildren(); vi.restoreAllMocks() })

function mount(at = 0, extra: Partial<SceneContext> = {}) {
  const host = document.createElement('div'), canvas = document.createElement('canvas'), overlay = document.createElement('div')
  host.append(canvas, overlay); document.body.append(host)
  const width = 390, height = 390, left = 17, top = 89
  Object.defineProperties(canvas, { clientWidth: { value: width }, clientHeight: { value: height } })
  canvas.getBoundingClientRect = () => ({ left, top, width, height }) as DOMRect
  const progress: number[] = [], complete = vi.fn()
  overlay.addEventListener('scene:complete', complete)
  const instance = mod.create({ canvas, overlay, shared: Shared, gestures: Gestures, initialProgress: at, isSoundEnabled: () => false, onProgress: n => progress.push(n), ...extra })
  instances.push(instance); instance.start(); instance.update(.025)
  const scene = rendered.scene as THREE.Scene, camera = rendered.camera as THREE.Camera
  const hit = overlay.querySelector<HTMLElement>('.scene-hit-layer')!, button = overlay.querySelector<HTMLButtonElement>('.scene-bow-tap')!
  hit.setPointerCapture = () => {}; hit.releasePointerCapture = () => {}
  const project = (obj: THREE.Object3D): [number, number] => {
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true)
    const p = obj.getWorldPosition(new THREE.Vector3()).project(camera)
    return [left + (p.x + 1) * width / 2, top + (1 - p.y) * height / 2]
  }
  return { instance, scene, camera, overlay, hit, button, project, progress, complete }
}

function pointer(el: HTMLElement, type: string, [clientX, clientY]: [number, number], pointerId = 1) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(event, { clientX, clientY, pointerId, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 })
  el.dispatchEvent(event)
}

describe('Theravada water pouring interaction', () => {
  it('keeps the whole vessel in frame at rest and when tilted on a square stage', () => {
    const s = mount(0, { isReducedMotion: () => true })
    const pitcher = s.scene.children.find(o => o instanceof THREE.Group && o.position.x < -1)!
    const p = s.project(pitcher)
    const checkVessel = () => {
      s.scene.updateMatrixWorld(true)
      const v = new THREE.Vector3()
      let extent = 0
      pitcher.traverse(part => {
        if (!(part instanceof THREE.Mesh)) return
        const pos = part.geometry.getAttribute('position')
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld).project(s.camera)
          extent = Math.max(extent, Math.abs(v.x), Math.abs(v.y))
        }
      })
      expect(extent).toBeGreaterThan(0)
      expect(extent).toBeLessThan(1)
    }
    checkVessel()
    pointer(s.hit, 'pointerdown', p)
    pointer(s.hit, 'pointermove', [p[0], p[1] + 45])
    checkVessel()
  })

  it.each([-65, 65])('tilts the pitcher spout forward toward the bowl for dy=%i', dy => {
    const s = mount(0, { isReducedMotion: () => true })
    const pitcher = s.scene.children.find(o => o instanceof THREE.Group && o.position.x < -1)!
    const p = s.project(pitcher)
    pointer(s.hit, 'pointerdown', p)
    pointer(s.hit, 'pointermove', [p[0], p[1] + dy * .5])
    expect(pitcher.rotation.z).toBeLessThan(0)
    pointer(s.hit, 'pointermove', [p[0], p[1] + dy * 1.5])
    pointer(s.hit, 'pointerup', [p[0], p[1] + dy * 1.5])
    expect(s.progress).toEqual([1])
  })

  it('accepts a nearby halo touch on the petal and labels the anjali step button without helper prefix', () => {
    const s = mount(1, { isReducedMotion: () => true })
    expect(s.button.classList.contains('scene-step-action')).toBe(false)
    const petal = s.scene.children.find(o => (o as THREE.Mesh).isMesh && o.position.x > 1)!
    const basin = s.scene.children.find(o => (o as THREE.Mesh).isMesh && Math.abs(o.position.x) < .01 && Math.abs(o.position.y - .22) < .02)!
    const from = s.project(petal), to = s.project(basin)
    pointer(s.hit, 'pointerdown', [from[0] + 12, from[1]])
    pointer(s.hit, 'pointermove', [to[0] + 12, to[1]])
    pointer(s.hit, 'pointerup', [to[0] + 12, to[1]])
    expect(s.progress).toEqual([2])
    expect(s.button.classList.contains('scene-step-action')).toBe(true)
    expect(s.button.textContent).toBe('点按以合十')
    expect(s.button.querySelector('.scene-helper-label')).toBeNull()
    s.button.click()
    expect(s.progress).toEqual([2, 3])
    expect(s.complete).toHaveBeenCalledOnce()
  })
})

it('B recovers from page releases and rejects a returning drag or a second contact', () => {
  setInteractionVariant('B')
  try {
    const s = mount(2, { isReducedMotion: () => true })
    const hit = s.hit
    const p = s.project(s.scene.children.find(o => (o as THREE.Mesh).isMesh && Math.abs(o.position.y-.22)<.02)!)
    pointer(hit,'pointerdown',p)
    pointer(document.body,'pointerup',p)
    pointer(hit,'pointerdown',p,2)
    pointer(hit,'pointermove',[p[0]+60,p[1]],2)
    pointer(hit,'pointerup',p,2)
    pointer(hit,'pointerdown',p)
    pointer(hit,'pointerdown',p,2)
    pointer(hit,'pointerup',p)
    pointer(hit,'pointerup',p,2)
    expect(s.progress).toEqual([])
    pointer(hit,'pointerdown',p)
    pointer(hit,'pointerup',p)
    expect(s.progress).toEqual([3])
  } finally { setInteractionVariant('A') }
})

it('B rejects horizontal travel but allows vertical pouring in either direction', () => {
  setInteractionVariant('B')
  try {
    for (const dy of [-40,40]) {
      const s = mount(0,{isReducedMotion: () => true})
      const pitcher = s.scene.children.find(o => o instanceof THREE.Group && o.position.x < -1)!
      const [x,y] = s.project(pitcher)
      pointer(s.hit,'pointerdown',[x,y])
      pointer(s.hit,'pointermove',[x+150,y+dy])
      pointer(s.hit,'pointerup',[x+150,y+dy])
      expect(s.progress).toEqual([])
      pointer(s.hit,'pointerdown',[x,y])
      pointer(s.hit,'pointermove',[x,y+dy])
      pointer(s.hit,'pointerup',[x,y+dy])
      expect(s.progress).toEqual([1])
      s.instance.dispose()
    }
  } finally { setInteractionVariant('A') }
})

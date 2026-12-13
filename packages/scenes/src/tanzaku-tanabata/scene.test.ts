// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import * as Gestures from '@wbr/gestures'
import * as Shared from '@wbr/shared'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import type { SceneContext, SceneInstance } from '../contract'
import { create } from './index'

const rendered = vi.hoisted(() => ({
  scene: null as THREE.Scene | null,
  camera: null as THREE.PerspectiveCamera | null,
}))

vi.mock('three', async original => {
  const actual = await original<typeof import('three')>()
  class WebGLRenderer {
    domElement: HTMLCanvasElement
    shadowMap = { enabled: false, type: 0 }
    constructor({ canvas }: { canvas: HTMLCanvasElement }) {
      this.domElement = canvas
    }
    setSize() {}
    setPixelRatio() {}
    setClearColor() {}
    dispose() {}
    forceContextLoss() {}
  }
  return { ...actual, WebGLRenderer }
})

vi.mock('@wbr/scene-runtime/debug-render-style', () => ({
  createDebugRenderStyle(_renderer: unknown, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    rendered.scene = scene
    rendered.camera = camera
    return {
      setStyle() {},
      resize() {},
      dispose() {},
      render() {
        scene.updateMatrixWorld(true)
        camera.updateMatrixWorld(true)
      },
    }
  },
}))

const instances: SceneInstance[] = []
afterEach(() => {
  instances.splice(0).forEach(instance => instance.dispose())
  document.body.replaceChildren()
  rendered.scene = null
  rendered.camera = null
  vi.restoreAllMocks()
})

function mount(initialProgress = 0, size: [number, number] = [346, 332], extra: Partial<SceneContext> = {}) {
  const [width, height] = size
  const host = document.createElement('div')
  const canvas = document.createElement('canvas')
  const overlay = document.createElement('div')
  host.append(canvas, overlay)
  document.body.append(host)
  Object.defineProperties(canvas, { clientWidth: { value: width }, clientHeight: { value: height } })
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width, height }) as DOMRect
  const instance = create({
    canvas,
    overlay,
    gestures: Gestures,
    shared: Shared,
    sceneId: 'tanzaku-tanabata',
    initialProgress,
    isReducedMotion: () => true,
    isSoundEnabled: () => false,
    ...extra,
  })
  instances.push(instance)
  instance.start()
  instance.update(0.025)
  const scene = rendered.scene!
  const camera = rendered.camera!
  scene.updateMatrixWorld(true)
  camera.updateMatrixWorld(true)
  return { instance, scene, camera }
}

describe('tanzaku-tanabata arched sasa bamboo & planter craftsmanship', () => {
  it('sculpts three organic arching culms, artisanal planter details, and preserves paper optics + minimal lights', () => {
    const { scene } = mount(0)
    const groundY = getEnvironmentSurfaceY('tanzaku-tanabata')

    // Three organic arching culms with vertex colors + bamboo craft surface
    for (const id of ['main', 'left', 'right']) {
      const culm = scene.getObjectByName(`tanzaku-bamboo-culm-${id}`) as THREE.Mesh
      expect(culm, `culm ${id}`).toBeInstanceOf(THREE.Mesh)
      expect(culm.geometry.getAttribute('color')).toBeDefined()
      const mat = culm.material as THREE.MeshPhysicalMaterial
      expect(mat.userData.craftSurface?.kind).toBe('bamboo')
      expect(mat.roughness).toBeGreaterThanOrEqual(0.62)
      expect(culm.userData.toonSurface?.roughness).toBeGreaterThanOrEqual(0.62)
      const box = new THREE.Box3().setFromObject(culm)
      // Culms arch horizontally rather than standing as vertical cylinders
      expect(box.max.x - box.min.x, `culm ${id} arches`).toBeGreaterThan(0.35)
    }

    // Artisanal planter with woven bamboo hoops, domed moss mound, and instanced Shirakawa pebbles
    const planter = scene.getObjectByName('tanzaku-bamboo-planter-pedestal')!
    expect(planter).toBeTruthy()
    expect(new THREE.Box3().setFromObject(planter).min.y).toBeLessThanOrEqual(groundY + 0.005)
    const planterShadow = scene.getObjectByName('tanzaku-bamboo-planter-contact-ao') as THREE.Mesh
    expect((planterShadow.material as THREE.MeshBasicMaterial).opacity).toBeLessThanOrEqual(0.14)
    const trayShadow = scene.getObjectByName('tanzaku-strip-tray-contact-ao') as THREE.Mesh
    expect((trayShadow.material as THREE.MeshBasicMaterial).opacity).toBeLessThanOrEqual(0.14)
    expect(scene.getObjectByName('tanzaku-planter-hoop-0')).toBeInstanceOf(THREE.Mesh)
    expect(scene.getObjectByName('tanzaku-planter-hoop-1')).toBeInstanceOf(THREE.Mesh)
    expect(scene.getObjectByName('tanzaku-planter-moss')).toBeInstanceOf(THREE.Mesh)
    const pebbles = scene.getObjectByName('tanzaku-planter-pebbles') as THREE.InstancedMesh
    expect(pebbles).toBeInstanceOf(THREE.InstancedMesh)
    expect(pebbles.count).toBeGreaterThanOrEqual(12)

    // Paper sheet optics & koyori knot tails remain intact on all 4 strips
    const stripNames = [
      'tanzaku-preset-strip-0',
      'tanzaku-preset-strip-1',
      'tanzaku-preset-strip-2',
      'tanzaku-loose-strip',
    ]
    for (const name of stripNames) {
      const strip = scene.getObjectByName(name) as THREE.Mesh
      expect(strip, name).toBeInstanceOf(THREE.Mesh)
      const mat = strip.material as THREE.MeshStandardMaterial
      expect(mat.userData.ritualOptics?.kind).toBe('paper')
      expect(mat.userData.ritualOptics?.paper?.layout).toBe('sheet')
      expect(scene.getObjectByName(`${name}-knot-tail-l`)).toBeInstanceOf(THREE.Mesh)
      expect(scene.getObjectByName(`${name}-knot-tail-r`)).toBeInstanceOf(THREE.Mesh)
    }

    // Minimal light budget: zero scene-local shadow-casting lights and only the dormant hang burst PointLight
    const pointLights: THREE.PointLight[] = []
    let shadowCasters = 0
    scene.traverse(obj => {
      if (obj instanceof THREE.Light && obj.castShadow) shadowCasters++
      if (obj instanceof THREE.PointLight) pointLights.push(obj)
    })
    expect(shadowCasters).toBe(0)
    expect(pointLights).toHaveLength(1)
    expect(pointLights[0]!.intensity).toBe(0)
  })

  it('frames the resting strip tray and hanging target cleanly inside the 346x332 mobile stage with 28deg telephoto FOV', () => {
    const { scene, camera } = mount(0, [346, 332])
    expect(camera.fov).toBe(28)
    const loose = scene.getObjectByName('tanzaku-loose-strip')!
    const bamboo = scene.getObjectByName('tanzaku-bamboo')!
    const pickNdc = loose.localToWorld(new THREE.Vector3(0, -0.21, 0)).project(camera)
    const hangNdc = bamboo.localToWorld(new THREE.Vector3(0.45, 1.75 - 0.21, 0.12)).project(camera)
    expect(Math.abs(pickNdc.x)).toBeLessThan(0.92)
    expect(Math.abs(pickNdc.y)).toBeLessThan(0.92)
    expect(Math.abs(hangNdc.x)).toBeLessThan(0.92)
    expect(Math.abs(hangNdc.y)).toBeLessThan(0.92)
  })

  it.each([true, false])('lifts the upright strip clear of the wooden tray when tapped in pick phase, reduced=%s', reduced => {
    const progress: number[] = []
    const { instance, scene, camera } = mount(0, [346, 332], {
      isReducedMotion: () => reduced,
      onProgress: n => progress.push(n),
    })
    const hit = document.querySelector<HTMLElement>('.scene-hit-layer')!
    hit.setPointerCapture = () => {}
    hit.releasePointerCapture = () => {}
    const loose = scene.getObjectByName('tanzaku-loose-strip')!
    const pickNdc = loose.localToWorld(new THREE.Vector3(0, -0.21, 0)).project(camera)
    const tapX = (pickNdc.x + 1) * 346 / 2
    const tapY = (1 - pickNdc.y) * 332 / 2
    const dispatch = (type: string) => {
      const e = new Event(type, { bubbles: true, cancelable: true })
      Object.assign(e, { clientX: tapX, clientY: tapY, pointerId: 1, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 })
      hit.dispatchEvent(e)
    }
    dispatch('pointerdown')
    dispatch('pointerup')
    expect(progress).toEqual([1])
    scene.updateMatrixWorld(true)
    expect(new THREE.Box3().setFromObject(loose).min.y).toBeGreaterThan(0.058)
    for (let i = 0; i < 30; i++) {
      instance.update(0.025)
      scene.updateMatrixWorld(true)
      expect(new THREE.Box3().setFromObject(loose).min.y).toBeGreaterThan(0.058)
    }
    expect(loose.position.y).toBeCloseTo(0.88, 2)
  })
})

it('B commits pickup only after a confirmed tap or deliberate carry', () => {
  setInteractionVariant('B')
  try {
    const progress: number[] = []
    const { scene, camera, instance } = mount(0, [320, 224], { onProgress: n => progress.push(n) })
    const hit = document.querySelector<HTMLElement>('.scene-hit-layer')!
    hit.setPointerCapture = () => {}
    const loose = scene.getObjectByName('tanzaku-loose-strip')!
    const start = loose.position.clone()
    const point = loose.localToWorld(new THREE.Vector3(0, -.21, 0)).project(camera)
    const send = (type: string, dx = 0) => hit.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), {
      clientX: (point.x + 1) * 160 + dx, clientY: (1 - point.y) * 112, pointerId: 1,
      pointerType: 'touch', button: 0, buttons: type === 'pointermove' || type === 'pointerdown' ? 1 : 0,
    }))
    send('pointerdown')
    send('pointermove', 4)
    send('pointercancel')
    instance.update(.05)
    expect(progress).toEqual([])
    expect(loose.position).toEqual(start)
    send('pointerdown')
    expect(progress).toEqual([])
    send('pointerup')
    expect(progress).toEqual([1])
  } finally { setInteractionVariant('A') }
})

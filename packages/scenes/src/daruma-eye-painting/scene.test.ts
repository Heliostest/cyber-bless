// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import * as Gestures from '@wbr/gestures'
import * as Shared from '@wbr/shared'
import type { SceneContext, SceneInstance } from '../contract'
import type { InteractionCue } from '@wbr/scene-runtime/interaction-cues'
import * as mod from './index'

// Only the GPU boundary is replaced: geometry, raycasts, UI and gestures are real.
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>()
  class WebGLRenderer {
    setClearColor() {}
    setPixelRatio() {}
    setSize() {}
    dispose() {}
    forceContextLoss() {}
  }
  return { ...actual, WebGLRenderer }
})
const rendered = vi.hoisted(() => ({ scene: null as unknown, camera: null as unknown }))
vi.mock('@wbr/scene-runtime/debug-render-style', () => ({
  createDebugRenderStyle: (_renderer: unknown, scene: THREE.Scene, camera: THREE.Camera) => {
    rendered.scene = scene
    rendered.camera = camera
    return {
      setStyle() {}, resize() {}, dispose() {},
      render() { scene.updateMatrixWorld(); camera.updateMatrixWorld() },
    }
  },
}))

const instances: SceneInstance[] = []
afterEach(() => {
  instances.splice(0).forEach((instance) => instance.dispose())
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function mount(initialProgress = 0, extra: Partial<SceneContext> & { returning?: boolean } = {}) {
  const canvas = document.createElement('canvas')
  const overlay = document.createElement('div')
  document.body.append(canvas, overlay)
  Object.defineProperties(canvas, { clientWidth: { value: 360 }, clientHeight: { value: 360 } })
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 360, height: 360 }) as DOMRect
  const progress: number[] = []
  const saveWish = vi.fn()
  const complete = vi.fn()
  overlay.addEventListener('scene:complete', complete)
  const instance = mod.create({
    canvas, overlay, gestures: Gestures, shared: Shared, initialProgress,
    onProgress: (n) => progress.push(n), saveWish, isSoundEnabled: () => false, ...extra,
  })
  instances.push(instance)
  instance.start()
  const run = (seconds = 1) => {
    for (let t = 0; t < seconds; t += 0.025) instance.update(0.025)
  }
  run(0.025)
  const scene = rendered.scene as THREE.Scene
  const camera = rendered.camera as THREE.Camera
  const button = overlay.querySelector<HTMLButtonElement>('.scene-bow-tap')!
  const hit = overlay.querySelector<HTMLElement>('.scene-hit-layer')!
  hit.setPointerCapture = () => {}
  hit.releasePointerCapture = () => {}
  const point = (name: string): [number, number] => {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    const p = scene.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()).project(camera)
    return [(p.x + 1) * 180, (1 - p.y) * 180]
  }
  const write = (text: string) => {
    const input = overlay.querySelector<HTMLInputElement>('.scene-wish-slot input')!
    input.value = text
    input.form!.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  }
  const eye = (name: string) => scene.getObjectByName(name)!.visible
  return { instance, scene, camera, progress, saveWish, complete, button, overlay, hit, point, write, eye, run }
}

function pointer(el: HTMLElement, type: string, [clientX, clientY]: [number, number], pointerId = 1) {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(e, { clientX, clientY, pointerId, pointerType: 'touch', button: 0, buttons: type === 'pointerup' ? 0 : 1 })
  el.dispatchEvent(e)
}

describe('Daruma eye painting', () => {
  it('cues the blank returning eye and hides physical cues while paused, settling and complete', async () => {
    let active = true
    const s = await mount(0, { returning: true, isActive: () => active })
    const enabled = () => {
      const names: string[] = []
      s.scene.traverse(object => {
        if ((object.userData.interactionCues as InteractionCue[] | undefined)?.some(cue => cue.enabled())) names.push(object.name)
      })
      return names.sort()
    }
    expect(enabled()).toEqual(['daruma-brush-shaft', 'daruma-eye-target-second'])
    active = false
    expect(enabled()).toEqual([])
    active = true
    s.button.click()
    expect(enabled()).toEqual(['daruma-shell'])
    s.button.click()
    expect(enabled()).toEqual(['daruma-shell'])
    s.button.click()
    expect(enabled()).toEqual([])
    s.run(2)
    expect(enabled()).toEqual([])
  })

  it('acknowledges the returning visit from a doll tap, respecting pause and avoiding another saved wish', async () => {
    let active = false
    const s = await mount(1, { returning: true, isActive: () => active, isReducedMotion: () => true })
    const at = s.point('daruma-eye-target-second')
    pointer(s.hit, 'pointerdown', at); pointer(s.hit, 'pointerup', at)
    expect(s.progress).toEqual([])
    active = true
    pointer(s.hit, 'pointerdown', at); pointer(s.hit, 'pointerup', at)
    expect(s.progress).toEqual([2])
    expect(s.saveWish).not.toHaveBeenCalled()
    expect(s.overlay.querySelector('input')).toBeNull()
  })

  it('can begin the real brush gesture at the visible cue anchor', async () => {
    const s = await mount(0, { isReducedMotion: () => true })
    const shaft = s.scene.getObjectByName('daruma-brush-shaft')!
    const cue = (shaft.userData.interactionCues as InteractionCue[]).find(cue => cue.enabled())!
    expect(cue.anchor).toBeDefined()
    const p = shaft.localToWorld(new THREE.Vector3(...cue.anchor!)).project(s.camera)
    const from: [number, number] = [(p.x + 1) * 180, (1 - p.y) * 180]
    pointer(s.hit, 'pointerdown', from)
    pointer(s.hit, 'pointermove', s.point('daruma-eye-target-first'))
    pointer(s.hit, 'pointerup', s.point('daruma-eye-target-first'))
    expect(s.progress).toEqual([1])
  })

  it('paints only one eye, keeps a short wish once, and settles before completing', async () => {
    const s = await mount()
    expect(s.eye('daruma-pupil-first')).toBe(false)
    expect(s.eye('daruma-pupil-second')).toBe(false)
    s.button.click()
    expect(s.progress).toEqual([1])
    expect(s.eye('daruma-pupil-first')).toBe(true)
    expect(s.eye('daruma-pupil-second')).toBe(false)
    s.write('   ')
    expect(s.progress).toEqual([1])
    s.write('  坚持读书  ')
    s.write('坚持读书')
    expect(s.saveWish).toHaveBeenCalledExactlyOnceWith('坚持读书')
    expect(s.progress).toEqual([1, 2])
    s.button.click()
    s.button.click()
    s.run(2)
    expect(s.progress).toEqual([1, 2, 3])
    expect(s.complete).toHaveBeenCalledOnce()
    expect(s.eye('daruma-pupil-second')).toBe(false)
    s.button.click()
    s.run()
    expect(s.complete).toHaveBeenCalledOnce()
  })

  it('starts a return with one eye and paints the other without saving another wish', async () => {
    const s = await mount(0, { returning: true })
    expect(s.eye('daruma-pupil-first')).toBe(true)
    expect(s.eye('daruma-pupil-second')).toBe(false)
    s.button.click()
    expect(s.eye('daruma-pupil-second')).toBe(true)
    expect(s.overlay.querySelector('.scene-wish-slot input')).toBeNull()
    s.button.click()
    s.button.click()
    s.run(2)
    expect(s.progress).toEqual([1, 2, 3])
    expect(s.saveWish).not.toHaveBeenCalled()
    expect(s.complete).toHaveBeenCalledOnce()
  })

  it.each([0, 1, 2, 3])('restores checkpoint %i without saving, progress or completion callbacks', async (at) => {
    const s = await mount(at)
    s.run(2)
    expect(s.progress).toEqual([])
    expect(s.saveWish).not.toHaveBeenCalled()
    expect(s.complete).not.toHaveBeenCalled()
    expect(s.eye('daruma-pupil-first')).toBe(at >= 1)
    expect(s.eye('daruma-pupil-second')).toBe(false)
    const dots = Array.from(s.overlay.querySelectorAll<HTMLElement>('.scene-step-dot'))
    expect(dots.filter((dot) => dot.dataset.state === 'done')).toHaveLength(at)
  })

  it('restores both eyes only in the returning branch', async () => {
    const s = await mount(3, { returning: true })
    expect(s.eye('daruma-pupil-first')).toBe(true)
    expect(s.eye('daruma-pupil-second')).toBe(true)
    expect(s.complete).not.toHaveBeenCalled()
  })

  it('ignores paused buttons and writing, then completes with reduced motion', async () => {
    let active = false
    const s = await mount(0, { isActive: () => active, isReducedMotion: () => true })
    s.button.click()
    expect(s.progress).toEqual([])
    active = true
    s.button.click()
    active = false
    s.write('每天进步一点')
    expect(s.saveWish).not.toHaveBeenCalled()
    active = true
    s.write('每天进步一点')
    s.button.click()
    s.run(0.025)
    expect(s.progress).toEqual([1, 2, 3])
    expect(s.complete).toHaveBeenCalledOnce()
  })

  it('accepts a brush dragged to the blank eye but leaves an empty-stage swipe to the page', async () => {
    const s = await mount()
    const eye = s.point('daruma-eye-target-first')
    const touch = (pt: [number, number]) => {
      const e = new Event('touchstart', { cancelable: true })
      Object.assign(e, { changedTouches: [{ clientX: pt[0], clientY: pt[1] }] })
      s.hit.dispatchEvent(e)
      return e.defaultPrevented
    }
    expect(touch([8, 8])).toBe(false)
    pointer(s.hit, 'pointerdown', [8, 8])
    pointer(s.hit, 'pointerup', eye)
    expect(s.progress).toEqual([])
    const brush = s.point('daruma-brush')
    expect(touch(brush)).toBe(true)
    pointer(s.hit, 'pointerdown', brush)
    pointer(s.hit, 'pointermove', eye)
    pointer(s.hit, 'pointerup', eye)
    expect(s.progress).toEqual([1])
  })

  it('never paints from pointercancel or a gesture with multiple pointers', async () => {
    const s = await mount()
    const eye = s.point('daruma-eye-target-first')
    pointer(s.hit, 'pointerdown', eye)
    pointer(s.hit, 'pointercancel', eye)
    expect(s.progress).toEqual([])
    pointer(s.hit, 'pointerdown', eye, 1)
    pointer(s.hit, 'pointerdown', eye, 2)
    pointer(s.hit, 'pointerup', eye, 2)
    pointer(s.hit, 'pointerup', eye, 1)
    expect(s.progress).toEqual([])
    pointer(s.hit, 'pointerdown', eye, 3)
    pointer(s.hit, 'pointerup', eye, 3)
    expect(s.progress).toEqual([1])
  })

  it('cancels a stroke when a second pointer lands outside the stage', async () => {
    const s = await mount()
    const eye = s.point('daruma-eye-target-first')
    pointer(s.hit, 'pointerdown', eye, 1)
    pointer(document.body, 'pointerdown', [8, 8], 2)
    pointer(document.body, 'pointerup', [8, 8], 2)
    pointer(s.hit, 'pointerup', eye, 1)
    expect(s.progress).toEqual([])
    expect(s.eye('daruma-pupil-first')).toBe(false)
    pointer(s.hit, 'pointerdown', eye, 3)
    pointer(s.hit, 'pointerup', eye, 3)
    expect(s.progress).toEqual([1])
  })

  it('also rejects a second stage pointer when the first finger began outside', async () => {
    const s = await mount()
    const eye = s.point('daruma-eye-target-first')
    pointer(document.body, 'pointerdown', [8, 8], 1)
    pointer(s.hit, 'pointerdown', eye, 2)
    pointer(s.hit, 'pointerup', eye, 2)
    pointer(document.body, 'pointerup', [8, 8], 1)
    expect(s.progress).toEqual([])
  })

  it('abandons a stroke on lost capture and accepts a fresh single-pointer stroke', async () => {
    const s = await mount()
    const eye = s.point('daruma-eye-target-first')
    pointer(s.hit, 'pointerdown', eye, 1)
    pointer(s.hit, 'lostpointercapture', eye, 1)
    pointer(s.hit, 'pointerup', eye, 1)
    expect(s.progress).toEqual([])
    // A release can synchronously emit lostcapture: clear ownership first.
    s.hit.releasePointerCapture = (id) => pointer(s.hit, 'lostpointercapture', eye, id)
    pointer(s.hit, 'pointerdown', eye, 2)
    pointer(s.hit, 'pointerup', eye, 2)
    expect(s.progress).toEqual([1])
  })

  it('cancels an uncaptured release outside the stage and frees the pointer stream', async () => {
    const s = await mount()
    const eye = s.point('daruma-eye-target-first')
    pointer(s.hit, 'pointerdown', eye, 1)
    pointer(document.body, 'pointerup', eye, 1)
    expect(s.progress).toEqual([])
    pointer(s.hit, 'pointerdown', eye, 2)
    pointer(s.hit, 'pointerup', eye, 2)
    expect(s.progress).toEqual([1])
  })

  it('disables the writer while paused and reenables it after resuming', async () => {
    let active = true
    const s = await mount(1, { isActive: () => active })
    const input = s.overlay.querySelector<HTMLInputElement>('.scene-wish-slot input')!
    active = false
    s.run(0.1)
    expect(input.disabled).toBe(true)
    s.write('继续练习')
    expect(s.saveWish).not.toHaveBeenCalled()
    active = true
    s.run(0.025)
    expect(input.disabled).toBe(false)
    s.write('继续练习')
    expect(s.saveWish).toHaveBeenCalledExactlyOnceWith('继续练习')
  })

  it('keeps the writer enabled on window blur and disables it during host pause', async () => {
    let active = true
    const s = await mount(1, { isActive: () => active })
    const input = s.overlay.querySelector<HTMLInputElement>('.scene-wish-slot input')!
    window.dispatchEvent(new Event('blur'))
    s.run(0.025)
    expect(input.disabled).toBe(false)
    active = false
    s.run(0.025)
    expect(input.disabled).toBe(true)
    s.write('继续练习')
    s.button.click()
    expect(s.progress).toEqual([])
    expect(s.saveWish).not.toHaveBeenCalled()
    active = true
    s.run(0.025)
    expect(input.disabled).toBe(false)
    s.write('继续练习')
    expect(s.saveWish).toHaveBeenCalledExactlyOnceWith('继续练习')
  })

  it('requires the blank eye on return and leaves the already-painted eye alone', async () => {
    const s = await mount(0, { returning: true })
    const filled = s.point('daruma-eye-target-first')
    pointer(s.hit, 'pointerdown', filled)
    pointer(s.hit, 'pointerup', filled)
    expect(s.progress).toEqual([])
    expect(s.eye('daruma-pupil-second')).toBe(false)
    const blank = s.point('daruma-eye-target-second')
    pointer(s.hit, 'pointerdown', blank)
    pointer(s.hit, 'pointerup', blank)
    expect(s.progress).toEqual([1])
    expect(s.eye('daruma-pupil-second')).toBe(true)
  })

  it('cancels a drag when paused and requires a fresh gesture after resuming', async () => {
    let active = true
    const s = await mount(0, { isActive: () => active })
    const eye = s.point('daruma-eye-target-first')
    pointer(s.hit, 'pointerdown', eye)
    active = false
    s.run(0.1)
    active = true
    pointer(s.hit, 'pointerup', eye)
    expect(s.progress).toEqual([])
    pointer(s.hit, 'pointerdown', eye)
    pointer(s.hit, 'pointerup', eye)
    expect(s.progress).toEqual([1])
  })

  it('does not settle from a canceled drag and pauses the settling animation', async () => {
    let active = true
    const s = await mount(2, { isActive: () => active })
    const doll = s.point('daruma-eye-target-first')
    const stand = s.point('daruma-stand')
    pointer(s.hit, 'pointerdown', doll)
    pointer(s.hit, 'pointermove', [doll[0]+(stand[0]-doll[0])*.15,doll[1]+(stand[1]-doll[1])*.15])
    pointer(s.hit, 'pointercancel', stand)
    s.run(2)
    expect(s.progress).toEqual([])
    s.button.click()
    s.run(0.1)
    active = false
    s.run(2)
    expect(s.progress).toEqual([])
    expect(s.complete).not.toHaveBeenCalled()
    active = true
    s.run(2)
    expect(s.progress).toEqual([3])
    expect(s.complete).toHaveBeenCalledOnce()
  })

  it('settles a doll dragged onto its stand after the wish step', async () => {
    const s = await mount(2)
    const doll = s.point('daruma-eye-target-first')
    const shell=s.scene.getObjectByName('daruma-shell')!,cue=(shell.userData.interactionCues as InteractionCue[]).find(c=>c.enabled())!,d=cue.destination!,q=(typeof d==='function'?d():d.getWorldPosition(new THREE.Vector3())).project(s.camera),a=shell.localToWorld(new THREE.Vector3(...(cue.anchor??[0,0,0]))).project(s.camera),stand:[number,number]=[doll[0]+(q.x-a.x)*180,doll[1]-(q.y-a.y)*180]
    pointer(s.hit, 'pointerdown', doll)
    pointer(s.hit, 'pointermove', stand)
    pointer(s.hit, 'pointerup', stand)
    s.run(2)
    expect(s.progress).toEqual([3])
    expect(s.complete).toHaveBeenCalledOnce()
  })

  it('removes its input listeners and releases owned geometry, materials and textures', async () => {
    const s = await mount()
    const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>()
    s.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.geometry) resources.add(mesh.geometry)
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
      for (const material of materials) {
        resources.add(material)
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) resources.add(value)
      }
    })
    const disposed = new Set<unknown>()
    resources.forEach((resource) => resource.addEventListener('dispose', () => disposed.add(resource)))
    const eye = s.point('daruma-eye-target-first')
    s.instance.dispose()
    s.button.click()
    pointer(s.hit, 'pointerdown', eye)
    pointer(s.hit, 'pointerup', eye)
    s.run(2)
    expect(s.progress).toEqual([])
    expect(s.complete).not.toHaveBeenCalled()
    expect(s.overlay.childElementCount).toBe(0)
    expect(disposed.size).toBe(resources.size)
  })

  it('places the first eye on the viewer\'s right, matching the documented Takasaki order', async () => {
    const s = await mount()
    expect(s.point('daruma-eye-target-first')[0]).toBeGreaterThan(s.point('daruma-eye-target-second')[0] + 40)
    // The tap cue guides the user to that same first eye.
    const cued: string[] = []
    s.scene.traverse(object => {
      if ((object.userData.interactionCues as InteractionCue[] | undefined)?.some(cue => cue.enabled() && cue.kind === 'tap')) cued.push(object.name)
    })
    expect(cued).toEqual(['daruma-eye-target-first'])
  })

  it('grounds the brush on its rest inside a phone-width frame', async () => {
    const s = await mount()
    const brush = new THREE.Box3().setFromObject(s.scene.getObjectByName('daruma-brush')!)
    const stand = new THREE.Box3().setFromObject(s.scene.getObjectByName('daruma-stand')!)
    const rest = new THREE.Box3().setFromObject(s.scene.getObjectByName('daruma-brush-rest')!)
    expect(rest.min.y - stand.max.y).toBeLessThan(0.01)
    // It lies on the block and stand rather than floating beside the doll.
    expect(brush.min.y - stand.max.y).toBeLessThan(0.03)
    expect(brush.min.y).toBeGreaterThan(stand.max.y - 0.03)
    s.scene.updateMatrixWorld()
    for (const x of [brush.min.x, brush.max.x]) for (const y of [brush.min.y, brush.max.y]) for (const z of [brush.min.z, brush.max.z]) {
      const p = new THREE.Vector3(x, y, z).project(s.camera)
      expect((p.x + 1) * 180).toBeGreaterThan(12); expect((p.x + 1) * 180).toBeLessThan(348)
      expect((1 - p.y) * 180).toBeLessThan(348)
    }
  })

  it('paints from a fingertip tap just outside the small eye, but not from the far cheek', async () => {
    const s = await mount()
    const eye = s.point('daruma-eye-target-first')
    const far: [number, number] = [eye[0] + 6, eye[1] + 70]
    pointer(s.hit, 'pointerdown', far); pointer(s.hit, 'pointerup', far)
    expect(s.progress).toEqual([])
    const edge = s.scene.getObjectByName('daruma-eye-target-first') as THREE.Mesh
    const bounds = new THREE.Box3().setFromObject(edge), corner = new THREE.Vector3(bounds.max.x, bounds.getCenter(new THREE.Vector3()).y, bounds.max.z).project(s.camera)
    const beside: [number, number] = [(corner.x + 1) * 180 + 9, eye[1]]
    pointer(s.hit, 'pointerdown', beside); pointer(s.hit, 'pointerup', beside)
    expect(s.progress).toEqual([1])
  })

  it('paints as soon as the carried brush tip reaches the eye and ignores the same touch afterwards', async () => {
    const s = await mount()
    const brush = s.point('daruma-brush'), eye = s.point('daruma-eye-target-first')
    pointer(s.hit, 'pointerdown', brush)
    s.run(0.2)
    expect(s.scene.getObjectByName('daruma-brush')!.rotation.z).toBeLessThan(0.9)
    pointer(s.hit, 'pointermove', [(brush[0] + eye[0]) / 2, (brush[1] + eye[1]) / 2])
    expect(s.progress).toEqual([])
    pointer(s.hit, 'pointermove', eye)
    expect(s.progress).toEqual([1])
    expect(s.eye('daruma-pupil-first')).toBe(true)
    pointer(s.hit, 'pointermove', [8, 8]); pointer(s.hit, 'pointerup', [8, 8])
    expect(s.progress).toEqual([1])
    s.run(1)
    expect(s.scene.getObjectByName('daruma-pupil-first')!.scale.toArray()).toEqual([1, 1, 1])
  })

  it('returns an abandoned brush to its resting tilt and paints a still pupil with reduced motion', async () => {
    const s = await mount()
    const brush = s.point('daruma-brush')
    pointer(s.hit, 'pointerdown', brush); s.run(0.3)
    pointer(s.hit, 'pointerup', [brush[0] - 30, brush[1] - 40]); s.run(1)
    expect(s.progress).toEqual([])
    expect(s.scene.getObjectByName('daruma-brush')!.rotation.z).toBeCloseTo(1.2, 2)
    const quiet = await mount(0, { isReducedMotion: () => true })
    quiet.button.click()
    expect(quiet.scene.getObjectByName('daruma-pupil-first')!.scale.toArray()).toEqual([1, 1, 1])
  })

  it('unregisters every owned window pointer and focus listener on disposal', async () => {
    // Spies retain native event delivery; the assertion checks closure ownership.
    const added = vi.spyOn(window, 'addEventListener')
    const removed = vi.spyOn(window, 'removeEventListener')
    const s = await mount()
    const types = new Set(['pointerdown', 'pointerup', 'pointercancel', 'blur', 'focus'])
    const registrations = added.mock.calls.filter(([type]) => types.has(type))
    const capture = (options: boolean | EventListenerOptions | undefined) =>
      typeof options === 'boolean' ? options : options?.capture ?? false
    s.instance.dispose()
    for (const [type, listener, options] of registrations) {
      expect(removed.mock.calls.some(([removedType, removedListener, removedOptions]) =>
        removedType === type && removedListener === listener && capture(removedOptions) === capture(options),
      ), `scene-owned ${type} listener must be released`).toBe(true)
    }
  })

  it('applies satin lacquer craft surface to the shell, stone/wet inkstone, and non-raycast contact shadows', async () => {
    const s = await mount()
    const shell = s.scene.getObjectByName('daruma-shell') as THREE.Mesh
    const shellMat = shell.material as THREE.MeshPhysicalMaterial
    expect(shellMat).toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(shellMat.clearcoat).toBeCloseTo(0.42, 4)
    expect(shellMat.userData.craftSurface).toMatchObject({ kind: 'lacquer' })
    const inkstone = s.scene.getObjectByName('daruma-inkstone') as THREE.Mesh
    const inkPool = s.scene.getObjectByName('daruma-ink-pool') as THREE.Mesh
    expect((inkstone.material as THREE.Material).userData.craftSurface).toMatchObject({ kind: 'stone' })
    expect((inkPool.material as THREE.Material).userData.ritualOptics).toMatchObject({ kind: 'wet' })
    const contactShadow = s.scene.getObjectByName('daruma-contact-shadow') as THREE.Mesh
    expect(contactShadow.userData.effect).toBe(true)
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0))
    expect(ray.intersectObject(contactShadow, false)).toHaveLength(0)
  })

  it('ignores self-occlusion by the carried brush after frame updates and toggles scene-step-action at step 1', async () => {
    const s = await mount()
    expect(s.button.classList.contains('scene-step-action')).toBe(false)
    expect(s.button.querySelector('.scene-helper-label')).not.toBeNull()

    const rest = s.point('daruma-brush-rest')
    const eye = s.point('daruma-eye-target-first')
    pointer(s.hit, 'pointerdown', rest)
    // Step 5px at 60fps so the carried brush tip continuously lerps under the finger in front of the eye plane.
    for (let dx = 50; dx >= 0 && s.progress.length === 0; dx -= 5) {
      pointer(s.hit, 'pointermove', [eye[0] + dx, eye[1]])
      s.run(0.05)
    }
    expect(s.progress).toEqual([1])
    expect(s.eye('daruma-pupil-first')).toBe(true)
    pointer(s.hit, 'pointerup', eye)

    expect(s.button.classList.contains('scene-step-action')).toBe(true)
    expect(s.button.querySelector('.scene-helper-label')).toBeNull()
    expect(s.button.textContent).toBe('暂留心意')

    s.button.click()
    expect(s.progress).toEqual([1, 2])
    expect(s.button.classList.contains('scene-step-action')).toBe(false)
    expect(s.button.querySelector('.scene-helper-label')).not.toBeNull()
  })

  it('skips the empty wish-writing step when deferWishWriting is enabled while keeping returning 3D tap acknowledgement', async () => {
    const first = await mount(0, { deferWishWriting: true, isReducedMotion: () => true })
    expect(first.overlay.querySelector<HTMLElement>('.scene-wish-slot')?.hidden).toBe(true)
    const brush = first.point('daruma-brush')
    const eye = first.point('daruma-eye-target-first')
    pointer(first.hit, 'pointerdown', brush)
    pointer(first.hit, 'pointermove', eye)
    pointer(first.hit, 'pointerup', eye)
    expect(first.progress).toEqual([1, 2])
    expect(first.button.classList.contains('scene-step-action')).toBe(false)
    const doll = first.point('daruma-eye-target-first')
    const shell = first.scene.getObjectByName('daruma-shell')!
    const cue = (shell.userData.interactionCues as InteractionCue[]).find(c => c.enabled())!
    const d = cue.destination!
    const q = (typeof d === 'function' ? d() : d.getWorldPosition(new THREE.Vector3())).project(first.camera)
    const a = shell.localToWorld(new THREE.Vector3(...(cue.anchor ?? [0, 0, 0]))).project(first.camera)
    const stand: [number, number] = [doll[0] + (q.x - a.x) * 180, doll[1] - (q.y - a.y) * 180]
    pointer(first.hit, 'pointerdown', doll)
    pointer(first.hit, 'pointermove', stand)
    pointer(first.hit, 'pointerup', stand)
    first.run(0.05)
    expect(first.progress).toEqual([1, 2, 3])
    expect(first.complete).toHaveBeenCalledOnce()

    const restored = await mount(1, { deferWishWriting: true, isReducedMotion: () => true })
    expect(restored.progress).toEqual([])
    expect(restored.button.classList.contains('scene-step-action')).toBe(false)
    restored.button.click()
    expect(restored.progress).toEqual([3])
    expect(restored.complete).toHaveBeenCalledOnce()

    const ret = await mount(0, { deferWishWriting: true, returning: true, isReducedMotion: () => true })
    ret.button.click()
    expect(ret.progress).toEqual([1])
    expect(ret.button.classList.contains('scene-step-action')).toBe(false)
    const secondEye = ret.point('daruma-eye-target-second')
    pointer(ret.hit, 'pointerdown', secondEye)
    pointer(ret.hit, 'pointerup', secondEye)
    expect(ret.progress).toEqual([1, 2])
  })
})

it('B requires a real eye tap when the brush was not picked up', async () => {
  setInteractionVariant('B')
  try {
    const s = await mount(0, { isReducedMotion: () => true })
    const eye = s.point('daruma-eye-target-first')
    pointer(s.hit,'pointerdown',eye)
    pointer(s.hit,'pointermove',[eye[0]+60,eye[1]])
    pointer(s.hit,'pointerup',eye)
    expect(s.progress).toEqual([])
    pointer(s.hit,'pointerdown',eye)
    pointer(s.hit,'pointerup',eye)
    expect(s.progress).toEqual([1])
  } finally { setInteractionVariant('A') }
})

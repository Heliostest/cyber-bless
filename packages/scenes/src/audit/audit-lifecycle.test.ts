// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { auditLifecycle, type LifecycleMount, type LifecycleStats } from './checks/lifecycle'

type Faults = Partial<Record<
  'leakTexture' | 'leakGeometry' | 'keepListener' | 'keepLoop' | 'pendingTimer' | 'renderAfterDispose'
  | 'throwOnDispose' | 'throwOnSecondDispose' | 'throwOnUpdateAfterDispose' | 'skipStyleDispose', boolean>>

/**
 * A stand-in for a procedural scene: one mesh with its own geometry, material
 * and texture, one mesh using a module-level cached geometry/material (shared
 * across mounts, must not count as a leak), a window listener, a rAF loop and
 * a render-style stub. Each fault switches off one piece of correct cleanup.
 */
function fakeScene(faults: Faults = {}) {
  const cachedGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.1)
  const cachedMaterial = new THREE.MeshStandardMaterial()
  let pending: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  const mounter = async (): Promise<LifecycleMount> => {
    const scene = new THREE.Scene()
    const texture = new THREE.Texture()
    const geometry = new THREE.BoxGeometry()
    const material = new THREE.MeshStandardMaterial({ map: texture })
    scene.add(new THREE.Mesh(geometry, material), new THREE.Mesh(cachedGeometry, cachedMaterial))
    const capture = { scene, camera: new THREE.PerspectiveCamera(), renders: 0, disposeCalls: 0 }
    const onBlur = () => {}
    window.addEventListener('blur', onBlur)
    let frame = 0, disposed = false
    const tick = () => { if (!stopped) frame = requestAnimationFrame(tick) }
    tick()
    if (faults.pendingTimer) pending = setTimeout(() => {}, 1500)
    const instance = {
      start() {},
      update() {
        if (disposed && faults.throwOnUpdateAfterDispose) throw new Error('update after dispose')
        if (!disposed || faults.renderAfterDispose) capture.renders++
      },
      dispose() {
        if (faults.throwOnDispose) throw new Error('dispose failed')
        if (disposed) { if (faults.throwOnSecondDispose) throw new Error('already disposed'); return }
        disposed = true
        if (!faults.leakTexture) texture.dispose()
        if (!faults.leakGeometry) geometry.dispose()
        material.dispose()
        if (!faults.keepListener) window.removeEventListener('blur', onBlur)
        if (!faults.keepLoop) cancelAnimationFrame(frame)
        if (!faults.skipStyleDispose) capture.disposeCalls++
      },
    }
    instance.update()
    return {
      scene,
      instance,
      capture,
      dispose() { try { instance.dispose() } catch { /* judged on the second mount */ } },
      release() {},
    }
  }
  return { mounter, cleanup: () => { stopped = true; if (pending) clearTimeout(pending) } }
}

const codes = (issues: { code: string }[]) => issues.map(issue => issue.code).sort()

describe('D lifecycle', () => {
  it('passes a scene that releases everything, and treats cross-mount caches as shared', async () => {
    const { mounter } = fakeScene()
    const stats: LifecycleStats = { resourcesTracked: 0, sharedAcrossMounts: 0, listenersRemaining: 0, timersTracked: 0 }
    expect(await auditLifecycle('fake', 0, stats, mounter)).toEqual([])
    expect(stats.resourcesTracked).toBe(5) // own geometry, material, texture + cached geometry, material
    expect(stats.sharedAcrossMounts).toBe(2)
    expect(stats.timersTracked).toBeGreaterThan(0)
  })

  it('reports leaked resources, listeners, running loops, pending timers and late renders', async () => {
    const { mounter, cleanup } = fakeScene({ leakTexture: true, leakGeometry: true, keepListener: true, keepLoop: true, pendingTimer: true, renderAfterDispose: true, skipStyleDispose: true })
    try {
      const issues = await auditLifecycle('fake', 2, undefined, mounter)
      expect(codes(issues)).toEqual([
        'lifecycle-frame-after-dispose',
        'lifecycle-listener-leak',
        'lifecycle-render-after-dispose',
        'lifecycle-resource-leak',
        'lifecycle-style-not-disposed',
        'lifecycle-timer-pending',
      ])
      const leak = issues.find(issue => issue.code === 'lifecycle-resource-leak')!
      expect(leak.metrics).toMatchObject({ geometries: 1, materials: 0, textures: 1 })
      expect(issues.find(issue => issue.code === 'lifecycle-listener-leak')!.metrics).toMatchObject({ count: 1, types: 'window:blur' })
      expect(issues.every(issue => issue.checkpoint === 2 && issue.scene === 'fake')).toBe(true)
    } finally {
      cleanup()
    }
  })

  it('reports dispose(), second dispose() and update-after-dispose exceptions separately', async () => {
    expect(codes(await auditLifecycle('fake', 0, undefined, fakeScene({ throwOnSecondDispose: true, throwOnUpdateAfterDispose: true }).mounter)))
      .toEqual(['lifecycle-double-dispose-throws', 'lifecycle-update-after-dispose-throws'])
    const crashing = await auditLifecycle('fake', 0, undefined, fakeScene({ throwOnDispose: true }).mounter)
    expect(codes(crashing)).toContain('lifecycle-dispose-throws')
    expect(crashing.find(issue => issue.code === 'lifecycle-dispose-throws')!.severity).toBe('error')
  })

  it('does not blame a scene for a loop leaked earlier by another scene', async () => {
    const leaky = fakeScene({ keepLoop: true })
    try {
      await auditLifecycle('leaky', 0, undefined, leaky.mounter) // its loops keep running afterwards
      expect(codes(await auditLifecycle('clean', 0, undefined, fakeScene().mounter))).toEqual([])
    } finally {
      leaky.cleanup()
    }
  })

  it('restores window listeners and timers after the audit', async () => {
    const add = window.addEventListener, raf = globalThis.requestAnimationFrame, timeout = globalThis.setTimeout
    await auditLifecycle('fake', 0, undefined, fakeScene().mounter)
    expect(window.addEventListener).toBe(add)
    expect(globalThis.requestAnimationFrame).toBe(raf)
    expect(globalThis.setTimeout).toBe(timeout)
  })
})

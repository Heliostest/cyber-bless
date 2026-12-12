// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import { createObjectPointer } from './object-pointer'
import { createFreePlacementPointer } from './free-placement-pointer'
import * as THREE from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { createQuietEnding } from './quiet-ending'

const endings: ReturnType<typeof createQuietEnding>[] = []
afterEach(() => { endings.splice(0).forEach(value => value.dispose()); document.body.replaceChildren(); vi.restoreAllMocks() })
function setup() {
  const overlay = document.createElement('div'), hitLayer = document.createElement('div'), actionBtn = document.createElement('button'), hintEl = document.createElement('div')
  overlay.append(hitLayer, actionBtn, hintEl); document.body.append(overlay)
  const object = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
  let active = true, reduced = false
  const complete = vi.fn(), ending = createQuietEnding({ overlay, isActive: () => active, isReducedMotion: () => reduced }, {
    ui: { hitLayer, actionBtn, hintEl }, duration: 3, motion: 'sway', targets: () => [object], complete,
  })
  endings.push(ending)
  const run = (seconds: number) => { for (let i = 0; i < Math.round(seconds * 20); i++) ending.update(.05) }
  return { overlay, hitLayer, actionBtn, hintEl, object, ending, complete, run, pause: () => { active = false }, resume: () => { active = true }, reduce: () => { reduced = true } }
}
it('animates the quiet phase and completes once after active time, without another tap', () => {
  const s = setup(); s.ending.sync(true); s.run(1)
  expect(s.object.quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(0)
  expect(s.complete).not.toHaveBeenCalled(); expect(s.actionBtn.hidden).toBe(true); expect(s.actionBtn.disabled).toBe(true)
  s.ending.sync(true); s.run(1.5); expect(s.complete).not.toHaveBeenCalled()
  s.run(.6); expect(s.complete).toHaveBeenCalledOnce(); s.run(4); expect(s.complete).toHaveBeenCalledOnce()
  expect(s.object.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0)
})
it('freezes while inactive and keeps running through window blur while visible', () => {
  const s = setup(); s.ending.sync(true); s.run(1); s.pause(); s.run(10)
  expect(s.complete).not.toHaveBeenCalled(); s.resume()
  window.dispatchEvent(new Event('blur')); s.run(1)
  expect(s.complete).not.toHaveBeenCalled(); s.run(1.1); expect(s.complete).toHaveBeenCalledOnce()
})
it('cancels disposal without issuing a late completion', () => {
  const s = setup(); s.ending.sync(true); s.run(1); s.ending.dispose(); s.run(10); expect(s.complete).not.toHaveBeenCalled()
})
it('uses a brief, still confirmation for reduced motion', () => {
  const s = setup(); s.reduce(); s.ending.sync(true); s.run(.4)
  expect(s.object.quaternion.angleTo(new THREE.Quaternion())).toBe(0); expect(s.complete).not.toHaveBeenCalled()
  s.run(.25); expect(s.complete).toHaveBeenCalledOnce()
})
it('protects focus, composition and a nonempty native draft while allowing form controls', () => {
  const s = setup(), form = document.createElement('form'), input = document.createElement('input'), submit = document.createElement('button')
  form.append(input, submit); s.overlay.append(form); s.ending.sync(true)
  input.focus(); s.run(5); expect(s.complete).not.toHaveBeenCalled()
  input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })); input.blur(); s.run(5); expect(s.complete).not.toHaveBeenCalled()
  input.value = '愿平安'; input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })); s.run(5); expect(s.complete).not.toHaveBeenCalled()
  let submitted = false; form.addEventListener('submit', event => { event.preventDefault(); submitted = true })
  submit.click(); expect(submitted).toBe(true)
  input.value = ''; s.run(3.1); expect(s.complete).toHaveBeenCalledOnce()
})
it('blocks obsolete gesture clicks and marks completion before a reentrant callback', () => {
  const s = setup(), click = vi.fn(); s.hitLayer.addEventListener('pointerup', click); s.actionBtn.addEventListener('click', click)
  s.ending.sync(true); s.hitLayer.dispatchEvent(new Event('pointerup', { bubbles: true })); s.actionBtn.click(); expect(click).not.toHaveBeenCalled()
  s.complete.mockImplementation(() => { s.ending.sync(true); s.ending.update(.05); s.ending.dispose() })
  s.run(3.1); expect(s.complete).toHaveBeenCalledOnce()
})
it('does not override the scene terminal button state or grant completion outside a quiet phase', () => {
  const s = setup(); s.ending.sync(false); s.run(5); expect(s.complete).not.toHaveBeenCalled()
  s.ending.sync(true); s.actionBtn.hidden = true; s.actionBtn.disabled = true; s.ending.sync(false)
  expect(s.actionBtn.hidden).toBe(true); expect(s.actionBtn.disabled).toBe(true); s.run(5); expect(s.complete).not.toHaveBeenCalled()
})
it('applies gentle candlelight emissive shimmer (<= +0.085) and smooth dual-sine bob, restoring cleanly on finish', () => {
  const overlay = document.createElement('div'), hitLayer = document.createElement('div'), actionBtn = document.createElement('button'), hintEl = document.createElement('div')
  overlay.append(hitLayer, actionBtn, hintEl); document.body.append(overlay)
  const mat = new THREE.MeshStandardMaterial({ emissive: 0x101010, emissiveIntensity: 0.2 })
  const object = new THREE.Mesh(new THREE.BoxGeometry(), mat)
  object.position.y = 0.5
  const complete = vi.fn()
  const ending = createQuietEnding({ overlay, isActive: () => true, isReducedMotion: () => false }, {
    ui: { hitLayer, actionBtn, hintEl }, duration: 3, motion: 'bob', targets: () => [object], complete,
  })
  endings.push(ending)
  ending.sync(true)
  let maxEmissiveIntensity = 0
  let maxBobDelta = 0
  for (let i = 0; i < 30; i++) {
    ending.update(.05)
    maxEmissiveIntensity = Math.max(maxEmissiveIntensity, mat.emissiveIntensity)
    maxBobDelta = Math.max(maxBobDelta, Math.abs(object.position.y - 0.5))
  }
  expect(maxEmissiveIntensity).toBeGreaterThan(0.25)
  expect(maxEmissiveIntensity).toBeLessThanOrEqual(0.2 + 0.0851)
  expect(maxBobDelta).toBeGreaterThan(0.02)
  // Run to completion and verify exact material & position restoration.
  for (let i = 0; i < 35; i++) ending.update(.05)
  expect(complete).toHaveBeenCalledOnce()
  expect(object.position.y).toBeCloseTo(0.5, 6)
  expect(mat.emissiveIntensity).toBeCloseTo(0.2, 6)
  expect(mat.emissive.getHex()).toBe(0x101010)
})

it.each(['object', 'free'] as const)('B lets the timer finish a held %s placement after resume, preserving the physical input lock', kind => {
  setInteractionVariant('B')
  const s = setup(), other = setup()
  const options = { isActive: () => true, canStart: () => true }
  const pointer = kind === 'object' ? createObjectPointer(s.hitLayer, options)
    : createFreePlacementPointer(s.hitLayer, document.createElement('canvas'), options)
  const unrelated = createObjectPointer(other.hitLayer, options)
  try {
    s.hitLayer.dispatchEvent(Object.assign(new Event('pointerdown', { bubbles: true }), { pointerId: 1, clientX: 10, clientY: 10 }))
    expect(pointer.finish()).toBe(true)
    const progress: number[] = []
    s.complete.mockImplementation(() => {
      if (pointer.isBusy()) return
      expect(unrelated.isBusy()).toBe(true)
      progress.push(3)
      s.ending.update(.05)
    })
    s.reduce(); s.ending.sync(true); s.run(.25); s.pause(); pointer.cancel(); s.run(4)
    expect(s.complete).not.toHaveBeenCalled()
    expect(pointer.isBusy()).toBe(true)
    s.resume(); s.run(.4)
    expect(progress).toEqual([3])
    expect(pointer.isBusy()).toBe(true)
    document.body.dispatchEvent(Object.assign(new Event('pointerup', { bubbles: true }), { pointerId: 1 }))
    expect(pointer.isBusy()).toBe(false)
    s.run(1); expect(s.complete).toHaveBeenCalledOnce()
  } finally { pointer.dispose(); unrelated.dispose(); setInteractionVariant('A') }
})

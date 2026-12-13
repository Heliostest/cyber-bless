import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import { createDrag } from './drag'
import { createSpin } from './spin'
import { createTilt } from './tilt'
import type { GestureHandle } from './types'

const handles: GestureHandle[] = []
beforeEach(() => setInteractionVariant('B'))
afterEach(() => {
  handles.splice(0).forEach(handle => handle.dispose())
  document.body.replaceChildren()
  setInteractionVariant('A')
})
function send(el: EventTarget, type: string, pointerId: number, init: PointerEventInit = {}) {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, clientX: 90, clientY: 90, ...init }))
}
function mount(handle: GestureHandle) {
  const el = document.createElement('div')
  document.body.append(el); handles.push(handle)
  Object.defineProperty(el, 'clientWidth', { value: 200 })
  // As in the legacy scenes, the local pickup listener precedes the handle.
  let held: number | null = null
  el.addEventListener('pointerdown', e => { held ??= e.pointerId })
  el.addEventListener('pointercancel', e => { if (held === e.pointerId) held = null })
  handle.mount(el, {})
  el.addEventListener('pointerup', e => { if (held === e.pointerId) held = null })
  return { el, held: () => held }
}

it.each(['drag','tilt','spin'])('B cancels both %s owners on an uncaptured outside end and rearms a fresh ID', kind => {
  const result = vi.fn()
  const handle = kind === 'drag' ? createDrag({ hitTest: () => true, onDrop: result })
    : kind === 'tilt' ? createTilt({ onPour: result }) : createSpin({ onAngle: result })
  const { el, held } = mount(handle)
  for (const end of ['pointerup', 'pointercancel']) {
    send(el,'pointerdown',1); send(document.body,end,7)
    expect(held()).toBe(1)
    send(document.body,end,1)
    expect(held()).toBeNull()
  }
  expect(result).not.toHaveBeenCalled()
  send(el,'pointerdown',2); send(el,'pointermove',2,{clientX: 40, clientY: 30}); send(el,'pointerup',2,{clientX: 40, clientY: 30})
  expect(result).toHaveBeenCalledOnce()
  send(el,'pointerdown',3); handle.dispose(); send(document.body,'pointerup',3)
  expect(held()).toBe(3)
})

it('B guards absent and throwing capture and cancels outside even when bubbling is stopped', () => {
  const drop = vi.fn(), { el, held } = mount(createDrag({ hitTest: () => true, onDrop: drop }))
  for (const capture of [undefined, () => { throw new Error('capture unavailable') }]) {
    Object.defineProperty(el, 'setPointerCapture', { configurable: true, value: capture })
    document.body.addEventListener('pointerup', e => e.stopPropagation(), { once: true })
    send(el,'pointerdown',1); send(document.body,'pointerup',1)
    expect(held()).toBeNull()
    send(el,'pointerdown',2); send(el,'pointerup',2)
  }
  expect(drop).toHaveBeenCalledTimes(2)
})

it('B filters secondary starts before local pickup and cancels overlapping drags until all fingers lift', () => {
  const drop = vi.fn(), { el, held } = mount(createDrag({ hitTest: () => true, onDrop: drop }))
  for (const init of [{ button: 2 }, { isPrimary: false }]) {
    send(el,'pointerdown',1,init); expect(held()).toBeNull(); send(el,'pointerup',1)
  }
  send(el,'pointerdown',2); send(document.body,'pointerdown',3,{isPrimary:false})
  expect(held()).toBeNull()
  send(el,'pointerup',2); send(el,'pointerdown',4); send(el,'pointerup',4)
  expect(drop).not.toHaveBeenCalled()
  send(document.body,'pointerup',3); send(el,'pointerdown',5); send(el,'pointerup',5)
  expect(drop).toHaveBeenCalledExactlyOnceWith(true)
})

it('B samples only a changed tilt endpoint without bypassing cancellation or a hold', () => {
  const pour = vi.fn(), angle = vi.fn(), { el } = mount(createTilt({ onPour: pour, onAngle: angle }))
  send(el,'pointerdown',1); send(el,'pointercancel',1,{clientY:10})
  send(el,'pointerdown',2); send(el,'pointerup',7,{clientY:5}); send(el,'pointerup',2,{clientY:35})
  expect(angle).toHaveBeenCalledExactlyOnceWith(55)
  expect(pour).toHaveBeenCalledOnce()
  const other = mount(createTilt({ holdMs:100, onPour:pour }))
  send(other.el,'pointerdown',3); send(other.el,'pointerup',3,{clientY:10})
  expect(pour).toHaveBeenCalledOnce()
})

it('B samples a release-only spin once and leaves short taps to the tap handler', () => {
  const angle = vi.fn(), { el } = mount(createSpin({ onAngle: angle }))
  send(el,'pointerdown',1); send(el,'pointerup',1,{clientX:85})
  send(el,'pointerdown',2); send(el,'pointerup',2,{clientX:50}); send(el,'pointerup',2,{clientX:30})
  expect(angle).toHaveBeenCalledExactlyOnceWith(-.4 * Math.PI)
})

it('B releases a lost capture and accepts a fresh primary even when the old end never arrives', () => {
  const drop = vi.fn(), { el } = mount(createDrag({ hitTest: () => true, onDrop: drop }))
  send(el,'pointerdown',1); send(el,'lostpointercapture',1)
  send(el,'pointerdown',2); send(el,'pointerup',2)
  expect(drop).toHaveBeenCalledExactlyOnceWith(true)
})

it('B cancels a drag enabled by local pickup when another primary starts on the same layer', () => {
  const drop = vi.fn(), drag = createDrag({ hitTest: () => true, onDrop: drop })
  const el = document.createElement('div')
  document.body.append(el); handles.push(drag)
  el.addEventListener('pointerdown', () => drag.setEnabled(true))
  drag.mount(el, {}); drag.setEnabled(false)
  send(el,'pointerdown',1); send(el,'pointerdown',2)
  send(el,'pointerup',1); send(el,'pointerup',2)
  expect(drop).not.toHaveBeenCalled()
})

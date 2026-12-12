import { isInteractionB } from '@wbr/shared/interaction-variant'

export function capturePointer(layer: HTMLElement | null, id: number) {
  if (!isInteractionB()) return layer?.setPointerCapture(id)
  try { layer?.setPointerCapture?.(id) } catch { /* Window end listeners remain authoritative. */ }
}

type Handlers = {
  owner(): number | undefined
  enabled(): boolean
  down(e: PointerEvent): void
  move(e: PointerEvent): void
  up(e: PointerEvent): void
  cancel(e: PointerEvent): void
  reset(): void
}

/** Legacy scenes also have local pickup listeners on the same layer. Reject
 * conflicting starts before pickup and deliver matching cancellation to both. */
export function bindGesturePointer(layer: HTMLElement, handlers: Handlers) {
  const guarded = isInteractionB()
  const contacts = new Set<number>()
  let cancelling = false
  const abandon = () => {
    const id = handlers.owner()
    if (id === undefined || cancelling) return
    cancelling = true
    handlers.reset()
    try {
      layer.dispatchEvent(typeof PointerEvent === 'function'
        ? new PointerEvent('pointercancel', { pointerId: id })
        : Object.assign(new Event('pointercancel'), { pointerId: id }))
      try { layer.releasePointerCapture?.(id) } catch { /* Capture may never have succeeded. */ }
    } finally { cancelling = false }
  }
  const track = (e: PointerEvent) => {
    if (!handlers.enabled() || (e.button ?? 0) !== 0) return
    contacts.add(e.pointerId)
    if (contacts.size > 1 || e.isPrimary === false) abandon()
  }
  const guard = (e: PointerEvent) => {
    track(e) // Detached layers do not pass through the window.
    if ((e.button ?? 0) !== 0 || e.isPrimary === false || contacts.size > 1) e.stopImmediatePropagation()
  }
  const down = (e: PointerEvent) => {
    handlers.down(e)
    // A scene can enable the handle in its own pointerdown after capture.
    if (handlers.owner() === e.pointerId) contacts.add(e.pointerId)
  }
  const end = (e: PointerEvent) => {
    if (cancelling) return
    contacts.delete(e.pointerId)
    if (handlers.owner() === e.pointerId && !(e.target instanceof Node && layer.contains(e.target))) abandon()
  }
  const localEnd = (e: PointerEvent) => {
    if (!cancelling) contacts.delete(e.pointerId)
  }
  const lost = (e: PointerEvent) => {
    // Synthetic cancellation already cleared the owner. Keep an overlapping
    // pair blocked through the resulting capture loss until both real ends.
    if (handlers.owner() === e.pointerId) contacts.delete(e.pointerId)
    handlers.cancel(e)
  }
  const clear = () => {
    if (guarded) { contacts.clear(); abandon() }
    handlers.reset()
  }
  if (guarded) {
    window.addEventListener('pointerdown', track, true)
    window.addEventListener('pointerup', end, true)
    window.addEventListener('pointercancel', end, true)
    layer.addEventListener('pointerdown', guard, true)
    layer.addEventListener('pointerup', localEnd, true)
    layer.addEventListener('pointercancel', localEnd, true)
  }
  layer.addEventListener('pointerdown', guarded ? down : handlers.down)
  layer.addEventListener('pointermove', handlers.move)
  layer.addEventListener('pointerup', handlers.up)
  layer.addEventListener('pointercancel', handlers.cancel)
  layer.addEventListener('lostpointercapture', guarded ? lost : handlers.cancel)
  window.addEventListener('blur', clear)
  return {
    clear,
    dispose() {
      if (guarded) {
        window.removeEventListener('pointerdown', track, true)
        window.removeEventListener('pointerup', end, true)
        window.removeEventListener('pointercancel', end, true)
        layer.removeEventListener('pointerdown', guard, true)
        layer.removeEventListener('pointerup', localEnd, true)
        layer.removeEventListener('pointercancel', localEnd, true)
      }
      layer.removeEventListener('pointerdown', guarded ? down : handlers.down)
      layer.removeEventListener('pointermove', handlers.move)
      layer.removeEventListener('pointerup', handlers.up)
      layer.removeEventListener('pointercancel', handlers.cancel)
      layer.removeEventListener('lostpointercapture', guarded ? lost : handlers.cancel)
      window.removeEventListener('blur', clear)
    },
  }
}

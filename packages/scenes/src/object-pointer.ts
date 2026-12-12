import { isInteractionB } from '@wbr/shared/interaction-variant'
import { isQuietCompletion, outsideStage, stageCanvas } from './pointer-guards'
export type ObjectPointerOptions = {
  isActive(): boolean
  canStart(x: number, y: number): boolean
  onStart?(x: number, y: number): void
  onMove?(x: number, y: number): void
  onRelease?(x: number, y: number): void
  onCancel?(): void
}
import { claimObjectTouches } from './procedural-kit'

/** One object gesture, with whole-page pointer ownership and matched cleanup. */
export function createObjectPointer(layer: HTMLElement, options: ObjectPointerOptions) {
  const pointers = new Set<number>()
  const stage = isInteractionB() ? stageCanvas(layer) ?? layer : layer
  let control: number | null = null
  let owner: number | null = null, arrived: number | null = null, blocked = false, consumed = false, disposed = false
  let lastX = 0, lastY = 0, releasing = false
  const active = () => !disposed && options.isActive()
  const releaseCapture = (id: number) => {
    try { layer.releasePointerCapture?.(id) } catch { /* Optional in embedded browsers. */ }
  }
  const abandon = () => {
    if (owner === null) return
    const id = owner; owner = null
    releaseCapture(id); options.onCancel?.()
  }
  const unlock = () => { if (!pointers.size) { control = null; blocked = false; consumed = false } }
  const clear = () => { abandon(); arrived = null; pointers.clear(); unlock() }
  const cancel = () => {
    abandon()
    // Pausing cancels an unfinished grab, but cannot release a finger whose
    // placement was already accepted. Its real end event still owns the tail.
    if (!consumed) { pointers.clear(); unlock() }
  }
  const track = (event: PointerEvent) => {
    if (!active() || (event.button ?? 0) !== 0) return
    // A standalone Finish or note press spans animation frames. Keep its
    // ID for overlap detection without disabling the control before click.
    if (isInteractionB() && !pointers.size && event.target instanceof Element && event.target.closest('button')) {
      control = event.pointerId
    }
    pointers.add(event.pointerId)
    if (pointers.size > 1 || event.isPrimary === false) { blocked = true; abandon() }
  }
  const down = (event: PointerEvent) => {
    if (!active() || (event.button ?? 0) !== 0) return
    // Synthetic events need not bubble through the window capture listener.
    track(event)
    if (blocked || owner !== null || !options.canStart(event.clientX, event.clientY)) return
    owner = event.pointerId
    lastX = event.clientX; lastY = event.clientY
    try { layer.setPointerCapture?.(owner) } catch { /* Button fallback remains available. */ }
    options.onStart?.(event.clientX, event.clientY)
  }
  const move = (event: PointerEvent) => {
    if (!active()) { cancel(); return }
    if (owner === event.pointerId && !blocked) {
      if (outsideStage(stage, event.clientX, event.clientY)) { blocked = true; abandon(); return }
      lastX = event.clientX; lastY = event.clientY
      options.onMove?.(lastX, lastY)
    }
  }
  const up = (event: PointerEvent) => {
    if (releasing) return
    releasing = true
    try {
      const ownsRelease = () => active() && !blocked && owner === event.pointerId && pointers.size === 1
      // Native input can deliver even a nearby destination only in pointerup.
      // Sample the real endpoint; each scene owns its tap/motion distinction.
      const finite = Number.isFinite(event.clientX) && Number.isFinite(event.clientY)
      if (ownsRelease() && finite
        && (event.clientX !== lastX || event.clientY !== lastY)) move(event)
      // Sampling can synchronously pause, cancel or dispose the scene.
      const valid = ownsRelease() && finite
      pointers.delete(event.pointerId)
      if (arrived === event.pointerId) arrived = null
      if (owner === event.pointerId) {
        if (valid) {
          owner = null; releaseCapture(event.pointerId)
          options.onRelease?.(event.clientX, event.clientY)
        } else abandon()
      }
      unlock()
    } finally { releasing = false }
  }
  const cancelled = (event: PointerEvent) => {
    // Finishing a placement releases capture but still owns the physical touch.
    if (event.type === 'lostpointercapture' && (arrived === event.pointerId || (isInteractionB() && blocked))) return
    if (owner === event.pointerId) abandon()
    if (arrived === event.pointerId) arrived = null
    pointers.delete(event.pointerId)
    unlock()
  }
  const captureEnds = isInteractionB()
  const windowEnd = (event: PointerEvent) => {
    // The quiet overlay and unrelated page controls can stop propagation.
    // Leave live on-layer releases intact for final sampling at the target.
    const inside = captureEnds ? event.composedPath().includes(layer) : layer.contains(event.target as Node)
    if (captureEnds && inside && owner !== null) return
    if (!inside && owner === event.pointerId) abandon()
    pointers.delete(event.pointerId)
    if (arrived === event.pointerId) arrived = null
    unlock()
  }
  const beforeResize = () => { if (owner !== null) { blocked = true; abandon() } }
  if (isInteractionB()) stage.addEventListener('scene:before-resize', beforeResize)
  const stopTouches = claimObjectTouches(layer, (x, y) => active() && !blocked && options.canStart(x, y))
  layer.addEventListener('pointerdown', down); layer.addEventListener('pointermove', move)
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', cancelled)
  layer.addEventListener('lostpointercapture', cancelled)
  window.addEventListener('pointerdown', track, true)
  window.addEventListener('pointerup', windowEnd, captureEnds); window.addEventListener('pointercancel', windowEnd, captureEnds)
  window.addEventListener('blur', clear)
  return {
    cancel,
    /** Commit an arrived object without inventing a pointerup. The scene may
     * settle this step, while later events cannot operate the next object. */
    finish() {
      if (!active() || blocked || owner === null || pointers.size !== 1) return false
      const id = owner; owner = null; arrived = id; blocked = true; consumed = true
      releaseCapture(id)
      return true
    },
    isBusy: () => !disposed && !isQuietCompletion(layer) && (blocked || owner !== null || (pointers.size > 0 && control === null)),
    dispose() {
      if (disposed) return
      disposed = true; clear(); stopTouches()
      stage.removeEventListener('scene:before-resize', beforeResize)
      layer.removeEventListener('pointerdown', down); layer.removeEventListener('pointermove', move)
      layer.removeEventListener('pointerup', up); layer.removeEventListener('pointercancel', cancelled)
      layer.removeEventListener('lostpointercapture', cancelled)
      window.removeEventListener('pointerdown', track, true)
      window.removeEventListener('pointerup', windowEnd, captureEnds); window.removeEventListener('pointercancel', windowEnd, captureEnds)
      window.removeEventListener('blur', clear)
    },
  }
}

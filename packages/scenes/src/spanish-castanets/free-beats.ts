import { completesDirectionalDrag } from '../directional-drag'
import { claimObjectTouches } from '../procedural-kit'
import { insideCanvas } from '../touch-target'

type Side = 0 | 1
type Press = {
  side: Side
  x: number
  y: number
  lastX: number
  lastY: number
  travel: number
  maxAlong: number
  minAlong: number
  backtrack: number
  maxCross: number
}
type BeatHandlers = {
  active(): boolean
  pickSide(x: number, y: number): Side | null
  prepareInput(): boolean
  lightPress(side: Side, x: number, y: number, end: number, drift: number, min: number, peak: number): boolean
  preview(side: Side, amount: number, ready?: boolean): void
  contact(side: Side): void
}

/** Free play allows one contact per shell, even during the other shell's rebound. */
export function createFreeBeats(layer: HTMLElement, canvas: HTMLCanvasElement, handlers: BeatHandlers) {
  const presses = new Map<number, Press>()
  const down = (e: PointerEvent) => {
    if (!handlers.active() || (e.button ?? 0) !== 0 || presses.has(e.pointerId)) return
    const side = handlers.pickSide(e.clientX, e.clientY)
    if (side === null || [...presses.values()].some(p => p.side === side) || !handlers.prepareInput()) return
    const x = e.clientX, y = e.clientY
    presses.set(e.pointerId, { side, x, y, lastX: x, lastY: y, travel: 0, maxAlong: 0, minAlong: 0, backtrack: 0, maxCross: 0 })
    try { layer.setPointerCapture?.(e.pointerId) } catch { /* Window end events cancel uncaptured presses. */ }
    handlers.preview(side, 0)
  }
  const release = (id: number) => {
    const p = presses.get(id)
    if (!p) return
    presses.delete(id)
    try { layer.releasePointerCapture?.(id) } catch { /* Capture may already have ended. */ }
    handlers.preview(p.side, 0)
  }
  const cancel = (e: PointerEvent) => release(e.pointerId)
  const clear = () => { for (const id of presses.keys()) release(id) }
  const sample = (e: PointerEvent) => {
    const p = presses.get(e.pointerId)
    if (!p) return
    const x = e.clientX, y = e.clientY
    if (!handlers.active() || !insideCanvas(canvas, x, y)) { cancel(e); return }
    p.travel += Math.hypot(x - p.lastX, y - p.lastY)
    p.lastX = x
    p.lastY = y
    const end = y - p.y, cross = x - p.x
    p.maxAlong = Math.max(p.maxAlong, end)
    p.minAlong = Math.min(p.minAlong, end)
    p.backtrack = Math.max(p.backtrack, p.maxAlong - end)
    p.maxCross = Math.max(p.maxCross, Math.abs(cross))
    const tap = p.travel <= 10 && Math.hypot(cross, end) <= 8
    const squeeze = completesDirectionalDrag({ along: end, end, cross, travel: p.travel, maxAlong: p.maxAlong,
      minAlong: p.minAlong, backtrack: p.backtrack, maxCross: p.maxCross })
    const ready = squeeze || handlers.lightPress(p.side, x, y, end, p.maxCross, p.minAlong, p.maxAlong)
    if (e.type === 'pointerup') {
      release(e.pointerId)
      if (tap || ready) handlers.contact(p.side)
    } else handlers.preview(p.side, Math.max(0, Math.min(end / 60, .95)), ready && presses.size === 1)
  }
  const stopTouches = claimObjectTouches(layer, (x, y) => handlers.active() && handlers.pickSide(x, y) !== null)
  layer.addEventListener('pointerdown', down)
  layer.addEventListener('pointermove', sample)
  layer.addEventListener('pointerup', sample)
  layer.addEventListener('lostpointercapture', cancel)
  layer.addEventListener('pointercancel', cancel)
  window.addEventListener('pointerup', cancel)
  window.addEventListener('pointercancel', cancel)
  return {
    busy: () => presses.size > 0,
    clear,
    dispose() {
      clear()
      stopTouches()
      layer.removeEventListener('pointerdown', down)
      layer.removeEventListener('pointermove', sample)
      layer.removeEventListener('pointerup', sample)
      layer.removeEventListener('lostpointercapture', cancel)
      layer.removeEventListener('pointercancel', cancel)
      window.removeEventListener('pointerup', cancel)
      window.removeEventListener('pointercancel', cancel)
    },
  }
}

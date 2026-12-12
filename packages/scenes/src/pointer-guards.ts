import { isInteractionB } from '@wbr/shared/interaction-variant'

// Scene finish handlers share their input guard with the quiet timer. Only its
// synchronous callback may bypass occupancy, without releasing physical IDs.
const completing = new WeakSet<HTMLElement>()
export function completeQuietly(layer: HTMLElement, complete: () => void) {
  if (!isInteractionB()) return complete()
  completing.add(layer)
  try { complete() } finally { completing.delete(layer) }
}
export function isQuietCompletion(layer: HTMLElement) {
  return completing.has(layer)
}

export function stageCanvas(layer: HTMLElement) {
  return layer.parentElement?.parentElement?.querySelector('canvas')
}

/** Captured moves and releases get the same small overtravel allowance. */
export function outsideStage(stage: HTMLElement, x: number, y: number) {
  if (!isInteractionB()) return false
  if (!Number.isFinite(x) || !Number.isFinite(y)) return true
  const rect = stage.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 && (x < rect.left - 16 || x > rect.left + rect.width + 16
    || y < rect.top - 16 || y > rect.top + rect.height + 16)
}

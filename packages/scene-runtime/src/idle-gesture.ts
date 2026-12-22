import type { InteractionCue } from './interaction-cues'

type Source = { cue: InteractionCue; source: HTMLElement; target?: HTMLElement }
const IDLE_MS = 3000
const MAX_TRAVEL = 42
// Match the two CSS paths: a shallow, axis-constrained turn and a free orbit.
const TURN_ARROW = 'M7 -4A35 35 0 0 1 42 0l-7 1M42 0l-1 -7'
const ORBIT_ARROW = 'M17 -6A18 18 0 1 1 -17 -6l-6 3M-17 -6l3 6'

// The SVG origin is the existing marker's centre. Keep the fingertip just
// outside the orange core, even at the bottom of a press.
function createHand(kind: InteractionCue['kind']) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.classList.add('scene-idle-gesture')
  svg.dataset.kind = kind
  svg.setAttribute('aria-hidden', 'true')
  function shape(parent: SVGElement, tag: 'g' | 'path' | 'rect', attributes: Record<string, string>) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
    parent.append(element)
    return element
  }
  const round = { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
  const sign = shape(svg, 'g', { class: 'scene-idle-sign', fill: 'none', ...round })
  const strokes = [
    shape(sign, 'path', { stroke: '#fffaf0', 'stroke-width': '4.5' }),
    shape(sign, 'path', { stroke: kind === 'tap' ? '#b34b20' : '#08776d', 'stroke-width': '2.2' }),
  ]
  const slide = shape(svg, 'g', { class: 'scene-idle-slide' })
  const palm = shape(slide, 'g', { class: 'scene-idle-palm' })
  const press = shape(palm, 'g', {
    class: 'scene-idle-press', fill: '#fff9e9', stroke: '#603825', 'stroke-width': '1.6', ...round,
  })
  shape(press, 'path', { d: 'M-3 21V8a3 3 0 0 1 6 0v9-2a2.8 2.8 0 0 1 5.6 0v3-1.5a2.7 2.7 0 0 1 5.4 0v3-1a2.5 2.5 0 0 1 5 0V24q0 5-4 10H1l-10-12a2.9 2.9 0 0 1 4.3-3.9Z' })
  shape(press, 'rect', { x: '0', y: '32', width: '16', height: '5', rx: '2', fill: '#ffc583' })
  let lastX: number, lastY: number, lastRotation: number
  function aim({ cue, source, target }: Source) {
    const x = Number(source.dataset.x), y = Number(source.dataset.y)
    // A rotation without an explicit axis follows the circular placard.
    // Only drags infer a straight path from a projected destination.
    const [dx, dy] = cue.direction ?? (kind === 'drag' && target ? [Number(target.dataset.x) - x, Number(target.dataset.y) - y] : [0, 0])
    const distance = Math.hypot(dx, dy)
    const directed = kind !== 'tap' && distance > 0 && Number.isFinite(distance)
    const length = cue.direction ? MAX_TRAVEL : Math.min(distance, MAX_TRAVEL)
    const tx = directed ? dx / distance * length : 0
    const ty = directed ? dy / distance * length : 0

    // Leave room for the palm beside the path and inside the canvas.
    const layer = source.parentElement!
    const left = Math.max(x, x + tx) > parseFloat(layer.style.width) - 42
    const clearance = kind === 'rotate' && !directed ? 60 : 42
    const up = Math.max(y, y + ty) > parseFloat(layer.style.height) - clearance
    let rotation = (left ? 1 : -1) * (up ? 135 : 45)
    if (directed) rotation = Math.abs(dx) > Math.abs(dy) ? (up ? 180 : 0) : (left ? 70 : -70)
    else if (kind === 'rotate') rotation = up ? 180 : 0
    if (tx === lastX && ty === lastY && rotation === lastRotation) return
    lastX = tx; lastY = ty; lastRotation = rotation

    svg.dataset.directed = String(directed)
    svg.style.setProperty('--drag-x', `${tx}px`)
    svg.style.setProperty('--drag-y', `${ty}px`)
    palm.setAttribute('transform', `rotate(${rotation})`)
    let angle = directed ? Math.atan2(dy, dx) * 180 / Math.PI : 0
    let path: string
    if (kind === 'tap') {
      angle = rotation + 45
      path = 'M0 -10v-5 M-8 -7l-4 -4 M8 -7l4 -4 M-10 1h-4'
    } else if (kind === 'rotate') {
      if (!directed) angle = rotation
      path = directed ? TURN_ARROW : ORBIT_ARROW
      svg.style.setProperty('--turn-angle', `${angle}deg`)
      svg.style.setProperty('--turn-back', `${-angle}deg`)
    } else {
      const tip = Math.max(12, length - 4)
      path = directed ? `M10 0H${tip}m-5 -5 5 5-5 5`
        : 'M12 -4l4 4-4 4M-12 -4l-4 4 4 4M-4 12l4 4 4-4M-4 -12l4-4 4 4'
    }
    sign.setAttribute('transform', `rotate(${angle})`)
    for (const stroke of strokes) stroke.setAttribute('d', path)
  }
  return { svg, aim }
}

/** One timer per stage, including scenes that stop rendering while idle. */
export function createIdleGesture(host: HTMLElement, current: () => Source | undefined) {
  const contacts = new Set<number>()
  let blurred = false
  let timer: number | undefined
  let step: { entry: Source; kind: InteractionCue['kind']; label: string } | undefined
  let hand: ReturnType<typeof createHand> | undefined

  function reset() {
    if (timer !== undefined) window.clearTimeout(timer)
    timer = undefined
    hand?.svg.remove()
    hand = undefined
    step = undefined
  }
  function suspend() { contacts.clear(); reset() }
  function update(entry?: Source) {
    if (blurred || contacts.size || !entry) {
      if (step) reset()
      return
    }
    // A scene may reuse a cue for a new instruction. Moving its projection,
    // on the other hand, must not postpone or restart the demonstration.
    const { kind, label } = entry.cue
    if (step?.entry !== entry || step.kind !== kind || step.label !== label) {
      reset()
      step = { entry, kind, label }
      timer = window.setTimeout(() => {
        timer = undefined
        update(current())
      }, IDLE_MS)
    }
    if (timer !== undefined) return
    if (!hand) {
      hand = createHand(entry.cue.kind)
      entry.source.append(hand.svg)
    }
    hand.aim(entry)
  }

  // Capture before scene handlers. Assisted pickups can start outside a mesh,
  // and a second finger can continue holding through a change of step.
  function down(e: PointerEvent) { contacts.add(e.pointerId); reset() }
  function release(e: PointerEvent) {
    if (contacts.delete(e.pointerId) && !contacts.size) update(current())
  }
  function blur() { blurred = true; suspend() }
  function focus() { blurred = false; update(current()) }
  host.addEventListener('pointerdown', down, true)
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
  window.addEventListener('blur', blur)
  window.addEventListener('focus', focus)
  return {
    update,
    suspend,
    dispose() {
      reset()
      host.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', release, true)
      window.removeEventListener('pointercancel', release, true)
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
    },
  }
}

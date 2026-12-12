import { Vector2 } from 'three'

/**
 * Round selected corners of a turned section with short quadratic arcs.
 * Each arc stays inside its three control points, so it cannot overshoot a lip
 * or close a hollow vessel. Keep sharp seats and contact rings by index.
 */
export function roundedProfile(
  section: readonly (readonly number[])[],
  amount = .26,
  fixed: readonly number[] = [],
): Vector2[] {
  const points = section.map(([r, y]) => new Vector2(r!, y!))
  const result: Vector2[] = []
  points.forEach((p, i) => {
    if (i === 0 || i === points.length - 1 || fixed.includes(i)) {
      result.push(p)
      return
    }
    const before = p.clone().lerp(points[i - 1]!, amount)
    const after = p.clone().lerp(points[i + 1]!, amount)
    result.push(before, before.clone().lerp(after, .5).lerp(p, .5), after)
  })
  return result
}

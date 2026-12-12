import * as THREE from 'three'

// The shell, face, eye targets and relief strokes need the same surface.
export function radiusAt(y: number) {
  const u = THREE.MathUtils.clamp((y - 0.82) / 0.9, -1, 1)
  const belly = 1 - 0.14 * u + 0.12 * u * u
  return 0.72 * Math.sqrt(1 - u * u) * belly
}

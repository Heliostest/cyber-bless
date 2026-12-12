import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { turnedSolid } from './turned-solid'

describe('turned wood profiles', () => {
  it('closes both flat ends with outward triangles and no zero-area faces', () => {
    const segments = 24
    const geometry = turnedSolid([[.1, -.3], [.13, -.25], [.11, .23], [.08, .3]], segments)
    const p = geometry.getAttribute('position')
    const index = geometry.getIndex()!
    const caps: [number, number] = [0, 0]
    const edges = new Map<string, number>()
    const key = (v: Vector3) => v.toArray().map(x => Math.round(x * 1e6)).join(',')
    for (let i = 0; i < index.count; i += 3) {
      const vertex = (j: number) => new Vector3().fromBufferAttribute(p, index.getX(i + j))
      const a = vertex(0), b = vertex(1), c = vertex(2)
      const normal = b.clone().sub(a).cross(c.clone().sub(a))
      expect(normal.lengthSq()).toBeGreaterThan(1e-12)
      if (a.y === b.y && a.y === c.y) {
        expect(normal.y * a.y).toBeGreaterThan(0)
        caps[a.y < 0 ? 0 : 1]++
      } else {
        expect(normal.x * a.x + normal.z * a.z).toBeGreaterThan(0)
      }
      for (const [start, end] of [[a, b], [b, c], [c, a]] as const) {
        const edge = [key(start), key(end)].sort().join('/')
        edges.set(edge, (edges.get(edge) ?? 0) + 1)
      }
    }
    expect(caps).toEqual([segments, segments])
    expect(new Set(edges.values())).toEqual(new Set([2]))
    geometry.dispose()
  })
})

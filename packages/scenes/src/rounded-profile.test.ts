import { describe, expect, it } from 'vitest'
import { roundedProfile } from './rounded-profile'

describe('turned object profiles', () => {
  it('leaves both axial endpoints and the two support rings exactly on their planes', () => {
    const section = [[0, 0], [.55, 0], [1, .4], [.9, .8], [.41, 1], [0, 1]] as const
    const points = roundedProfile(section, .39, [1, 4])
    expect(points.slice(0, 2).map(p => p.toArray())).toEqual(section.slice(0, 2))
    expect(points.slice(-2).map(p => p.toArray())).toEqual(section.slice(-2))
    expect(points.every((p, i) => i === 0 || p.y >= points[i - 1]!.y)).toBe(true)
  })

  it('rounds the outer and inner lip separately without collapsing a narrow rim', () => {
    const section = [[.19, .17], [.19, .185], [.176, .185], [.176, .17]] as const
    const points = roundedProfile(section, .38)
    expect(points[3]!.y).toBe(.185)
    expect(points[4]!.y).toBe(.185)
    expect(points[3]!.x).toBeGreaterThan(points[4]!.x)
    for (const [i, p] of points.entries()) {
      expect(p.x).toBeGreaterThanOrEqual(.176)
      expect(p.x).toBeLessThanOrEqual(.19)
      expect(p.y).toBeLessThanOrEqual(.185)
      if (i) expect(p.distanceTo(points[i - 1]!)).toBeGreaterThan(0)
    }
  })
})

import { LatheGeometry, Vector2 } from 'three'

type Ring = readonly [radius: number, height: number]

/** Solid of revolution. Supply at least two rings from the foot to the crown. */
export function turnedSolid(profile: readonly [Ring, Ring, ...Ring[]], segments = 32) {
  const points = profile.map(([radius, y]) => new Vector2(radius, y))
  points.unshift(new Vector2(0, profile[0][1]))
  points.push(new Vector2(0, profile[profile.length - 1][1]))
  const geometry = new LatheGeometry(points, segments)
  // A pole has just one triangle per sector. Omit the collapsed half of each end quad.
  const indices: number[] = []
  for (let sector = 0; sector < segments; sector++) {
    for (let row = 0; row < points.length - 1; row++) {
      const a = sector * points.length + row
      const b = a + points.length
      if (row > 0) indices.push(a, b, a + 1)
      if (row < points.length - 2) indices.push(b + 1, a + 1, b)
    }
  }
  geometry.setIndex(indices)
  return geometry
}

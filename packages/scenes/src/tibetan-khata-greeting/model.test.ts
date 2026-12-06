import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { isRapierLoaded, _resetRapierLoaderForTest } from '@wbr/scene-runtime/rapier-soft-body'
import { isClosedTwoManifold } from '@wbr/scene-runtime/stylized-human'
import { createKhataModel } from './model'
import { disposeTree } from '../procedural-kit'

describe('Khata supported transfer', () => {
  it('has continuous checkpoints for both people, scarf and fringe', () => {
    const m = createKhataModel()
    for (let n = 0; n < 3; n++) {
      m.pose(n, 1)
      const end = new Map<THREE.Object3D, number[]>()
      m.root.traverse((o) => end.set(o, [...o.matrixWorld.elements]))
      m.pose(n + 1, 0)
      m.root.traverse((o) =>
        o.matrixWorld.elements.forEach((v, i) => expect(v, o.name).toBeCloseTo(end.get(o)![i]!, 8)),
      )
    }
    m.dispose()
    disposeTree(m.root)
  })

  it('keeps every scarf vertex above the ground through all three steps', () => {
    const m = createKhataModel(), p = new THREE.Vector3()
    let minY = Infinity
    for (let n = 0; n < 3; n++) {
      for (let i = 0; i <= 100; i++) {
        m.pose(n, i / 100)
        m.scarf.traverse((o) => {
          const a = (o as THREE.Mesh).geometry?.getAttribute('position')
          if (a) {
            for (let j = 0; j < a.count; j++) {
              minY = Math.min(minY, p.fromBufferAttribute(a, j).applyMatrix4(o.matrixWorld).y)
            }
          }
        })
      }
    }
    expect(minY).toBeGreaterThan(.35)
    m.dispose()
    disposeTree(m.root)
  })

  it('preserves a folded connected cross-section, non-collapsed triangles and finite solid meshes', () => {
    const m = createKhataModel()
    m.root.traverse((o) => {
      const g = (o as THREE.Mesh).geometry
      if (!g) return
      const pos = g.getAttribute('position')
      expect(g.index?.count ?? pos.count).toBeGreaterThanOrEqual(3)
      for (const v of pos.array) expect(Number.isFinite(v)).toBe(true)
    })
    expect(m.root.getObjectByName('khata-ground')).toBeUndefined()
    // Verify non-degenerate cloth triangles and preserved 2-material open-edge grouping.
    const pos = m.cloth.geometry.getAttribute('position')
    const ix = m.cloth.geometry.index!
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
    let minArea = Infinity
    for (let i = 0; i < ix.count; i += 3) {
      a.fromBufferAttribute(pos, ix.getX(i))
      b.fromBufferAttribute(pos, ix.getX(i + 1))
      c.fromBufferAttribute(pos, ix.getX(i + 2))
      minArea = Math.min(minArea, b.sub(a).cross(c.sub(a)).length())
    }
    expect(minArea).toBeGreaterThan(1e-9)
    expect(m.cloth.geometry.groups).toHaveLength(2)
    for (const person of m.people) {
      const bounds = new THREE.Box3().setFromObject(person.head, true)
      const sole = new THREE.Box3().setFromObject(person.feet[0]!, true).min.y
      const headHeights = (bounds.max.y - sole) / (bounds.max.y - bounds.min.y)
      expect(headHeights).toBeGreaterThan(2.4)
      expect(headHeights).toBeLessThan(3.15)
      for (const part of ['jacket', 'neck', 'hand-0', 'hand-1', 'wrist-0', 'wrist-1', 'lower-0', 'lower-1', 'shoe-0', 'shoe-1']) {
        const mesh = m.root.getObjectByName(`khata-${person.name}-${part}`) as THREE.Mesh
        expect(isClosedTwoManifold(mesh.geometry), mesh.name).toBe(true)
      }
    }
    m.dispose()
    disposeTree(m.root)
  })

  it('lifts, presents and cascades the constant-length folded silk deeper over the guest hands without reallocating buffers', () => {
    const m = createKhataModel()
    const posAttr = m.cloth.geometry.getAttribute('position')
    const buf = posAttr.array
    const giverBox = new THREE.Box3().setFromObject(m.cloth)
    m.pose(1, 0)
    expect(m.scarf.position.y).toBeCloseTo(1.16)
    m.pose(2, 0)
    expect(m.scarf.position.x).toBeCloseTo(0)
    m.pose(3, 0)
    expect(m.scarf.position.x).toBeCloseTo(.35)
    expect(m.cloth.geometry.getAttribute('position').array).toBe(buf)
    // Narrower guest hand span (±0.20 vs ±0.34) visibly cascades the hanging ends deeper in scarf-local Y.
    const guestBox = new THREE.Box3().setFromObject(m.cloth)
    expect(guestBox.min.y - m.scarf.position.y).toBeLessThan((giverBox.min.y - .92) - .08)
    m.dispose()
    disposeTree(m.root)
  })

  it('keeps both sets of feet grounded during the transfer', () => {
    const m = createKhataModel()
    for (let n = 0; n < 3; n++) {
      for (const t of [0, .1, .22, .3, .5, .8, 1]) {
        m.pose(n, t)
        for (const person of m.people) {
          for (const foot of person.feet) expect(new THREE.Box3().setFromObject(foot, true).min.y).toBeCloseTo(-.072, 8)
        }
      }
    }
    m.dispose()
    disposeTree(m.root)
  })

  it('never loads Rapier WASM on construction or in reduced motion, and simulates hanging silk & fringes when active', async () => {
    _resetRapierLoaderForTest()
    const quiet = createKhataModel({ isReducedMotion: () => true })
    expect(isRapierLoaded()).toBe(false)
    await quiet.startPhysics()
    expect(isRapierLoaded()).toBe(false)
    expect(quiet.rapierReady).toBe(false)
    const quietSnap = Array.from(quiet.cloth.geometry.getAttribute('position').array)
    expect(quiet.stepPhysics(1 / 60)).toBe(false)
    expect(Array.from(quiet.cloth.geometry.getAttribute('position').array)).toEqual(quietSnap)
    quiet.dispose()
    disposeTree(quiet.root)

    let active = true
    let reduced = false
    const live = createKhataModel({ isActive: () => active, isReducedMotion: () => reduced })
    expect(isRapierLoaded()).toBe(false)
    live.pose(3, 0)
    const posBuf = live.cloth.geometry.getAttribute('position').array
    const resting = Array.from(posBuf)
    await live.startPhysics()
    expect(live.rapierReady).toBe(true)
    for (let i = 0; i < 35; i++) live.stepPhysics(1 / 60)
    expect(live.cloth.geometry.getAttribute('position').array).toBe(posBuf)
    const animated = Array.from(posBuf)
    expect(animated.every(Number.isFinite)).toBe(true)
    expect(animated).not.toEqual(resting)

    // Keep all simulated vertices safely off the ground.
    const box = new THREE.Box3().setFromObject(live.scarf)
    expect(box.min.y).toBeGreaterThan(.35)

    // Pause freezes simulation completely.
    active = false
    const paused = Array.from(posBuf)
    for (let i = 0; i < 10; i++) live.stepPhysics(1 / 60)
    expect(Array.from(posBuf)).toEqual(paused)

    // Reduced-motion toggle calms back to exact resting equilibrium and stays still.
    active = true
    reduced = true
    live.stepPhysics(1 / 60)
    const calmed = Array.from(posBuf)
    expect(calmed).toEqual(resting)
    for (let i = 0; i < 10; i++) live.stepPhysics(1 / 60)
    expect(Array.from(posBuf)).toEqual(calmed)

    live.dispose()
    expect(live.stepPhysics(1 / 60)).toBe(false)
    disposeTree(live.root)
  })

  it('enforces four-palm ellipsoidal clearance, no ground contact, and no neck drape across overlap & handoff', () => {
    const m = createKhataModel()
    const pos = m.cloth.geometry.getAttribute('position')
    const v = new THREE.Vector3()
    const heads = m.people.map(person => new THREE.Box3().setFromObject(person.head, true))
    const checkAllFourPalms = (label: string) => {
      m.root.updateMatrixWorld(true)
      const palms = m.people.flatMap(person => person.arms.map(arm => arm.hand.getWorldPosition(new THREE.Vector3())))
      let minX = Infinity, minY = Infinity, maxX = -Infinity, minClearance = Infinity
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.cloth.matrixWorld)
        minX = Math.min(minX, v.x)
        minY = Math.min(minY, v.y)
        maxX = Math.max(maxX, v.x)
        for (const palm of palms) {
          const dx = (v.x - palm.x) / .069, dy = (v.y - palm.y) / .047, dz = (v.z - palm.z) / .055
          minClearance = Math.min(minClearance, dx * dx + dy * dy + dz * dz)
        }
      }
      expect(minClearance, `${label} folded silk clearance`).toBeGreaterThan(.95)
      expect(minY, `${label} ground clearance`).toBeGreaterThan(0.35)
      expect(minX, `${label} giver head clearance`).toBeGreaterThan(heads[0]!.max.x)
      expect(maxX, `${label} guest head clearance`).toBeLessThan(heads[1]!.min.x)
    }

    // 1. Canonical handoff sweep (overlap occurs around t = 0.20..0.45)
    for (let i = 0; i <= 100; i++) {
      const t = i / 100
      m.pose(2, t)
      checkAllFourPalms(`pose(2, ${t})`)
    }

    // 2. Interactive palm handoff sweep + post-arrival settle/withdraw
    m.pose(2, 0)
    for (let i = 0; i <= 100; i++) {
      const p = i / 100
      m.scarf.position.set(0.35 * p, 1.16, 0)
      m.setInteractiveHandoff(p, 0.012)
      checkAllFourPalms(`interactive(${p})`)
    }
    const handsAtArrival = m.getHandPositions()
    const fromPos = m.scarf.position.clone()
    const fromSpan = m.activeSpan
    for (let i = 0; i <= 100; i++) {
      const t = i / 100
      m.setHandoffSettle(t, fromPos, fromSpan, handsAtArrival.giver, handsAtArrival.guest)
      checkAllFourPalms(`settle(${t})`)
    }

    m.dispose()
    disposeTree(m.root)
  })

  it('caps giver arm reach during wide drags and deepens center bridge sag under live carry feel', () => {
    const m = createKhataModel()
    m.pose(0, 0)
    const restMidY = (m.cloth.geometry.getAttribute('position') as THREE.BufferAttribute).getY(28 * 2)
    m.setCarryFeel({ weight: 0.9, gather: -0.02, bridgeSag: 0.022, bridgeBowX: 0.01 })
    const carryMidY = (m.cloth.geometry.getAttribute('position') as THREE.BufferAttribute).getY(28 * 2)
    expect(carryMidY).toBeLessThan(restMidY - 0.005)

    // Extreme off-envelope drags stay clamped to natural arm reach, off the ground, and clear of guest neck.
    const extreme = new THREE.Vector3(1.8, 2.5, 1.2)
    m.clampCarryPosition(extreme, false)
    expect(extreme.x).toBeLessThanOrEqual(0.14)
    expect(extreme.y).toBeLessThanOrEqual(1.32)
    expect(extreme.y).toBeGreaterThanOrEqual(0.84)

    const lowDrag = new THREE.Vector3(0.95, 0.05, 0)
    m.clampCarryPosition(lowDrag, true)
    expect(lowDrag.x).toBeLessThanOrEqual(0.37)
    expect(lowDrag.y).toBeGreaterThanOrEqual(0.96)

    // Direct setHands reach cap prevents cylindrical arms from over-elongating even on forced far targets.
    m.people[0]!.setHands([new THREE.Vector3(2.0, 2.0, -1.0), new THREE.Vector3(2.0, 2.0, 1.0)])
    for (const arm of m.people[0]!.arms) {
      expect(arm.hand.position.distanceTo(arm.shoulder)).toBeLessThanOrEqual(0.925)
    }

    m.dispose()
    disposeTree(m.root)
  })
})

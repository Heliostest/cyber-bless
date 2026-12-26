import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { addInteractionCue } from '@wbr/scene-runtime/interaction-cues'
import { auditCoplanar, type CoplanarSample } from './checks/coplanar'
import { auditCueOcclusion } from './checks/cue-occlusion'
import { auditDependencies, collectDependencies, type DependencySample } from './checks/dependency'
import { collectSolidMeshes, commonAncestor } from './checks/solid-meshes'
import { auditSupport } from './checks/support'
import { minMeshClearance, pointMeshDistance, prepareKernelMesh } from './geometry-kernel'
import { inferRole } from './roles'

const ctx = { sceneId: 'demo', checkpoint: 1 }
const codes = (issues: { code: string }[]) => issues.map(issue => issue.code).sort()

function box(name: string, size: [number, number, number], at: [number, number, number], material: THREE.Material = new THREE.MeshStandardMaterial()) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material)
  mesh.name = name
  mesh.position.set(...at)
  return mesh
}

function sceneWith(...objects: THREE.Object3D[]) {
  const scene = new THREE.Scene()
  scene.add(...objects)
  scene.updateMatrixWorld(true)
  return scene
}

function camera(at: [number, number, number] = [0, 1.2, 3], look: [number, number, number] = [0, 0.3, 0]) {
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 50)
  cam.position.set(...at)
  cam.lookAt(...look)
  cam.updateMatrixWorld(true)
  return cam
}

describe('geometry kernel', () => {
  it('measures exact surface clearance between meshes and from a point', () => {
    const a = box('a', [0.2, 0.2, 0.2], [0, 0.1, 0]), b = box('b', [0.2, 0.2, 0.2], [0.23, 0.1, 0])
    sceneWith(a, b)
    const ka = prepareKernelMesh(a), kb = prepareKernelMesh(b)
    expect(minMeshClearance(ka, kb, 1)).toBeCloseTo(0.03, 6)
    expect(minMeshClearance(ka, kb, 0.01)).toBe(Infinity)
    expect(pointMeshDistance(ka, [0, 0.5, 0], 1)).toBeCloseTo(0.3, 6)
    const touching = box('c', [0.2, 0.2, 0.2], [0.1, 0.3, 0]) // corner contact on a's top face
    sceneWith(touching)
    expect(minMeshClearance(ka, prepareKernelMesh(touching), 1)).toBeCloseTo(0, 6)
  })

  it('expands InstancedMesh instances into world triangles', () => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial(), 2)
    mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-1, 0, 0))
    mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(1, 0, 0))
    sceneWith(mesh)
    const kernel = prepareKernelMesh(mesh)
    expect(kernel.triCount).toBe(24)
    expect(kernel.boundsMin[0]).toBeCloseTo(-1.05, 6)
    expect(kernel.boundsMax[0]).toBeCloseTo(1.05, 6)
  })
})

describe('role inference', () => {
  it('follows tag, effect flag, material, water, crop, name, default', () => {
    const tagged = box('rope', [0.1, 0.1, 0.1], [0, 0, 0]); tagged.userData.audit = { role: 'hanging' }
    const glow = box('glow', [0.1, 0.1, 0.1], [0, 0, 0], new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }))
    const effectGroup = new THREE.Group(); effectGroup.userData.effect = true
    const smoke = box('smoke', [0.1, 0.1, 0.1], [0, 0, 0]); effectGroup.add(smoke)
    const water = box('stylized-water-surface', [1, 0.01, 1], [0, 0, 0])
    const arm = box('arm-shell', [0.1, 0.1, 0.1], [0, 0, 0]); arm.userData.intentionalCrop = true
    const hand = new THREE.Group(); hand.name = 'chibi-hand-left'
    const finger = box('', [0.1, 0.1, 0.1], [0, 0, 0]); hand.add(finger)
    const table = new THREE.Group(); table.name = 'ritual-craft-table-furniture'
    const leg = box('leg', [0.1, 0.1, 0.1], [0, 0, 0]); table.add(leg)
    const plain = box('bowl', [0.1, 0.1, 0.1], [0, 0, 0])
    const outline = box('bowl-line', [0.11, 0.11, 0.11], [0, 0, 0], new THREE.MeshBasicMaterial({ side: THREE.BackSide }))
    sceneWith(tagged, glow, effectGroup, water, arm, hand, table, plain, outline)
    expect(inferRole(outline)).toMatchObject({ role: 'effect', source: 'material' })
    expect(inferRole(tagged)).toEqual({ role: 'hanging', source: 'tag', anchored: true })
    expect(inferRole(glow)).toMatchObject({ role: 'effect', source: 'material' })
    expect(inferRole(smoke)).toMatchObject({ role: 'effect', source: 'effect-flag' })
    expect(inferRole(water)).toEqual({ role: 'support', source: 'water', anchored: true })
    expect(inferRole(arm)).toEqual({ role: 'held', source: 'crop', anchored: true })
    expect(inferRole(finger)).toEqual({ role: 'held', source: 'name', anchored: true })
    expect(inferRole(leg)).toEqual({ role: 'support', source: 'name', anchored: false })
    expect(inferRole(plain)).toEqual({ role: 'solid', source: 'default', anchored: false })
  })
})

describe('G3 support', () => {
  const ground = { ...ctx, groundLevels: [0] }

  it('accepts a stack resting on the ground and reports a floating cluster once at its common ancestor', () => {
    const table = box('table', [1, 0.5, 1], [0, 0.25, 0])
    const bowl = box('bowl', [0.2, 0.1, 0.2], [0, 0.55, 0]) // rests on the table top
    const floating = new THREE.Group(); floating.name = 'charm'
    floating.add(box('charm-body', [0.05, 0.05, 0.05], [0.6, 1, 0]), box('charm-tassel', [0.02, 0.05, 0.02], [0.6, 0.95, 0]))
    const scene = sceneWith(table, bowl, floating)
    const issues = auditSupport(collectSolidMeshes(scene), ground)
    expect(codes(issues)).toEqual(['object-unsupported'])
    expect(issues[0]!.object).toBe('charm')
    expect(issues[0]!.metrics).toMatchObject({ meshes: 2, nearest: 'table' })
    expect(Number(issues[0]!.metrics!.gapCm)).toBeGreaterThan(40)
  })

  it('treats anchored roles, water and small gaps as supported, and honours exemptions', () => {
    const water = box('stylized-water-surface', [2, 0.01, 2], [0, 0.3, 0])
    const lantern = box('lantern', [0.1, 0.1, 0.1], [0, 0.355, 0]) // floats on the water plane
    const hand = box('hand-right', [0.05, 0.05, 0.05], [1, 1, 0])
    const held = box('cup', [0.05, 0.05, 0.05], [1.05, 1, 0]) // touches the hand
    const near = box('lid', [0.1, 0.02, 0.1], [-1, 0.013, 0]) // 3 mm above the ground
    const kite = box('kite', [0.2, 0.2, 0.01], [0, 2, 0]); kite.userData.audit = { exempt: { 'object-unsupported': '风筝按设计在空中' } }
    const issues = auditSupport(collectSolidMeshes(sceneWith(water, lantern, hand, held, near, kite)), ground)
    expect(issues).toHaveLength(1)
    expect(issues[0]!.exemptedBy).toBe('userData.audit: 风筝按设计在空中')
  })

  it('ignores effect meshes entirely', () => {
    const halo = box('halo', [0.3, 0.3, 0.01], [0, 1.5, 0], new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }))
    expect(auditSupport(collectSolidMeshes(sceneWith(box('base', [1, 0.1, 1], [0, 0.05, 0]), halo)), ground)).toEqual([])
  })

  it('finds the deepest common ancestor', () => {
    const g = new THREE.Group(), a = new THREE.Object3D(), b = new THREE.Object3D()
    g.add(a, b); sceneWith(g)
    expect(commonAncestor([a, b])).toBe(g)
  })
})

describe('G4 dependency', () => {
  function placement(gap: number) {
    const slot = box('slot', [0.3, 0.05, 0.3], [0, 0.025, 0])
    const lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0, 0.05 + 0.01 + gap, 0)
    const lidBody = box('lid-body', [0.2, 0.02, 0.2], [0, 0, 0])
    const knob = box('lid-knob', [0.04, 0.12, 0.04], [0, 0.07, 0])
    lid.add(lidBody, knob)
    const world = new THREE.Group(); world.name = 'world'
    world.add(slot, lid)
    return { scene: sceneWith(world), knob, slot }
  }

  it('records drag cues with object destinations and judges them one checkpoint later', () => {
    const before = placement(0.5)
    addInteractionCue(before.knob, { kind: 'drag', label: '拖钮', enabled: () => true, destination: before.slot })
    addInteractionCue(before.knob, { kind: 'drag', label: '屏幕点', enabled: () => true, destination: () => new THREE.Vector3() })
    const deps = collectDependencies(before.scene, 0)
    expect(deps).toHaveLength(1)
    expect(deps[0]).toMatchObject({ source: 'world/lid/lid-knob', destination: 'world/slot', label: '拖钮', fromCheckpoint: 0 })
    expect(deps[0]!.sourcePosition![1]).toBeCloseTo(0.63, 6)

    const placed = placement(0) // the lid body now rests on the slot; the knob itself is 2 cm above
    const samples: DependencySample[] = []
    expect(auditDependencies(placed.scene, collectSolidMeshes(placed.scene), deps, ctx, samples)).toEqual([])
    expect(samples[0]).toMatchObject({ mode: 'parent-assembly', gapCm: 0 })

    const detached = placement(0.1)
    const issues = auditDependencies(detached.scene, collectSolidMeshes(detached.scene), deps, ctx)
    expect(codes(issues)).toEqual(['dependency-detached'])
    expect(issues[0]!.metrics).toMatchObject({ gapCm: 10, mode: 'parent-assembly' })

    // A tool that returns to where it was (a grip that only acts on the destination) is not a placement.
    const returned = placement(0.5)
    const toolSamples: DependencySample[] = []
    expect(auditDependencies(returned.scene, collectSolidMeshes(returned.scene), deps, ctx, toolSamples)).toEqual([])
    expect(toolSamples[0]).toMatchObject({ mode: 'not-moved' })
  })

  it('reports vanished objects as unresolved and skips empty slot markers', () => {
    const marker = new THREE.Object3D(); marker.name = 'tilt-target'
    const thing = box('thing', [0.1, 0.1, 0.1], [0, 0.05, 0])
    const scene = sceneWith(marker, thing)
    const samples: DependencySample[] = []
    const issues = auditDependencies(scene, collectSolidMeshes(scene), [
      { source: 'thing', destination: 'tilt-target', label: '', fromCheckpoint: 0 },
      { source: 'gone', destination: 'tilt-target', label: '', fromCheckpoint: 0 },
    ], ctx, samples)
    expect(codes(issues)).toEqual(['dependency-unresolved'])
    expect(samples.map(s => s.mode)).toEqual(['marker-skipped', 'unresolved'])
  })
})

describe('G5 coplanar', () => {
  it('reports exactly coplanar same-facing overlaps and samples near-coplanar ones', () => {
    const base = box('card', [0.3, 0.3, 0.01], [0, 0.5, 0], new THREE.MeshStandardMaterial({ color: 0xffffff }))
    const label = box('label', [0.2, 0.2, 0.01], [0, 0.5, 0], new THREE.MeshStandardMaterial({ color: 0xff0000 }))
    const sticker = box('sticker', [0.1, 0.1, 0.01], [0.5, 0.5, 0.0005], new THREE.MeshStandardMaterial({ color: 0x00ff00 }))
    const stickerBase = box('sticker-base', [0.2, 0.2, 0.01], [0.5, 0.5, 0], new THREE.MeshStandardMaterial({ color: 0x0000ff }))
    const scene = sceneWith(base, label, sticker, stickerBase)
    const samples: CoplanarSample[] = []
    const issues = auditCoplanar(collectSolidMeshes(scene), camera([0, 0.5, 3], [0, 0.5, 0]), ctx, samples)
    expect(codes(issues)).toEqual(['coplanar-z-fighting'])
    expect(issues[0]!.object).toBe('card')
    expect(Number(issues[0]!.metrics!.areaCm2)).toBeGreaterThanOrEqual(400) // front face 20×20 cm
    const near = samples.find(s => s.a === 'sticker' || s.b === 'sticker')!
    expect(near.reported).toBe(false)
    expect(near.minGapMm).toBeCloseTo(0.5, 3)
  })

  it('skips depth-biased or transparent materials and downgrades identical looks', () => {
    const material = new THREE.MeshStandardMaterial({ color: 0x888888 })
    const a = box('a', [0.3, 0.3, 0.01], [0, 0.5, 0], material)
    const b = box('b', [0.2, 0.2, 0.01], [0, 0.5, 0], material)
    const decal = box('decal', [0.2, 0.2, 0.01], [0, 0.5, 0], new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -1 }))
    const glass = box('glass', [0.2, 0.2, 0.01], [0, 0.5, 0], new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4 }))
    const issues = auditCoplanar(collectSolidMeshes(sceneWith(a, b, decal, glass)), camera([0, 0.5, 3], [0, 0.5, 0]), ctx)
    expect(codes(issues)).toEqual(['coplanar-overlap-same-look'])
  })

  it('ignores faces turned away from the camera', () => {
    const a = box('a', [0.3, 0.3, 0.01], [0, 0.5, 0]), b = box('b', [0.2, 0.2, 0.01], [0, 0.5, 0])
    // Seen edge-on from above: only the shared top faces (1 cm deep) face the camera.
    const issues = auditCoplanar(collectSolidMeshes(sceneWith(a, b)), camera([0, 5, 0.0001], [0, 0, 0]), ctx)
    expect(issues.every(issue => Number(issue.metrics!.areaCm2) < 30)).toBe(true)
  })
})

describe('F3 cue occlusion', () => {
  const viewport = { ...ctx, viewport: 'phone' as const }

  it('passes a visible anchor and reports one hidden behind another object', () => {
    const cam = camera([0, 0.5, 3], [0, 0.5, 0])
    const knob = box('knob', [0.1, 0.1, 0.1], [0, 0.5, 0])
    addInteractionCue(knob, { kind: 'tap', label: '点', enabled: () => true })
    expect(auditCueOcclusion(sceneWith(knob), cam, viewport)).toEqual([])
    const wall = box('wall', [1, 1, 0.05], [0, 0.5, 1])
    const issues = auditCueOcclusion(sceneWith(knob, wall), cam, viewport)
    expect(codes(issues)).toEqual(['cue-anchor-occluded'])
    expect(issues[0]!.metrics).toMatchObject({ blocker: 'wall' })
  })

  it('treats parts of the same assembly as info and ignores effect meshes and its own subtree', () => {
    const cam = camera([0, 0.5, 3], [0, 0.5, 0])
    const world = new THREE.Group(); world.name = 'world'
    const lid = new THREE.Group(); lid.name = 'lid'
    const knob = new THREE.Group(); knob.name = 'knob'; knob.position.set(0, 0.5, 0)
    knob.add(box('knob-cap', [0.05, 0.05, 0.05], [0, 0, 0.1])) // own subtree in front of the anchor
    const lidFront = box('lid-front', [0.4, 0.4, 0.02], [0, 0.5, 0.3])
    lid.add(knob, lidFront)
    world.add(lid)
    addInteractionCue(knob, { kind: 'drag', label: '拖', enabled: () => true })
    const glow = box('glow', [1, 1, 0.01], [0, 0.5, 1.5], new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }))
    const issues = auditCueOcclusion(sceneWith(world, glow), cam, viewport)
    expect(codes(issues)).toEqual(['cue-anchor-occluded-own-assembly'])
  })
})

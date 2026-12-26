import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { addInteractionCue } from '@wbr/scene-runtime/interaction-cues'
import { auditDuplicates } from './checks/duplicates'
import { auditCueCrowding, auditSubjectCrop } from './checks/framing-crowding'
import { auditGrounding } from './checks/grounding'
import { auditInterpenetration, type InterpenetrationSample } from './checks/interpenetration'
import { collectSolidMeshes } from './checks/solid-meshes'
import { auditBelowGround, auditScale, meshesInView } from './checks/stage-scale'
import { isClosedMesh, pointInsideMesh, prepareKernelMesh } from './geometry-kernel'

const ctx = { sceneId: 'demo', checkpoint: 0 }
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
function camera(width = 400, height = 400) {
  const cam = new THREE.PerspectiveCamera(50, width / height, 0.1, 50)
  cam.position.set(0, 0.5, 4)
  cam.lookAt(0, 0.5, 0)
  cam.updateMatrixWorld(true)
  return cam
}
const viewport = { name: 'phone' as const, width: 400, height: 400 }

describe('G2 grounding', () => {
  const ground = { ...ctx, surfaceY: -0.1, floor: -0.11, kind: 'courtyard' }
  it('accepts a stand touching the environment surface and reports a floating scene and a legacy-floor scene', () => {
    expect(auditGrounding(sceneWith(box('stand', [1, 0.5, 1], [0, 0.15, 0])), ground)).toEqual([]) // minY = -0.1
    const floating = auditGrounding(sceneWith(box('stand', [1, 0.5, 1], [0, 0.3, 0])), ground)
    expect(codes(floating)).toEqual(['scene-legacy-floor', 'scene-not-grounded'])
    expect(floating.find(i => i.code === 'scene-not-grounded')!.metrics).toMatchObject({ gapCm: 15 })
  })
  it('ignores effect subtrees, water and transparent decals like the grounding test', () => {
    const stand = box('stand', [1, 0.5, 1], [0, 0.15, 0])
    const fx = new THREE.Group(); fx.userData.effect = true; fx.add(box('spark', [0.1, 0.1, 0.1], [0, -2, 0]))
    const water = box('stylized-water-surface', [1, 0.01, 1], [0, -3, 0])
    const decal = box('decal', [1, 0.01, 1], [0, -4, 0], new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }))
    expect(auditGrounding(sceneWith(stand, fx, water, decal), ground)).toEqual([])
  })
})

describe('G6 bounds and G8 scale', () => {
  it('reports meshes fully below the ground and tells which meshes a camera sees', () => {
    const scene = sceneWith(box('table', [1, 0.5, 1], [0, 0.25, 0]), box('buried', [0.2, 0.2, 0.2], [0, -0.5, 0]), box('far', [0.2, 0.2, 0.2], [30, 0.5, 0]))
    const solids = collectSolidMeshes(scene)
    expect(codes(auditBelowGround(solids, { ...ctx, lowestGround: 0 }))).toEqual(['object-below-ground'])
    const seen = meshesInView(solids, camera())
    expect([...seen].sort()).toEqual(['buried', 'table'])
  })
  it('judges the size of cue objects and the extent of the scene', () => {
    const grain = box('grain', [0.004, 0.004, 0.004], [0, 0.5, 0])
    addInteractionCue(grain, { kind: 'drag', label: '拖', enabled: () => true })
    const bowl = box('bowl', [0.3, 0.1, 0.3], [0, 0.05, 0])
    addInteractionCue(bowl, { kind: 'tap', label: '点', enabled: () => true })
    const runaway = box('runaway', [100, 1, 1], [0, 0, -5])
    const scene = sceneWith(grain, bowl, runaway)
    const samples: { object: string; maxDimCm: number; checkpoint: number }[] = []
    expect(codes(auditScale(scene, collectSolidMeshes(scene), ctx, samples))).toEqual(['cue-object-scale-tiny', 'scene-scale-extreme'])
    expect(samples.map(s => s.object).sort()).toEqual(['bowl', 'grain'])
  })
})

describe('G7 duplicates', () => {
  it('reports two meshes with the same geometry data, materials and transform, but not instances moved apart', () => {
    const material = new THREE.MeshStandardMaterial()
    const a = box('a', [0.2, 0.2, 0.2], [0, 0, 0], material)
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), material); b.name = 'b'
    const moved = box('moved', [0.2, 0.2, 0.2], [1, 0, 0], material)
    const other = box('other-material', [0.2, 0.2, 0.2], [0, 0, 0])
    const issues = auditDuplicates(sceneWith(a, b, moved, other), ctx)
    expect(codes(issues)).toEqual(['duplicate-mesh'])
    expect(issues[0]!.metrics).toMatchObject({ copies: 2, other: 'b' })
  })
})

describe('G9 interpenetration', () => {
  it('knows closed from open meshes and points inside from outside', () => {
    const cube = box('cube', [1, 1, 1], [0, 0, 0]); sceneWith(cube)
    const kernel = prepareKernelMesh(cube)
    // BoxGeometry has split vertices per face but welding makes it watertight.
    expect(isClosedMesh(kernel)).toBe(true)
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1)); sceneWith(plane)
    expect(isClosedMesh(prepareKernelMesh(plane))).toBe(false)
    expect(pointInsideMesh(kernel, [0.1, 0.2, -0.3])).toBe(true)
    expect(pointInsideMesh(kernel, [0.6, 0, 0])).toBe(false)
  })
  it('reports deep overlap of different objects, downgrades parts of one assembly and ignores touching', () => {
    const table = box('table', [1, 0.2, 1], [0, 0, 0])
    const bowl = box('bowl', [0.3, 0.3, 0.3], [0, 0.2, 0]) // sinks 5 cm into the table
    const touching = box('cup', [0.2, 0.2, 0.2], [0.35, 0.2, 0.35]) // rests on the table top
    const lid = new THREE.Group(); lid.name = 'lid'
    const lidWorld = new THREE.Group(); lidWorld.name = 'world'; lidWorld.add(lid)
    lid.add(box('lid-body', [0.4, 0.1, 0.4], [3, 0, 0]), box('lid-knob', [0.1, 0.2, 0.1], [3, 0.08, 0]))
    const scene = sceneWith(table, bowl, touching, lidWorld)
    const samples: InterpenetrationSample[] = []
    const issues = auditInterpenetration(scene, collectSolidMeshes(scene), ctx, samples)
    expect(codes(issues)).toEqual(['interpenetration', 'interpenetration-same-assembly'])
    const deep = issues.find(i => i.code === 'interpenetration')!
    expect(Number(deep.metrics!.depthCm)).toBeCloseTo(5, 1)
    expect(samples.some(s => s.a.includes('cup') || s.b.includes('cup'))).toBe(false)
  })
})

describe('F2 subject crop and F4 cue crowding', () => {
  it('reports a cue subject running off the frame, ignores intentional crops, and marks oversized subjects', () => {
    const cam = camera()
    const edge = box('edge-bowl', [0.6, 0.3, 0.3], [1.9, 0.5, 0]) // half outside the right edge
    addInteractionCue(edge, { kind: 'drag', label: '拖', enabled: () => true, anchor: [-0.25, 0, 0] })
    const arm = box('arm', [2, 0.2, 0.2], [-2.2, 0.5, 0]); arm.userData.intentionalCrop = true
    addInteractionCue(arm, { kind: 'drag', label: '手', enabled: () => true })
    const door = box('door', [8, 8, 0.1], [0, 0.5, 0])
    addInteractionCue(door, { kind: 'tap', label: '门', enabled: () => true })
    const scene = sceneWith(edge, arm, door)
    const issues = auditSubjectCrop(scene, cam, collectSolidMeshes(scene), { ...ctx, viewport })
    expect(issues.map(i => [i.code, i.object])).toEqual([['subject-cropped', 'edge-bowl'], ['subject-larger-than-frame', 'door']])
  })
  it('reports two shown cues closer than two touch radii, but not compact keys or cues on one object', () => {
    const cam = camera()
    const a = box('a', [0.05, 0.05, 0.05], [0, 0.5, 0]), b = box('b', [0.05, 0.05, 0.05], [0.04, 0.5, 0]), far = box('far', [0.05, 0.05, 0.05], [1, 0.5, 0])
    addInteractionCue(a, { kind: 'tap', label: 'A', enabled: () => true })
    addInteractionCue(b, { kind: 'tap', label: 'B', enabled: () => true })
    addInteractionCue(far, { kind: 'tap', label: 'C', enabled: () => true })
    const k1 = box('k1', [0.05, 0.05, 0.05], [-1, 0.5, 0]), k2 = box('k2', [0.05, 0.05, 0.05], [-0.98, 0.5, 0])
    addInteractionCue(k1, { kind: 'tap', label: 'K1', enabled: () => true, compact: true })
    addInteractionCue(k2, { kind: 'tap', label: 'K2', enabled: () => true, compact: true })
    const issues = auditCueCrowding(sceneWith(a, b, far, k1, k2), cam, { ...ctx, viewport })
    expect(issues.map(i => [i.code, i.object, i.metrics!.other])).toEqual([['cue-crowding', 'a', 'b']])
  })
})

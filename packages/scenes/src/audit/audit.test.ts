import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { auditCueFraming } from './checks/cue-framing'
import { auditGeometryIntegrity } from './checks/geometry-integrity'
import { auditStructure, type StructureInputs } from './checks/structure'
import { applyExceptions, objectPath, readAuditExemption, readAuditRole, validateExceptionFile } from './conventions'
import { countIssues, dedupeIssues, makeIssue, SCENE_AUDIT_CHECKS, SCENE_AUDIT_CODES } from './report'

const ctx = { sceneId: 'demo', checkpoint: 1 }

function box(name: string, size = 0.2) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial())
  mesh.name = name
  return mesh
}

function sceneWith(...objects: THREE.Object3D[]) {
  const scene = new THREE.Scene()
  scene.add(...objects)
  scene.updateMatrixWorld(true)
  return scene
}

const codes = (issues: { code: string }[]) => issues.map(issue => issue.code).sort()

describe('G1 geometry integrity', () => {
  it('passes ordinary visible meshes and ignores hidden ones', () => {
    const hidden = box('hidden')
    hidden.visible = false
    hidden.geometry.getAttribute('position').setX(0, Number.NaN)
    expect(auditGeometryIntegrity(sceneWith(box('ok'), hidden), ctx)).toEqual([])
  })

  it('reports non-finite vertices, attributes and transforms with stable object paths', () => {
    const group = new THREE.Group()
    group.name = 'stand'
    const nanVertex = box('leg')
    nanVertex.geometry.getAttribute('position').setY(3, Number.POSITIVE_INFINITY)
    const nanNormal = box('top')
    nanNormal.geometry.getAttribute('normal').setX(0, Number.NaN)
    group.add(nanVertex, nanNormal)
    const badTransform = box('flying')
    badTransform.position.x = Number.NaN
    const issues = auditGeometryIntegrity(sceneWith(group, badTransform), ctx)
    expect(codes(issues)).toEqual(['geometry-nonfinite-attribute', 'geometry-nonfinite-position', 'geometry-nonfinite-transform'])
    expect(issues.find(issue => issue.code === 'geometry-nonfinite-position')?.object).toBe('stand/leg')
    expect(issues.every(issue => issue.checkpoint === 1 && issue.scene === 'demo')).toBe(true)
  })

  it('reports indices past the vertex count and attribute count mismatches', () => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0], 2))
    geometry.setIndex([0, 1, 5])
    const issues = auditGeometryIntegrity(sceneWith(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())), ctx)
    expect(codes(issues)).toEqual(['geometry-attribute-count-mismatch', 'geometry-index-out-of-range'])
    expect(issues[0]!.object).toBe('Mesh[0]')
  })

  it('reports missing materials and missing group materials', () => {
    const none = box('none')
    ;(none as unknown as { material: undefined }).material = undefined
    const grouped = box('grouped')
    grouped.material = [new THREE.MeshBasicMaterial()] as unknown as THREE.MeshBasicMaterial
    grouped.geometry.clearGroups()
    grouped.geometry.addGroup(0, 6, 0)
    grouped.geometry.addGroup(6, 6, 3)
    expect(codes(auditGeometryIntegrity(sceneWith(none, grouped), ctx))).toEqual(['material-missing', 'material-missing'])
  })

  it('reports extreme coordinates, empty geometry and zero-area meshes at their own severities', () => {
    const far = box('far')
    far.position.set(20_000, 0, 0)
    const empty = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial())
    empty.name = 'empty'
    const flat = box('flat')
    flat.scale.setScalar(0)
    const issues = auditGeometryIntegrity(sceneWith(far, empty, flat), ctx)
    expect(issues.map(issue => [issue.code, issue.severity])).toEqual([
      ['geometry-extreme-coordinates', 'error'],
      ['geometry-empty', 'warning'],
      ['mesh-zero-world-area', 'info'],
    ])
  })

  it('checks every InstancedMesh instance matrix', () => {
    const instanced = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2)
    instanced.setMatrixAt(1, new THREE.Matrix4().makeTranslation(Number.NaN, 0, 0))
    const issues = auditGeometryIntegrity(sceneWith(instanced), ctx)
    expect(codes(issues)).toEqual(['geometry-nonfinite-transform'])
    expect(issues[0]!.metrics).toEqual({ instance: 1 })
  })

  it('honours userData.audit exemptions on the object or an ancestor', () => {
    const parent = new THREE.Group()
    parent.userData.audit = { exempt: { 'mesh-zero-world-area': '入场前按设计缩放为 0' } }
    const flat = box('flat')
    flat.scale.setScalar(0)
    parent.add(flat)
    const [issue] = auditGeometryIntegrity(sceneWith(parent), ctx)
    expect(issue!.exemptedBy).toBe('userData.audit: 入场前按设计缩放为 0')
    expect(countIssues([issue!])).toEqual({ errors: 0, warnings: 0, infos: 0, exempted: 1 })
  })
})

describe('F1 cue framing', () => {
  const viewport = { name: 'phone' as const, width: 400, height: 400 }
  function setup() {
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
    camera.position.set(0, 0, 5)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld(true)
    return camera
  }
  const cue = (extra: Record<string, unknown> = {}) => ({ kind: 'drag', label: '拖动', enabled: () => true, ...extra })

  it('passes centred cues and reports a missing cue only before completion', () => {
    const camera = setup()
    const subject = box('subject')
    subject.userData.interactionCues = [cue({ destination: () => new THREE.Vector3(0.5, 0, 0) })]
    expect(auditCueFraming(sceneWith(subject), camera, { ...ctx, completed: false, viewport })).toEqual([])
    const empty = sceneWith(box('plain'))
    expect(codes(auditCueFraming(empty, camera, { ...ctx, completed: false, viewport }))).toEqual(['cue-missing-at-checkpoint'])
    expect(auditCueFraming(empty, camera, { ...ctx, completed: true, viewport })).toEqual([])
  })

  it('reports off-screen anchors and destinations like the runtime cue layer drops them', () => {
    const camera = setup()
    const subject = box('subject')
    subject.position.x = 10
    subject.userData.interactionCues = [cue({ destination: () => new THREE.Vector3(0, -12, 0) }), cue({ enabled: () => false })]
    const issues = auditCueFraming(sceneWith(subject), camera, { ...ctx, completed: false, viewport })
    expect(codes(issues)).toEqual(['cue-destination-offscreen', 'cue-source-offscreen'])
    expect(issues.every(issue => issue.viewport === 'phone' && issue.object === 'subject')).toBe(true)
  })

  it('warns near the edge, for hidden cue objects and for a camera/canvas aspect mismatch', () => {
    const camera = setup()
    const nearEdge = box('edge')
    const halfWidth = Math.tan(THREE.MathUtils.degToRad(25)) * 5
    nearEdge.position.x = halfWidth * 0.97
    nearEdge.userData.interactionCues = [cue()]
    const hidden = box('hidden')
    hidden.visible = false
    hidden.userData.interactionCues = [cue()]
    const issues = auditCueFraming(sceneWith(nearEdge, hidden), camera, { ...ctx, completed: false, viewport: { ...viewport, width: 800 } })
    expect(codes(issues)).toEqual(['cue-on-hidden-object', 'harness-camera-aspect'])
    const square = auditCueFraming(sceneWith(nearEdge), camera, { ...ctx, completed: false, viewport })
    expect(codes(square)).toEqual(['cue-source-near-edge'])
  })

  it('does not judge a hidden destination object', () => {
    const camera = setup()
    const target = box('target')
    target.position.set(0, -20, 0)
    target.visible = false
    const subject = box('subject')
    subject.userData.interactionCues = [cue({ destination: target })]
    expect(auditCueFraming(sceneWith(subject, target), camera, { ...ctx, completed: false, viewport })).toEqual([])
  })
})

describe('conventions and exceptions', () => {
  it('derives roles from tags or the legacy effect flag, nearest ancestor first', () => {
    const effect = new THREE.Group()
    effect.userData.effect = true
    const child = box('smoke')
    effect.add(child)
    const tagged = new THREE.Group()
    tagged.userData.audit = { role: 'hanging', exempt: { 'cue-source-near-edge': '挂绳顶端贴近画面上缘' } }
    const charm = box('charm')
    tagged.add(charm)
    expect(readAuditRole(child)).toBe('effect')
    expect(readAuditRole(charm)).toBe('hanging')
    expect(readAuditExemption(charm, 'cue-source-near-edge')).toBe('挂绳顶端贴近画面上缘')
    expect(readAuditExemption(charm, 'cue-source-offscreen')).toBeUndefined()
    sceneWith(effect, tagged)
    expect(objectPath(charm)).toBe('Group[1]/charm')
  })

  it('validates the exception file strictly', () => {
    const known = new Set(['crane'])
    expect(validateExceptionFile({ schemaVersion: 1, exceptions: [] }, known)).toEqual([])
    const problems = validateExceptionFile({
      schemaVersion: 1,
      exceptions: [
        { id: 'ok', scene: 'crane', code: 'cue-source-near-edge', reason: '折纸预览镜头', reviewed: '2026-12-26' },
        { id: 'ok', scene: 'nope', code: 'made-up', reason: '', reviewed: 'today', viewport: 'tablet' },
      ],
    }, known)
    expect(problems.join('\n')).toMatch(/duplicate id/)
    expect(problems.join('\n')).toMatch(/unknown scene nope/)
    expect(problems.join('\n')).toMatch(/unknown code made-up/)
    expect(problems.join('\n')).toMatch(/reason is required/)
    expect(problems.join('\n')).toMatch(/reviewed must be YYYY-MM-DD/)
    expect(problems.join('\n')).toMatch(/viewport must be one of/)
  })

  it('applies exceptions by scene, code, object prefix, checkpoint and viewport', () => {
    const issues = [
      makeIssue('cue-source-near-edge', 'crane', 'a', { object: 'crane-sheet/corner', checkpoint: 1, viewport: 'short' }),
      makeIssue('cue-source-near-edge', 'crane', 'b', { object: 'crane-sheet-two', checkpoint: 1, viewport: 'short' }),
      makeIssue('cue-source-near-edge', 'crane', 'c', { object: 'crane-sheet', checkpoint: 2, viewport: 'short' }),
    ]
    const matched = applyExceptions(issues, [
      { id: 'sheet', scene: 'crane', code: 'cue-source-near-edge', object: 'crane-sheet', checkpoint: 1, viewport: 'short', reason: '纸角预览', reviewed: '2026-12-26' },
      { id: 'unused', scene: 'crane', code: 'cue-source-offscreen', reason: '不会匹配', reviewed: '2026-12-26' },
    ])
    expect(matched).toEqual(['sheet'])
    expect(issues.map(issue => issue.exemptedBy ?? null)).toEqual(['exceptions.json#sheet', null, null])
  })

  it('keeps every code family-tagged and dedupes repeated findings', () => {
    for (const [code, spec] of Object.entries(SCENE_AUDIT_CODES)) {
      expect(SCENE_AUDIT_CHECKS, code).toContain(spec.check)
      expect(['error', 'warning', 'info'], code).toContain(spec.severity)
    }
    const issue = makeIssue('geometry-empty', 'x', 'm', { object: 'a', checkpoint: 0 })
    expect(dedupeIssues([issue, { ...issue }, { ...issue, checkpoint: 1 }])).toHaveLength(2)
  })
})

describe('A structure', () => {
  function inputs(overrides: Partial<StructureInputs> = {}): StructureInputs {
    const registry = [
      { id: 'a', title: '甲', traditionSlug: 'card-a', grade: 'C' as const, sensitivity: '低' as const, gestures: ['drag' as const] },
      { id: 'b', title: '乙', traditionSlug: 'product-original', grade: 'C' as const, sensitivity: '低' as const, gestures: ['drag' as const] },
    ]
    return {
      registry,
      productOriginal: 'product-original',
      isImplemented: () => true,
      loadMeta: async id => registry.find(meta => meta.id === id)!,
      hostEntries: [
        { id: 'a', title: '甲', engine: 'a@1', traditionSlug: 'card-a' },
        { id: 'b', title: '乙', engine: 'b@1' },
        { id: 'woodfish', title: '木鱼', engine: 'woodfish@1', traditionSlug: 'card-w' },
      ],
      sceneDirs: ['a', 'b'],
      filesIn: () => ['index.ts', 'scene.ts', 'README.md', 'scene.test.ts'],
      traditionCardExists: () => true,
      hasEnvironmentProfile: () => true,
      exceptionFile: { schemaVersion: 1, exceptions: [] },
      ...overrides,
    }
  }

  it('passes a consistent catalog, including the unregistered woodfish engine', async () => {
    expect(await auditStructure(inputs())).toEqual([])
  })

  it('reports each kind of drift', async () => {
    const base = inputs()
    const issues = await auditStructure(inputs({
      registry: [...base.registry, base.registry[0]!],
      loadMeta: async id => ({ ...base.registry.find(meta => meta.id === id)!, title: id === 'a' ? '别名' : '乙' }),
      hostEntries: [
        { id: 'a', title: '甲改', engine: 'a@1', traditionSlug: 'card-x' },
        { id: 'b', title: '乙', engine: 'b@1', traditionSlug: 'product-original' },
        { id: 'stray', title: '?', engine: 'stray@1' },
      ],
      sceneDirs: ['a', 'b', 'orphan'],
      filesIn: dir => (dir === 'a' ? ['index.ts'] : ['index.ts', 'README.md', 'x.test.ts']),
      traditionCardExists: slug => slug !== 'card-x',
      hasEnvironmentProfile: id => id !== 'stray',
      exceptionFile: { schemaVersion: 2, exceptions: [] },
    }))
    expect(new Set(codes(issues))).toEqual(new Set([
      'registry-duplicate-id', 'scene-dir-unregistered', 'scene-readme-missing', 'scene-test-missing',
      'module-meta-mismatch', 'host-title-mismatch', 'host-slug-mismatch', 'host-entry-unregistered',
      'environment-profile-missing', 'tradition-card-missing', 'audit-exception-invalid',
    ]))
  })

  it('reports registered scenes without directories, modules or host entries', async () => {
    const issues = await auditStructure(inputs({
      sceneDirs: ['b'],
      isImplemented: id => id !== 'a',
      loadMeta: async () => { throw new Error('boom') },
      hostEntries: [{ id: 'a', title: '甲', engine: 'a@1', traditionSlug: 'card-a' }],
    }))
    expect(codes(issues)).toEqual(['host-entry-missing', 'registry-dir-missing', 'registry-not-loadable', 'registry-not-loadable'])
  })
})

import { finishParts, tone, reflectMetal, woodGrain, polish } from '../named-mesh-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createGlyphExtrudeGeometry } from '@wbr/scene-runtime/glyph-kit'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addObjectCradle } from '../cozy-furniture'
import { disposeTree } from '../procedural-kit'

let cachedShinBuffers: { positions: Float32Array; normals: Float32Array; uvs: Float32Array } | null = null

/** Original closed case and residential doorway; the scroll is already prepared inside. */
export function createMezuzahModel() {
  const root = new THREE.Group()
  root.name = 'mezuzah-subject'
  const actor = new THREE.Group()
  actor.name = 'mezuzah-case'
  root.add(actor)

  const teal = new THREE.MeshStandardMaterial({ color: 0x52a6a8, roughness: .42, metalness: .12 })
  const brass = new THREE.MeshStandardMaterial({ color: 0xdcc084, roughness: .46, metalness: .34 })
  const wood = new THREE.MeshStandardMaterial({ color: 0x99765c, roughness: .82 })
  const woodX = new THREE.MeshStandardMaterial({ color: 0x99765c, roughness: .82 })
  const panelWood = new THREE.MeshStandardMaterial({ color: 0xb68f6a, roughness: .78 })
  const insetWood = new THREE.MeshStandardMaterial({ color: 0xa88260, roughness: .84 })
  const stone = new THREE.MeshStandardMaterial({ color: 0xd6cbb6, roughness: .92 })
  const adhesive = new THREE.MeshStandardMaterial({ color: 0xdfd8c6, roughness: .93 })
  for (const timber of [wood, panelWood, insetWood]) applyCraftSurface(timber, { kind: 'wood', strength: .4, axis: 'y' })
  applyCraftSurface(woodX, { kind: 'wood', strength: .4, axis: 'x' })
  applyCraftSurface(stone, { kind: 'stone', strength: .4 })
  applyCraftSurface(brass, { kind: 'metal', strength: .45 })

  const add = (parent: THREE.Object3D, name: string, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = name
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const box = (parent: THREE.Object3D, name: string, width: number, height: number, depth: number, material: THREE.Material, x = 0, y = 0, z = 0) =>
    add(parent, name, new RoundedBoxGeometry(width, height, depth, 2, Math.min(.002, width / 3, height / 3, depth / 3)), material, x, y, z)
  const rbox = (parent: THREE.Object3D, name: string, width: number, height: number, depth: number, material: THREE.Material, x = 0, y = 0, z = 0, radius = .014) =>
    add(parent, name, new RoundedBoxGeometry(width, height, depth, 3, Math.min(radius, width / 3, height / 3, depth / 3)), material, x, y, z)
  const roundedPrism = (width: number, height: number, depth: number, radius: number) => {
    const b = Math.min(.003, radius * .4, depth / 6)
    const x = width / 2 - b, y = height / 2 - b, r = Math.max(.002, radius - b)
    const shape = new THREE.Shape()
    shape.moveTo(-x + r, -y)
    shape.lineTo(x - r, -y)
    shape.quadraticCurveTo(x, -y, x, -y + r)
    shape.lineTo(x, y - r)
    shape.quadraticCurveTo(x, y, x - r, y)
    shape.lineTo(-x + r, y)
    shape.quadraticCurveTo(-x, y, -x, y - r)
    shape.lineTo(-x, -y + r)
    shape.quadraticCurveTo(-x, -y, -x + r, -y)
    shape.closePath()
    const innerDepth = depth - 2 * b
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: innerDepth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 16, steps: 1 })
    geometry.translate(0, 0, -innerDepth / 2)
    return geometry
  }

  // The exterior is closed. No invented scroll lettering or simulated sacred text.
  add(actor, 'mezuzah-case-body', roundedPrism(.22, .72, .18, .052), teal)
  for (const [i, sign] of [-1, 1].entries()) {
    add(actor, `mezuzah-brass-endcap-${i}`, roundedPrism(.224, .066, .184, .026), brass, 0, sign * .337, 0)
    add(actor, `mezuzah-brass-cap-step-${i}`, roundedPrism(.222, .012, .186, .0055), brass, 0, sign * .354, 0)
    box(actor, `mezuzah-brass-edge-${i}`, .008, .59, .008, brass, sign * .104, 0, .09)
  }
  // Traditional serifed Hebrew Shin (ש) rendered from Frank Ruhl Libre Bold (SIL OFL 1.1)
  // as a beveled 3D brass relief mounted flush on the front face of the closed case.
  if (!cachedShinBuffers) {
    const built = createGlyphExtrudeGeometry('frankRuhlBold', 'ש', {
      center: true,
      fitBox: [.112, .112],
      flatness: .0035,
      depth: .0065,
      bevelEnabled: true,
      bevelThickness: .0012,
      bevelSize: .0009,
      bevelSegments: 2,
      curveSegments: 8,
      alignBackToZero: true,
    })
    cachedShinBuffers = {
      positions: new Float32Array((built.getAttribute('position') as THREE.BufferAttribute).array as Float32Array),
      normals: new Float32Array((built.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array),
      uvs: new Float32Array((built.getAttribute('uv') as THREE.BufferAttribute).array as Float32Array),
    }
    built.dispose()
  }
  const shinGeometry = new THREE.BufferGeometry()
  shinGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(cachedShinBuffers.positions), 3))
  shinGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(cachedShinBuffers.normals), 3))
  shinGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(cachedShinBuffers.uvs), 2))
  shinGeometry.computeBoundingBox(); shinGeometry.computeBoundingSphere()
  add(actor, 'mezuzah-shin', shinGeometry, brass, 0, .185, .09)
  // Permanent, already prepared mounting tape; its rear face is the contact surface.
  box(actor, 'mezuzah-adhesive-backing', .17, .59, .02, adhesive, 0, 0, -.10)

  // Seen from outside: the opening is to the left of the entrance's right post.
  const sillTop = getEnvironmentSurfaceY('mezuzah-doorpost') + .0375
  rbox(root, 'mezuzah-threshold-sill', 2.84, sillTop, .62, stone, 0, sillTop / 2, -.06, .012)
  rbox(root, 'mezuzah-left-jamb', .52, 2.92, .56, wood, -1.15, 1.46, -.06, .016)
  rbox(root, 'mezuzah-right-jamb', .52, 2.92, .56, wood, 1.15, 1.46, -.06, .016)
  rbox(root, 'mezuzah-lintel', 2.82, .18, .56, woodX, 0, 3.01, -.06, .016)
  const door = new THREE.Group()
  door.name = 'mezuzah-door-hinge'
  door.position.set(-.86, 0, -.065)
  door.rotation.y = .30
  root.add(door)
  const doorBottom = sillTop + .01
  const doorTop = 2.905
  const doorH = doorTop - doorBottom
  rbox(door, 'mezuzah-door-panel', 1.68, doorH, .10, panelWood, .84, (doorBottom + doorTop) / 2, 0, .012)
  rbox(door, 'mezuzah-door-upper-inset', 1.32, 1.27, .012, insetWood, .84, 2.08, .052, .003)
  rbox(door, 'mezuzah-door-lower-inset', 1.32, .99, .012, insetWood, .84, .72, .052, .003)
  rbox(door, 'mezuzah-door-handle', .11, .035, .065, brass, 1.47, 1.35, .09, .008)

  // Low footed wooden preparation cradles meet the actual flat side of the horizontal case at y=.17.
  for (const [i, x] of [-.93, -.57].entries()) {
    addObjectCradle(root, {
      name: `mezuzah-rest-${i}`,
      topName: `mezuzah-rest-seat-${i}`,
      style: 'pad',
      kind: 'wood',
      footed: true,
      width: .16,
      depth: .29,
      center: [x, .85],
      groundY: 0,
      surfaceY: .17,
      color: 0xb68f6a,
      accentColor: 0x99765c,
      bevel: .010,
      surfaceStrength: .4,
    })
    rbox(root, `mezuzah-rest-cheek-back-${i}`, .15, .044, .030, woodX, x, .178, .713, .006)
    rbox(root, `mezuzah-rest-cheek-front-${i}`, .15, .044, .030, woodX, x, .178, .974, .006)
  }

  const checkpoints = [
    { x: -.75, y: .28, z: .85, angle: -Math.PI / 2, yaw: 0 },
    { x: -.75, y: 1.03, z: .85, angle: -Math.PI / 2, yaw: 0 },
    { x: .53, y: 2.52, z: -.03, angle: Math.PI / 12, yaw: -Math.PI / 2 },
    { x: .78, y: 2.48, z: -.03, angle: Math.PI / 12, yaw: -Math.PI / 2 },
  ] as const
  function pose(step: number, progress: number) {
    const index = THREE.MathUtils.clamp(Math.floor(step), 0, 3)
    const t = THREE.MathUtils.clamp(progress, 0, 1)
    const a = checkpoints[index]!, b = checkpoints[Math.min(index + 1, 3)]!
    // Branch endpoints keep stored-step restoration bit-for-bit equivalent.
    const state = t === 0 ? a : t === 1 ? b : {
      x: THREE.MathUtils.lerp(a.x, b.x, t),
      y: THREE.MathUtils.lerp(a.y, b.y, t),
      z: THREE.MathUtils.lerp(a.z, b.z, t),
      angle: THREE.MathUtils.lerp(a.angle, b.angle, t * t * (3 - 2 * t)),
      yaw: THREE.MathUtils.lerp(a.yaw, b.yaw, t * t * (3 - 2 * t)),
    }
    actor.position.set(state.x, state.y, state.z)
    actor.rotation.set(0, state.yaw, state.angle, 'YXZ')
    root.updateMatrixWorld(true)
  }
  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    disposeTree(root)
  }
  pose(0, 0)
  finishParts(root, 'mezuzah-doorpost', [
    [/^mezuzah-case-body$/, tone(0x0a4060, 0x00a89e, 0x7bf3cb, '.68*keyLight+.46*P.y+.2') + polish(.85)],
    [/^mezuzah-(brass|shin|door-handle)/, reflectMetal(0x96502b, 0xebb043, 0xffee9e)],
    [/^mezuzah-(left-jamb|right-jamb)/, tone(0x6f321c, 0xb36032, 0xfcb96e, '.7*keyLight+.22*P.y+.11', .58) + woodGrain('P.yx', .75)],
    [/^mezuzah-door-.*inset/, tone(0x7e3e28, 0xbd6d36, 0xf7b169, '.48*keyLight+.28+.48*P.y', .56) + woodGrain('P.yx', .67)],
    [/^mezuzah-door-panel/, 'col += vec3(.12,.14,.1)*keyLight;' + woodGrain('P.yx', .86)],
  ])
  return {
    root, actor, pose, dispose,
    targets: [actor, actor, actor],
    roots: [actor, actor, actor],
    anchors: [[0, 0, .12], [0, 0, .12], [0, 0, .12]] as [number, number, number][],
  }
}

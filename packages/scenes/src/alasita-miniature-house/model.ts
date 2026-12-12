import { finishParts, tone, weave, polish } from '../named-mesh-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addObjectCradle, addOfferingTable } from '../cozy-furniture'

function makeUniqueNames(root: THREE.Object3D) {
  const seen = new Map<string, number>()
  root.traverse(object => {
    const count = seen.get(object.name) ?? 0
    seen.set(object.name, count + 1)
    if (count > 0) object.name = `${object.name}-${count}`
  })
}

/** Original painted miniature and market supports; no copied collection object or ceremonial pattern. */
export function createAlasitaModel() {
  const root = new THREE.Group(); root.name = 'alasita-subject'
  const material = (color: number, roughness = .82, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: .44 })
  const wall = material(0x92cfc6), roof = material(0xde866a), tile = material(0xefa27e), trim = material(0xfbf1da)
  const glass = material(0x7ea8cc, .48), door = material(0x64a8ae), foundation = material(0xeee5cf), brass = material(0xe6c882, .48, .28)
  const alternate = material(0xf3da9e)
  applyCraftSurface(brass, { kind: 'metal', strength: .32 })
  const clean = (source: THREE.BufferGeometry) => {
    if (!source.getAttribute('normal')) source.computeVertexNormals()
    const raw = source.index ? source.toNonIndexed() : source
    const p = raw.getAttribute('position'), n = raw.getAttribute('normal')
    const values: number[] = [], normals: number[] = []
    for (let i = 0; i < p.count; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(p, i), b = new THREE.Vector3().fromBufferAttribute(p, i + 1), c = new THREE.Vector3().fromBufferAttribute(p, i + 2)
      if (new THREE.Triangle(a, b, c).getArea() > 1e-12) {
        values.push(...a.toArray(), ...b.toArray(), ...c.toArray())
        if (n) {
          normals.push(
            n.getX(i), n.getY(i), n.getZ(i),
            n.getX(i + 1), n.getY(i + 1), n.getZ(i + 1),
            n.getX(i + 2), n.getY(i + 2), n.getZ(i + 2),
          )
        }
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(values, 3))
    if (normals.length === values.length) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    else geometry.computeVertexNormals()
    if (raw !== source) raw.dispose(); source.dispose(); return geometry
  }
  const mesh = (name: string, geometry: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = root) => {
    const object = new THREE.Mesh(clean(geometry), mat); object.name = name; object.castShadow = object.receiveShadow = true; parent.add(object); return object
  }
  const box = (name: string, position: [number, number, number], size: [number, number, number], mat: THREE.Material, parent: THREE.Object3D = root) => {
    const r = Math.min(.022, Math.min(...size) * .22)
    const object = mesh(name, new RoundedBoxGeometry(...size, 3, r), mat, parent); object.position.set(...position); return object
  }
  const makeHouse = (prefix: string, paint: THREE.Material) => {
    const house = new THREE.Group(); house.name = prefix; root.add(house)
    const base = box(prefix + '-foundation', [0, .035, .04], [1.42, .07, 1.12], foundation, house)
    box(prefix + '-body', [0, .43, 0], [1.20, .72, .90], paint, house)
    box(prefix + '-lower-band', [0, .115, 0], [1.22, .075, .92], trim, house)
    const shape = new THREE.Shape(); shape.moveTo(-.68, .77); shape.lineTo(.68, .77); shape.lineTo(.055, 1.138); shape.quadraticCurveTo(0, 1.17, -.055, 1.138); shape.closePath()
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.06, bevelEnabled: true, bevelThickness: .01, bevelSize: .007, bevelSegments: 2, steps: 1 })
    roofGeo.translate(0, 0, .01)
    const roofMesh = mesh(prefix + '-roof', roofGeo, roof, house); roofMesh.position.z = -.54
    for (let i = -6; i <= 6; i++) {
      const x = i * .10, y = .77 + .40 * (1 - Math.abs(x) / .68)
      const ridge = mesh(prefix + '-tile-ridge-' + i, new THREE.CylinderGeometry(i === 0 ? .03 : .013, i === 0 ? .03 : .013, 1.10, 20), tile, house)
      ridge.rotation.x = Math.PI / 2; ridge.position.set(x, y + (i === 0 ? -.005 : .004), 0)
    }
    box(prefix + '-front-eave', [0, .778, .548], [1.40, .055, .055], trim, house)
    box(prefix + '-back-eave', [0, .778, -.548], [1.40, .055, .055], trim, house)
    box(prefix + '-door-frame', [.28, .315, .468], [.30, .49, .052], trim, house)
    box(prefix + '-door', [.28, .305, .501], [.235, .455, .028], door, house)
    const knob = mesh(prefix + '-door-knob', new THREE.SphereGeometry(.021, 18, 12), brass, house); knob.position.set(.35, .31, .533)
    box(prefix + '-doorstep', [.28, .105, .625], [.38, .07, .23], foundation, house)
    const window = (name: string, position: [number, number, number], angle: number) => {
      const group = new THREE.Group(); group.name = name; group.position.set(...position); group.rotation.y = angle; house.add(group)
      box(name + '-frame', [0, 0, .015], [.31, .31, .046], trim, group)
      box(name + '-glass', [0, 0, .040], [.245, .245, .020], glass, group)
      box(name + '-mullion', [0, 0, .054], [.018, .245, .016], trim, group)
      box(name + '-transom', [0, 0, .054], [.245, .018, .016], trim, group)
      box(name + '-sill', [0, -.17, .038], [.36, .045, .095], trim, group)
    }
    window(prefix + '-front-window', [-.28, .49, .45], 0)
    window(prefix + '-left-window', [-.60, .48, 0], -Math.PI / 2)
    window(prefix + '-right-window', [.60, .48, 0], Math.PI / 2)
    window(prefix + '-back-window', [0, .48, -.45], Math.PI)
    const attic = mesh(prefix + '-attic-inset', new THREE.CylinderGeometry(.062, .062, .026, 28), glass, house); attic.rotation.x = Math.PI / 2; attic.position.set(0, .925, .548)
    return { house, base }
  }
  const groundY = getEnvironmentSurfaceY('alasita-miniature-house')
  const stall = addOfferingTable(root, {
    name: 'stall-counter',
    topName: 'stall-counter',
    width: 3.20,
    depth: 1.50,
    surfaceY: .50,
    thickness: .08,
    center: [0, -.90],
    groundY,
    finish: 'honey',
    color: 0xdcb88e,
    frameColor: 0xc49c72,
    planks: 3,
    breadboardEnds: true,
    legThickness: .12,
    legInset: .14,
    apron: true,
    stretchers: true,
    bevel: .022,
  })
  makeUniqueNames(stall.root)
  const benchTop = stall.top
  const padSurfaceY = groundY + .038
  const padBuild = addObjectCradle(root, {
    name: 'front-felt-pad',
    topName: 'front-felt-pad',
    width: 2.20,
    depth: 2.10,
    surfaceY: padSurfaceY,
    center: [.15, .90],
    groundY,
    style: 'pad',
    kind: 'fabric',
    color: 0xe8d094,
    accentColor: 0xdabe7e,
    insetColor: 0xf4e2b0,
    insetKind: 'fabric',
    bevel: .018,
    roughness: .90,
    surfaceStrength: .22,
  })
  makeUniqueNames(padBuild.root)
  const pad = padBuild.top
  const { house, base } = makeHouse('wish-house', wall)
  const a = makeHouse('display-house-a', alternate).house; a.scale.setScalar(.24); a.position.set(1.05, .50, -1.12)
  const b = makeHouse('display-house-b', wall).house; b.scale.setScalar(.18); b.position.set(.95, .50, -.50)
  const start = new THREE.Vector3(-.38, .50, -.98), lifted = new THREE.Vector3(-.38, .92, .30), end = new THREE.Vector3(.15, padSurfaceY, .90)
  const interpolate = (from: THREE.Vector3, to: THREE.Vector3, n: number) => from.clone().lerp(to, THREE.MathUtils.clamp(n, 0, 1))
  const pose = (step: number, amount: number) => {
    const t = THREE.MathUtils.clamp(amount, 0, 1); house.rotation.set(0, 0, 0); house.position.copy(start)
    if (step === 0) {
      const high = start.clone().setY(lifted.y)
      house.position.copy(t < .45 ? interpolate(start, high, t / .45) : interpolate(high, lifted, (t - .45) / .55))
    } else if (step === 1) { house.position.copy(lifted); house.rotation.y = t * Math.PI / 3 }
    else {
      house.rotation.y = Math.PI / 3
      const over = end.clone().setY(lifted.y)
      house.position.copy(step >= 3 ? end : t < .60 ? interpolate(lifted, over, t / .60) : interpolate(over, end, (t - .60) / .40))
    }
    root.updateMatrixWorld(true)
  }
  pose(0, 0)
  finishParts(root, 'alasita-miniature-house', [
    [/-house.*-roof$/, tone(0x913027, 0xf05433, 0xffac60, '.37*keyLight+1.35*(P.y-.76)+.12') + polish(.45)],
    [/-house.*-tile-ridge/, tone(0xa54630, 0xf78542, 0xffcf7a) + polish(.31)],
    [/(wish-house|display-house-b)-body/, tone(0x17858c, 0x46cab4, 0xa7f6d5, '.49*keyLight+.41-.58*P.y') + 'col *= .73+.27*smoothstep(-.36,-.26,P.y);'],
    [/-house.*-door$/, tone(0x165171, 0x16859a, 0x8bd4ca, '.18+.56*keyLight+.82*P.y')],
    [/-(window-glass|attic-inset)/, 'col *= vec3(.63,.95,1.18); col += .18*ribbon(P.x-.54*P.y+.03,.022);'],
    [/^front-felt-pad-(bed|inset)/, tone(0xc88149, 0xf5b964, 0xffe19d, '.57*keyLight+.36*P.z+.24', .59) + weave('P.xz')],
  ])
  return { root, house, base, pad, benchTop, start, lifted, end, pose, targets: [house, house, house], roots: [house, house, house], anchors: [[.28, .35, .52], [.28, .35, .52], [.28, .35, .52]] as [number, number, number][], dispose() {} }
}

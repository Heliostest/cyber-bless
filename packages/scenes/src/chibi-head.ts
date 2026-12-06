import * as THREE from 'three'
import { applyStylizedHumanSurfaceHint } from '@wbr/scene-runtime/stylized-human'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { unzlibSync } from 'three/addons/libs/fflate.module.js'
import { chibiCasts } from './chibi-casts'

export type ChibiVariant = 'elder' | 'child' | 'relative' | 'giver' | 'guest' | 'traveler'
type CastName = keyof typeof chibiCasts

const styles = {
  elder: { skin: '#e8ac89', hair: '#a4a0a0', lock: '#c1bcbc', cast: 'sweptHair', part: -1 },
  child: { skin: '#ffd0a5', hair: '#492e29', lock: '#654237', cast: 'sideHair', part: 1 },
  relative: { skin: '#eab491', hair: '#47332f', lock: '#63463a', cast: 'shortHair', part: 1 },
  giver: { skin: '#c88767', hair: '#392925', lock: '#523c33', cast: 'sweptHair', part: 1 },
  guest: { skin: '#e8ae87', hair: '#684535', lock: '#815744', cast: 'shortHair', part: -1 },
  traveler: { skin: '#d89a75', hair: '#352a30', lock: '#504048', cast: 'sideHair', part: -1 },
} as const

function words(encoded: string) {
  const bytes = unzlibSync(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)))
  const values = new Uint16Array(bytes.length / 2)
  for (let i = 0; i < values.length; i++) {
    values[i] = bytes[2 * i] | (bytes[2 * i + 1] << 8)
  }
  return values
}

function castGeometry(name: CastName) {
  const packed = chibiCasts[name]
  const coords = new Int16Array(words(packed.positions).buffer)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(coords, v => v / 10000), 3))
  geometry.setIndex(new THREE.BufferAttribute(words(packed.indices), 1))
  geometry.computeVertexNormals()
  if (name === 'face') {
    // The spherical cast rescales the donor's broad triangles anisotropically.
    // Analytic ellipsoid normals keep its fine original jaw bevel smooth.
    const position = geometry.getAttribute('position')
    const normals = geometry.getAttribute('normal')
    const n = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      n.set(position.getX(i) / .424**2, (position.getY(i) - .385) / .385**2, position.getZ(i) / .354**2).normalize()
      normals.setXYZ(i, n.x, n.y, n.z)
    }
  }
  return geometry
}

function paint(geometry: THREE.BufferGeometry, color: string) {
  geometry.deleteAttribute('uv')
  const rgb = new THREE.Color(color)
  const colors = new Float32Array(geometry.getAttribute('position').count * 3)
  for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

function combine(parts: THREE.BufferGeometry[]) {
  const geometry = mergeGeometries(parts, false)!
  for (const part of parts) part.dispose()
  return geometry
}

function ellipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number) {
  return new THREE.SphereGeometry(1, 14, 8).scale(rx, ry, rz).translate(x, y, z)
}

// A stamp sits tangent to the actual rounded face, including in profile.
function surfacePoint(mesh: THREE.Mesh, x: number, y: number) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 1.8), new THREE.Vector3(0, 0, -1))
  return ray.intersectObject(mesh, false)[0]
}

/** A synchronous, +Z-facing head. Its full width equals width; the chin is at y=0. */
export function createChibiHead(variant: ChibiVariant, width: number): THREE.Group {
  const style = styles[variant]
  const group = new THREE.Group()
  group.name = `chibi-${variant}`
  const headCast = combine([castGeometry('face'), castGeometry('leftEar'), castGeometry('rightEar')])
  const skin = new THREE.Color(style.skin)
  const rose = new THREE.Color(variant === 'child' ? '#ee9e91' : '#ce8375')
  const cheek = new THREE.Color()
  const skinColors: number[] = []
  const skinPositions = headCast.getAttribute('position')
  for (let i = 0; i < skinPositions.count; i++) {
    const dx = (Math.abs(skinPositions.getX(i))-.25)/.085
    const dy = (skinPositions.getY(i)-.268)/.05
    const blush = skinPositions.getZ(i) > .12 ? Math.exp(-dx*dx-dy*dy) : 0
    cheek.copy(skin).lerp(rose, .92*blush)
    skinColors.push(cheek.r, cheek.g, cheek.b)
  }
  headCast.setAttribute('color', new THREE.Float32BufferAttribute(skinColors, 3))
  const face = new THREE.Mesh(headCast, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 }))
  face.name = 'chibi-face'
  face.castShadow = true
  applyStylizedHumanSurfaceHint(face, 'skin')

  const crown = castGeometry(style.cast)
  // The azimuthal ridges follow the locks from the original updo or short cut.
  // Their subtle color shift makes the part readable in flat ambient lighting.
  const low = new THREE.Color(style.hair)
  const high = new THREE.Color(style.lock)
  const strands = new THREE.Color()
  const colors: number[] = []
  const positions = crown.getAttribute('position')
  for (let i = 0; i < positions.count; i++) {
    const angle = Math.atan2(positions.getX(i)/.464, positions.getZ(i)/.400)
    const level = Math.min(1, Math.floor((i-1)/64 + 1)/16)
    const wave = Math.cos(8*(angle-.82*(1-level))+.50*Math.sin(3*angle))
    strands.copy(low).lerp(high, .60*((1+wave)/2)**2 * Math.min(level*4, 1))
    colors.push(strands.r, strands.g, strands.b)
  }
  crown.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const hairParts = [crown]
  if (variant === 'elder' || variant === 'traveler') {
    const bun = castGeometry('backBun')
    if (variant === 'elder') bun.scale(.86, .8, .86).translate(0, .086, -.02)
    hairParts.push(paint(bun, style.hair))
  }
  if (variant === 'child') {
    hairParts.push(paint(castGeometry('leftBun'), style.hair), paint(castGeometry('rightBun'), style.hair))
  }
  const hair = new THREE.Mesh(combine(hairParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .71 }))
  hair.name = 'chibi-hair'
  hair.castShadow = true
  applyStylizedHumanSurfaceHint(hair, 'hair')
  if (style.part === -1) hair.rotation.y = Math.PI * .055
  const features: THREE.BufferGeometry[] = []

  function stamp(x: number, y: number, rx: number, ry: number, rz: number, lift: number, color: string) {
    const hit = surfacePoint(face, x, y)
    if (!hit) return
    const normal = (hit.normal ?? hit.face!.normal).clone().normalize()
    const shape = ellipsoid(0, 0, lift, rx, ry, rz)
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
    shape.applyQuaternion(rotation).translate(x, y, hit.point.z)
    features.push(paint(shape, color))
  }

  function stroke(from: [number, number], mid: [number, number], to: [number, number], radius: number, color: string, lift = .008) {
    const points: THREE.Vector3[] = []
    for (let i = 0; i <= 8; i++) {
      const t = i / 8
      const a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t
      const x = from[0] * a + mid[0] * b + to[0] * c
      const y = from[1] * a + mid[1] * b + to[1] * c
      const hit = surfacePoint(face, x, y)
      if (hit) points.push(new THREE.Vector3(x, y, hit.point.z + lift))
    }
    if (points.length < 2) return
    features.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 10, radius, 8, false), color))
    for (const end of [points[0], points[points.length-1]]) {
      features.push(paint(ellipsoid(end.x, end.y, end.z, radius, radius, radius), color))
    }
  }

  const youth = variant === 'child'
  const eyeY = youth ? .355 : .365
  for (const side of [-1, 1]) {
    const x = side * (youth ? .154 : .165)
    const eyeH = youth ? .069 : .060
    if (variant === 'elder') {
      stroke([x-.049, .35], [x, .401], [x+.049, .35], .0145, '#473632')
      stroke([x-.042, .441], [x, .461], [x+.046, .44], .012, '#807676')
    } else {
      stamp(x, eyeY, .048, eyeH, .017, .003, '#32272a')
      stamp(x, eyeY-.014, .033, eyeH*.58, .009, .016, '#79503b')
      stamp(x-.013, eyeY+.019, .0155, .018, .007, .021, '#fff4e2')
      stamp(x+.014, eyeY-.025, .0065, .007, .004, .026, '#ebbd8c')
      stroke([x-.045, .456], [x, .486], [x+.045, .456], youth ? .010 : .0125, style.hair)
    }
  }
  stamp(0, .285, .037, .027, .032, .008, style.skin)
  stroke([-.058, .215], [0, youth ? .148 : .152], [.058, .218], .0125, '#80483c')

  const details = new THREE.Mesh(combine(features),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }))
  details.name = 'chibi-features'
  applyStylizedHumanSurfaceHint(details, 'skin')
  group.add(face, hair, details)
  const bounds = new THREE.Box3().setFromObject(group, true)
  const offset = bounds.getCenter(new THREE.Vector3()).negate()
  offset.y = -bounds.min.y
  // Preserve the chin anchor when a caller rotates the returned group.
  for (const part of group.children) part.position.copy(offset)
  group.scale.setScalar(width / (bounds.max.x - bounds.min.x))
  return group
}

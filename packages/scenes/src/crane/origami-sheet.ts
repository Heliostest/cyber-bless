/**
 * Three.js view of the folding sheet: one mesh drawn from `fold-kinematics`.
 *
 * Face triangles carry the paper's two sides (white washi on top, pale cream
 * underneath, as two material groups over the same triangles); thin bands
 * along the creases show the turned edges of the folds. Ink lines trace the
 * paper's raw edges and the creases that are currently folded.
 */
import * as THREE from 'three'
import { applySubjectFinish, rgb } from '@wbr/scene-runtime/subject-finish'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import { buildFoldModel, createFoldKinematics, type FoldKinematics, ORIZURU } from './fold-kinematics'

/** World half-size of the paper square. */
export const SHEET_HALF = 0.5
/** Drawn thickness of one paper layer, as a fraction of the half-size. */
const LAYER = 0.0012
// Soft sakura (cherry blossom) pink washi paper palette
const PAPER_TOP = 0xffd0e0    // gentle sakura pink (top side)
const PAPER_BACK = 0xffb8cc   // slightly deeper pink (back side)
const PAPER_EDGE = 0xe8a0b0   // rose-pink edges
const PAPER_GLOW = 0xffe8f0   // warm pink glow
const EDGE_INK = 0xb8424e
/** Creases folded further than this (rad) get an ink line. */
const INKED_FOLD = 0.12 * Math.PI

export type OrigamiSheet = {
  /** Mesh plus its ink lines, in the sheet's own frame (paper starts in z = 0). */
  readonly object: THREE.Group
  readonly mesh: THREE.Mesh
  readonly kinematics: FoldKinematics
  /** Pose folding toward `form` at tap progress k (k = 1: the form at rest). */
  pose(form: number, k: number): void
  /** Product display feedback around the finished wing hinges; zero restores rest. */
  poseWingFlap(amount: number): void
  /** Bounds of the drawn sheet in its own frame, or turned by `turn` first. */
  bounds(target?: THREE.Box3, turn?: THREE.Quaternion): THREE.Box3
  /** Warm emissive lift of the paper (0 = none). */
  setGlow(amount: number): void
  dispose(): void
}

export function createOrigamiSheet(): OrigamiSheet {
  const model = buildFoldModel(ORIZURU)
  const kinematics = createFoldKinematics(model, { scale: SHEET_HALF, thickness: LAYER })
  const { render } = kinematics
  const count = render.vertex.length
  const faceVerts = 3 * render.faceTris

  const drawn = new Float64Array(3 * count)
  const position = new Float32Array(3 * count)
  const normal = new Float32Array(3 * count)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  // Pin the fibres and colour wash to the unfolded paper throughout every pose.
  const uv = new Float32Array(count * 2)
  render.vertex.forEach((v, j) => {
    uv[2*j] = model.paper[2*v]
    uv[2*j+1] = model.paper[2*v+1]
  })
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geometry.addGroup(0, faceVerts, 0)
  geometry.addGroup(0, faceVerts, 1)
  geometry.addGroup(faceVerts, count - faceVerts, 2)

  const paper = (color: number, side: THREE.Side) =>
    createRitualMaterial({
      color,
      side,
      roughness: 0.88,
      metalness: 0,
      emissive: PAPER_GLOW,
      emissiveIntensity: 0.05,
      // pushed back a hair in depth so ink lines on the paper stay visible
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      // Subtle flatness to emphasize the folded geometry
      flatShading: false,
    }, { kind: 'paper', strength: .18, fiber: 'paper' })
  const materials = [
    paper(PAPER_TOP, THREE.FrontSide),
    paper(PAPER_BACK, THREE.BackSide),
    paper(PAPER_EDGE, THREE.DoubleSide),
  ]
  const mesh = new THREE.Mesh(geometry, materials)
  mesh.name = 'origami-sheet'
  mesh.userData.toonSurface = { outline: false }
  applySubjectFinish(mesh, 'crane-paper', `
    float facing=.5+.5*dot(N,normalize(vec3(-.52,.56,.38)));
    float fold=.5+.5*dot(N,normalize(vec3(-.96,-.24,.11)));
    float shade=clamp(facing*.7+.3*fold,0.,1.);
    vec3 paper=ramp(${rgb(0x972443)},${rgb(0xf77188)},${rgb(0xffddc1)},shade);
    if (!gl_FrontFacing) paper=mix(paper,${rgb(0xffe7cf)},.37);
    float edge=1.-max(abs(U.x),abs(U.y));
    float strand=wash(U*vec2(63.,257.))-.5;
    float tooth=(wash(U*190.)-.5)*.055+strand*.049;
    float tip=smoothstep(.94,1.91,abs(U.x)+abs(U.y));
    paper=mix(paper,vec3(1.,.91,.79),.65*tip);
    paper+=vec3(.04,.03,.02)*wash(U*4.)+tooth;
    paper+=vec3(.125,.112,.076)*ribbon(edge-.023,.005);
    col=paper*(.88+.12*clamp(L,0.,1.))+.025*col;
  `)

  const borderPos = new Float32Array(3 * render.borderLines.length)
  const borderGeo = new THREE.BufferGeometry()
  borderGeo.setAttribute('position', new THREE.BufferAttribute(borderPos, 3))
  const line = (opacity: number) => new THREE.LineBasicMaterial({ color: EDGE_INK, transparent: true, depthWrite: false, opacity })
  const border = new THREE.LineSegments(borderGeo, line(.72))
  border.name = 'origami-edges'

  const creaseVerts = render.creaseLines.reduce((n, l) => n + l.length, 0)
  const creasePos = new Float32Array(3 * creaseVerts)
  const creaseGeo = new THREE.BufferGeometry()
  creaseGeo.setAttribute('position', new THREE.BufferAttribute(creasePos, 3))
  // Keep the cut edge dominant. Ease a crease into view as the paper turns,
  // and keep doubled lines on closed folds lighter than the outline.
  const weights = new THREE.BufferAttribute(new Float32Array(4 * creaseVerts), 4)
  creaseGeo.setAttribute('color', weights)
  const creaseInk = line(.27)
  creaseInk.vertexColors = true
  const creases = new THREE.LineSegments(creaseGeo, creaseInk)
  creases.name = 'origami-creases'

  const object = new THREE.Group()
  object.name = 'origami'
  object.add(mesh, border, creases)

  const normalOf: [number, number, number] = [0, 0, 0]

  function update() {
    kinematics.renderPositions(drawn)
    for (let i = 0; i < 3 * count; i++) position[i] = drawn[i]
    // face triangles: the face's top normal (the back material flips it)
    for (let r = 0; r < faceVerts; r++) {
      kinematics.faceNormal(render.face[r], normalOf)
      normal.set(normalOf, 3 * r)
    }
    // bands: their own flat normal (degenerate while the fold is open)
    for (let r = faceVerts; r < count; r += 3) {
      const ax = drawn[3 * r]
      const ay = drawn[3 * r + 1]
      const az = drawn[3 * r + 2]
      const ux = drawn[3 * r + 3] - ax
      const uy = drawn[3 * r + 4] - ay
      const uz = drawn[3 * r + 5] - az
      const vx = drawn[3 * r + 6] - ax
      const vy = drawn[3 * r + 7] - ay
      const vz = drawn[3 * r + 8] - az
      let nx = uy * vz - uz * vy
      let ny = uz * vx - ux * vz
      let nz = ux * vy - uy * vx
      const l = Math.hypot(nx, ny, nz)
      if (l < 1e-12) [nx, ny, nz] = kinematics.faceNormal(render.face[r], normalOf)
      else {
        nx /= l
        ny /= l
        nz /= l
      }
      for (let j = 0; j < 3; j++) normal.set([nx, ny, nz], 3 * (r + j))
    }
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.normal.needsUpdate = true
    geometry.computeBoundingSphere()

    const copy = (src: number, out: Float32Array, at: number) => {
      out[at] = drawn[3 * src]
      out[at + 1] = drawn[3 * src + 1]
      out[at + 2] = drawn[3 * src + 2]
    }
    render.borderLines.forEach((r, i) => copy(r, borderPos, 3 * i))
    borderGeo.attributes.position.needsUpdate = true
    borderGeo.computeBoundingSphere()
    let n = 0
    render.creaseLines.forEach((line, c) => {
      const angle = Math.abs(kinematics.angles[c])
      if (angle < INKED_FOLD) return
      const opacity = THREE.MathUtils.smoothstep(angle, INKED_FOLD, Math.PI * .58)
        * (1 - .45 * THREE.MathUtils.smoothstep(angle, Math.PI * .8, Math.PI))
      for (const r of line) {
        weights.setXYZW(n, 1, 1, 1, opacity)
        copy(r, creasePos, 3 * n++)
      }
    })
    weights.needsUpdate = true
    creaseGeo.setDrawRange(0, n)
    creaseGeo.attributes.position.needsUpdate = true
    creaseGeo.computeBoundingSphere()
  }

  update()

  return {
    object,
    mesh,
    kinematics,
    pose(form, k) {
      kinematics.pose(form, k)
      update()
    },
    poseWingFlap(amount) {
      kinematics.poseWingFlap(amount)
      update()
    },
    bounds(target = new THREE.Box3(), turn) {
      target.makeEmpty()
      const p = new THREE.Vector3()
      for (let i = 0; i < count; i++) {
        p.set(drawn[3 * i], drawn[3 * i + 1], drawn[3 * i + 2])
        if (turn) p.applyQuaternion(turn)
        target.expandByPoint(p)
      }
      return target
    },
    setGlow(amount) {
      for (const m of materials) m.emissiveIntensity = 0.05 + amount
    },
    dispose() {
      geometry.dispose()
      borderGeo.dispose()
      creaseGeo.dispose()
      for (const m of materials) m.dispose()
      ;(border.material as THREE.Material).dispose()
      ;(creases.material as THREE.Material).dispose()
    },
  }
}

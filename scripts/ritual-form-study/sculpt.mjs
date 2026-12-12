// Sample the two sculptures in Node. Only the simplified surfaces go to the preview.
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js'
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'

function join(a, b, width) {
  const overlap = Math.max(0, width - Math.abs(a - b))
  return Math.min(a, b) - overlap * overlap / (4 * width)
}

function oval(x, y, z, a, b, c) {
  const u = x/a, v = y/b, w = z/c
  return (Math.sqrt(u*u + v*v + w*w) - 1) * Math.min(a, b, c)
}

function stone(x, y, z) {
  // A low belly, raised shoulder and projecting folded knee. Leave a shallow
  // valley at the front of the haunch and a deeper one between the two feet.
  const side = Math.abs(z)
  let body = oval(x-.22, y-.78+.026*x, z, .90,.38,.437)
  body = join(body, oval(x-.774,y-.773,z, .442,.393,.439), .14)
  body = join(body, oval(x+.336,y-.886,z, .362,.419,.392), .14)
  body = join(body, oval(x+.525+.43*(y-1.05),y-1.042,z-.060, .318,.418,.333), .13)
  const leg = side-.363
  let front = oval(x+.417,y-.461+.009*x,leg, .405,.123,.14)
  front = join(front, oval(x+.155,y-.48,leg, .154,.131,.151), .055)
  front = join(front, oval(x+.895,y-.456,leg, .15,.105,.137), .012)
  let hind = oval(x-.699,y-.449,leg, .40,.119,.155)
  hind = join(hind, oval(x-.265,y-.446,leg, .151,.104,.119), .014)
  body = join(body, oval(x-.812,y-.703,side-.302, .302,.267,.175), .042)
  body = join(body, Math.min(hind,front), .019)

  // Match the analytic dome under the hand. Keep the muzzle broad across the
  // nostrils, with a small indentation under the lip.
  let face = oval(x+.85,y-1.29,z-.18, .36,.30,.30)
  face = join(face, oval(x+.944,y-1.153,z-.21, .273,.234,.269), .081)
  const snout = oval(x+1.178,y-1.104,z-.317, .216,.151,.251)
  face = join(face, snout, .024)
  face = join(face, oval(x+1.044,y-.977,z-.292, .276,.106,.207), .032)
  const lip = oval(x+1.337,y-.974+.18*(x+1.337),z-.323,.154,.021,.245)
  face = -join(-face,lip,.022)
  body = join(body, face, .068)
  // Plane the underside to the actual plinth.
  return -join(-body,y-.365,.029)
}

function ceramic(x, y, z) {
  const side = Math.abs(x)
  let clay = oval(x,y-.584,z, .261,.267,.41)
  clay = join(clay, oval(x,y-.649,z-.243, .236,.237,.196), .063)
  clay = join(clay, oval(x,y-.718,z-.349, .193,.251,.18), .094)
  // Bellied thighs narrow into ankles with a little outward splay.
  const legHeight = Math.min(1, Math.max(0,(y-.145)/.38))
  const thigh = .071 + .047*legHeight*legHeight
  const ankle = side - (.172-.029*legHeight)
  const along = Math.abs(z)-.25 + .037*legHeight
  const leg = Math.sqrt(ankle*ankle+along*along) - thigh
  clay = join(clay, Math.max(leg, .091-y, y-.535), .087)
  let face = oval(x,y-.883,z-.458, .201,.194,.202)
  face = join(face, oval(x,y-.836,z-.525, .173,.143,.145), .044)
  face = join(face, oval(x,y-.788,z-.647, .178,.112,.138), .009)
  clay = join(clay,face,.056)
  // A rolled rim and an actual connected cavity. The mouth is open to the sky.
  const radial = Math.sqrt(x*x + z*z*.45)
  const collar = Math.sqrt((radial-.082)**2 + (y-.883)**2) - .023
  clay = join(clay,Math.max(radial-.098,y-.885,.79-y),.039)
  clay = join(clay,collar,.014)
  const hollow = join(oval(x,y-.616,z,.205,.226,.32), Math.max(radial-.06,.735-y),.034)
  return -join(-clay,hollow,.012)
}

async function bake(field, center, scale, count) {
  await simplify.ready
  const size = 88
  const grid = new MarchingCubes(size, undefined, false, false, 140000)
  grid.isolation = 0
  const coord = (i, axis) => center[axis] + scale[axis]*(i*2/size-1)
  for (let k=0; k<size; k++) for (let j=0; j<size; j++) for (let i=0; i<size; i++) {
    grid.field[(k*size+j)*size+i] = -field(coord(i,0),coord(j,1),coord(k,2))
  }
  grid.update()
  if (!grid.count || grid.count >= grid.positionArray.length/3) throw Error('Invalid surface')
  const vertices = grid.positionArray.slice(0,grid.count*3)
  // Adjacent cells can evaluate the same edge with slightly different floats.
  for (let i=0; i<vertices.length; i++) vertices[i] = Math.round(vertices[i]*1e5)*1e-5*scale[i%3]+center[i%3]
  const remap = simplify.generatePositionRemap(vertices,3)
  const [welded,countUnique] = simplify.compactMesh(remap)
  const points = new Float32Array(3*countUnique)
  for (let i=0; i<welded.length; i++) if (welded[i]<countUnique) points.set(vertices.subarray(3*i,3*i+3),3*welded[i])
  const [indices] = simplify.simplify(remap,points,3,count*3,.003)
  const [map,n] = simplify.compactMesh(indices)
  const positions = new Float32Array(3*n), normals = new Float32Array(3*n)
  const epsilon = .003
  for(let i=0; i<map.length; i++){
    const index = map[i]
    if(index>=n) continue
    const [x,y,z] = points.subarray(3*i,3*i+3)
    positions.set([x,field===stone && y<.366 ? .365 : y,z],index*3)
    const dx = field(x+epsilon,y,z)-field(x-epsilon,y,z)
    const dy = field(x,y+epsilon,z)-field(x,y-epsilon,z)
    const dz = field(x,y,z+epsilon)-field(x,y,z-epsilon)
    const length = Math.hypot(dx,dy,dz)
    normals.set([dx/length,dy/length,dz/length],index*3)
  }
  grid.geometry.dispose()
  grid.material.dispose()
  if (!positions.every(Number.isFinite) || !normals.every(Number.isFinite)) throw Error('Non-finite surface')
  return { positions: [...positions], normals: [...normals], indices: [...indices] }
}

export async function sculptures() {
  return {
    stone: await bake(stone,[-.1,.97,0],[1.42,.72,.65],8400),
    ceramic: await bake(ceramic,[0,.58,.166],[.33,.565,.70],3600),
  }
}

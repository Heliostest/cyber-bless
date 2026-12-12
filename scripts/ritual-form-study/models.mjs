import * as THREE from 'three'
import { createTaperedBranchGeometry } from '@src/packages/scenes/src/romanian-martisor/branch-craft'
import surfaces from 'virtual:ritual-sculptures'

function replace(part, geometry) {
  part.geometry.dispose()
  part.geometry = geometry
}

function surface({positions, normals, indices}) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3))
  geometry.setIndex(indices)
  return geometry
}

// Keep the interactive forehead as a separate set of faces with the same
// transform as the original. No cut through the normals at the pick boundary.
function ox({ox,head,anchors}) {
  const part = name => ox.getObjectByName(name)
  const body = part('ox-body')
  const {indices, positions} = surfaces.stone
  const brow = [], torso = []
  for (let i=0; i<indices.length; i+=3) {
    const a = 3*indices[i]
    const region = positions[a] < -.655 && positions[a+1] > .835 ? brow : torso
    region.push(indices[i],indices[i+1],indices[i+2])
  }
  for (const [mesh,faces] of [[head,brow],[body,torso]]) {
    mesh.position.copy(head.position)
    mesh.scale.set(.44,.67,.30)
    mesh.updateMatrix()
    const shape = surface({...surfaces.stone,indices:faces})
    shape.applyMatrix4(mesh.matrix.clone().invert())
    replace(mesh,shape)
  }
  // Preserve the original hint point after normalising the surface.
  anchors[1][1] *= .30/.67
  for (const m of ox.children) {
    if (/^(ox-(haunch|neck|muzzle)|lower-jaw|folded-|front-hoof|hind-hoof)/.test(m.name)) m.visible = false
  }
  for (const sign of [-1,1]) {
    const ear = part('ox-ear-'+sign)
    ear.position.set(-.603,1.36,.18+sign*.312)
    ear.rotation.set(sign*.33,-sign*.54,.25)
    ear.scale.set(.212,.083,.122)
    const pos = ear.geometry.attributes.position
    for(let i=0; i<pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const scoop = Math.max(0,sign*z-.59)**2
      pos.setXYZ(i,x,y*(1-.24*x)+.26*x*x,z*(1-.3*x)-sign*scoop*3.7)
    }
    ear.geometry.computeVertexNormals()
    const eye = part('eye-'+sign)
    eye.position.set(-1.00,1.323,.18+sign*.275)
    eye.rotation.set(0,-sign*.42,-.14)
    eye.scale.set(.046,.029,.022)
    const nose = part('nostril-'+sign)
    nose.position.set(-1.344,1.134,.317+sign*.15)
    nose.rotation.y = sign*.52
    nose.scale.set(.019,.027,.04)
  }
}

function pair({bulls}) {
  const shape = surface(surfaces.ceramic)
  for (const {group,body} of bulls) {
    const part = key => group.getObjectByName(group.name+'-'+key)
    body.updateMatrix()
    replace(body,shape.clone().applyMatrix4(body.matrix.clone().invert()))
    for (const m of group.children) {
      const key = m.name.slice(group.name.length+1)
      if (/^(leg-|neck|head|muzzle)/.test(key)) m.visible = false
      if (key.startsWith('hoof-')) {
        const profile = [[0,0],[.071,0],[.083,.004],[.089,.016],[.087,.038],[.079,.060],[.074,.066],[.064,.068],[0,.068]]
        replace(m,new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),24))
        m.scale.z = 1.09
        m.position.y = .06
      }
    }
    for (const sign of [-1,1]) {
      const eye = part('eye-'+sign)
      part('eye-white-'+sign).position.set(.17*sign,.929,.54)
      eye.position.set(.191*sign,.931,.569)
      eye.scale.set(.028,.03,.026)
      part('ear-'+sign).rotation.z = sign*.38
      part('ear-'+sign).position.set(.235*sign,.954,.354)
      part('nostril-'+sign).position.set(.075*sign,.824,.761)
      part('saddle-'+sign).position.y -= .018
    }
    part('tongue').position.set(.042,.736,.739)
    part('tongue').scale.y = .026
  }
  shape.dispose()
}

function tree({subject}) {
  const part = key => subject.getObjectByName('martisor-'+key)
  const branch = (key,points,radiusAt,capEnd='dome') => {
    const m = part(key)
    replace(m,createTaperedBranchGeometry({points,radiusAt,tubularSegments:32,radialSegments:20,capStart:'flat',capEnd}))
    m.position.set(0,0,0)
    m.quaternion.identity()
  }
  // Keep the hanging area exactly cylindrical near z=-.05. Extend the stem
  // under the fork and sweep the sawn end up, leaving a clear route for the ring.
  branch('support-branch',[
    [.517,1.372,-.635],[.535,1.421,-.559],[.579,1.48,-.397],[.573,1.504,-.26],
    [.55,1.5,-.137],[.55,1.5,-.05],[.55,1.5,.04],[.561,1.491,.178],
    [.552,1.505,.292],[.531,1.552,.365],[.531,1.552,.4],
  ],t=>.055+.027*Math.max(0,1-2.5*t)**2-.022*Math.max(0,(t-.6)/.4),'flat')
  const tip = part('branch-tip')
  tip.position.set(.531,1.552,.4001)
  tip.scale.setScalar(.033/.055)
  branch('trunk',[
    [.55,-.062,-.65],[.544,.039,-.65],[.576,.272,-.652],[.567,.493,-.674],
    [.517,.738,-.653],[.465,1.012,-.590],[.465,1.196,-.599],[.517,1.372,-.635],
    [.584,1.509,-.661],[.661,1.653,-.675],
  ],(t,a)=>(.096-.049*t+.11*Math.exp(-t*21)+.017*Math.exp(-(((t-.74)/.125)**2)))*
    (1+.06*Math.sin(a*3+t*6)+.19*Math.cos(a*5)*Math.exp(-t*8)))
  branch('branch-left',[
    [.465,1.153,-.599],[.392,1.371,-.633],[.18,1.54,-.647],[.08,1.725,-.682],
    [-.061,1.854,-.707],[-.16,1.88,-.70],[-.306,1.914,-.694],[-.38,2.05,-.72],
  ],t=>.013+.05*(1-t)**1.24)
  branch('branch-right',[
    [.557,1.44,-.655],[.664,1.66,-.674],[.79,1.795,-.688],[.88,1.90,-.680],
    [.939,2.025,-.675],[1.042,2.094,-.665],[1.12,2.18,-.70],
  ],t=>.012+.043*(1-t)**1.34)
  // Move the bud spurs with their parent twigs.
  for (const [i,dx,dy,dz] of [[0,.003,.037,-.01],[1,-.017,.003,.013]]) {
    for (const name of ['bud-spur-','bud-']) part(name+i).position.add(new THREE.Vector3(dx,dy,dz))
  }
  // Keep the outer blossom that defines the camera fit in place.
  for(const i of [0,1,2,3,5]) {
    const flower=part('blossom-'+i)
    flower.position.add(new THREE.Vector3(.005,.004,(i===2||i===5) ? .028 : .012))
    flower.rotation.set(-.27-.16*Math.sin(i*3),.28+.33*Math.sin(i*4),.23*i)
  }
}

function stones({subject}) {
  for (const stone of subject.children) {
    const match = /^ovoo-(stone-|skirt-stone-|crown)/.exec(stone.name)
    if (!match) continue
    const crown = match[1]==='crown'
    const skirt = match[1]==='skirt-stone-'
    const [level=0,i=0] = stone.name.match(/\d+/g)?.map(Number) ?? []
    const seed = level*4.8+i*2.77
    const [a,b,c] = [Math.cos(seed),Math.sin(seed*2.7),Math.sin(seed+.7)]
    // Flatten load-bearing faces, cut oblique shoulders and roll the edges.
    // A coarse icosphere avoids polar pinching and UV seams.
    const shape = new THREE.IcosahedronGeometry(1,4)
    const p = shape.attributes.position
    for(let j=0;j<p.count;j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j)
      const power = crown ? 2.56 : 3.28+.64*a
      const radius = (Math.abs(x)**power+Math.abs(y)**power+Math.abs(z)**power)**(-1/power)
      const k = radius*(1+.053*Math.sin(3.4*x+2*z+seed)+.035*Math.sin(y*4+z*3+seed))
      const top = crown ? Math.min(.35,y*k) : y*k-.21*x*b+.13*z*a
      p.setXYZ(j,(x+.132*z*a+.14*y*b)*k,top,(z-.13*x*c+.112*y*a)*k)
    }
    shape.computeVertexNormals()
    replace(stone,shape)
    if(crown) stone.scale.set(.265,.10,.292)
    else {
      const angle = Math.atan2(stone.position.x,stone.position.z)
      stone.rotation.y = angle+.37*c
      stone.scale.x *= (skirt?1.05:1.01)+.22*b
      stone.scale.y *= .88+.17*a
      stone.scale.z *= 1.03+.16*c
      stone.position.x += .035*b
      stone.position.z += .033*a
      stone.position.y += skirt ? .012*c : .026*c
      // Seat the last layer below the cap so nothing pokes through the top.
      if (!skirt && level===3) {
        shape.computeBoundingBox()
        stone.position.y = Math.min(stone.position.y, .809-.007*a-shape.boundingBox.max.y*stone.scale.y)
        stone.position.x += .02*Math.sin(angle)
        stone.position.z += .02*Math.cos(angle)
      }
    }
  }
}

const variants = {'kitano-nadeushi':ox,'pucara-rooftop-bulls':pair,'romanian-martisor':tree,'mongolian-ovoo':stones}
export function prepare(id,model,camera) {
  const changed = new URLSearchParams(location.search).get('form') === 'study'
  if (changed) variants[id](model)
  model.root.updateMatrixWorld(true)
  window.formStudy = {id,changed,model,camera}
}

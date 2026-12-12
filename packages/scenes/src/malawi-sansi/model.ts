import * as subjectFinish from '../part-finishes'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type XYZ = [number, number, number]
export const SANSI_KEYS = [
  { name:'高音Do', frequency:523.25 }, { name:'La', frequency:440 }, { name:'Fa', frequency:349.23 },
  { name:'Re', frequency:293.66 }, { name:'Do', frequency:261.63 }, { name:'Mi', frequency:329.63 },
  { name:'So', frequency:392 }, { name:'Si', frequency:493.88 }, { name:'高音Re', frequency:587.33 },
] as const
/** Authored nine-key illustration, not a regional instrument replica or tuning chart. */
export function createSansiModel() {
  const subject = new THREE.Group(); subject.name = 'sansi-subject'
  const wood = new THREE.MeshStandardMaterial({ color: 0xd49c68, roughness: .84 })
  const grain = new THREE.MeshStandardMaterial({ color: 0xba8658, roughness: .94 })
  const bridgeWood = new THREE.MeshStandardMaterial({ color: 0x946e56, roughness: .88 })
  const steel = new THREE.MeshStandardMaterial({ color: 0xc2dce2, metalness: .32, roughness: .44, envMapIntensity: .44 })
  const brass = new THREE.MeshStandardMaterial({ color: 0xe6c484, metalness: .32, roughness: .46, envMapIntensity: .44 })
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, position: XYZ) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.position.set(...position); mesh.castShadow = mesh.receiveShadow = true; subject.add(mesh); return mesh
  }
  const box = (name: string, size: XYZ, material: THREE.Material, p: XYZ) => add(name, new RoundedBoxGeometry(...size, 3, Math.min(.014, ...size.map(v => v / 3))), material, p)
  const shape = new THREE.Shape()
  shape.moveTo(-1.04, -1.30); shape.quadraticCurveTo(-1.25,-1.30,-1.25,-1.06); shape.lineTo(-1.20,1.02); shape.quadraticCurveTo(-1.20,1.30,-.94,1.30); shape.lineTo(.94,1.30); shape.quadraticCurveTo(1.20,1.30,1.20,1.02); shape.lineTo(1.25,-1.06); shape.quadraticCurveTo(1.25,-1.30,1.04,-1.30); shape.closePath()
  const board = new THREE.ExtrudeGeometry(shape,{ depth:.16, bevelEnabled:true, bevelThickness:.04, bevelSize:.035, bevelSegments:4, steps:1, curveSegments:24 }).rotateX(-Math.PI/2)
  add('sansi-soundboard',board,wood,[0,.01,0])
  // Subtle original grain is geometry, so the entire instrument works offline.
  for(let i=0;i<17;i++) {
    const x=(i-8)*.133, points:THREE.Vector3[]=[]
    for(let j=0;j<12;j++)points.push(new THREE.Vector3(x+.012*Math.sin(j*.63+i),.212,-1.17+j*.21))
    const curve=new THREE.CatmullRomCurve3(points)
    const line=add(`sansi-grain-${i}`,new THREE.TubeGeometry(curve,22,.0025,6,false),grain,[0,0,0]);line.userData.toonSurface={outline:false}
  }
  box('sansi-wooden-bridge',[2.16,.2625,.13],bridgeWood,[0,.34125,-.64])
  box('sansi-tail-support',[2.12,.275,.17],bridgeWood,[0,.335,-1.02])
  box('sansi-brass-pressure-bar',[2.24,.065,.13],brass,[0,.54,-.87])
  for(const x of [-1.06,1.06]){
    add(`sansi-clamp-pin-${x}`,new THREE.CylinderGeometry(.034,.034,.40,24),brass,[x,.40,-.87])
    add(`sansi-clamp-head-${x}`,new THREE.SphereGeometry(.049,20,14),brass,[x,.60,-.87]).scale.y=.38
  }
  const ends=[.19,.37,.61,.83,1.00,.77,.49,.29,.12]
  const tines=ends.map((end,i)=>{
    const length=end+1.11, geometry=new THREE.BoxGeometry(.17,.035,length,8,1,28).translate(0,0,-length/2)
    // Round the thumb end across the strip. Keep the clamped portion flat.
    const vertices=geometry.getAttribute('position')
    for(let j=0;j<vertices.count;j++){
      const x=vertices.getX(j),z=vertices.getZ(j),u=THREE.MathUtils.smoothstep(z,-.29,0)
      const edge=x/.085
      vertices.setXYZ(j,x*(1-.12*u),vertices.getY(j)+.017*u*u,z-.035*u*edge**4)
    }
    const mesh=add(`sansi-tine-${i}`,geometry,steel,[(i-4)*.235,.49,end])
    mesh.userData.toonSurface={outline:true}
    return {mesh,original:new Float32Array(geometry.getAttribute('position').array),end}
  })
  const rings=[-.92,.92].map((x,i)=>{
    box(`sansi-rattle-staple-${i}`,[.17,.03,.045],brass,[x,.275,1.07])
    for(const side of [-1,1])box(`sansi-rattle-leg-${i}-${side}`,[.022,.08,.045],brass,[x+side*.074,.235,1.07])
    const ring=add(`sansi-rattle-ring-${i}`,new THREE.TorusGeometry(.071,.013,14,36),steel,[x,.285,1.11]);ring.rotation.x=-Math.PI/2+.28;return ring
  })
  function pose(deflections:readonly number[]) {
    for(let i=0;i<tines.length;i++){
      const {mesh,original,end}=tines[i]!, d=.13*THREE.MathUtils.clamp(deflections[i]??0,-.6,1), vertices=mesh.geometry.getAttribute('position') as THREE.BufferAttribute
      mesh.position.y=.49-d
      for(let j=0;j<vertices.count;j++){
        const z=original[j*3+2]!, free=THREE.MathUtils.clamp((z+end+.575)/(end+.575),0,1)
        vertices.setY(j,original[j*3+1]!+d*(1-free*free))
      }
      vertices.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();mesh.geometry.computeBoundingBox()
    }
    const amount=deflections.reduce((loudest,n)=>Math.abs(n)>Math.abs(loudest)?n:loudest,0)
    rings.forEach((ring,i)=>{ring.rotation.x=-Math.PI/2+.28+amount*.16*(i?1:-1)})
  }
  pose([])
  subjectFinish.apply(subject, 'malawi-sansi-surface', [
    [wood, subjectFinish.timber('z', 0xa24d25, 0xffcf84)],
    [bridgeWood, subjectFinish.timber('x', 0x60291f, 0xbe703d)],
    [steel, subjectFinish.steel + `
      float lengthwise=P.z+.95*P.x;
      float sheen=smoothstep(-.56,-.12,lengthwise)-smoothstep(-.12,.0,lengthwise);
      col=mix(col,vec3(.34,.54,.68),.36-.30*sheen);
      col+=.13*ribbon(lengthwise+.34,.026);
      col+=.15*ribbon(P.z+.038,.012)+.10*ribbon(abs(P.x)-.075,.006);
    `],
    [brass, subjectFinish.brass],
  ])
  return {subject,pose,targets:tines.map(tine=>tine.mesh),anchors:tines.map(()=>[0,.02,-.035] as XYZ)}
}

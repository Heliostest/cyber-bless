import { turnedSolid } from '../turned-solid'
import * as subjectFinish from '../part-finishes'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function createVillageSwingModel() {
  const subject = new THREE.Group(), frame = new THREE.Group(), joint = new THREE.Group(), platform = new THREE.Group()
  subject.name = 'swing-subject'; frame.name = 'swing-frame'; joint.name = 'swing-joint'; platform.name = 'swing-platform'
  subject.add(frame, joint); joint.position.y = 3.08; joint.add(platform)
  const timber = new THREE.MeshStandardMaterial({color: '#cfa678', roughness: .86, vertexColors: true})
  const honey = new THREE.MeshStandardMaterial({color: '#ebd09a', roughness: .82, vertexColors: true})
  const armsMaterial = new THREE.MeshStandardMaterial({color: '#dfb986', roughness: .84, vertexColors: true})
  const iron = new THREE.MeshStandardMaterial({color: '#94a8a8', roughness: .48, metalness: .34})
  const mesh = (name: string, geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial, parent: THREE.Object3D, x=0,y=0,z=0) => {
    if (material.vertexColors) {
      const ps = geometry.getAttribute('position'), colors = new Float32Array(ps.count * 3)
      for(let i=0;i<ps.count;i++){const shade=.94+.045*Math.sin(ps.getY(i)*2+ps.getX(i)*22+ps.getZ(i)*18);colors.set([shade,shade,shade],i*3)}
      geometry.setAttribute('color',new THREE.BufferAttribute(colors,3))
    }
    const item = new THREE.Mesh(geometry,material);item.name=name;item.position.set(x,y,z);item.castShadow=item.receiveShadow=true;parent.add(item);return item
  }
  // Sheared closed prisms keep the foot cuts horizontal and exactly on the ground.
  const legs = [-1.65,1.65].flatMap((x,side)=>[-1.10,1.10].map((z,leg)=>{
    const g=new RoundedBoxGeometry(.26,3.46,.28,3,.024),p=g.getAttribute('position')
    for(let i=0;i<p.count;i++){const rawY=p.getY(i)+1.73,y=Math.abs(rawY)<1e-6?0:rawY,t=THREE.MathUtils.clamp(y/3.46,0,1);p.setY(i,y);p.setZ(i,p.getZ(i)+(1-t)*z)}
    g.computeVertexNormals();return mesh(`swing-leg-${side}-${leg}`,g,timber,frame,x)
  }))
  mesh('swing-top-beam',new RoundedBoxGeometry(3.8,.28,.32,3,.028),honey,frame,0,3.42)
  for(const [i,x]of[-1.65,1.65].entries())mesh(`swing-side-brace-${i}`,new RoundedBoxGeometry(.20,.15,1.58,3,.024),timber,frame,x,1.15)
  const rings: THREE.Mesh<THREE.TorusGeometry,THREE.MeshStandardMaterial>[]=[]
  for(const [i,sign]of[-1,1].entries()){
    const x=sign*1.23
    mesh(`swing-bearing-strap-${i}`,new RoundedBoxGeometry(.07,.2,.07,3,.014),iron,frame,x,3.25)
    const ring=mesh(`swing-bearing-ring-${i}`,new THREE.TorusGeometry(.10,.035,16,48),iron,frame,x,3.08) as THREE.Mesh<THREE.TorusGeometry,THREE.MeshStandardMaterial>
    ring.rotation.y=Math.PI/2;rings.push(ring)
    const pin=mesh(`swing-axle-${i}`,new THREE.CylinderGeometry(.06,.06,.32,32),iron,frame,sign*1.17,3.08);pin.rotation.z=Math.PI/2
  }
  const armPivots:THREE.Group[]=[],arms:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]=[]
  for(const [i,x]of[-1.1,1.1].entries()){
    const pivot=new THREE.Group();pivot.name=`swing-arm-pivot-${i}`;pivot.position.x=x;joint.add(pivot);armPivots.push(pivot)
    arms.push(mesh(`swing-rigid-arm-${i}`,turnedSolid([[.061,-1.265],[.075,-1.248],[.075,-1.095],[.066,-.87],[.062,-.18],[.065,.87],[.075,1.11],[.075,1.24],[.068,1.258],[.049,1.265]],28),armsMaterial,pivot,0,-1.165))
    mesh(`swing-platform-support-${i}`,new RoundedBoxGeometry(.18,.10,.85,3,.020),timber,platform,x,-2.52)
  }
  const planks=[-.30,-.10,.10,.30].map((z,i)=>mesh(i===3?'swing-front-plank':`swing-plank-${i}`,new RoundedBoxGeometry(2.50,.12,.18,3,.016),honey,platform,0,-2.43,z))
  const angles=[0,.23,-.23,0]
  const pose=(at:number,n:number)=>{
    const step=THREE.MathUtils.clamp(Math.floor(at),0,3),amount=THREE.MathUtils.clamp(n,0,1)
    // Assisted held poses: this is not a free pendulum, load or friction solver.
    joint.rotation.x=step===3?0:THREE.MathUtils.lerp(angles[step]!,angles[step+1]!,amount)
    subject.updateMatrixWorld(true)
  }
  pose(0,0)
  const target=planks[3]!
  subjectFinish.apply(subject, 'estonian-village-swing-surface', [
    [timber, subjectFinish.timber('y', 0x804125, 0xf2b871)],
    [armsMaterial, subjectFinish.timber('y', 0xa55326, 0xffc472)],
    [honey, subjectFinish.timber('x', 0xc07b39, 0xffdf95)],
    [iron, subjectFinish.steel],
  ])
  return {subject,frame,joint,platform,legs,arms,armPivots,planks,rings,pinRadius:.06,target,pose,
    targets:[target,target,target],roots:[platform,platform,platform],anchors:[[0,.07,0],[0,.07,0],[0,.07,0]] as [number,number,number][]}
}

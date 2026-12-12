import * as subjectFinish from '../part-finishes'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/** Standard seven-piece square dissection; coordinates are original geometry. */
export function createTangramModel() {
  const subject=new THREE.Group();subject.name='tangram-subject'
  const material=(color:number,roughness=.82)=>new THREE.MeshStandardMaterial({color,roughness,envMapIntensity:.44})
  const cotton=material(0xcce4e8,.96),stitch=material(0x94bec4,.96),maple=material(0xebd2a4,.80),edge=material(0xd2ad7c,.80)
  const add=(parent:THREE.Object3D,name:string,g:THREE.BufferGeometry,m:THREE.Material|THREE.Material[])=>{
    const mesh=new THREE.Mesh(g,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const box=(name:string,w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number)=>{
    const r=Math.min(.014,Math.min(w,h,d)*.24)
    const mesh=add(subject,name,new RoundedBoxGeometry(w,h,d,3,r),m);mesh.position.set(x,y,z);return mesh
  }
  box('tangram-cotton-mat',5.25,.025,4.25,cotton,0,-.0125,.52)
  for(let i=0;i<44;i++)for(const z of [-1.53,2.57]){const st=box(`tangram-stitch-${i}-${z}`,.065,.002,.012,stitch,-2.48+i*.115,.002,z);st.userData.toonSurface={outline:false}}
  box('tangram-board',2.54,.035,2.54,maple,0,.0175,0)
  for(const x of [-1.25,1.25])box(`tangram-border-x-${x}`,.035,.018,2.54,edge,x,.042,0)
  for(const z of [-1.25,1.25])box(`tangram-border-z-${z}`,2.54,.018,.035,edge,0,.042,z)
  const definitions:[string,number,number[][]][]=[
    ['large-0',0xeb8e74,[[0,0],[4,0],[2,2]]],
    ['large-1',0xf4d278,[[0,0],[2,2],[0,4]]],
    ['medium',0x7cc4b8,[[4,4],[2,4],[4,2]]],
    ['small-1',0x8cc4d8,[[2,2],[3,1],[3,3]]],
    ['square',0xbca4d4,[[2,2],[3,3],[2,4],[1,3]]],
    ['small-2',0xb8dae4,[[0,4],[1,3],[2,4]]],
    ['parallelogram',0xe4a2aa,[[4,0],[4,2],[3,3],[3,1]]],
  ]
  const pieces:THREE.Group[]=[],destinations:THREE.Vector3[]=[]
  const shells: THREE.Mesh[] = []
  for(const [name,color,points] of definitions){
    const center=new THREE.Vector2(points.reduce((s,p)=>s+p[0]!,0)/points.length,points.reduce((s,p)=>s+p[1]!,0)/points.length)
    const shape=new THREE.Shape();points.forEach((p,i)=>shape[i?'lineTo':'moveTo']((p[0]!-center.x)*.6*.985,-(p[1]!-center.y)*.6*.985));shape.closePath()
    // Keep the full outline at mid-height and the same area ratios on all seven faces.
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:false,steps:3})
    geometry.rotateX(-Math.PI/2)
    const p=geometry.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)
      if(y<.001 || y>.079) p.setXYZ(i,p.getX(i)*.987,y,p.getZ(i)*.987)
      else p.setY(i,y<.04?.006:.074)
    }
    geometry.computeVertexNormals()
    const piece=new THREE.Group();piece.name='tangram-'+name;subject.add(piece);pieces.push(piece)
    shells.push(add(piece,piece.name+'-shell',geometry,[material(color,.74),maple]))
    destinations.push(new THREE.Vector3((center.x-2)*.6,.045,(center.y-2)*.6))
  }
  const moving=[3,4,6],starts=[new THREE.Vector3(2,.045,-.40),new THREE.Vector3(0,.045,2.0),new THREE.Vector3(-2,.045,-.35)],rotations=[0,Math.PI/4,-Math.PI]
  const pose=(at:number,n:number)=>{
    n=THREE.MathUtils.clamp(n,0,1)
    pieces.forEach((p,i)=>{p.position.copy(destinations[i]!);p.rotation.set(0,0,0)})
    moving.forEach((index,step)=>{
      const t=step<at?1:step===at?n:0,p=pieces[index]!,travel=THREE.MathUtils.clamp((t-.15)/.70,0,1)
      p.position.lerpVectors(starts[step]!,destinations[index]!,travel)
      // Complete lateral travel and rotation at full clearance before lowering.
      p.position.y+=.30*Math.min(1,t/.15,(1-t)/.15)
      p.rotation.y=rotations[step]!*(1-travel)
    })
    subject.updateMatrixWorld(true)
  }
  pose(0,0)
  const roots=moving.map(i=>pieces[i]!),targets=roots.map(p=>p.children[0]!)
  subjectFinish.apply(subject, 'chinese-tangram-surface', [
    [shells, `
      float grain=wash(vec2(P.x*6.,P.z*49.+sin(4.*P.x)));
      col=mix(vec3(L),col,1.36)*(.83+.18*grain+.15*P.x-.14*P.z);
      col+=.064*smoothstep(.09,.50,P.x-P.z);
      col*=.79+.21*smoothstep(.01,.08,P.y);
    `],
    [edge, subjectFinish.timber('x', 0x9d5927, 0xffc780)],
    [cotton, subjectFinish.fibres + `col*=vec3(.87,.96,1.)*(.95+.06*wash(P.xz*2.));`],
  ])
  return {subject,pieces,pose,targets,roots,anchors:roots.map(()=>[0,.09,0] as [number,number,number])}
}

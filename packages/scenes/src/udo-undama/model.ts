import * as subjectFinish from '../part-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { createUndamaStampTexture } from './stamp'

/** Original coastal close view; one visitor throw with authored assistance. */
export function createUndamaModel(){
 const root=new THREE.Group();root.name='undama-subject'
 const radius=.13,cx=.65,cz=-.45,floor=.25,n=64
 const material=new THREE.MeshStandardMaterial({color:'#a99b81',roughness:.97})
 const ledgeMaterial=new THREE.MeshStandardMaterial({color:'#c4b49a',roughness:.96})
 applyCraftSurface(material, { kind: 'stone', strength: .4 })
 applyCraftSurface(ledgeMaterial, { kind: 'stone', strength: .4 })

 const make=(name:string,g:THREE.BufferGeometry,mat:THREE.Material)=>{const o=new THREE.Mesh(g,mat);o.name=name;o.castShadow=o.receiveShadow=true;root.add(o);return o}
 const closed=(loops:THREE.Vector3[][],bottom:THREE.Vector3,top:THREE.Vector3)=>{
  const p:number[]=[],idx:number[]=[]
  // Separate surface strips retain proper cap/rim normals without changing shared positions.
  for(let k=0;k<loops.length-1;k++){const base=p.length/3;for(const loop of[loops[k]!,loops[k+1]!])for(const v of loop)p.push(v.x,v.y,v.z);for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(base+i,base+n+i,base+n+j,base+i,base+n+j,base+j)}}
  for(const[loop,center,up]of[[loops[0]!,bottom,false],[loops.at(-1)!,top,true]] as const){const b=p.length/3;p.push(center.x,center.y,center.z);for(const v of loop)p.push(v.x,v.y,v.z);for(let i=0;i<n;i++){const a=b+1+i,c=b+1+(i+1)%n;idx.push(b,up?c:a,up?a:c)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g
 }
 const loop=(kind:number)=>Array.from({length:n},(_,i)=>{const t=i*2*Math.PI/n,c=Math.cos(t),s=Math.sin(t),wave=1+.057*Math.sin(3*t+kind*.34)+.038*Math.cos(5*t-.2*kind)+.017*Math.sin(7*t);let x:number,z:number,y:number
  if(kind<3){const a=[.94,1.12,.96][kind]!,b=[.65,.78,.66][kind]!;x=cx+a*c*wave;z=cz+b*s*wave;y=[-.30,.28,.565][kind]!+(kind===2?.046*Math.sin(2*t)+.014*Math.cos(3*t):kind===1?.073*Math.cos(3*t):0)}
  else{const half=kind===3?.28:.25,m=Math.max(Math.abs(c),Math.abs(s));x=cx+half*c/m;z=cz+half*s/m;y=kind===3?.65:floor}
  return new THREE.Vector3(x,y,z)
 })
 const belly=loop(1),shoulder=loop(2)
 const transition=belly.map((p,i)=>{
  const a=i*2*Math.PI/n
  return p.clone().lerp(shoulder[i]!,.61).add(new THREE.Vector3(.035*Math.cos(a),.025,.028*Math.sin(a)))
 })
 const rock=make('undama-rock',closed([loop(0),belly,transition,shoulder,loop(3),loop(4)],new THREE.Vector3(cx,-.30,cz),new THREE.Vector3(cx,floor,cz)),material)
 // Multi-bevel coastal rock shelf anchored below seabed (-0.30) with a flat weathered pickup crown at y = 0.50.
 const ledgeTiers:readonly [number,number,number,number,number][]=[
  [-.30,.78,.61,.040,0],
  [-.02,.74,.58,.038,.010],
  [.22,.70,.54,.036,.014],
  [.39,.65,.50,.032,.012],
  [.468,.605,.465,.024,.007],
  [.50,.52,.40,.014,0],
 ]
 const ledgeLoops=ledgeTiers.map(([y,rx,rz,wAmp,yAmp],k)=>Array.from({length:n},(_,i)=>{
  const t=i*2*Math.PI/n,r=1+wAmp*Math.sin(5*t+k*.35)+wAmp*.42*Math.cos(3*t-k*.25)
  const dy=yAmp?yAmp*Math.sin(2*t+k*.7):0
  return new THREE.Vector3(-1.08+rx*Math.cos(t)*r,y+dy,1.02+rz*Math.sin(t)*r)
 }))
 const ledge=make('undama-ledge',closed(ledgeLoops,new THREE.Vector3(-1.08,-.30,1.02),new THREE.Vector3(-1.08,.5,1.02)),ledgeMaterial)
 const stamp=createUndamaStampTexture()
 const ball=make('undama-ball',new THREE.SphereGeometry(radius,32,20),applyCraftSurface(new THREE.MeshStandardMaterial({color:'#ffffff',map:stamp,roughness:.94}), { kind: 'ceramic', strength: .45 }))
 ball.geometry.computeBoundingBox();const endY=floor-ball.geometry.boundingBox!.min.y
 const initial=new THREE.Vector3(-1.05,.5-ball.geometry.boundingBox!.min.y,1),raised=new THREE.Vector3(-1.05,1.08,1),aimed=new THREE.Vector3(-.75,1.08,1),release=new THREE.Vector3(-.83,1.14,1.14),landed=new THREE.Vector3(cx,endY,cz)
 const mix=(a:number,b:number,t:number)=>t<=0?a:t>=1?b:a+(b-a)*t
 const at=(a:THREE.Vector3,b:THREE.Vector3,t:number)=>ball.position.set(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t))
 function pose(step:number,amount:number){const t=THREE.MathUtils.clamp(Number.isFinite(amount)?amount:0,0,1)
  if(step===0)at(initial,raised,t)
  else if(step===1)at(raised,aimed,t)
  else if(step===2){if(t<=.3)at(aimed,release,t/.3);else{const q=(t-.3)/.7,v=Math.min(1,q/.72),f=v*v*(3-2*v);ball.position.set(mix(release.x,cx,f),mix(release.y,endY,q)+.85*4*q*(1-q),mix(release.z,cz,f))}}
  else ball.position.copy(landed)
  root.updateMatrixWorld(true)
 }
 pose(0,0)
 subjectFinish.apply(root, 'udo-undama-surface', [
   [material, subjectFinish.mineral(0x546c75, 0xffdda1) + `
     vec2 delta=abs(P.xz-vec2(.65,-.45));
     float edge=max(delta.x,delta.y);
     col*=mix(.74,1.,smoothstep(.25,.34,edge));
     col+=.12*ribbon(edge-.30,.014);
     col*=mix(vec3(.65,.83,.90),vec3(1.),smoothstep(.02,.38,P.y));
   `],
   [ledgeMaterial, subjectFinish.mineral(0x887666, 0xffebbd)],
   [ball, `col*=vec3(1.1,.86,.70)*(.82+.28*keyLight); col+=.14*pow(gloss,7.);`],
 ])
 return{root,subject:root,rock,ledge,ball,stamp,radius,floor,landed,pose,targets:[ball,ball,ball],roots:[ball,ball,ball],anchors:[[0,0,0],[0,0,0],[0,0,0]] as [number,number,number][]}
}

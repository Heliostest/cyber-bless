import { roundedProfile } from '../rounded-profile'
import { finishParts, tone, woodGrain } from '../named-mesh-finishes'
import { applyCraftSurface, type CraftSurfaceOptions } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Strip primitive pole/seam degeneracies; preserve smooth normals and outward winding.
function solid(source:THREE.BufferGeometry,smooth=true){
 if(smooth&&!source.getAttribute('normal'))source.computeVertexNormals()
 const input=source.index?source.toNonIndexed():source,p=input.getAttribute('position'),sn=smooth?input.getAttribute('normal'):undefined,data:number[]=[],normals:number[]=[]
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),na=new THREE.Vector3(),nb=new THREE.Vector3(),nc=new THREE.Vector3();let volume=0
 for(let i=0;i<p.count;i+=3){
  a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2)
  if(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()<1e-20)continue
  data.push(...a.toArray(),...b.toArray(),...c.toArray());volume+=a.dot(b.clone().cross(c))/6
  if(sn){na.fromBufferAttribute(sn,i).normalize();nb.fromBufferAttribute(sn,i+1).normalize();nc.fromBufferAttribute(sn,i+2).normalize();normals.push(...na.toArray(),...nb.toArray(),...nc.toArray())}
 }
 if(volume<0){
  for(let i=0;i<data.length;i+=9)for(let j=0;j<3;j++){const v=data[i+3+j]!;data[i+3+j]=data[i+6+j]!;data[i+6+j]=v}
  if(sn)for(let i=0;i<normals.length;i+=9){for(let j=0;j<3;j++){const v=normals[i+3+j]!;normals[i+3+j]=normals[i+6+j]!;normals[i+6+j]=v}for(let j=0;j<9;j++)normals[i+j]=-normals[i+j]!}
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data,3))
 if(sn)geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));else geometry.computeVertexNormals()
 if(input!==source)input.dispose();source.dispose();return geometry
}
function paintEarthenMound(geometry:THREE.BufferGeometry,baseHex:string){
 const pos=geometry.getAttribute('position'),base=new THREE.Color(baseHex),colors=new Float32Array(pos.count*3),c=new THREE.Color()
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=Math.hypot(x,z),ang=Math.atan2(z,x)
  // Subtle deterministic rammed-earth tonal bands and organic soil variation (no stone/ceramic claim).
  const shade=(y<.06&&r<.10?-.08:0)+.024*Math.sin(y*62+ang*2)+.016*Math.cos(ang*5+r*14)-.028*THREE.MathUtils.clamp((r-.24)/.14,0,1)
  c.copy(base).offsetHSL(0,shade*.15,shade)
  colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
 return geometry
}
export function createKoreanSotdaeModel(){
 const root=new THREE.Group();root.name='sotdae-subject'
 const actor=new THREE.Group();actor.name='sotdae-pole';root.add(actor)
 const materials=new Map<string,THREE.MeshStandardMaterial>()
 const material=(color:string,surface?:CraftSurfaceOptions)=>{
  const key=`${color}:${surface?.kind??''}:${surface?.axis??''}`
  if(!materials.has(key)){const m=new THREE.MeshStandardMaterial({color,roughness:.84});if(surface)applyCraftSurface(m,surface);materials.set(key,m)}
  return materials.get(key)!
 }
 const surfaceFor=(name:string):CraftSurfaceOptions|undefined=>{
  if(/^sotdae-(shaft$|collar-|support-)/.test(name)||/^sotdae-bird-(tail$|neck$)/.test(name))return{kind:'wood',strength:.28,axis:'y'}
  if(/^sotdae-bird-(body$|head$|bill$|wing-)/.test(name))return{kind:'wood',strength:.28,axis:'z'}
 }
 const mesh=(parent:THREE.Object3D,name:string,g:THREE.BufferGeometry,color:string,position:[number,number,number])=>{const m=new THREE.Mesh(solid(g,true),material(color,surfaceFor(name)));m.name=name;m.position.set(...position);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
 // Compact chamfered rammed-earth mound socket grounded cleanly on the courtyard instead of a giant flat earth disc.
 const moundProfile: [number, number][] = [[0,0],[.35,0],[.36,.024],[.33,.064],[.27,.102],[.20,.12],[.11,.12],[.09,.108],[.09,.02],[0,.02]]
 const moundGeo=paintEarthenMound(solid(new THREE.LatheGeometry(moundProfile.map(([x,y])=>new THREE.Vector2(x,y)),48),true),'#d4be94')
 const moundMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.92,vertexColors:true})
 const ground=new THREE.Mesh(moundGeo,moundMat);ground.name='sotdae-earthen-socket';ground.castShadow=ground.receiveShadow=true;root.add(ground)
 const shaft=mesh(actor,'sotdae-shaft',new THREE.CylinderGeometry(.055,.055,1.56,32),'#bc8866',[0,.78,0])
 const collars=[.35,1.05].map((y,i)=>mesh(actor,`sotdae-collar-${i}`,new THREE.CylinderGeometry(.075,.075,.10,32),'#cea074',[0,y,0]))
 const duck=new THREE.Group();duck.name='sotdae-duck';actor.add(duck)
 // Longitudinal carved sections narrow toward the tail. Flatten the wing and bill
 // across the section, keeping the rising back and breast as long curves.
 const carving=(name:string,section:number[][],p:[number,number,number],color='#e2bd8c')=>
  mesh(duck,name,new THREE.LatheGeometry(roundedProfile(section,.38),24),color,p)
 const body=carving('sotdae-bird-body',[[0,-.43],[.077,-.30],[.146,-.15],[.185,.05],[.18,.17],[.133,.266],[.062,.31],[0,.315]],[0,1.68,0])
 body.rotation.x=Math.PI/2;body.scale.z=1.07
 const tail=carving('sotdae-bird-tail',[[0,-.20],[.083,-.196],[.11,-.10],[.106,.07],[0,.14]],[0,1.727,-.347])
 tail.rotation.x=Math.PI/2-.34;tail.scale.z=.52
 const neck=carving('sotdae-bird-neck',[[0,0],[.146,.02],[.139,.11],[.094,.195],[.09,.28],[.101,.32],[0,.35]],[0,1.688,.151])
 neck.rotation.x=.33
 const head=mesh(duck,'sotdae-bird-head',new THREE.SphereGeometry(1,28,20),'#e2bd8c',[0,2.01,.28]);head.scale.set(.125,.127,.146)
 const bill=carving('sotdae-bird-bill',[[0,-.125],[.068,-.111],[.082,-.062],[.069,.031],[.071,.091],[.045,.12],[0,.125]],[0,1.99,.472],'#f0d498')
 bill.rotation.x=Math.PI/2+.06;bill.scale.z=.415
 for(const side of[-1,1]){
  const wing=carving('sotdae-bird-wing-'+side,[[0,-.27],[.06,-.15],[.103,-.025],[.12,.095],[.085,.185],[0,.218]],[side*.136,1.692,-.024],'#cc9e72')
  wing.rotation.set(Math.PI/2-.18,0,-side*.26);wing.scale.x=.52
  const eye=mesh(duck,'sotdae-bird-eye-'+side,new THREE.SphereGeometry(.018,18,14),'#4a3f42',[side*.109,2.055,.33]);eye.userData.toonSurface={outline:false}
 }
 const pose=(step:number,t:number)=>{const n=THREE.MathUtils.clamp(t,0,1);if(step===0){actor.position.set(-.92,.40+.42*n,.48);actor.rotation.set(0,0,-Math.PI/2)}else if(step===1){actor.position.set(-.92*(1-n),.82,.48*(1-n));actor.rotation.set(0,0,-Math.PI/2*(1-n))}else{actor.position.set(0,step===2?.82-.80*n:.02,0);actor.rotation.set(0,0,0)}root.updateMatrixWorld(true)}
 pose(0,0)
 // Use actual transformed collar vertices for the chamfered wooden support contact planes, grounded on courtyard.
 const supports=collars.map((collar,i)=>{const p=collar.geometry.getAttribute('position'),v=new THREE.Vector3();let top=Infinity;for(let j=0;j<p.count;j++)top=Math.min(top,v.fromBufferAttribute(p,j).applyMatrix4(collar.matrixWorld).y);return mesh(root,`sotdae-support-${i}`,new RoundedBoxGeometry(.18,top,.24,3,.018),'#989282',[-.92+[.35,1.05][i]!, top/2,.48])})
 root.updateMatrixWorld(true)
 finishParts(root, 'korean-sotdae', [
   [/^sotdae-bird-(body|head)$/, tone(0x8b3e1b, 0xf1a039, 0xffe08a, '.73*keyLight+.12+.28*P.y', .85) + woodGrain('P.zy', .44)],
   [/^sotdae-bird-(tail|neck)/, tone(0x884026, 0xe48f39, 0xffda77) + woodGrain('P.yx')],
   [/^sotdae-bird-wing/, tone(0x66281d, 0xb1431d, 0xf98929, '.88*keyLight+.15*P.y', .88) + woodGrain('P.zy', .48)],
   [/^sotdae-bird-bill/, tone(0x994329, 0xf49329, 0xffdf72) + woodGrain('P.zx')],
   [/^sotdae-shaft/, tone(0x6d2c21, 0xbb5527, 0xfdab53, '.82*keyLight+.14*P.y+.06') + woodGrain('P.yx', 1.45)],
   [/^sotdae-collar/, tone(0xb05121, 0xf7aa41, 0xffdc86) + woodGrain('P.xy')],
   [/^sotdae-support/, tone(0x593329, 0x905130, 0xb87448) + woodGrain('P.yx')],
   [/^sotdae-earthen-socket$/, 'col *= vec3(.93,.8,.72)*(.67+.33*smoothstep(.085,.17,length(P.xz)));'],
 ])
 return{root,actor,shaft,collars,supports,ground,pose,targets:[actor,actor,actor],roots:[actor,actor,actor],anchors:[[0,.80,.02],[0,.80,.02],[0,.80,.02]] as [number,number,number][],dispose(){}}
}

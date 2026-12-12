import { finishParts, tone, reflectMetal, woodGrain, polish, mineral } from '../named-mesh-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'

const R=.38,inner=.32,flat=.92,parts=6,detail=24,slices=8
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
function skin(){const w=128,h=64,data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,n=((x*17+y*31)%23)-11,m=Math.sin(x*.19)*Math.sin(y*.27);data[i]=218+n;data[i+1]=86+n+m*8;data[i+2]=94+n*.5;data[i+3]=255}const map=new THREE.DataTexture(data,w,h);map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;return map}
function surface(i:number){const positions:number[]=[],uvs:number[]=[],groups:{start:number;count:number;materialIndex:number}[]=[]
 const p=(r:number,k:number,j:number)=>{const phi=Math.PI*k/detail,a=(i+j/slices)*2*Math.PI/parts,f=1-.083*Math.cos(phi)+.023*Math.cos(6*a)*Math.sin(phi)**2;return V(r*Math.sin(phi)*Math.cos(a)*f,r*Math.cos(phi)*flat,r*Math.sin(phi)*Math.sin(a)*f)}
 const tri=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,normal:THREE.Vector3)=>{const cross=b.clone().sub(a).cross(c.clone().sub(a));if(cross.lengthSq()<1e-20)return;if(cross.dot(normal)<0)[b,c]=[c,b];for(const q of[a,b,c]){positions.push(...q.toArray());uvs.push(Math.atan2(q.z,q.x)/(2*Math.PI)+.5,q.y/(2*R*flat)+.5)}}
 for(const[r,inward]of[[R,false],[inner,true]] as const){const begin=positions.length/3;for(let k=0;k<detail;k++)for(let j=0;j<slices;j++){const a=p(r,k,j),b=p(r,k+1,j),c=p(r,k+1,j+1),d=p(r,k,j+1),n=a.clone().add(b).add(c).add(d);n.y/=flat*flat;if(inward)n.negate();tri(a,b,c,n);tri(a,c,d,n)}groups.push({start:begin,count:positions.length/3-begin,materialIndex:inward?1:0})}
 const begin=positions.length/3;for(const j of[0,slices]){const a=(i+j/slices)*2*Math.PI/parts,n=V(-Math.sin(a),0,Math.cos(a)).multiplyScalar(j===0?-1:1);for(let k=0;k<detail;k++){const a=p(R,k,j),b=p(inner,k,j),c=p(inner,k+1,j),d=p(R,k+1,j);tri(a,b,c,n);tri(a,c,d,n)}}groups.push({start:begin,count:positions.length/3-begin,materialIndex:1})
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));for(const q of groups)g.addGroup(q.start,q.count,q.materialIndex);g.computeVertexNormals();g.computeBoundingBox();return g
}
function calyx(){const p:number[]=[],rim=Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,r=i%2?.047:.094+.009*Math.sin(a*2);return V(r*Math.cos(a),i%2?.045:.122+.013*Math.cos(a*2),r*Math.sin(a))}),bottom=rim.map(q=>V(q.x*.72,0,q.z*.72));const tri=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,n:THREE.Vector3)=>{if(b.clone().sub(a).cross(c.clone().sub(a)).dot(n)<0)[b,c]=[c,b];for(const q of[a,b,c])p.push(q.x,q.y+R*flat,q.z)};for(let i=0;i<10;i++){const j=(i+1)%10;tri(V(0,.018,0),rim[i]!,rim[j]!,V(0,1,0));tri(V(0,0,0),bottom[i]!,bottom[j]!,V(0,-1,0));const n=rim[i]!.clone().add(rim[j]!);n.y=0;tri(bottom[i]!,rim[i]!,rim[j]!,n);tri(bottom[i]!,rim[j]!,bottom[j]!,n)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();return g}

/** An original six-piece rind around real opaque arils; deterministic authored fracture. */
export function createPomegranateModel(){
 const root=new THREE.Group();root.name='pomegranate-subject';const fruit=new THREE.Group();fruit.name='pomegranate-fruit';root.add(fruit)
 const texture=skin(),red=new THREE.MeshStandardMaterial({map:texture,roughness:.70}),cream=new THREE.MeshStandardMaterial({color:0xf7e3b8,roughness:.91}),stone=new THREE.MeshStandardMaterial({color:0xdfd3b8,roughness:.97}),wood=new THREE.MeshStandardMaterial({color:0x5aa3aa,roughness:.83}),frameY=new THREE.MeshStandardMaterial({color:0xf6eed6,roughness:.92}),frameX=new THREE.MeshStandardMaterial({color:0xf6eed6,roughness:.92}),bronze=new THREE.MeshStandardMaterial({color:0xc2a66b,metalness:.32,roughness:.48}),ruby=createRitualMaterial({color:0xd14268,roughness:.36}, { kind: 'fruit', strength: .16, thickness: .045, fiber: false })
 applyCraftSurface(wood,{kind:'wood',strength:.4,axis:'y'})
 applyCraftSurface(frameY,{kind:'wood',strength:.22,axis:'y'})
 applyCraftSurface(frameX,{kind:'wood',strength:.22,axis:'x'})
 applyCraftSurface(bronze,{kind:'metal',strength:.45})
 applyCraftSurface(stone,{kind:'stone',strength:.45})
 const make=(name:string,g:THREE.BufferGeometry,material:THREE.Material|THREE.Material[],parent:THREE.Object3D=root)=>{const m=new THREE.Mesh(g,material);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);return m}
 // Compact chamfered stone threshold step grounded on the courtyard (replaces the 3.6×3.5 m giant slab).
 const floor=.14,step=make('pomegranate-threshold',new RoundedBoxGeometry(2.66,floor,2.45,3,.024),stone);step.position.set(0,floor/2,-.14)
 // Door panel meets the lintel underside cleanly (closing the former 12 cm gap above the door).
 const door=make('pomegranate-door',new RoundedBoxGeometry(2.04,1.94,.14,3,.018),wood);door.position.set(0,floor+.97,-1.15)
 const posts=[-1.14,1.14].map((x,i)=>{const m=make('pomegranate-post-'+i,new RoundedBoxGeometry(.24,1.96,.30,3,.020),frameY);m.position.set(x,floor+.98,-1.15);return m})
 const header=make('pomegranate-header',new RoundedBoxGeometry(2.58,.18,.32,3,.020),frameX);header.position.set(0,floor+2.01,-1.15)
 const knob=make('pomegranate-knob',new THREE.SphereGeometry(.055,22,16),bronze);knob.position.set(.65,floor+.92,-1.045)
 const peels=Array.from({length:parts},(_,i)=>make('pomegranate-peel-'+i,surface(i),[red,cream],fruit)),crown=make('pomegranate-crown',calyx(),red,fruit)
 const seeds=Array.from({length:18},(_,i)=>make('pomegranate-aril-'+i,new THREE.SphereGeometry(.055,16,12).scale(.68,1,.85),ruby,fruit))
 const impactZ=.32
 const seedHome=seeds.map((_,i)=>{const a=i%9*2*Math.PI/9+(i<9?0:.32);return V(.18*Math.cos(a),i<9?-.085:.085,.18*Math.sin(a))})
 const seedEnd=seeds.map((o,i)=>{const a=i%9*2*Math.PI/9+(i<9?.15:.47),r=i<9?.24:.46;o.geometry.computeBoundingBox();return V(r*Math.cos(a),floor-o.geometry.boundingBox!.min.y,r*Math.sin(a)+impactZ)})
 const initial=V(-.7,floor+R*flat,impactZ),raised=V(-.7,1.14,impactZ),aligned=V(0,1.14,impactZ),impact=V(0,floor+R*flat,impactZ),identity=new THREE.Quaternion(),axis=new THREE.Vector3(),q=new THREE.Quaternion(),vertex=new THREE.Vector3()
 const minY=(o:THREE.Mesh,rotation:THREE.Quaternion)=>{let y=Infinity;const p=o.geometry.attributes.position!;for(let k=0;k<p.count;k++)y=Math.min(y,vertex.fromBufferAttribute(p,k).applyQuaternion(rotation).y);return y}
 const peelRadius=[.74,.58,.72,.78,.74,.74],mix=(a:THREE.Vector3,b:THREE.Vector3,t:number)=>fruit.position.copy(a).lerp(b,t)
 function pose(checkpoint:number,amount:number){const t=THREE.MathUtils.clamp(Number.isFinite(amount)?amount:0,0,1);for(const o of peels){o.position.set(0,0,0);o.quaternion.copy(identity)}crown.position.set(0,0,0);crown.quaternion.copy(identity);seeds.forEach((o,i)=>{o.position.copy(seedHome[i]!);o.quaternion.copy(identity)})
  let crack=0;if(checkpoint===0)mix(initial,raised,t);else if(checkpoint===1)mix(raised,aligned,t);else{const n=checkpoint>=3?1:t;if(n<=.2){fruit.position.copy(aligned);fruit.position.y+=.12*n/.2}else if(n<=.55){const u=(n-.2)/.35;fruit.position.copy(aligned);fruit.position.y=aligned.y+.12-(aligned.y+.12-impact.y)*u*u}else{fruit.position.copy(impact);crack=(n-.55)/.45}}
  if(crack>0){for(let i=0;i<parts;i++){const a=(i+.5)*2*Math.PI/parts,o=peels[i]!,r=peelRadius[i]!*crack;axis.set(-Math.sin(a),0,Math.cos(a));q.setFromAxisAngle(axis,-Math.PI/2*crack);o.quaternion.copy(q);o.position.set(r*Math.cos(a),floor-minY(o,q)-impact.y+.14*4*crack*(1-crack),r*Math.sin(a))}
   // The calyx tears upward clear of the opening rind, then lands on the compact stone doorstep.
   crown.position.set(-.96*crack,(floor-minY(crown,identity)-impact.y)*crack+1.15*Math.sin(Math.PI*crack),.54*crack)
   const u=THREE.MathUtils.clamp((crack-.35)/.65,0,1);seeds.forEach((o,i)=>{const target=seedEnd[i]!.clone().sub(impact);o.position.copy(seedHome[i]!).lerp(target,u);o.position.y+=.24*4*u*(1-u)})
  }root.updateMatrixWorld(true)
 }
 pose(0,0);let disposed=false;const dispose=()=>{if(!disposed){disposed=true;texture.dispose()}}
 finishParts(root, 'greek-new-year-pomegranate', [
   [/^pomegranate-(peel-|crown)/, `
     #ifdef USE_MAP
       ${tone(0x850e31, 0xe42139, 0xff9461, '.56*keyLight+.74*P.y+.19', .59)}
       col *= .75+.25*smoothstep(-.35,-.16,P.y);
       ${polish(.83)}
     #endif
   `],
   [/^pomegranate-aril-/, tone(0x850c30, 0xe41a45, 0xff6c69) + polish(.95)],
   [/^pomegranate-door$/, tone(0x12536b, 0x128e9f, 0x6be1ca, '.59*keyLight+.34*P.y+.23') + woodGrain('P.yx', .67)],
   [/^pomegranate-knob$/, reflectMetal(0xa9531b, 0xeea228, 0xffe678)],
   [/^pomegranate-threshold$/, 'col *= vec3(.96,.89,.84);' + mineral('P.xz', .66)],
 ])
 return{root,subject:root,fruit,peels,seeds,crown,step,door,posts,header,knob,texture,floor,initial,raised,aligned,impact,pose,dispose,targets:[fruit,fruit,fruit],roots:[fruit,fruit,fruit],anchors:[[0,.02,.35],[0,.02,.35],[0,.02,.35]] as [number,number,number][]}
}

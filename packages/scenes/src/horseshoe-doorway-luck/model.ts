import { finishParts, tone, reflectMetal, woodGrain } from '../named-mesh-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addObjectCradle } from '../cozy-furniture'
/** Original compact digital mounting; counts and dimensions are product choices. */
export function createHorseshoeDoorwayLuckModel(){
 const root=new THREE.Group();root.name='horseshoe-doorway-luck-root'
 const subject=new THREE.Group();subject.name='horseshoe-doorway-luck-subject';root.add(subject)
 const iron=new THREE.MeshStandardMaterial({color:0x73848c,metalness:.42,roughness:.46}),woodX=new THREE.MeshStandardMaterial({color:0xc6966b,roughness:.78}),woodY=new THREE.MeshStandardMaterial({color:0xc6966b,roughness:.78}),stone=new THREE.MeshStandardMaterial({color:0xd4cfc0,roughness:.88})
 applyCraftSurface(iron,{kind:'metal',strength:.28})
 applyCraftSurface(woodX,{kind:'wood',strength:.28,axis:'x'})
 applyCraftSurface(woodY,{kind:'wood',strength:.28,axis:'y'})
 applyCraftSurface(stone,{kind:'stone',strength:.32})
 function mesh(name:string,g:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number){const m=new THREE.Mesh(g,mat);m.name=name;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;subject.add(m);return m}
 const block=(name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat=woodX,bevel=.018)=>mesh(name,new RoundedBoxGeometry(w,h,d,3,Math.min(bevel,w/3,h/3,d/3)),mat,x,y,z)
 // Compact chamfered stone threshold curb under the doorway (replaces the 4.6×2.0 m giant stone slab).
 block('horseshoe-stone-base',2.36,.12,.48,.85,-.06,-.30,stone,.018)
 // Slotted chamfered wooden cradle grounded on the courtyard holds the 3 horseshoes in a clean perimeter slot.
 const prepCradle=addObjectCradle(subject,{
  name:'horseshoe-prep',
  topName:'horseshoe-preparation-base',
  width:2.06,
  depth:.24,
  center:[-1.02,.58],
  groundY:-.12,
  surfaceY:.10,
  style:'tray',
  lipHeight:.030,
  lipThickness:.055,
  footed:true,
  kind:'wood',
  color:0xc8986c,
  accentColor:0xa47852,
  bevel:.016,
 })
 const seenPrepNames=new Map<string,number>()
 prepCradle.root.traverse(child=>{
  if(child===prepCradle.root||!child.name)return
  const count=seenPrepNames.get(child.name)??0
  seenPrepNames.set(child.name,count+1)
  if(count>0)child.name=`${child.name}-${count}`
 })
 block('horseshoe-post-left',.14,1.05,.25,-.15,.525,-.30,woodY,.018)
 block('horseshoe-post-right',.14,1.05,.25,1.85,.525,-.30,woodY,.018)
 block('horseshoe-crossbeam',2.25,.70,.25,.85,1.40,-.30,woodX,.022)
 const shape=new THREE.Shape();shape.moveTo(-.259,.596);shape.quadraticCurveTo(-.286,.596,-.286,.569);shape.bezierCurveTo(-.286,.468,-.302,.392,-.286,.28);shape.bezierCurveTo(-.261,.103,-.171,.004,-.051,.004);shape.lineTo(.051,.004);shape.bezierCurveTo(.171,.004,.261,.103,.286,.28);shape.bezierCurveTo(.302,.392,.286,.468,.286,.569);shape.quadraticCurveTo(.286,.596,.259,.596);shape.lineTo(.201,.596);shape.quadraticCurveTo(.174,.596,.174,.569);shape.lineTo(.174,.29);shape.bezierCurveTo(.174,.198,.102,.136,0,.136);shape.bezierCurveTo(-.102,.136,-.174,.198,-.174,.29);shape.lineTo(-.174,.569);shape.quadraticCurveTo(-.174,.596,-.201,.596);shape.closePath()
 for(const x of[-.23,.23])for(const [y,r]of [[.53,.034],[.36,.026]]){const hole=new THREE.Path();hole.absarc(x,y!,r!,0,Math.PI*2,true);shape.holes.push(hole)}
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:.050,bevelEnabled:true,bevelThickness:.005,bevelSize:.004,bevelSegments:3,steps:1,curveSegments:28}).translate(0,0,.005)
 const initial=[new THREE.Vector3(-1.65,.10,.55),new THREE.Vector3(-1.02,.10,.55),new THREE.Vector3(-.39,.10,.55)]
 const goal=[new THREE.Vector3(.18,1.10,-.11),new THREE.Vector3(.85,1.10,-.11),new THREE.Vector3(1.52,1.10,-.11)]
 const shoes=initial.map((p,i)=>mesh('horseshoe-'+i,geometry,iron,p.x,p.y,p.z))
 const pegGeometry=new THREE.CylinderGeometry(.015,.015,.19,24);pegGeometry.rotateX(Math.PI/2)
 const pegs=goal.flatMap((p,i)=>[-.23,.23].map((dx,k)=>mesh('horseshoe-peg-'+i+'-'+k,pegGeometry,iron,p.x+dx,1.645,-.08)))
 const anchors:[number,number,number][]=shoes.map(()=>[0,.07,.06])
 function pose(step:number,n:number){
  const s=Number.isFinite(step)?THREE.MathUtils.clamp(Math.floor(step),0,3):0,t=Number.isFinite(n)?THREE.MathUtils.clamp(n,0,1):0
  shoes.forEach((o,i)=>{if(i<s){o.position.copy(goal[i]!);return}o.position.copy(initial[i]!);if(i!==s||t===0)return;if(t===1){o.position.copy(goal[i]!);return}
   const a=initial[i]!,b=goal[i]!,knots=[0,.20,.50,.65,.90,1],points=[a,new THREE.Vector3(a.x,1.50,.55),new THREE.Vector3(b.x,1.50,.55),new THREE.Vector3(b.x,1.115,.55),new THREE.Vector3(b.x,1.115,-.11),b]
   const k=knots.findIndex((v,j)=>j<5&&t>=v&&t<knots[j+1]!)
   o.position.lerpVectors(points[k]!,points[k+1]!, (t-knots[k]!)/(knots[k+1]!-knots[k]!))
  });root.updateMatrixWorld(true)
 }
 pose(0,0);
 finishParts(root, 'horseshoe-doorway-luck', [
   [/^horseshoe-(peg|[0-9])/, reflectMetal(0x273443, 0x7793a3, 0xdce4dc) + `
     float sheen = .34+.22*P.y+.22*sin(P.x*9.+P.y*7.);
     col = mix(col,vec3(.65,.79,.86),sheen*.66);
     float strip = P.y+.52*P.x+.08*R.x;
     col += vec3(.23,.24,.21)*ribbon(strip-.39,.039);
     col += vec3(.12,.13,.14)*ribbon(strip-.32,.011);
     col *= .68+.32*smoothstep(.0,.14,P.y);
   `],
   [/^horseshoe-crossbeam/, tone(0x8c3e22, 0xc77132, 0xfcb763, 'keyLight+1.15*P.y') + woodGrain('P.xy', .72)],
   [/^horseshoe-post/, 'col *= vec3(.93,.82,.75);' + woodGrain('P.yx')],
   [/^horseshoe-prep-bed/, 'col += vec3(.09,.13,.12);' + woodGrain('P.xz')],
 ])
 return{root,subject,shoes,pegs,roots:shoes,targets:shoes,anchors,pose}
}

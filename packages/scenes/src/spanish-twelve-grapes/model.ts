import { finishParts, tone, woodGrain, polish } from '../named-mesh-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addObjectCradle, addOfferingTable, addSteppedPedestal } from '../cozy-furniture'

// Original static 11:55 dial, neither a clock-tower replica nor a timer.
const clockPixels=(()=>{
 const size=128,data=new Uint8Array(size*size*4)
 const distance=(x:number,y:number,ax:number,ay:number,bx:number,by:number)=>{const dx=bx-ax,dy=by-ay,t=THREE.MathUtils.clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);return Math.hypot(x-ax-t*dx,y-ay-t*dy)}
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const px=(x/(size-1)-.5)*2,py=(y/(size-1)-.5)*2,r=Math.hypot(px,py)
  let ink=r>.88&&r<.92
  for(let j=0;j<12;j++){const a=j*Math.PI/6;ink ||= distance(px,py,Math.sin(a)*.72,Math.cos(a)*.72,Math.sin(a)*.83,Math.cos(a)*.83)<.018}
  ink ||= distance(px,py,0,0,-.32,.554)<.022 || distance(px,py,0,0,-.019,.43)<.032 || r<.055
  const i=(y*size+x)*4;data.set(ink?[96,102,78,255]:[252,242,212,255],i)
 }
 return data
})()

export function createSpanishTwelveGrapesModel(){
 const root=new THREE.Group();root.name='spanish-twelve-grapes-root'
 const subject=new THREE.Group();subject.name='spanish-twelve-grapes-subject';root.add(subject)
 const wood=new THREE.MeshStandardMaterial({color:0xac7d56,roughness:.85}),ceramic=new THREE.MeshStandardMaterial({color:0xfff0ce,roughness:.42}),green=new THREE.MeshStandardMaterial({color:0xaec058,roughness:.4})
 applyCraftSurface(wood, { kind: 'wood', strength: .4 })
 applyCraftSurface(ceramic, { kind: 'ceramic', strength: .45 })

 const dedupe=(tree:THREE.Object3D)=>{const seen=new Map<string,number>();tree.traverse(o=>{if(!o.name)return;const n=seen.get(o.name)??0;seen.set(o.name,n+1);if(n>0)o.name=`${o.name}-${n}`})}
 // Footed wooden serving table, preparation stands, and stepped clock plinth grounded directly on the courtyard.
 const serving=addOfferingTable(subject,{
  name:'grapes-serving-stand',topName:'grapes-serving-platform',
  width:2.75,depth:.96,center:[.45,.65],groundY:-.12,surfaceY:.14,
  thickness:.072,finish:'chestnut',color:0xcbb394,frameColor:0xa27b58,
  planks:2,breadboardEnds:true,legThickness:.085,apron:true,stretchers:false,bevel:.014,
 })
 dedupe(serving.root)
 const initial=[new THREE.Vector3(-1.45,.10,-.65),new THREE.Vector3(-1.45,.10,.15),new THREE.Vector3(-1.45,.10,.95)],goal=[new THREE.Vector3(-.45,.14,.65),new THREE.Vector3(.45,.14,.65),new THREE.Vector3(1.35,.14,.65)]
 for(let i=0;i<3;i++){
  addObjectCradle(subject,{
   name:'grapes-prep-stand-'+i,topName:'grapes-preparation-pad-'+i,
   style:'pad',footed:true,kind:'wood',color:0xb4865e,accentColor:0x8e6646,
   width:.85,depth:.74,center:[-1.45,initial[i]!.z],groundY:-.12,surfaceY:.10,bevel:.015,axis:'x',
  })
 }
 addSteppedPedestal(subject,{
  name:'grapes-clock-plinth',topName:'grapes-clock-foot',shape:'rect',kind:'wood',
  finish:'walnut',color:0xac7d56,trimColor:0x8b6242,center:[.65,-.85],groundY:-.12,surfaceY:.20,
  tiers:[
   {width:1.24,depth:.46,height:.10,bevel:.016,color:0x8b6242},
   {width:1.15,depth:.40,height:.22,bevel:.016,color:0xac7d56},
  ],
 })
 const dial=new THREE.DataTexture(clockPixels.slice(),128,128);dial.colorSpace=THREE.SRGBColorSpace;dial.needsUpdate=true
 const face=new THREE.MeshStandardMaterial({map:dial,roughness:.85})
 const clock=new THREE.Mesh(new RoundedBoxGeometry(1,1,.08,3,.022),wood)
 clock.name='grapes-clock';clock.position.set(.65,.70,-.85);clock.castShadow=clock.receiveShadow=true;subject.add(clock)
 const clockFace=new THREE.Mesh(new THREE.PlaneGeometry(.88,.88),face)
 clockFace.name='grapes-clock-face';clockFace.position.set(0,0,.0406);clockFace.receiveShadow=true
 clockFace.userData.toonSurface={outline:false};clock.add(clockFace)
 const grapeGeometry=new THREE.SphereGeometry(.14,24,16),position=grapeGeometry.getAttribute('position')
 // A broad closed flat foot is a digital support simplification.
 for(let i=0;i<position.count;i++){
   const y=position.getY(i), fullness=1-.079*y/.14
   position.setXYZ(i,position.getX(i)*fullness,Math.max(y,-.115)+.115,position.getZ(i)*fullness)
 }
 grapeGeometry.computeVertexNormals()
 const plateGeometry=new RoundedBoxGeometry(.74,.06,.70,3,.016)
 const portions:THREE.Group[]=[],grapes:THREE.Mesh[]=[]
 for(let i=0;i<3;i++){
  const portion=new THREE.Group();portion.name='grapes-portion-'+i;subject.add(portion);portions.push(portion)
  const plate=new THREE.Mesh(plateGeometry,ceramic);plate.name='grapes-plate-'+i;plate.position.set(0,.03,0);plate.castShadow=plate.receiveShadow=true;portion.add(plate)
  for(const x of[-.18,.18])for(const z of[-.16,.16]){const grape=new THREE.Mesh(grapeGeometry,green);grape.name='grapes-fruit-'+grapes.length;grape.position.set(x,.06,z);grape.scale.set(.953,.985+.11*Math.sin(grapes.length*2.4),.935+.055*Math.cos(grapes.length*1.75));grape.rotation.y=grapes.length*1.82;grape.castShadow=grape.receiveShadow=true;portion.add(grape);grapes.push(grape)}
 }
 const roots=portions,anchors:[number,number,number][]=[[0,.06,0],[0,.06,0],[0,.06,0]]
 const pose=(step:number,n:number)=>{
  n=THREE.MathUtils.clamp(Number.isFinite(n)?n:0,0,1)
  portions.forEach((portion,i)=>{
   const start=initial[i]!,end=goal[i]!,highStart=new THREE.Vector3(start.x,1.45,start.z),highEnd=new THREE.Vector3(end.x,1.45,end.z)
   if(step>i||(step===i&&n===1))portion.position.copy(end)
   else if(step<i||n===0)portion.position.copy(start)
   else if(n<.25)portion.position.copy(start).lerp(highStart,n*4)
   else if(n<.75)portion.position.copy(highStart).lerp(highEnd,(n-.25)*2)
   else portion.position.copy(highEnd).lerp(end,(n-.75)*4)
  });root.updateMatrixWorld(true)
 }
 pose(0,0);
 finishParts(root, 'spanish-twelve-grapes', [
   [/^grapes-fruit-/, tone(0x49761b, 0xa9cd26, 0xf1fe71, '.46*keyLight+2.5*P.y', .85) + `
     col *= .62+.38*smoothstep(.0,.063,P.y);
     col += vec3(.08,.17,.02)*rim*rim+.04*(wash(P.xy*112.)-.5);
   ` + polish(.91)],
   [/^grapes-plate-/, tone(0x3f7376, 0x93d0c4, 0xe8f9cd, '.71*keyLight+.46*length(P.xz)') + polish(.75)],
   [/^grapes-clock$/, tone(0x64321b, 0xad5625, 0xde8a41, '.8*keyLight+.38*P.y') + woodGrain('P.yx')],
   [/^grapes-serving-stand-top-board/, 'col *= vec3(.98,.88,.82);' + woodGrain('P.xz', .72)],
 ])
 return{root,subject,portions,grapes,roots,targets:roots,anchors,pose,dialTexture:dial}
}

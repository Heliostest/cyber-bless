import { finishParts, tone, reflectMetal, polish, mineral } from '../named-mesh-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addSteppedPedestal } from '../cozy-furniture'
import { createCanangTrayMaterials } from './canang-material'
import {
 CANANG_FLOWER_PALETTES,
 createCanangLeafMaterial,
 createCanangPetalMaterial,
 createJepunCalyxGeometry,
 createJepunHeartGeometry,
 createJepunPetalGeometry,
 createPandanStripGeometry,
 createPorosanLeafRollGeometry,
} from './floral-detail'

const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
/** A source-bounded offering, on an original simplified field-shrine support. */
export function createCanangModel(){
 const root=new THREE.Group();root.name='canang-subject'
 const mat=(color:number,roughness=1)=>new THREE.MeshStandardMaterial({color,roughness})
 const trayMats=createCanangTrayMaterials()
 const joint=mat(0xbdbba8),limeMat=mat(0xfff9e6),riceMat=mat(0xfff9e6),caneRindMat=mat(0x8cb86a),cakeMat=mat(0xf0c990),bananaMat=mat(0xf9e299),betelNut=mat(0xb58d72)
 const petalMat=createCanangPetalMaterial()
 const calyxMat=createCanangLeafMaterial('leaf-pinnate')
 const pandanMat=createCanangLeafMaterial('leaf-parallel')
 const porosanLeafMat=createCanangLeafMaterial('leaf-pinnate')
 applyCraftSurface(joint,{kind:'stone',strength:.28})
 const make=(name:string,geometry:THREE.BufferGeometry,material:THREE.Material,parent:THREE.Object3D=root)=>{const m=new THREE.Mesh(geometry,material);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);return m}
 const box=(name:string,size:[number,number,number],pos:[number,number,number],material:THREE.Material,parent:THREE.Object3D=root)=>{const r=Math.min(.022,Math.min(size[0],size[1],size[2])*.24);const m=make(name,new RoundedBoxGeometry(size[0],size[1],size[2],3,r),material,parent);m.position.set(...pos);return m}
 const solid=(name:string,size:[number,number,number],pos:[number,number,number],material:THREE.Material,parent:THREE.Object3D)=>{const m=make(name,new THREE.SphereGeometry(1,18,14),material,parent);m.scale.set(...size);m.position.set(...pos);return m}
 // Stepped stone field-shrine plinth and compact stone preparation pads grounded directly on the courtyard.
 addSteppedPedestal(root,{
  name:'canang-shrine',topName:'canang-shrine-ledge',shape:'rect',kind:'stone',
  center:[-.65,-.5],groundY:-.065,surfaceY:.90,color:0xd8d7c6,trimColor:0xbdbba8,
  roughness:.92,surfaceStrength:.28,
  tiers:[
   {width:1.58,depth:1.52,height:.335,bevel:.024,color:0xbdbba8},
   {width:1.30,depth:1.24,height:.16,bevel:.020,color:0xd8d7c6},
   {width:1.14,depth:1.08,height:.32,bevel:.020,color:0xd8d7c6},
   {width:1.30,depth:1.24,height:.07,bevel:.016,color:0xbdbba8},
   {width:1.56,depth:1.50,height:.08,bevel:.018,color:0xebe9d9},
  ],
 })
 for(const side of[-1,1]){
  const recess=make('canang-shrine-recess-'+side,new RoundedBoxGeometry(.022,.22,.46,3,.006),joint)
  recess.position.set(-.65+side*.572,.59,-.5)
 }
 const frontRecess=make('canang-shrine-recess-front',new RoundedBoxGeometry(.46,.22,.022,3,.006),joint)
 frontRecess.position.set(-.65,.59,-.5+.542)
 addSteppedPedestal(root,{
  name:'canang-tray-pad',topName:'canang-tray-pad-top',shape:'rect',kind:'stone',
  center:[.82,.80],groundY:-.065,surfaceY:.12,color:0xd8d7c6,trimColor:0xbdbba8,
  roughness:.92,surfaceStrength:.28,
  tiers:[
   {width:1.42,depth:1.42,height:.095,bevel:.020,color:0xbdbba8},
   {width:1.34,depth:1.34,height:.09,bevel:.018,color:0xe2e0d0},
  ],
 })
 addSteppedPedestal(root,{
  name:'canang-flower-pad',topName:'canang-flower-pad-top',shape:'round',kind:'stone',
  center:[-.75,1.08],radius:.24,groundY:-.065,surfaceY:.12,color:0xd8d7c6,trimColor:0xebe9d9,
  roughness:.92,surfaceStrength:.28,tiers:2,bevel:.016,
 })
 const tray=new THREE.Group();tray.name='canang-tray';root.add(tray)
 box('canang-ceper-floor',[1.25,.06,1.25],[0,.03,0],trayMats.ceperFloor,tray)
 for(const side of[-1,1]){
  box('canang-ceper-side-x-'+side,[.04,.16,1.25],[side*.605,.10,0],trayMats.ceperWall,tray)
  box('canang-ceper-side-z-'+side,[1.17,.16,.04],[0,.10,side*.605],trayMats.ceperWall,tray)
  for(const n of[-1,0,1])box('canang-leaf-seam-'+side+'-'+n,[.012,.006,1.17],[n*.31,.063,side*.003],trayMats.leafSeam,tray)
 }
 // Narrow woven ribs are attached to the rim rather than floating above it.
 for(const x of[-.48,-.24,0,.24,.48])for(const z of[-.628,.628])box('canang-rim-stitch-'+x+'-'+z,[.025,.08,.009],[x,.125,z],trayMats.rimStitch,tray)
 const sampiyan=make('canang-sampiyan',new THREE.CylinderGeometry(.49,.49,.025,48),trayMats.sampiyanDisk,tray);sampiyan.position.set(0,.075,-.08)
 for(let i=0;i<12;i++){const a=i*Math.PI/6,m=box('canang-sampiyan-weave-'+i,[.073,.009,.44],[Math.sin(a)*.245,.092,Math.cos(a)*.245-.08],i%2?trayMats.sampiyanStripBud:trayMats.sampiyanStripLight,tray);m.rotation.y=a+.067*Math.sin(a*2);m.scale.set(.94+.058*Math.cos(a),1+.13*Math.sin(a),.96+.061*Math.sin(a))}
 const porosan=new THREE.Group();porosan.name='canang-porosan';tray.add(porosan);porosan.position.set(-.45,.065,.22)
 const wrap=make('canang-porosan-leaf',createPorosanLeafRollGeometry(),porosanLeafMat,porosan);wrap.rotation.y=.3
 solid('canang-betel-nut',[.025,.025,.028],[.014,.115,.018],betelNut,porosan)
 solid('canang-lime',[.018,.012,.02],[-.015,.112,-.025],limeMat,porosan)
 const cane=make('canang-sugarcane',new THREE.CylinderGeometry(.09,.09,.065,28),bananaMat,tray);cane.position.set(-.32,.0925,.44)
 const caneEdge=make('canang-sugarcane-rind',new THREE.TorusGeometry(.084,.008,12,36),caneRindMat,tray);caneEdge.rotation.x=Math.PI/2;caneEdge.position.set(-.32,.125,.44)
 const banana=solid('canang-banana',[.16,.045,.065],[0,.105,.44],bananaMat,tray);banana.rotation.y=-.15
 box('canang-cake',[.16,.075,.13],[.31,.0975,.44],cakeMat,tray)
 const coinMat=mat(0xe6c884,.48);coinMat.metalness=.32;coinMat.envMapIntensity=.42;applyCraftSurface(coinMat,{kind:'metal',strength:.28})
 const coin=make('canang-coin',new THREE.CylinderGeometry(.037,.037,.012,28),coinMat,tray);coin.position.set(.48,.066,.38)
 for(let i=0;i<5;i++){const m=solid('canang-rice-'+i,[.012,.007,.023],[.15+i%3*.022,.067,.36+Math.floor(i/3)*.03],riceMat,tray);m.rotation.y=i*.6}
 for(const x of[.51,.55])box('canang-incense-'+x,[.012,.014,.86],[x,.067,-.06],trayMats.incenseStick,tray)
 const calyxGeo=createJepunCalyxGeometry()
 function flower(name:string,hue:'white'|'red'|'yellow'|'blue',x:number,z:number,spinOffset=0){
  const f=new THREE.Group();f.name=name;tray.add(f);f.position.set(x,.096,z)
  const palette=CANANG_FLOWER_PALETTES[hue]
  const petalGeo=createJepunPetalGeometry(palette)
  const heartGeo=createJepunHeartGeometry(palette)
  make(name+'-calyx',calyxGeo,calyxMat,f)
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5+spinOffset,m=make(name+'-petal-'+i,petalGeo,petalMat,f);m.rotation.y=a}
  make(name+'-heart',heartGeo,petalMat,f);return f
 }
 const flowerWhite=flower('canang-white-flower','white',.29,-.08,.12)
 flower('canang-red-flower','red',0,.21,.42);flower('canang-yellow-flower','yellow',-.29,-.08,-.22);flower('canang-blue-flower','blue',0,-.37,.28)
 const pandanGroup=new THREE.Group();pandanGroup.name='canang-pandan';tray.add(pandanGroup);pandanGroup.position.set(0,.0955,-.08)
 for(let i=0;i<7;i++){const a=i*Math.PI*2/7+.15,m=make('canang-pandan-strip-'+i,createPandanStripGeometry(i),pandanMat,pandanGroup);m.position.set(Math.sin(a)*.024,.001+i*.0028,Math.cos(a)*.024);m.rotation.y=a}
 const rest=V(.82,.12,.80),lift=V(.82,1.24,.80),hover=V(-.65,1.24,-.50),placed=V(-.65,.90,-.50),flowerRest=V(-.75,.12,1.08),flowerEnd=V(.29,.096,-.08)
 function pose(checkpoint:number,value:number):void{
  const step=THREE.MathUtils.clamp(Math.floor(Number.isFinite(checkpoint)?checkpoint:0),0,3),n=THREE.MathUtils.clamp(Number.isFinite(value)?value:0,0,1)
  if(n===1 && step<3){pose(step+1,0);return}
  tray.position.copy(step<2?rest:step===2?lift:placed)
  if(step===1)tray.position.lerp(lift,n)
  if(step===2){if(n<.65)tray.position.lerp(hover,n/.65);else tray.position.copy(hover).lerp(placed,(n-.65)/.35)}
  flowerWhite.position.copy(flowerEnd)
  if(step===0 && n<1){const world=flowerRest.clone().lerp(rest.clone().add(flowerEnd),n);world.y+=Math.sin(Math.PI*n)*.42;flowerWhite.position.copy(world.sub(tray.position))}
  root.updateMatrixWorld(true)
 }
 pose(0,0)
 finishParts(root, 'balinese-canang-sari', [
   [/^canang-(ceper|leaf-seam|sampiyan|porosan-leaf|pandan-strip)/, `
     col = mix(vec3(L),col,1.46)*vec3(.86,.99,.78);
     col *= .77+.25*keyLight+.12*smoothstep(.38,.62,length(P.xz));
   ` + polish(.26)],
   [/-flower-(petal|heart|calyx)/, 'col = mix(vec3(L),col,1.68)*(.82+.34*keyLight); col += .084*rim;'],
   [/^canang-coin$/, reflectMetal(0x905025, 0xe99b26, 0xffe482)],
   [/^canang-shrine-(tier|recess)/, tone(0x70635a, 0xa1957f, 0xe7d7ae, 'keyLight', .5) + mineral('P.xy')],
   [/^canang-(tray-pad|shrine)-cap/, 'col *= vec3(.96,.91,.84);' + mineral('P.xz')],
 ])
 return {root,tray,flower:flowerWhite,targets:[flowerWhite,tray,tray],roots:[flowerWhite,tray,tray],anchors:[[0,.05,0],[0,.13,.55],[0,.13,.55]] as [number,number,number][],pose,dispose(){trayMats.dispose()}}
}

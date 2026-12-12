import { roundedProfile } from '../rounded-profile'
import { finishParts, tone, woodGrain, polish } from '../named-mesh-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { addObjectCradle, addSteppedPedestal } from '../cozy-furniture'

// Original spread-out preparation layout, not a replica of a stacked altar tray.
export function createVietnameseFiveFruitTrayModel(){
 const root=new THREE.Group();root.name='vietnamese-five-fruit-tray-root'
 const subject=new THREE.Group();subject.name='vietnamese-five-fruit-tray-subject';root.add(subject)
 const material=(color:number,roughness=.65)=>new THREE.MeshStandardMaterial({color,roughness})
 const orangeMat=material(0xf4a84e,.56),appleMat=material(0x9ec464,.50),pearMat=material(0xe6ce7e,.66),pomeloMat=material(0xcbd46c,.66),bananaMat=material(0x99bc68,.70),leafMat=material(0x669960,.82),stemMat=material(0x967652,.86),red=material(0xc46854,.54),gold=new THREE.MeshStandardMaterial({color:0xe4c37a,roughness:.46,metalness:.30})
 applyCraftSurface(red, { kind: 'wood', strength: .26 })

 const mesh=(parent:THREE.Object3D,name:string,g:THREE.BufferGeometry,mat:THREE.Material,x=0,y=0,z=0)=>{const m=new THREE.Mesh(g,mat);m.name=name;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
 // Compact turned stone pedestal beneath the lacquer tray and a footed lipped wooden prep tray with ceramic bed.
 addSteppedPedestal(subject,{
  name:'fruit-tray-pedestal',topName:'fruit-tray-pedestal-top',shape:'round',kind:'stone',
  center:[.65,0],radius:.72,groundY:-.10,surfaceY:0,color:0xd9d5c2,trimColor:0xc4c0ac,
  roughness:.92,surfaceStrength:.28,tiers:2,bevel:.014,
 })
 const prepTray=addObjectCradle(subject,{
  name:'fruit-prep-tray',topName:'fruit-preparation-board',style:'tray',footed:true,
  kind:'wood',finish:'honey',width:.84,depth:2.18,center:[-1.50,0],groundY:-.10,surfaceY:.05,
  lipHeight:.020,lipThickness:.032,insetColor:0x96b3aa,insetKind:'ceramic',axis:'z',
 })
 const seenNames=new Map<string,number>()
 prepTray.root.traverse(o=>{if(!o.name)return;const n=seenNames.get(o.name)??0;seenNames.set(o.name,n+1);if(n>0)o.name=`${o.name}-${n}`})
 const trayProfile=[[0,0],[.5,0],[.72,.04],[1.10,.065],[1.18,.12],[1.15,.15],[1.10,.10],[0,.10]].map(([r,y])=>new THREE.Vector2(r,y))
 mesh(subject,'fruit-red-tray',new THREE.LatheGeometry(trayProfile,64),red,.65,0,0)
 const rim=mesh(subject,'fruit-tray-rim',new THREE.TorusGeometry(1.165,.012,14,80),gold,.65,.125,0);rim.rotation.x=Math.PI/2
 const leafShape=new THREE.Shape();leafShape.moveTo(0,0);leafShape.quadraticCurveTo(.10,.075,.23,.02);leafShape.quadraticCurveTo(.12,-.055,0,0)
 const leafGeo=new THREE.ExtrudeGeometry(leafShape,{depth:.006,bevelEnabled:true,bevelThickness:.001,bevelSize:.001,bevelSegments:2,curveSegments:16});leafGeo.translate(0,0,-.003)
 const fruit=(name:string,profile:number[][],mat:THREE.Material,top:number)=>{
  const f=new THREE.Group();f.name=name;subject.add(f)
  mesh(f,name+'-skin',new THREE.LatheGeometry(roundedProfile(profile,.39,[1]),56),mat)
  const stem=mesh(f,name+'-stem',new THREE.CylinderGeometry(.010,.016,.071,16),stemMat,0,top+.022,0);stem.rotation.z=name==='pear'?-.32:.18
  const leaf=mesh(f,name+'-leaf',leafGeo,leafMat,0,top+.025,0);leaf.rotation.set(-.34,name==='pear'?.63:name==='apple'?2.73:name==='orange'?.32:1.65,name==='apple'?.27:name==='pear'?0:.12,'YXZ')
  return f
 }
 const orange=fruit('orange',[[0,0],[.055,0],[.144,.026],[.208,.101],[.231,.205],[.212,.314],[.148,.405],[.071,.434],[0,.43]],orangeMat,.43)
 const apple=fruit('apple',[[0,0],[.065,0],[.146,.016],[.201,.112],[.235,.233],[.226,.327],[.159,.403],[.092,.419],[.048,.407],[0,.373]],appleMat,.373)
 const pear=fruit('pear',[[0,0],[.055,0],[.158,.029],[.217,.121],[.212,.221],[.167,.301],[.103,.373],[.083,.444],[.079,.512],[.052,.55],[0,.56]],pearMat,.56)
 const pomelo=fruit('pomelo',[[0,0],[.08,0],[.18,.035],[.27,.13],[.31,.246],[.284,.375],[.17,.484],[.077,.559],[0,.56]],pomeloMat,.56);pomelo.position.set(.85,.10,-.35)
 const bunch=new THREE.Group();bunch.name='banana-bunch';subject.add(bunch)
 const bananaGeometry=(offset:number,tip:THREE.Vector3)=>{
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.27,.08,offset),new THREE.Vector3(-.12,.069,offset),new THREE.Vector3(.084,.116,offset*1.05),new THREE.Vector3(.221,.219-offset*.08,offset*1.12),tip])
  const segments=24,sides=16,frames=curve.computeFrenetFrames(segments,false),positions:number[]=[],indices:number[]=[]
  for(let i=0;i<=segments;i++){const t=i/segments,c=curve.getPoint(t),radius=.009+.051*Math.pow(Math.sin(Math.PI*t),.49);for(let j=0;j<sides;j++){const theta=j/sides*Math.PI*2,p=c.clone().addScaledVector(frames.normals[i]!,Math.cos(theta)*radius).addScaledVector(frames.binormals[i]!,Math.sin(theta)*radius);positions.push(p.x,p.y,p.z)}}
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=(i+1)*sides+j,d=(i+1)*sides+(j+1)%sides;indices.push(a,b,c,b,d,c)}
  for(const end of[0,segments]){const p=curve.getPoint(end/segments),center=positions.length/3;positions.push(p.x,p.y,p.z);for(let j=0;j<sides;j++){const a=end*sides+j,b=end*sides+(j+1)%sides;indices.push(...(end===0?[center,b,a]:[center,a,b]))}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g
 }
 for(let i=0;i<4;i++){const offset=(i-1.5)*.148, tip=new THREE.Vector3(.292+.019*Math.cos(i*2.14),.42-.23*Math.abs(offset)+.021*Math.cos(i*2.43),offset*1.17);mesh(bunch,'banana-'+i,bananaGeometry(offset,tip),bananaMat);mesh(bunch,'banana-tip-'+i,new THREE.SphereGeometry(.012,16,12),stemMat,tip.x,tip.y,tip.z)}
 const stalk=mesh(bunch,'banana-joined-stem',new THREE.CylinderGeometry(.024,.020,.52,24),stemMat,-.27,.08,0);stalk.rotation.x=Math.PI/2
 const bottom=new THREE.Box3().setFromObject(bunch).min.y;for(const child of bunch.children)child.position.y-=bottom
 bunch.position.set(.10,.10,-.35)
 const fruits=[orange,apple,pear];fruits.forEach(f=>f.name='prepared-fruit-'+f.name)
 const initial=[[-1.60,.05,-.65],[-1.38,.05,0],[-1.55,.05,.65]],goals=[[.05,.10,.38],[.72,.10,.47],[1.40,.10,.04]]
 function pose(step:number,n:number){const s=THREE.MathUtils.clamp(Math.floor(step),0,3),t=THREE.MathUtils.clamp(n,0,1);fruits.forEach((f,i)=>{const a=initial[i]!,b=goals[i]!;if(i<s||i===s&&t===1)f.position.set(b[0]!,b[1]!,b[2]!);else if(i>s||t===0)f.position.set(a[0]!,a[1]!,a[2]!);else if(t<=.25)f.position.set(a[0]!,a[1]!+.85*t*4,a[2]!);else if(t<=.75){const u=(t-.25)*2;f.position.set(a[0]!+(b[0]!-a[0]!)*u,a[1]!+(b[1]!-a[1]!)*u+.85,a[2]!+(b[2]!-a[2]!)*u)}else f.position.set(b[0]!,b[1]!+.85*(1-(t-.75)*4),b[2]!) });root.updateMatrixWorld(true)}
 pose(0,0)
 finishParts(root, 'vietnamese-five-fruit-tray', [
   [/^orange-skin/, tone(0xc33712, 0xff8018, 0xffde5b, '.54*keyLight+1.16*P.y') + 'col += .1*(wash(P.xy*104.)-.5);' + polish(.68)],
   [/^apple-skin/, tone(0x347332, 0x74c72e, 0xe8f879, '.69*keyLight+.83*P.y') + polish(.97)],
   [/^pear-skin/, tone(0xbf7225, 0xf0c541, 0xffed8e, '.62*keyLight+.73*P.y') + 'col -= .13*smoothstep(.74,.88,wash(P.xy*115.));' + polish(.49)],
   [/^pomelo-skin/, tone(0x839321, 0xd3d932, 0xfff575, '.58*keyLight+.78*P.y') + 'col += .087*(wash(P.xy*95.)-.5);' + polish(.42)],
   [/^banana-[0-9]/, tone(0x386722, 0x75b329, 0xdce855, '.67*keyLight+.94*P.y') + polish(.52)],
   [/^fruit-red-tray$/, tone(0x962326, 0xd22e21, 0xff7240, '.71*keyLight+.22*P.z+.14') + woodGrain('P.xz', .68) + polish(.52)],
 ])
 return{root,subject,fruits,targets:fruits,roots:fruits,anchors:[[0,.27,.18],[0,.27,.18],[0,.27,.18]]as[number,number,number][],pose}
}

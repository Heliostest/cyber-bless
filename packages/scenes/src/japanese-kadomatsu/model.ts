import { finishParts, tone, woodGrain } from '../named-mesh-finishes'
import { applyCraftSurface, type CraftSurfaceOptions } from '@wbr/scene-runtime/craft-surfaces'
import { createNoise2D } from 'simplex-noise'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { buildKadomatsuPineNeedlesGeometry, createKadomatsuPineMaterial } from './pine-botanical'

function buildKadomatsuPavingGeometry(){
 let seed=0x51a7c3d9>>>0
 const rand=()=>{seed=(seed+0x6d2b79f5)>>>0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}
 const noise=createNoise2D(rand)
 const segs=64,hx=1.66,hz=.66,corner=.11,ix=hx-corner,iz=hz-corner
 const outerPts:[number,number][]=[]
 for(let i=0;i<segs;i++){
  const a=(i/segs)*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a)
  // Rounded-rectangle perimeter ray intersection, then subtle hand-chiseled stone edge undulation.
  const tx=Math.abs(ca)>1e-6?hx/Math.abs(ca):1e9,tz=Math.abs(sa)>1e-6?hz/Math.abs(sa):1e9
  let rx=ca*Math.min(tx,tz),rz=sa*Math.min(tx,tz)
  if(Math.abs(rx)>ix&&Math.abs(rz)>iz){
   const cx=Math.sign(rx)*ix,cz=Math.sign(rz)*iz,dx=rx-cx,dz=rz-cz,d=Math.hypot(dx,dz)||1
   rx=cx+(dx/d)*corner;rz=cz+(dz/d)*corner
  }
  const isBack=rz<-.48
  const amp=isBack?.016:.034
  const n=noise(rx*1.45+3.1,rz*1.45-2.7)*.68+noise(rx*3.4-5.2,rz*3.4+4.1)*.32
  const bias=isBack?.004:.008
  const len=Math.hypot(rx,rz)||1,push=THREE.MathUtils.clamp(bias+n*amp,-.018,.042)
  outerPts.push([rx+(rx/len)*push,rz+(rz/len)*push])
 }
 const pos:number[]=[],idx:number[]=[]
 const push=(x:number,y:number,z:number)=>{pos.push(x,y,z);return pos.length/3-1}
 // 4 vertical contour rings strictly within local y ∈ [-0.04, +0.04] -> world y ∈ [0, 0.08].
 const rings:{y:number;inset:number;chisel:number}[]=[
  {y:.04,inset:.036,chisel:.003},
  {y:.024,inset:.012,chisel:.008},
  {y:-.024,inset:0,chisel:.007},
  {y:-.04,inset:.022,chisel:.002},
 ]
 const ringIdx:number[][]=[]
 for(let r=0;r<rings.length;r++){
  const{y,inset,chisel}=rings[r]!,row:number[]=[]
  for(let i=0;i<segs;i++){
   const[ox,oz]=outerPts[i]!,len=Math.hypot(ox,oz)||1
   const micro=noise(ox*4.2+r*3.7,oz*4.2-r*2.3)*chisel
   const shrink=Math.max(.5,(len-inset+micro)/len)
   row.push(push(ox*shrink,y,oz*shrink))
  }
  ringIdx.push(row)
 }
 const topC=push(0,.04,0),botC=push(0,-.04,0)
 // Top flat load-bearing face (y = +0.04 -> world y = 0.08).
 for(let i=0;i<segs;i++){const next=(i+1)%segs;idx.push(topC,ringIdx[0]![next]!,ringIdx[0]![i]!)}
 // Hand-chiseled beveled side bands.
 for(let r=0;r<rings.length-1;r++){
  const upper=ringIdx[r]!,lower=ringIdx[r+1]!
  for(let i=0;i<segs;i++){
   const next=(i+1)%segs
   idx.push(upper[i]!,upper[next]!,lower[i]!,upper[next]!,lower[next]!,lower[i]!)
  }
 }
 // Bottom flat base (y = -0.04 -> world y = 0.00).
 for(let i=0;i<segs;i++){const next=(i+1)%segs;idx.push(botC,ringIdx[rings.length-1]![i]!,ringIdx[rings.length-1]![next]!)}
 const g=new THREE.BufferGeometry()
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
 g.setIndex(idx)
 g.computeVertexNormals()
 return g
}

function solid(source:THREE.BufferGeometry,smooth=false){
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
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(data,3))
 if(sn)g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));else g.computeVertexNormals()
 if(input!==source)input.dispose();source.dispose();return g
}
export function createKadomatsuModel(){
 const root=new THREE.Group();root.name='kadomatsu-subject'
 const materials=new Map<string,THREE.MeshStandardMaterial>()
 const material=(color:string,surface?:CraftSurfaceOptions,finish:'matte'|'wood-satin'|'bamboo-node'='matte')=>{
  const key=`${color}:${surface?.kind??''}:${surface?.axis??''}:${surface?.scale??''}:${surface?.strength??''}:${finish}`
  if(!materials.has(key)){
   const m=finish==='wood-satin'
    ?new THREE.MeshPhysicalMaterial({color,roughness:.74,clearcoat:.04,clearcoatRoughness:.54,specularIntensity:.38})
    :finish==='bamboo-node'
     ?new THREE.MeshPhysicalMaterial({color,roughness:.60,clearcoat:.08,clearcoatRoughness:.48,specularIntensity:.42})
     :new THREE.MeshStandardMaterial({color,roughness:.88})
   if(surface)applyCraftSurface(m,surface);materials.set(key,m)
  }
  return materials.get(key)!
 }
 const bambooSkinMat=applyCraftSurface(new THREE.MeshPhysicalMaterial({color:'#ffffff',roughness:.58,clearcoat:.10,clearcoatRoughness:.46,specularIntensity:.44,vertexColors:true}),{kind:'bamboo',strength:.34,scale:.85,axis:'y'})
 const bambooCutMat=applyCraftSurface(new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.84,vertexColors:true}),{kind:'bamboo',strength:.24,scale:.9,axis:'y'})
 const doorPanelMat=applyCraftSurface(new THREE.MeshPhysicalMaterial({color:'#ffffff',roughness:.74,clearcoat:.04,clearcoatRoughness:.54,specularIntensity:.36,vertexColors:true}),{kind:'wood',strength:.40,scale:.68,axis:'y'})
 const pineNeedlesMat=createKadomatsuPineMaterial()
 // Cache by authored part family as well as colour: bamboo, straw and cord stay distinct.
 const surfaceFor=(name:string):CraftSurfaceOptions|undefined=>{
  if(name==='kadomatsu-paving')return{kind:'stone',strength:.32}
  if(/^kadomatsu-(left|right)-bamboo-/.test(name))return{kind:'bamboo',strength:.32,scale:.9,axis:'y'}
  if(/^kadomatsu-(left|right)-straw-/.test(name))return{kind:'straw',strength:.26,axis:'y'}
  if(/^kadomatsu-(left|right)-cord-/.test(name))return{kind:'cord',strength:.26}
  if(/^kadomatsu-(left|right)-pine-branch-/.test(name))return{kind:'wood',strength:.30,axis:'y'}
  if(/^kadomatsu-(jamb-|door-slat-|tray-foot-)/.test(name))return{kind:'wood',strength:.38,scale:.68,axis:'y'}
  if(/^kadomatsu-tray-rail-(left|right)$/.test(name))return{kind:'wood',strength:.38,scale:.68,axis:'z'}
  if(['kadomatsu-lintel','kadomatsu-threshold','kadomatsu-preparation-tray','kadomatsu-tray-rail-front','kadomatsu-tray-rail-back'].includes(name))return{kind:'wood',strength:.38,scale:.68,axis:'x'}
 }
 const finishFor=(name:string):'matte'|'wood-satin'|'bamboo-node'=>/^kadomatsu-(left|right)-bamboo-.*-node-/.test(name)?'bamboo-node':/^kadomatsu-(jamb-|door-slat-|lintel|threshold|preparation-tray|tray-)/.test(name)?'wood-satin':'matte'
 const mesh=(parent:THREE.Object3D,name:string,source:THREE.BufferGeometry,color:string,p:[number,number,number],smooth=false)=>{const m=new THREE.Mesh(solid(source,smooth),material(color,surfaceFor(name),finishFor(name)));m.name=name;m.position.set(...p);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
 // Hand-dressed entrance threshold step grounded on the courtyard (world y strictly in [0, 0.08]).
 const paving=mesh(root,'kadomatsu-paving',buildKadomatsuPavingGeometry(),'#dcd2be',[0,.04,-.24],true)
 const door=new THREE.Group();door.name='kadomatsu-door';root.add(door)
 mesh(door,'kadomatsu-wall',new RoundedBoxGeometry(2.3,2.25,.12,3,.018),'#eae0c8',[0,1.205,-.80],true)
 // Warm stylized plank-toned cedar door panel behind the vertical battens.
 {
  const doorGeo=solid(new THREE.BoxGeometry(1.60,1.98,.06,14,4,1))
  const pos=doorGeo.getAttribute('position'),colors:number[]=[],plankBase=new THREE.Color('#ac8566'),plankWarm=new THREE.Color('#ba9272'),plankDeep=new THREE.Color('#9c7658'),c=new THREE.Color()
  for(let i=0;i<pos.count;i++){
   const px=pos.getX(i),py=pos.getY(i),plank=Math.floor((px+.80)/.23)
   c.copy(plank%3===0?plankWarm:plank%3===1?plankBase:plankDeep)
   const v=THREE.MathUtils.clamp((py+.99)/1.98,0,1)
   c.multiplyScalar(.93+.10*v)
   colors.push(c.r,c.g,c.b)
  }
  doorGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  const doorMesh=new THREE.Mesh(doorGeo,doorPanelMat);doorMesh.name='kadomatsu-wood-door';doorMesh.position.set(0,1.19,-.70);doorMesh.castShadow=doorMesh.receiveShadow=true;door.add(doorMesh)
 }
 for(const side of[-1,1])mesh(door,`kadomatsu-jamb-${side}`,new RoundedBoxGeometry(.14,2.16,.16,3,.018),'#c8a278',[side*.89,1.16,-.68],true)
 mesh(door,'kadomatsu-lintel',new RoundedBoxGeometry(1.92,.14,.20,3,.018),'#c49d72',[0,2.31,-.68],true)
 mesh(door,'kadomatsu-threshold',new RoundedBoxGeometry(1.92,.12,.24,3,.018),'#c49d72',[0,.14,-.68],true)
 for(let i=0;i<7;i++)mesh(door,`kadomatsu-door-slat-${i}`,new RoundedBoxGeometry(.025,1.88,.025,2,.005),i%2===0?'#be986e':'#b58e66',[-.70+i*.23,1.19,-.659],true)
 mesh(door,'kadomatsu-door-handle',new RoundedBoxGeometry(.055,.21,.045,3,.010),'#766a58',[.52,1.10,-.62],true)
 // Chamfered bordered wooden preparation tray grounded directly on the courtyard.
 const tray=mesh(root,'kadomatsu-preparation-tray',new RoundedBoxGeometry(.76,.14,.76,3,.018),'#d4b084',[-.55,.13,1.2],true)
 for(const sx of[-1,1])for(const sz of[-1,1])mesh(root,`kadomatsu-tray-foot-${sx}-${sz}`,new RoundedBoxGeometry(.08,.07,.08,3,.014),'#b68e66',[-.55+sx*.30,.035,1.2+sz*.30],true)
 mesh(root,'kadomatsu-tray-rail-front',new RoundedBoxGeometry(.80,.034,.034,3,.009),'#c29a70',[-.55,.208,1.2+.378],true)
 mesh(root,'kadomatsu-tray-rail-back',new RoundedBoxGeometry(.80,.034,.034,3,.009),'#c29a70',[-.55,.208,1.2-.378],true)
 mesh(root,'kadomatsu-tray-rail-left',new RoundedBoxGeometry(.034,.034,.724,3,.009),'#c29a70',[-.55-.378,.208,1.2],true)
 mesh(root,'kadomatsu-tray-rail-right',new RoundedBoxGeometry(.034,.034,.724,3,.009),'#c29a70',[-.55+.378,.208,1.2],true)
 const rimNormal=new THREE.Vector3(0,1,.75).normalize()
 const stalkTints=['#7db462','#86bc6a','#76ac5c']
 function bundle(name:string){
  const group=new THREE.Group();group.name=name;root.add(group)
  const base=mesh(group,`${name}-straw-base`,new THREE.CylinderGeometry(.29,.30,.42,36),'#dcc28c',[0,.21,0],true)
  for(let i=0;i<28;i++){const a=i*Math.PI*2/28,m=mesh(group,`${name}-straw-${i}`,new RoundedBoxGeometry(.045,.40,.024,1,.007),i%3===0?'#eee0b2':'#e2cb98',[Math.cos(a)*.291,.21,Math.sin(a)*.291],true);m.rotation.y=-a+Math.PI/2}
  for(const[y,i]of[.11,.22,.34].map((y,i)=>[y,i])){const ring=mesh(group,`${name}-cord-${i}`,new THREE.TorusGeometry(.307,.012,12,48),'#9c7458',[0,y!,0],true);ring.rotation.x=Math.PI/2}
  const stalks=[[-.15,.07,1.12],[0,-.12,1.52],[.15,.07,1.30]].map(([x,z,height],i)=>{
   const nodeYs:number[]=[];for(let ny=.50;ny<height!-.15;ny+=.33)nodeYs.push(ny)
   const ys=new Set<number>([.22,.34])
   for(const ny of nodeYs)for(const dy of[-.06,-.018,0,.018,.07])if(ny+dy>.24&&ny+dy<height!-.11)ys.add(Number((ny+dy).toFixed(4)))
   for(let sy=.42;sy<height!-.11;sy+=.16)ys.add(Number(sy.toFixed(4)))
   const outerYs=[...ys].sort((u,v)=>u-v)
   const innerYs=[height!-.20,.58,.255].filter((v,idx,arr)=>v>.255&&v<height!-.11&&(idx===0||arr[idx-1]!-v>.08))
   const profile:THREE.Vector2[]=[new THREE.Vector2(0,.22),...outerYs.map(y=>new THREE.Vector2(.095,y)),new THREE.Vector2(.095,height!),new THREE.Vector2(.071,height!),...innerYs.map(y=>new THREE.Vector2(.071,y)),new THREE.Vector2(.071,.255),new THREE.Vector2(0,.255)]
   const g=new THREE.LatheGeometry(profile,36),p=g.getAttribute('position')
   for(let j=0;j<p.count;j++)if(Math.abs(p.getY(j)-height!)<1e-5)p.setY(j,height!-.75*p.getZ(j))
   const raw=solid(g),rp=raw.getAttribute('position')
   const skinPos:number[]=[],skinNorm:number[]=[],skinCol:number[]=[],cutPos:number[]=[],cutNorm:number[]=[],cutCol:number[]=[]
   const skinBase=new THREE.Color(stalkTints[i%stalkTints.length]!),skinSun=new THREE.Color('#9cd076'),skinShade=new THREE.Color('#64924e'),skinBloom=new THREE.Color('#d4e6b4')
   const rimColor=new THREE.Color('#f7edd0'),rimOuter=new THREE.Color('#ebe0b2'),inTop=new THREE.Color('#96ac78'),inDeep=new THREE.Color('#648256'),tmp=new THREE.Color()
   for(let j=0;j<rp.count;j+=3){
    const vs=[0,1,2].map(k=>new THREE.Vector3(rp.getX(j+k),rp.getY(j+k),rp.getZ(j+k)))
    const rim=vs.every(v=>Math.abs(v.y+.75*v.z-height!)<1e-4)
    const inside=vs.every(v=>Math.hypot(v.x,v.z)<.0725)
    const botCap=vs.every(v=>Math.abs(v.y-.22)<1e-4)
    const floorCap=vs.every(v=>Math.abs(v.y-.255)<1e-4)
    const isSkin=!rim&&!inside
    const tPos=isSkin?skinPos:cutPos,tNorm=isSkin?skinNorm:cutNorm,tCol=isSkin?skinCol:cutCol
    for(const v of vs){
     tPos.push(v.x,v.y,v.z)
     const r=Math.hypot(v.x,v.z)
     if(rim)tNorm.push(rimNormal.x,rimNormal.y,rimNormal.z)
     else if(botCap)tNorm.push(0,-1,0)
     else if(floorCap)tNorm.push(0,1,0)
     else if(inside)tNorm.push(-v.x/r,0,-v.z/r)
     else tNorm.push(v.x/r,0,v.z/r)
     if(rim){
      tmp.copy(r>.086?rimOuter:rimColor)
     }else if(inside){
      const d=THREE.MathUtils.clamp((v.y-.255)/(height!-.255),0,1)
      tmp.copy(inDeep).lerp(inTop,d*d)
     }else{
      const angle=Math.atan2(v.z,v.x),hFrac=THREE.MathUtils.clamp((v.y-.22)/(height!-.22),0,1)
      tmp.copy(skinBase).lerp(skinSun,hFrac*.22)
      let bloomAmt=0,groove=0
      for(const ny of nodeYs){
       const dy=v.y-ny
       if(dy<0&&dy>-.075)bloomAmt=Math.max(bloomAmt,Math.exp(-(((dy+.022)/.022)**2)))
       if(Math.abs(dy)<.022)groove=Math.max(groove,1-Math.abs(dy)/.022)
       if(dy>0&&dy<.085)tmp.lerp(skinShade,(1-dy/.085)*.20)
      }
      tmp.lerp(skinBloom,bloomAmt*.34).multiplyScalar(1-groove*.13)
      const striation=1+.022*Math.sin(angle*7+i*1.3)+.014*Math.cos(angle*13)
      tmp.multiplyScalar(striation)
     }
     tCol.push(Math.min(1,tmp.r),Math.min(1,tmp.g),Math.min(1,tmp.b))
    }
   }
   raw.dispose()
   const stalkGeo=new THREE.BufferGeometry()
   stalkGeo.setAttribute('position',new THREE.Float32BufferAttribute([...skinPos,...cutPos],3))
   stalkGeo.setAttribute('normal',new THREE.Float32BufferAttribute([...skinNorm,...cutNorm],3))
   stalkGeo.setAttribute('color',new THREE.Float32BufferAttribute([...skinCol,...cutCol],3))
   stalkGeo.addGroup(0,skinPos.length/3,0)
   stalkGeo.addGroup(skinPos.length/3,cutPos.length/3,1)
   const stalk=new THREE.Mesh(stalkGeo,[bambooSkinMat,bambooCutMat])
   stalk.name=`${name}-bamboo-${i}`;stalk.position.set(x!,0,z!);stalk.castShadow=stalk.receiveShadow=true;group.add(stalk)
   for(const y of nodeYs){const ring=mesh(group,`${name}-bamboo-${i}-node-${y.toFixed(2)}`,new THREE.TorusGeometry(.0955,.0065,12,36),'#a4c87c',[x!,y,z!],true);ring.rotation.x=Math.PI/2}
   return stalk
  })
  // Merge closed arched slender 5-sided pine needles with basal fascicle sheaths into one draw call.
  for(let i=0;i<7;i++){
   const a=i*Math.PI*2/7,from=new THREE.Vector3(Math.cos(a)*.10,.30,Math.sin(a)*.10),end=new THREE.Vector3(Math.cos(a)*.33,.55+(i%3)*.13,Math.sin(a)*.33),branch=mesh(group,`${name}-pine-branch-${i}`,new THREE.CylinderGeometry(.0095,.0145,from.distanceTo(end),14),'#9a785c',from.clone().add(end).multiplyScalar(.5).toArray() as[number,number,number],true);branch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(from).normalize())
  }
  const needlesMesh=new THREE.Mesh(buildKadomatsuPineNeedlesGeometry(),pineNeedlesMat)
  needlesMesh.name=`${name}-pine-needles`;needlesMesh.castShadow=needlesMesh.receiveShadow=true;group.add(needlesMesh)
  return{group,base,stalks}
 }
 const left=bundle('kadomatsu-left'),right=bundle('kadomatsu-right'),actor=right.group,fixed=left.group;fixed.position.set(-1.20,.08,0)
 const pose=(step:number,t:number)=>{const n=THREE.MathUtils.clamp(t,0,1);if(step===0)actor.position.set(-.55,.20+.46*n,1.2);else if(step===1)actor.position.set(-.55+1.75*n,.66,1.2*(1-n));else actor.position.set(1.2,step===2?.66-.58*n:.08,0);root.updateMatrixWorld(true)}
 pose(0,0)
 finishParts(root, 'japanese-kadomatsu', [
   [/-bamboo-/, `
     float fibre = wash(P.yx*vec2(5.,148.));
     float green = smoothstep(.015,.11,col.g-col.r)*smoothstep(.071,.09,length(P.xz));
     col = mix(col, ramp(vec3(.07,.30,.16),vec3(.27,.68,.26),vec3(.79,.94,.41),
       .48*keyLight+.44*P.y+.15*fibre),.76*green);
     col += (.062*rim+.035*fibre)*green;
   `],
   [/-straw/, tone(0x9c4a1e, 0xf0ae42, 0xffeb96, '.77*keyLight + .55*P.y') + woodGrain('P.yx', 1.3)],
   [/-pine-needles/, 'col *= vec3(.78,1.22,.95); col.g += .05*keyLight;'],
   [/-cord-/, tone(0x6f311b, 0xb35428, 0xef9a4e)],
   [/^kadomatsu-wood-door$/, 'col = mix(col, col*vec3(.99,.87,.84),.75);' + woodGrain('P.yx', .69)],
 ])
 return{root,actor,fixed,base:right.base,stalks:right.stalks,paving,door,tray,pose,targets:[actor,actor,actor],roots:[actor,actor,actor],anchors:[[0,.34,.30],[0,.34,.30],[0,.34,.30]] as[number,number,number][],dispose(){}}
}

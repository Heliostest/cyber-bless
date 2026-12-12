import { finishParts, tone, reflectMetal, woodGrain } from '../named-mesh-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import {
 applyStylizedHumanSurfaceHint,
 createStylizedFingerGeometry,
 createStylizedForearmGeometry,
 createStylizedGarmentMaterial,
 createStylizedPalmGeometry,
 createStylizedSkinMaterial,
 createStylizedSleeveCuffGeometry,
 createStylizedThumbGeometry,
} from '@wbr/scene-runtime/stylized-human'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
 createPaperCraftPetalGeometry,
 createPaperFlowerCenterGeometry,
 createPaperFlowerMaterials,
 createPaperTieRibbonGeometry,
 createPussyWillowCatkinGeometry,
 createPussyWillowCatkinMaterial,
} from './virpominen-botanical'
import {
 applyBasketBaseGroupsAndShading,
 applyBasketRingShading,
 applyBasketUprightShading,
 applyWillowTwigShading,
 createVirpominenWillowMaterials,
} from './willow-craft'

/** Original doorway, decorated willow and gift; no named person's likeness or copied patterns. */
export function createVirpominenModel(){
 const root=new THREE.Group();root.name='virpominen-subject'
 const material=(color:number,roughness=.85,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness})
 const blue=material(0x7cb0ae),stone=material(0xd9d8c8),inside=material(0xeee8d2),paper=material(0xf7efd0),foil=material(0xe67c96,.54,.12)
 const skin=createStylizedSkinMaterial({color:0xf2bfa0,tone:'warm-apricot',roughness:.85,scatterStrength:.12,name:'virpominen-hand-skin'})
 // Woven willow basket & pussy-willow twigs use stylized DataTexture craft materials; catkins use silky smooth bud-scale + fuzz material; paper flowers stay paper craft.
 const willowCraft=createVirpominenWillowMaterials()
 const catkinMat=createPussyWillowCatkinMaterial()
 const paperFlowers=createPaperFlowerMaterials()
 const doorWood=applyCraftSurface(material(0xc9b892),{kind:'wood',strength:.4,axis:'y'})
 const doorFloorWood=applyCraftSurface(material(0xc9b892),{kind:'wood',strength:.4,axis:'x'})
 const jambBlue=applyCraftSurface(blue.clone(),{kind:'wood',strength:.22,axis:'y'})
 const lintelBlue=applyCraftSurface(blue.clone(),{kind:'wood',strength:.22,axis:'x'})
 const yellowCuff=createStylizedGarmentMaterial({color:0xf6d88c,roughness:.91,fabricStrength:.26,axis:'z',name:'virpominen-yellow-cuff'})
 const blueCuff=createStylizedGarmentMaterial({color:0x7cb0ae,roughness:.91,fabricStrength:.26,axis:'z',name:'virpominen-blue-cuff'})
 applyCraftSurface(foil,{kind:'metal',strength:.4})
 applyCraftSurface(stone,{kind:'stone',strength:.45})
 const clean=(source:THREE.BufferGeometry)=>{if(!source.getAttribute('normal'))source.computeVertexNormals();const raw=source.index?source.toNonIndexed():source,p=raw.getAttribute('position'),nAttr=raw.getAttribute('normal'),uvAttr=raw.getAttribute('uv'),v:number[]=[],n:number[]=[],uvs:number[]=[];for(let i=0;i<p.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);if(new THREE.Triangle(a,b,c).getArea()>1e-12){v.push(...a.toArray(),...b.toArray(),...c.toArray());if(nAttr){for(let k=0;k<3;k++)n.push(nAttr.getX(i+k),nAttr.getY(i+k),nAttr.getZ(i+k))}if(uvAttr)uvs.push(uvAttr.getX(i),uvAttr.getY(i),uvAttr.getX(i+1),uvAttr.getY(i+1),uvAttr.getX(i+2),uvAttr.getY(i+2))}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));if(nAttr&&n.length===v.length)g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));else g.computeVertexNormals();if(uvAttr)g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));if(raw!==source)raw.dispose();source.dispose();return g}
 const mesh=(name:string,g:THREE.BufferGeometry,m:THREE.Material|THREE.Material[],parent:THREE.Object3D=root)=>{const o=new THREE.Mesh(clean(g),m);o.name=name;o.castShadow=o.receiveShadow=true;parent.add(o);return o}
 const ball=(name:string,p:number[],s:number[],mat:THREE.Material,parent:THREE.Object3D=root)=>{const o=mesh(name,new THREE.SphereGeometry(1,28,18),mat,parent);o.position.set(...p as [number,number,number]);o.scale.set(...s as [number,number,number]);return o}
 const roundedBox=(name:string,p:number[],s:number[],mat:THREE.Material,radius=.016)=>{const r=Math.min(radius,s[0]!/3,s[1]!/3,s[2]!/3);const o=mesh(name,new RoundedBoxGeometry(s[0]!,s[1]!,s[2]!,3,r),mat);o.position.set(...p as [number,number,number]);return o}
 const tube=(name:string,curve:THREE.Curve<THREE.Vector3>,radius:number,mat:THREE.Material,parent:THREE.Object3D=root,segments=24)=>{
  const radial=12,source=new THREE.TubeGeometry(curve,segments,radius,radial,false),positions=source.getAttribute('position'),raw=source.toNonIndexed(),values=Array.from(raw.getAttribute('position').array),normals=Array.from(raw.getAttribute('normal').array),uvs=Array.from(raw.getAttribute('uv').array)
  const face=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,ua:number,va:number,ub:number,vb:number,uc:number,vc:number)=>{const fn=b.clone().sub(a).cross(c.clone().sub(a));if(fn.lengthSq()>1e-18)fn.normalize();else fn.set(0,1,0);values.push(...a.toArray(),...b.toArray(),...c.toArray());normals.push(...fn.toArray(),...fn.toArray(),...fn.toArray());uvs.push(ua,va,ub,vb,uc,vc)}
  for(let j=0;j<radial;j++){face(curve.getPoint(0),new THREE.Vector3().fromBufferAttribute(positions,j),new THREE.Vector3().fromBufferAttribute(positions,j+1),0,.5,0,j/radial,0,(j+1)/radial);face(curve.getPoint(1),new THREE.Vector3().fromBufferAttribute(positions,segments*(radial+1)+j+1),new THREE.Vector3().fromBufferAttribute(positions,segments*(radial+1)+j),1,.5,1,(j+1)/radial,1,j/radial)}
  source.dispose();raw.dispose();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));return mesh(name,g,mat,parent)
 }
 // Chamfered stone doorstep seated cleanly onto the courtyard surface (+0.0175) and chamfered timber doorway frame.
 roundedBox('stone-doorstep-base',[.40,.036,-.30],[2.16,.052,1.16],stone,.014)
 const threshold=roundedBox('stone-doorstep',[.40,.076,-.31],[2.12,.128,1.12],stone,.022)
 for(const x of[-.46,1.26]){
  roundedBox('painted-door-jamb-'+x,[x,1.14,-.59],[.13,2.0,.17],jambBlue,.018)
  roundedBox('painted-jamb-base-'+x,[x,.21,-.59],[.155,.14,.195],jambBlue,.014)
 }
 roundedBox('painted-lintel',[.40,2.17,-.59],[1.85,.12,.17],lintelBlue,.018)
 roundedBox('painted-lintel-cap',[.40,2.24,-.58],[1.94,.048,.21],lintelBlue,.012)
 roundedBox('interior-wall',[.40,1.12,-.86],[1.6,1.96,.1],inside,.014)
 roundedBox('door-inner-floor',[.40,.17,-.62],[1.6,.06,.40],doorFloorWood,.012)
 for(const x of[-.33,1.13])roundedBox('door-inset-shadow-'+x,[x,1.12,-.75],[.045,1.9,.10],doorWood,.010)

 const branch=new THREE.Group();branch.name='decorated-willow';root.add(branch)
 const stem=mesh('willow-stem',new THREE.CylinderGeometry(.012,.018,1.10,20),willowCraft.barkStem,branch);stem.position.y=.30;applyWillowTwigShading(stem.geometry,'stem')
 const smoothMesh=(name:string,g:THREE.BufferGeometry,m:THREE.Material,parent:THREE.Object3D)=>{const o=new THREE.Mesh(g,m);o.name=name;o.castShadow=o.receiveShadow=true;parent.add(o);return o}
 for(const [i,side,height]of[[0,-1,.40],[1,1,.49],[2,-1,.64]]){
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,height,0),new THREE.Vector3(side*(.138-.018*i!),height+.105,.014+.014*i!),new THREE.Vector3(side*.21,height+.30,.02)])
  const fork=tube('willow-fork-'+i,curve,.008,willowCraft.barkFork,branch,14);applyWillowTwigShading(fork.geometry,'fork',i)
  for(let n=0;n<3;n++){const q=curve.getPoint(.40+n*.27);const bud=smoothMesh(`pussy-willow-${i}-${n}`,createPussyWillowCatkinGeometry(),catkinMat,branch);bud.position.set(q.x+side*.014,q.y,q.z+.014);bud.scale.set(.028-.002*n,.051-.004*n,.025-.002*n);bud.rotation.z=-side*(.55-.14*n)}
 }
 for(const [i,y]of[[0,.46],[1,.79]]){
  const x=i===0?-.13:.10,flower=new THREE.Group();flower.name='paper-flower-'+i;flower.position.set(x,y,.04);branch.add(flower)
  for(let petal=0;petal<5;petal++){const a=petal/5*Math.PI*2,o=smoothMesh(`paper-petal-${i}-${petal}`,createPaperCraftPetalGeometry(),i?paperFlowers.pink:paperFlowers.yellow,flower);o.position.set(Math.cos(a)*.052,Math.sin(a)*.052,0);o.rotation.set(0,-.10-.12*Math.sin(a+i!),a,'ZXY')}
  const centre=smoothMesh('paper-flower-centre-'+i,createPaperFlowerCenterGeometry(),paperFlowers.centre,flower);centre.position.set(0,0,.012)
  const tie=smoothMesh('paper-tie-'+i,createPaperTieRibbonGeometry(),i?paperFlowers.yellow:paperFlowers.pink,branch);tie.position.set(x,y-.09,.035);tie.rotation.z=i?.25:-.25
 }
 const makeHand=(name:string,kind:'stem'|'egg',cloth:THREE.Material)=>{
  const hand=new THREE.Group();hand.name=name;root.add(hand)
  const fingers=new THREE.Group();fingers.name=name+'-fingers';hand.add(fingers)
  const addPart=(partName:string,g:THREE.BufferGeometry,mat:THREE.Material,parent:THREE.Object3D,role:'skin'|'garment')=>{
   const o=new THREE.Mesh(g,mat);o.name=partName;o.castShadow=o.receiveShadow=true;applyStylizedHumanSurfaceHint(o,role);parent.add(o);return o
  }
  const isStem=kind==='stem'
  const back=isStem?.066:.146
  // Sculpted closed 2-manifold palm cradling the back (-Z) of the willow stem or chocolate egg.
  const palmGeo=createStylizedPalmGeometry({
   width:isStem?.162:.204,thickness:isStem?.062:.070,length:isStem?.205:.226,
   handedness:'right',palmUp:true,arch:.008,iterations:1,indexed:false,
  })
  // Rotate so palm face points toward +Z (toward held object) and palm length spans Y.
  palmGeo.rotateX(Math.PI/2)
  palmGeo.computeBoundingBox();palmGeo.computeBoundingSphere()
  const palm=addPart(name+'-palm',palmGeo,skin,hand,'skin')
  palm.position.set(isStem?.016:.014,-.004,-back)

  // Wrist connecting the palm smoothly into the rolled thick-walled sleeve cuff.
  const wristGeo=createStylizedForearmGeometry({
   length:isStem?.115:.125,wristRadiusX:isStem?.042:.048,wristRadiusY:isStem?.036:.042,
   elbowRadiusX:isStem?.048:.054,elbowRadiusY:isStem?.042:.048,fullness:.04,iterations:1,indexed:false,
  })
  wristGeo.rotateY(Math.PI/2)
  wristGeo.rotateZ(-.34)
  wristGeo.computeBoundingBox();wristGeo.computeBoundingSphere()
  const wrist=addPart(name+'-wrist',wristGeo,skin,hand,'skin')
  wrist.position.set(isStem?.068:.076,-.036,-back-.004)

  const cuffGeo=createStylizedSleeveCuffGeometry({
   length:isStem?.155:.165,cuffRadiusX:isStem?.062:.068,cuffRadiusY:isStem?.056:.062,
   sleeveRadiusX:isStem?.076:.084,sleeveRadiusY:isStem?.068:.076,wallThickness:.011,rolledLip:.007,foldDepth:.004,
   cavityDepthRatio:.48,iterations:1,indexed:false,
  })
  cuffGeo.rotateY(Math.PI/2)
  cuffGeo.rotateZ(-.34)
  cuffGeo.computeBoundingBox();cuffGeo.computeBoundingSphere()
  const cuff=addPart(name+'-cuff',cuffGeo,cloth,hand,'garment')
  cuff.position.set(isStem?.132:.142,-.064,-back-.006)

  // Four gently curved gripping fingers wrapping around +X from the palm back (-Z) while keeping
  // the +Z release channel wide clear for handover withdrawal without stem or egg penetration.
  const fingerYs=[-.066,-.022,.022,.066]
  const fingerRadii=[.0125,.0135,.0135,.013]
  for(let i=0;i<4;i++){
   const y=fingerYs[i]!
   const r=isStem?.039:.09*Math.sqrt(Math.max(0,1-(y/.13)**2))+.022
   const fr=fingerRadii[i]!
   // Wrap smoothly from palm back (-0.56*PI) around +X (0) toward front-right (+0.16*PI).
   const arcPts=Array.from({length:6},(_,j)=>{
    const u=j/5
    const a=-.56*Math.PI+u*(.72*Math.PI)
    const yDroop=u*.006*(i-1.5)
    return new THREE.Vector3(Math.cos(a)*r,y+yDroop,Math.sin(a)*r)
   })
   const fGeo=createStylizedFingerGeometry({
    curve:new THREE.CatmullRomCurve3(arcPts,false,'centripetal'),
    radiusX:fr,radiusY:fr*.96,lengthSegments:4,radialSegments:6,iterations:1,indexed:false,
   })
   addPart(name+'-finger-'+i,fGeo,skin,fingers,'skin')
  }

  // Opposing thumb cradling the opposite (-X) side of the willow stem or wrapped egg.
  const thumbR=isStem?.042:.108
  const thumbPts=Array.from({length:5},(_,j)=>{
   const u=j/4
   const a=-.62*Math.PI-u*(.52*Math.PI)
   return new THREE.Vector3(Math.cos(a)*thumbR,.048+u*.032,Math.sin(a)*thumbR)
  })
  const thumbGeo=createStylizedThumbGeometry({
   curve:new THREE.CatmullRomCurve3(thumbPts,false,'centripetal'),
   radiusX:.0155,radiusY:.0145,lengthSegments:3,radialSegments:6,iterations:1,indexed:false,
  })
  addPart(name+'-thumb',thumbGeo,skin,fingers,'skin')

  const open=(n:number)=>{
   fingers.scale.set(1+.5*n,1,1+.5*n)
   palm.position.z=-back-.04*n
   wrist.position.z=palm.position.z-.004
   cuff.position.z=palm.position.z-.006
  }
  open(0);return{root:hand,open}
 }
 const visitor=makeHand('visitor-hand','stem',yellowCuff),receiver=makeHand('receiving-hand','stem',blueCuff),giver=makeHand('gift-hand','egg',blueCuff)
 const childOrigin=new THREE.Vector3(-.68,.78,.66),childOffset=new THREE.Vector3(0,-.09,0),childRest=new THREE.Vector3(-1.02,.66,1.15),receiveOrigin=new THREE.Vector3(.73,.78,-.02),giftStart=new THREE.Vector3(.99,.83,.31)
 const receivingGrip=receiveOrigin.clone().add(new THREE.Vector3(0,.24,0)),receivingWait=receivingGrip.clone().add(new THREE.Vector3(0,0,-.30))
 const basket=new THREE.Group();basket.name='visitor-basket';basket.position.set(-.65,-.02,.82);root.add(basket)
 const base=mesh('basket-solid-base',new THREE.CylinderGeometry(1,1,.08,40),[willowCraft.baseSide,willowCraft.baseFloor],basket);base.position.y=.06;base.scale.set(.40,1,.30);applyBasketBaseGroupsAndShading(base.geometry)
 const uprightOrder=[0,1,2,1,0,2] as const
 for(let i=0;i<32;i++){const a=i/32*Math.PI*2,o=mesh('basket-upright-'+i,new THREE.CylinderGeometry(.012,.013,.20,16),willowCraft.uprights[uprightOrder[i%uprightOrder.length]!]!,basket);o.position.set(.41*Math.cos(a),.20,.31*Math.sin(a));applyBasketUprightShading(o.geometry,i)}
 for(let i=0;i<4;i++){const rim=mesh('basket-woven-ring-'+i,new THREE.TorusGeometry(.41,.014,14,56),willowCraft.rings[i]!,basket);rim.rotation.x=Math.PI/2;rim.scale.y=.31/.41;rim.position.y=.13+i*.055;applyBasketRingShading(rim.geometry,i)}
 const egg=new THREE.Group();egg.name='wrapped-chocolate-egg';root.add(egg)
 const eggBody=ball('foil-egg-body',[0,0,0],[.09,.13,.09],foil,egg)
 const seam=mesh('foil-egg-seam',new THREE.TorusGeometry(.0903,.003,12,48),paper,egg);seam.rotation.x=Math.PI/2;seam.userData.toonSurface={outline:false}
 const floorY=.08,eggEnd=new THREE.Vector3(basket.position.x,floorY+.13,basket.position.z)
 const lerp=(a:THREE.Vector3,b:THREE.Vector3,n:number)=>a.clone().lerp(b,THREE.MathUtils.clamp(n,0,1))
 const pose=(step:number,amount:number)=>{
  const t=step>=3?1:THREE.MathUtils.clamp(amount,0,1)
  branch.position.copy(childOrigin);branch.rotation.set(0,0,0);visitor.open(0);receiver.open(1);receiver.root.position.copy(receivingWait);giver.open(0);egg.position.copy(giftStart);giver.root.position.copy(giftStart)
  if(step===0)branch.rotation.z=-.34*Math.sin(t*Math.PI)
  else if(step===1){
   branch.position.copy(lerp(childOrigin,receiveOrigin,t/.70))
   receiver.root.position.copy(lerp(receivingWait,receivingGrip,(t-.70)/.10))
   receiver.open(1-THREE.MathUtils.clamp((t-.80)/.05,0,1))
  }
  else{branch.position.copy(receiveOrigin);receiver.root.position.copy(receivingGrip);receiver.open(0)}
  visitor.root.quaternion.copy(branch.quaternion);visitor.root.position.copy(childOffset).applyQuaternion(branch.quaternion).add(branch.position)
  if(step===1&&t>.85){
   visitor.open(THREE.MathUtils.clamp((t-.85)/.05,0,1))
   const grip=receiveOrigin.clone().add(childOffset),clear=grip.clone().add(new THREE.Vector3(0,0,-.30))
   if(t>.90&&t<.95)visitor.root.position.copy(lerp(grip,clear,(t-.90)/.05))
   else if(t>=.95)visitor.root.position.copy(lerp(clear,childRest,(t-.95)/.05))
  }
  else if(step>=2){visitor.root.position.copy(childRest);visitor.open(1)}
  if(step>=2){
   const high=giftStart.clone().setY(1.25),over=new THREE.Vector3(eggEnd.x,1.25,eggEnd.z)
   if(t<.25)egg.position.copy(lerp(giftStart,high,t/.25))
   else if(t<.60)egg.position.copy(lerp(high,over,(t-.25)/.35))
   else if(t<.80)egg.position.copy(lerp(over,eggEnd,(t-.60)/.20))
   else egg.position.copy(eggEnd)
   giver.root.position.copy(egg.position)
   if(t>=.80)giver.open(THREE.MathUtils.clamp((t-.80)/.10,0,1))
   if(t>=.90&&t<.95)giver.root.position.copy(lerp(eggEnd,eggEnd.clone().setY(.83),(t-.90)/.05))
   else if(t>=.95)giver.root.position.copy(lerp(eggEnd.clone().setY(.83),giftStart,(t-.95)/.05))
  }
  root.updateMatrixWorld(true)
 }
 pose(0,0)
 finishParts(root, 'finnish-virpominen', [
   [/^foil-egg-body$/, reflectMetal(0x9f234e, 0xec4876, 0xffbbc2) + 'col += .07*(wash(P.xy*21.)-.5);'],
   [/^paper-(petal|tie)/, 'col = mix(vec3(L),col,1.53)*(.86+.24*keyLight);'],
   [/^pussy-willow/, 'col += vec3(.21,.19,.11)*(.36+.64*keyLight);'],
   [/^basket-(upright|woven-ring|solid-base)/, 'col = col*vec3(1.14,.98,.83)+.1*keyLight;'],
   [/^painted-(door-jamb|jamb-base|lintel)/, tone(0x225363, 0x248e93, 0x99dfc2, '.69*keyLight+.2*P.y+.15') + woodGrain('P.yx', .55)],
 ])
 return{root,branch,stem,visitor,receiver,giver,egg,eggBody,basket,base,threshold,eggEnd,targets:[branch,branch,egg],roots:[branch,branch,egg],anchors:[[0,.40,0],[0,.40,0],[0,0,0]] as [number,number,number][],pose,dispose(){}}
}

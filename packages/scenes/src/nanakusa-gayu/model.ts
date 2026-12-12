import { roundedProfile } from '../rounded-profile'
import { finishParts, tone, woodGrain, polish } from '../named-mesh-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { bakeCreviceAO } from '@wbr/scene-runtime/prop-geometry'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import { createLivingPourStream, createVesselLiquid } from '@wbr/scene-runtime/vessel-liquid'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addContactShadow, addOfferingTable } from '../cozy-furniture'

/** Closed original vessels and serving motion; not a traditional utensil specification. */
export function createNanakusaModel() {
 const root=new THREE.Group();root.name='nanakusa-subject'
 const material=(color:number)=>new THREE.MeshStandardMaterial({color,roughness:.78})
 const makeFloatingLeaf=(key:string)=>{
  const mat=new THREE.MeshStandardMaterial({color:0x68965a,roughness:.78})
  const uniforms={uLeafTime:{value:0},uLeafAmp:{value:0}}
  mat.customProgramCacheKey=()=>`nanakusa-floating-leaf-v1:${key}`
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=`uniform float uLeafTime;\nuniform float uLeafAmp;\n`+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 wbrLeafWorld = modelMatrix * vec4(transformed, 1.0);
    float wbrLeafWave = sin(wbrLeafWorld.x * 15.0 + uLeafTime * 1.9) * cos(wbrLeafWorld.z * 13.0 - uLeafTime * 1.55);
    float wbrLeafRoll = cos(wbrLeafWorld.x * 11.0 - wbrLeafWorld.z * 12.0 + uLeafTime * 2.3);
    transformed.y += (wbrLeafWave * 0.65 + wbrLeafRoll * 0.35) * uLeafAmp;
   `)
  }
  return{mat,uniforms}
 }
 const potLeaf=makeFloatingLeaf('pot'),loadedLeaf=makeFloatingLeaf('loaded'),servedLeaf=makeFloatingLeaf('served')
 const porridge=createRitualMaterial({color:0xf7f0da,roughness:.44,clearcoat:.24,clearcoatRoughness:.32},{kind:'wet',strength:.35})
 const ceramic=material(0x5d8276),potCeramic=material(0x5d8276),cream=material(0xf7f0da),wood=material(0xc8925c),ladleHeadWood=material(0xc8925c),bowlMat=material(0x7cb0ac),light=material(0xe4ecdc)
 potCeramic.vertexColors=true;bowlMat.vertexColors=true;ladleHeadWood.vertexColors=true
 for(const timber of[wood,ladleHeadWood])applyCraftSurface(timber,{kind:'wood',strength:.35,axis:'y'})
 for(const vessel of[ceramic,potCeramic,bowlMat])applyCraftSurface(vessel,{kind:'ceramic',strength:.45})
 const closed=(source:THREE.BufferGeometry)=>{
  if(!source.getAttribute('normal'))source.computeVertexNormals()
  const g=source.index?source.toNonIndexed():source,p=g.getAttribute('position'),nAttr=g.getAttribute('normal'),values:number[]=[],normals:number[]=[];let volume=0
  for(let i=0;i<p.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);if(new THREE.Triangle(a,b,c).getArea()<=1e-12)continue;values.push(...a.toArray(),...b.toArray(),...c.toArray());if(nAttr){for(let k=0;k<3;k++)normals.push(nAttr.getX(i+k),nAttr.getY(i+k),nAttr.getZ(i+k))}volume+=a.dot(b.clone().cross(c))/6}
  if(volume<0){for(let i=0;i<values.length;i+=9)for(let k=0;k<3;k++){[values[i+3+k],values[i+6+k]]=[values[i+6+k]!,values[i+3+k]!];if(normals.length===values.length){const n0=normals[i+k]!,n1=normals[i+3+k]!,n2=normals[i+6+k]!;normals[i+k]=-n0;normals[i+3+k]=-n2;normals[i+6+k]=-n1}}}
  const result=new THREE.BufferGeometry();result.setAttribute('position',new THREE.Float32BufferAttribute(values,3));if(nAttr&&normals.length===values.length)result.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));else result.computeVertexNormals();if(g!==source)g.dispose();source.dispose();return result
 }
 const mesh=(name:string,g:THREE.BufferGeometry,m:THREE.Material,parent:THREE.Object3D=root)=>{const o=new THREE.Mesh(closed(g),m);o.name=name;o.castShadow=o.receiveShadow=true;parent.add(o);return o}
 const box=(name:string,size:[number,number,number],at:[number,number,number],m:THREE.Material,parent:THREE.Object3D=root)=>{const r=Math.min(.022,size[0]/3,size[1]/3,size[2]/3);const o=mesh(name,new RoundedBoxGeometry(size[0],size[1],size[2],3,r),m,parent);o.position.set(...at);return o}
 const lathe=(name:string,points:number[][],m:THREE.Material,parent:THREE.Object3D=root)=>mesh(name,new THREE.LatheGeometry(roundedProfile(points,.30,[1]),48),m,parent)
 const tube=(name:string,a:THREE.Vector3,b:THREE.Vector3,r:number,m:THREE.Material,parent:THREE.Object3D)=>{const o=mesh(name,new THREE.CylinderGeometry(r,r,a.distanceTo(b),20),m,parent);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());return o}
 const groundY=getEnvironmentSurfaceY('nanakusa-gayu')
 const tableBuild=addOfferingTable(root,{
  name:'serving-board',topName:'serving-board',width:2.84,depth:2.18,surfaceY:.07,thickness:.028,
  center:[.20,.01],groundY,finish:'birch',color:0xdfc49c,frameColor:0xc8925c,
  planks:3,breadboardEnds:true,legThickness:.085,legInset:.12,apron:false,stretchers:false,bevel:.010,
 })
 const seenBoardNames=new Map<string,number>()
 tableBuild.root.traverse(o=>{const n=seenBoardNames.get(o.name)??0;seenBoardNames.set(o.name,n+1);if(n>0)o.name=`${o.name}-${n}`})
 const board=tableBuild.top
 const pot=lathe('porridge-pot',[[0,0],[.50,0],[.65,.048],[.72,.21],[.74,.46],[.714,.65],[.73,.70],[.65,.70],[.67,.51],[.61,.13],[0,.13]],potCeramic);pot.position.set(-.55,.07,-.36)
 bakeCreviceAO(pot.geometry,{groundY:0,groundRange:.16,cavityCenter:[0,0],cavityRadius:.67,cavityTopY:.70,strength:.14,tint:0xb59aa4})
 for(const sign of[-1,1])box(`pot-handle-${sign}`,[.25,.11,.24],[-.55+sign*.82,.55,-.36],ceramic)
 const potBand=mesh('pot-rim-band',new THREE.TorusGeometry(.69,.012,14,56),light);potBand.rotation.x=Math.PI/2;potBand.position.set(-.55,.771,-.36);potBand.userData.toonSurface={outline:false}
 const bowl=lathe('receiving-bowl',[[0,0],[.25,0],[.37,.025],[.465,.162],[.486,.30],[.50,.37],[.46,.37],[.43,.25],[.34,.10],[0,.10]],bowlMat);bowl.position.set(.70,.07,.62)
 bakeCreviceAO(bowl.geometry,{groundY:0,groundRange:.08,cavityCenter:[0,0],cavityRadius:.46,cavityTopY:.37,strength:.14,tint:0xb59aa4})
 const bowlBand=mesh('bowl-rim-band',new THREE.TorusGeometry(.48,.012,14,56),light);bowlBand.rotation.x=Math.PI/2;bowlBand.position.set(.70,.441,.62);bowlBand.userData.toonSurface={outline:false}
 const stock=mesh('pot-porridge',new THREE.CylinderGeometry(.61,.61,1,40),porridge);stock.position.set(-.55,.39,-.36)
 const potLiquid=createVesselLiquid({
  preset:'herbal-porridge',radius:.608,radialSegments:14,angularSegments:44,deformMode:'gpu',
  color:0xf2ead2,edgeColor:0xfbf7e8,deepColor:0xd6c7a5,foamColor:0xfdfaf0,foamStrength:.30,
  opacity:1,roughness:.32,meniscusHeight:.022,maxAmplitude:.032,seed:1013,name:'pot-porridge-surface',
 })
 potLiquid.mesh.position.set(-.55,.58,-.36);root.add(potLiquid.mesh)
 const potGarnish=new THREE.Group();potGarnish.name='pot-rice-and-greens';root.add(potGarnish);potGarnish.position.set(-.55,.58,-.36)
 function garnish(parent:THREE.Object3D,prefix:string,radius:number,riceCount:number,greenCount:number,leafMat:THREE.Material,height=0){
  for(let i=0;i<riceCount+greenCount;i++){const a=i*2.3999632297,r=radius*Math.sqrt((i+.5)/(riceCount+greenCount)),green=i>=riceCount,o=mesh(`${prefix}-${green?'green':'rice'}-${i}`,new THREE.SphereGeometry(1,10,6),green?leafMat:cream,parent);o.position.set(Math.cos(a)*r,height+(green?.004:.008),Math.sin(a)*r);o.scale.set(green?.038:.017,green?.006:.009,green?.019:.035);o.rotation.y=a;o.userData.toonSurface={outline:false}}
 }
 garnish(potGarnish,'pot',.565,44,23,potLeaf.mat)
 const ladle=new THREE.Group();ladle.name='serving-ladle';root.add(ladle)
 const head=lathe('ladle-head',[[0,-.09],[.10,-.09],[.17,-.05],[.21,.025],[.22,.08],[.185,.08],[.17,.025],[.12,-.04],[0,-.055]],ladleHeadWood,ladle)
 bakeCreviceAO(head.geometry,{groundY:-.09,groundRange:.045,cavityCenter:[0,0],cavityRadius:.185,cavityTopY:.08,strength:.13,tint:0xb59aa4})
 const handle=tube('ladle-handle',new THREE.Vector3(0,.02,.16),new THREE.Vector3(0,.60,.98),.035,wood,ladle)
 const grip=mesh('ladle-grip',new THREE.SphereGeometry(1,18,12),wood,ladle);grip.position.set(0,.60,.98);grip.scale.set(.050,.045,.075);grip.quaternion.copy(handle.quaternion)
 const payload=new THREE.Group();payload.name='ladle-porridge';ladle.add(payload)
 lathe('ladle-loaded-porridge',[[0,-.052],[.09,-.034],[.145,0],[.158,.024],[0,.024]],porridge,payload)
 const ladleLiquid=createVesselLiquid({
  preset:'herbal-porridge',radius:.157,radialSegments:10,angularSegments:32,deformMode:'gpu',
  color:0xf2ead2,edgeColor:0xfbf7e8,deepColor:0xd6c7a5,foamColor:0xfdfaf0,foamStrength:.26,
  opacity:1,roughness:.32,meniscusHeight:.005,maxAmplitude:.012,seed:1021,name:'ladle-porridge-surface',
 })
 ladleLiquid.mesh.position.set(0,.0255,0);payload.add(ladleLiquid.mesh);ladleLiquid.trackContainer(ladle)
 garnish(payload,'loaded',.105,9,6,loadedLeaf.mat,.022)
 const spout=new THREE.Vector3(.23,.115,0),bend=new THREE.Vector3(.18,.115,0)
 const bridge=new THREE.Group();bridge.name='porridge-over-lip';ladle.add(bridge)
 const throat=mesh('porridge-throat',new THREE.CylinderGeometry(.025,.025,1,18),porridge,bridge)
 const outlet=tube('porridge-outlet',bend,spout,.025,porridge,bridge)
 const bendFood=mesh('porridge-bend',new THREE.SphereGeometry(.025,16,10),porridge,bridge);bendFood.position.copy(bend)
 const served=new THREE.Group();served.name='served-porridge';served.position.set(.70,.17,.62);root.add(served)
 const bowlSoup=mesh('bowl-porridge',new THREE.CylinderGeometry(.35,.31,1,40),porridge,served)
 const bowlLiquid=createVesselLiquid({
  preset:'herbal-porridge',radius:.350,radialSegments:14,angularSegments:40,deformMode:'gpu',
  color:0xf2ead2,edgeColor:0xfbf7e8,deepColor:0xd6c7a5,foamColor:0xfdfaf0,foamStrength:.30,
  opacity:1,roughness:.32,meniscusHeight:.014,maxAmplitude:.022,seed:1031,name:'bowl-porridge-surface',
 })
 served.add(bowlLiquid.mesh)
 const bowlGarnish=new THREE.Group();bowlGarnish.name='served-rice-and-greens';served.add(bowlGarnish);garnish(bowlGarnish,'served',.31,16,11,servedLeaf.mat)
 const stream=mesh('pouring-porridge',new THREE.CylinderGeometry(.014,.019,1,18),porridge)
 const pourStream=createLivingPourStream({
  preset:'herbal-porridge',topRadius:.027,bottomRadius:.018,segments:16,radialSegments:10,
  arcForward:.14,showSplashCrown:true,splashRadius:.066,color:0xf3ebd4,opacity:.96,roughness:.26,
  seed:1039,name:'pouring-porridge-stream',
 })
 root.add(pourStream.root)
 const park=new THREE.Vector3(1.38,0,-.85);ladle.rotation.x=.55;ladle.position.copy(park);root.updateMatrixWorld(true);park.y=.095-new THREE.Box3().setFromObject(head,true).min.y;ladle.position.copy(park);root.updateMatrixWorld(true)
 function lowest(o:THREE.Mesh){const p=o.geometry.getAttribute('position');let best=new THREE.Vector3(0,Infinity,0);for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);if(v.y<best.y)best=v}return best}
 const headPoint=lowest(head),tailPoint=lowest(grip)
 const rest=(name:string,p:THREE.Vector3,width:number)=>{
  const h=p.y-.07,b=Math.min(.004,h*.18),halfW=width/2-b
  const dip=Math.min(.0045,h*.22),lipX=Math.min(halfW*.58,.062)
  const shape=new THREE.Shape()
  shape.moveTo(-halfW,b)
  shape.lineTo(halfW,b)
  shape.lineTo(halfW,Math.max(b+.002,h-b-.004))
  shape.lineTo(lipX,h-b)
  shape.lineTo(lipX*.72,h-b)
  shape.quadraticCurveTo(0,h-b-dip,-lipX*.72,h-b)
  shape.lineTo(-lipX,h-b)
  shape.lineTo(-halfW,Math.max(b+.002,h-b-.004))
  shape.closePath()
  const extrudeDepth=Math.max(.01,.18-b*2)
  const g=new THREE.ExtrudeGeometry(shape,{depth:extrudeDepth,steps:1,curveSegments:8,bevelEnabled:true,bevelSegments:2,bevelSize:b,bevelThickness:b})
  g.translate(0,0,-extrudeDepth/2)
  const o=mesh(name,g,light);o.position.set(p.x,.07,p.z);return o
 }
 const headRest=rest('ladle-head-rest',headPoint,.24),tailRest=rest('ladle-tail-rest',tailPoint,.20)
 addContactShadow(root,{name:'porridge-pot-contact-ao',width:1.34,depth:1.34,y:.0718,center:[-.55,-.36],shape:'ellipse',opacity:.24})
 addContactShadow(root,{name:'receiving-bowl-contact-ao',width:.88,depth:.88,y:.0718,center:[.70,.62],shape:'ellipse',opacity:.22})
 addContactShadow(root,{name:'ladle-head-rest-contact-ao',width:.30,depth:.24,y:.0718,center:[headPoint.x,headPoint.z],shape:'rounded-rect',opacity:.18})
 addContactShadow(root,{name:'ladle-tail-rest-contact-ao',width:.26,depth:.24,y:.0718,center:[tailPoint.x,tailPoint.z],shape:'rounded-rect',opacity:.18})
 const potHead=new THREE.Vector3(-.55,.52,-.36),ready=new THREE.Vector3(.70,1.04,.62),parkHigh=new THREE.Vector3(park.x,1.12,park.z),v=new THREE.Vector3()
 const restPourStart=new THREE.Vector3(.70,.65,.62),restPourEnd=new THREE.Vector3(.70,.27,.62)
 const livePourStart=new THREE.Vector3().copy(restPourStart),livePourEnd=new THREE.Vector3().copy(restPourEnd)
 let livePourFlow=0,liquidClock=0,disposed=false
 const clamp=(n:number)=>THREE.MathUtils.clamp(n,0,1),mix=(a:THREE.Vector3,b:THREE.Vector3,t:number)=>ladle.position.copy(a).lerp(b,clamp(t))
 let received=0
 const bowlSurface=()=>.17+.10*received
 function pose(step:number,t:number){
  t=clamp(t);let taken=0;received=0;ladle.position.copy(park);ladle.rotation.set(.55,0,0);potGarnish.rotation.y=0
  if(step===0){
   if(t<.24){mix(park,parkHigh,t/.24);ladle.rotation.x=.55*(1-t/.24)}
   else if(t<.66){mix(parkHigh,new THREE.Vector3(potHead.x,1.12,potHead.z),(t-.24)/.42);ladle.rotation.x=0}
   else if(t<.86){mix(new THREE.Vector3(potHead.x,1.12,potHead.z),potHead,(t-.66)/.20);ladle.rotation.x=0}
   else{const a=(t-.86)/.14*Math.PI*2;ladle.position.copy(potHead).add(v.set(.12*Math.sin(a),0,.06*(1-Math.cos(a))));ladle.rotation.x=0;potGarnish.rotation.y=.20*Math.sin(a)}
  }else if(step===1){
   ladle.rotation.set(0,0,0);if(t<.4)mix(potHead,new THREE.Vector3(potHead.x,ready.y,potHead.z),t/.4);else mix(new THREE.Vector3(potHead.x,ready.y,potHead.z),ready,(t-.4)/.6)
   taken=clamp((ladle.position.y-potHead.y)/.08)
  }else if(step===2){
   taken=1;received=clamp((t-.34)/.36);ladle.position.copy(ready);ladle.rotation.set(0,0,-1.25*clamp(t/.4))
   if(t>=.70&&t<.82){const q=(t-.70)/.12;ladle.position.y=THREE.MathUtils.lerp(ready.y,parkHigh.y,q);ladle.rotation.z=-1.25*(1-q)}
   else if(t>=.82&&t<.92){const q=(t-.82)/.10;mix(new THREE.Vector3(ready.x,parkHigh.y,ready.z),parkHigh,q);ladle.rotation.set(.55*q,0,0)}
   else if(t>=.92){mix(parkHigh,park,(t-.92)/.08);ladle.rotation.set(.55,0,0)}
  }else if(step>=3){taken=received=1}
  const level=.58-.025*taken;stock.position.y=(.20+level-.002)/2;stock.scale.y=level-.202;potLiquid.mesh.position.y=level;potGarnish.position.y=level
  payload.visible=taken-received>1e-8;const portion=Math.cbrt(Math.max(1e-18,taken-received));payload.scale.setScalar(portion)
  served.visible=received>1e-8;const servingWidth=.90+.10*received;bowlSoup.scale.set(servingWidth,Math.max(1e-6,.098*received),servingWidth);bowlSoup.position.y=.049*received;bowlLiquid.mesh.position.y=.10*received;bowlLiquid.mesh.scale.set(servingWidth,Math.max(.01,received),servingWidth);bowlGarnish.position.y=.10*received;bowlGarnish.scale.set(servingWidth,received,servingWidth)
  stream.visible=step===2&&t>.34&&t<.70;bridge.visible=stream.visible
  const mouth=new THREE.Vector3(.10*portion,.025*portion,0),flow=stream.visible?Math.sqrt(Math.max(0,Math.sin(Math.PI*received))):0
  throat.position.copy(mouth).add(bend).multiplyScalar(.5);throat.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),bend.clone().sub(mouth).normalize());throat.scale.set(flow,mouth.distanceTo(bend),flow)
  outlet.scale.x=outlet.scale.z=flow;bendFood.scale.setScalar(flow)
  root.updateMatrixWorld(true)
  livePourFlow=flow
  if(stream.visible){
   const top=spout.clone().applyMatrix4(ladle.matrixWorld),bottom=bowlSurface()
   stream.position.set(top.x,(top.y+bottom)/2,top.z);stream.scale.set(flow,top.y-bottom,flow)
   livePourStart.copy(top);livePourEnd.set(top.x,bottom,top.z)
   pourStream.updateArc(livePourStart,livePourEnd,Math.max(.08,flow),0,true)
   pourStream.splashCrown.visible=false
  }else{
   stream.position.set(0,.10,0);stream.scale.set(1,1e-6,1)
   pourStream.updateArc(restPourStart,restPourEnd,1,0,true)
   pourStream.mesh.visible=false;pourStream.splashCrown.visible=false
  }
  root.updateMatrixWorld(true)
 }
 function updateLiquid(dt:number,reduced:boolean){
  const stepDt=Number.isFinite(dt)&&dt>0?Math.min(dt,.05):0
  if(!reduced)liquidClock+=stepDt
  potLiquid.update(stepDt,liquidClock,reduced)
  ladleLiquid.update(stepDt,liquidClock,reduced)
  bowlLiquid.update(stepDt,liquidClock,reduced)
  if(stream.visible){
   pourStream.updateArc(livePourStart,livePourEnd,Math.max(.08,livePourFlow),liquidClock,reduced)
   if(reduced)pourStream.splashCrown.visible=false
  }else{
   pourStream.mesh.visible=false;pourStream.splashCrown.visible=false
  }
  const potE=Math.hypot(potLiquid.state.sloshX,potLiquid.state.sloshZ)+potLiquid.state.activeRipples*.25+Math.abs(potLiquid.state.swirlVelocity)*.08
  const ladleE=Math.hypot(ladleLiquid.state.sloshX,ladleLiquid.state.sloshZ)+ladleLiquid.state.activeRipples*.22
  const bowlE=Math.hypot(bowlLiquid.state.sloshX,bowlLiquid.state.sloshZ)+bowlLiquid.state.activeRipples*.25
  potLeaf.uniforms.uLeafTime.value=reduced?0:liquidClock
  potLeaf.uniforms.uLeafAmp.value=reduced?0:THREE.MathUtils.clamp(.0028+potE*.0042,.0028,.0095)
  loadedLeaf.uniforms.uLeafTime.value=reduced?0:liquidClock
  loadedLeaf.uniforms.uLeafAmp.value=reduced?0:THREE.MathUtils.clamp(.0012+ladleE*.0026,.0012,.0045)
  servedLeaf.uniforms.uLeafTime.value=reduced?0:liquidClock
  servedLeaf.uniforms.uLeafAmp.value=reduced?0:THREE.MathUtils.clamp(.0022+bowlE*.0038,.0022,.0075)
 }
 function disturbPot(localX:number,localZ:number,swirl=0,ripple=.72){
  if(swirl)potLiquid.addSwirlImpulse(swirl)
  potLiquid.triggerRipple(localX,localZ,ripple)
  potLiquid.addTiltImpulse(localX*1.6,localZ*1.6)
 }
 function disturbLadle(ax:number,az:number,ripple=.65){
  ladleLiquid.addTiltImpulse(ax,az)
  ladleLiquid.triggerRipple(0,0,ripple)
 }
 function disturbBowl(localX:number,localZ:number,ripple=.82){
  bowlLiquid.triggerRipple(localX,localZ,ripple)
  bowlLiquid.addTiltImpulse(localX*2.4+.35,localZ*2.4-.28)
 }
 function resetLiquid(){
  liquidClock=0
  potLiquid.reset();ladleLiquid.reset();bowlLiquid.reset()
  potLeaf.uniforms.uLeafTime.value=0;potLeaf.uniforms.uLeafAmp.value=0
  loadedLeaf.uniforms.uLeafTime.value=0;loadedLeaf.uniforms.uLeafAmp.value=0
  servedLeaf.uniforms.uLeafTime.value=0;servedLeaf.uniforms.uLeafAmp.value=0
 }
 pose(0,0)
 finishParts(root, 'nanakusa-gayu', [
   [/^porridge-pot$/, tone(0x215258, 0x249487, 0xa9efc6, '.29*keyLight+.76*P.y/.7') + `
     col += .12*ribbon(P.y-.655,.009) + .034*(wash(P.xz*82.)-.5);
   ` + polish(.88)],
   [/^receiving-bowl$/, tone(0x216079, 0x43c0bb, 0xd5f9dd, '.5*keyLight+1.52*P.y') + `
     col *= .78+.22*smoothstep(.24,.44,length(P.xz));
     col += .12*ribbon(P.y-.339,.006);
   ` + polish(.91)],
   [/^pot-handle/, tone(0x1b464c, 0x248c7c, 0x82d7b9) + polish()],
   [/^ladle-head$/, tone(0x7f3621, 0xd98335, 0xffce70, 'keyLight+.74*P.y') + woodGrain('P.xz', 1.6)],
   [/^ladle-(handle|grip)$/, tone(0x6e341a, 0xd97931, 0xffce76) + woodGrain('P.yx', 2)],
   [/-green-/, tone(0x1d622e, 0x4eae39, 0xcde874)],
 ])
 return{
  root,board,pot,bowl,ladle,head,handle,headRest,tailRest,park,payload,stock,served,stream,spout,pose,bowlSurface,
  updateLiquid,disturbPot,disturbLadle,disturbBowl,resetLiquid,
  targets:[ladle,ladle,ladle],roots:[ladle,ladle,ladle],anchors:[[0,.42,.72],[0,.42,.72],[0,.42,.72]] as [number,number,number][],
  dispose(){
   if(disposed)return
   disposed=true
   potLiquid.dispose();ladleLiquid.dispose();bowlLiquid.dispose();pourStream.dispose()
  },
 }
}

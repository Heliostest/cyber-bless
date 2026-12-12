import { finishParts, tone, woodGrain, weave, polish, mineral } from '../named-mesh-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { bakeCreviceAO } from '@wbr/scene-runtime/prop-geometry'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addContactShadow } from '../cozy-furniture'

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z)
const smooth=(n:number)=>{const t=THREE.MathUtils.clamp(n,0,1);return t*t*(3-2*t)}

/** Original cutaway entrance; the coal gift crosses the actual opening into the host's hearth. */
export function createFirstFootingModel(){
 const root=new THREE.Group();root.name='first-footing-subject'
 const material=(color:number,roughness=.8,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness})
 const sandstone=material(0xd2c7ae),sandstoneAO=new THREE.MeshStandardMaterial({color:0xd2c7ae,roughness:.8,vertexColors:true}),edge=material(0xb0a896),floorWood=material(0xb89370),doorWood=material(0xb89370),mantelWood=material(0xb89370),grain=material(0x9a7b60),blueStone=material(0xa6c0c4),linen=material(0xe8dbc0),charcoal=new THREE.MeshStandardMaterial({color:0x3f4958,roughness:.58,metalness:.12,vertexColors:true}),iron=material(0x686a68,.54,.26),inside=new THREE.MeshStandardMaterial({color:0x66646a,roughness:.85,vertexColors:true})
 const woodGrainZ=grain.clone(),woodGrainY=grain.clone(),clothStripe=material(0xb6906c)
 applyCraftSurface(floorWood, { kind: 'wood', axis: 'z', strength: .4 })
 applyCraftSurface(doorWood, { kind: 'wood', axis: 'y', strength: .4 })
 applyCraftSurface(mantelWood, { kind: 'wood', axis: 'x', strength: .4 })
 applyCraftSurface(woodGrainZ, { kind: 'wood', axis: 'z', strength: .35 })
 applyCraftSurface(woodGrainY, { kind: 'wood', axis: 'y', strength: .35 })
 applyCraftSurface(linen, { kind: 'fabric', strength: .28 })
 applyCraftSurface(clothStripe, { kind: 'fabric', strength: .26 })
 applyCraftSurface(iron, { kind: 'metal', strength: .45 })
 applyCraftSurface(sandstone, { kind: 'stone', strength: .4 })
 applyCraftSurface(sandstoneAO, { kind: 'stone', strength: .4 })
 applyCraftSurface(edge, { kind: 'stone', strength: .38 })
 applyCraftSurface(blueStone, { kind: 'stone', strength: .4 })

 const solids:THREE.Mesh[]=[]
 const mesh=(name:string,geometry:THREE.BufferGeometry,mat:THREE.Material,parent:THREE.Object3D=root,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geometry,mat);m.name=name;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
 const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material,solid=true)=>{const m=mesh(name,new RoundedBoxGeometry(w,h,d,2,Math.min(.003,w/3,h/3,d/3)),mat,root,x,y,z);if(solid)solids.push(m);else m.userData.toonSurface={outline:false};return m}
 const rbox=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material,solid=true,radius=.014,ao?:{groundRange?:number;strength?:number;tint?:number})=>{const geom=new RoundedBoxGeometry(w,h,d,3,Math.min(radius,w/3,h/3,d/3));if(ao)bakeCreviceAO(geom,{groundY:-h/2,groundRange:ao.groundRange??Math.max(.03,h*.35),strength:ao.strength??.20,tint:ao.tint??0x62544a});const m=mesh(name,geom,mat,root,x,y,z);if(solid)solids.push(m);return m}
 rbox('outside-step',0,-.06,.85,3,.12,1.6,blueStone,true,.016)
 rbox('inside-floor',0,-.06,-.55,3,.12,1.2,floorWood,true,.014)
 for(let x=-1.45;x<1.5;x+=.25)box('floor-seam-'+x,x,.001,-.55,.008,.002,1.16,woodGrainZ,false)
 rbox('stone-threshold',.45,.045,.35,1.16,.09,.24,sandstoneAO,true,.014,{strength:.18})
 rbox('door-post-left',-.17,1.0,.35,.14,2,.24,edge,true,.014)
 rbox('door-post-right',1.07,1.0,.35,.14,2,.24,edge,true,.014)
 rbox('door-lintel',.45,2.03,.35,1.38,.16,.30,edge,true,.016)
 for(const x of[-.17,1.07])rbox('post-light-face-'+x,x,1.0,.477,.10,1.96,.014,sandstone,false,.004)
 // The door is already open: no closed sheet blocks the gift's inward path.
 rbox('open-door',1.25,.96,-.29,.10,1.92,1.02,doorWood,true,.012)
 for(const z of[-.64,-.39,-.14])box('door-board-'+z,1.307,.96,z,.014,1.82,.008,woodGrainY,false)
 const handle=mesh('open-door-handle',new THREE.TorusGeometry(.052,.012,12,32),iron,root,1.317,.88,.04);handle.rotation.y=Math.PI/2
 // Thin folded linen presentation cloth with woven side stripes and soft folded hem edges.
 rbox('coal-cloth',.36,.006,1.12,.80,.012,.68,linen,true,.004)
 for(const x of[-.01,.73])box('cloth-stripe-'+x,x,.0126,1.12,.012,.0015,.64,clothStripe,false)
 for(const z of[.805,1.435]){const hem=rbox('cloth-hem-'+z,.36,.0126,z,.76,.0018,.014,clothStripe,false,.0006);hem.userData.toonSurface={outline:false}}
 // Grounding contact AO beneath threshold, hearth, coal cloth, and entrance base (kept within scene framing bounds).
 const thresholdShadow=addContactShadow(root,{name:'threshold-contact-ao',width:1.22,depth:.30,y:.0018,center:[.45,.35],shape:'rounded-rect',opacity:.18})
 const ownedShadowMap=(thresholdShadow.material as THREE.MeshBasicMaterial).map!.clone()
 ownedShadowMap.needsUpdate=true
 ;(thresholdShadow.material as THREE.MeshBasicMaterial).map=ownedShadowMap
 const attachShadow=(opts:Parameters<typeof addContactShadow>[1])=>{const s=addContactShadow(root,opts);(s.material as THREE.MeshBasicMaterial).map=ownedShadowMap;return s}
 attachShadow({name:'hearth-contact-ao',width:1.36,depth:.82,y:.0018,center:[-.75,-.68],shape:'rounded-rect',opacity:.19})
 attachShadow({name:'coal-cloth-contact-ao',width:.86,depth:.74,y:.0018,center:[.36,1.12],shape:'rounded-rect',opacity:.15})
 attachShadow({name:'entrance-base-contact-ao',width:2.86,depth:2.48,y:-.118,center:[0,.20],shape:'rounded-rect',opacity:.14})
 // A bevelled, closed uneven lump with a genuinely planar base, rather than a black sphere.
 const outline=new THREE.Shape();[[-.21,-.17],[.07,-.21],[.26,-.10],[.22,.15],[.04,.21],[-.25,.12],[-.28,-.03]].forEach(([x,y],i)=>i?outline.lineTo(x!,y!):outline.moveTo(x!,y!));outline.closePath()
 const coalGeometry=new THREE.ExtrudeGeometry(outline,{depth:.29,bevelEnabled:true,bevelThickness:.025,bevelSize:.028,bevelSegments:2,steps:1});coalGeometry.rotateX(-Math.PI/2);coalGeometry.computeBoundingBox();coalGeometry.translate(0,-coalGeometry.boundingBox!.min.y,0);coalGeometry.computeBoundingBox()
 const facets=coalGeometry.getAttribute('position')
 // Slanted fracture planes converge above a flat resting face.
 for(let i=0;i<facets.count;i++){
  const x=facets.getX(i), y=facets.getY(i), z=facets.getZ(i), h=y/.34
  facets.setXYZ(i,x*(1-.22*h)+.026*h,y*(.85-.32*x+.19*z),z*(1-.15*h)-.04*h)
 }
 coalGeometry.computeVertexNormals();coalGeometry.computeBoundingBox()
 bakeCreviceAO(coalGeometry,{groundY:0,groundRange:.085,strength:.18,tint:0x2c3240})
 charcoal.flatShading=true
 const coal=mesh('first-foot-coal',coalGeometry,charcoal)
 const fireplaceX=-.75,backZ=-.97
 rbox('hearth-floor',fireplaceX,.06,-.68,1.30,.12,.76,sandstoneAO,true,.014,{strength:.20})
 rbox('hearth-back',fireplaceX,.52,backZ,1.30,.92,.12,inside,true,.012,{groundRange:.36,strength:.22,tint:0x3e343a})
 rbox('hearth-left',-1.34,.52,-.68,.12,.92,.70,edge,true,.014)
 rbox('hearth-right',-.16,.52,-.68,.12,.92,.70,edge,true,.014)
 rbox('hearth-lintel',fireplaceX,1.03,-.68,1.42,.16,.82,sandstoneAO,true,.016,{strength:.18})
 rbox('hearth-mantel',fireplaceX,1.14,-.68,1.52,.07,.91,mantelWood,true,.012)
 for(const y of[.29,.57,.85])for(const x of[-1.34,-.16])box('stone-course-'+x+'-'+y,x,y,-.319,.12,.014,.008,grain,false)
 // HDR-blooming warm amber-crimson ember coals surging warmly when the gift coal lands.
 const embers=new THREE.MeshStandardMaterial({color:0xd8764c,emissive:0xff6628,emissiveIntensity:1.34,roughness:.92})
 for(const [i,x,z]of[[0,-1.17,-.72],[1,-.36,-.75],[2,-1.17,-.48],[3,-.36,-.48],[4,-1.14,-.60],[5,-.38,-.61]]){const ember=mesh('ember-'+i,new THREE.SphereGeometry(.085,14,10),embers,root,x,.145,z);ember.scale.set(1,.28,.6);ember.userData.toonSurface={outline:false}}
 // These quiet flames are original visual staging, not a timed promise or a required ritual count.
 const flameMat=new THREE.MeshBasicMaterial({color:new THREE.Color(1.48,0.78,0.26),toneMapped:false}),flameCore=new THREE.MeshBasicMaterial({color:new THREE.Color(2.15,1.78,1.08),toneMapped:false})
 for(const [i,x,z]of[[0,-1.17,-.72],[1,-.36,-.74]]){const f=mesh('hearth-flame-'+i,new THREE.ConeGeometry(.07,.25,16),flameMat,root,x,.27,z);f.scale.z=.5;f.castShadow=false;f.userData.toonSurface={outline:false};const c=mesh('flame-core-'+i,new THREE.ConeGeometry(.036,.15,16),flameCore,root,x,.22,z+.018);c.scale.z=.5;c.castShadow=false;c.userData.toonSurface={outline:false}}
 const fireLight=new THREE.PointLight(0xffb664,1.12,3.6,1.7);fireLight.name='hearth-warm-light';fireLight.position.set(fireplaceX,.44,-.40);root.add(fireLight)
 const rest=V(.36,.012,1.12),held=V(.36,.87,1.12),through=V(.36,.50,-.02),front=V(-.75,.50,-.02),lower=V(-.75,.24,-.02),seat=V(-.75,.12,-.65)
 const pose=(step:number,n:number)=>{
  const t=THREE.MathUtils.clamp(n,0,1);if(t===1&&step<3){pose(step+1,0);return};coal.position.copy(rest);coal.rotation.set(0,0,0)
  if(step===0)coal.position.lerpVectors(rest,held,smooth(t))
  else if(step===1)coal.position.lerpVectors(held,through,smooth(t))
  else if(step===2){
   if(t<.40)coal.position.lerpVectors(through,front,smooth(t/.40))
   else if(t<.72)coal.position.lerpVectors(front,lower,smooth((t-.40)/.32))
   else coal.position.lerpVectors(lower,seat,smooth((t-.72)/.28))
  }else coal.position.copy(seat)
  root.updateMatrixWorld(true)
 }
 const setHearthWarmth=(warmth:number,breath=0)=>{
  const w=THREE.MathUtils.clamp(warmth,0,1)
  const b=THREE.MathUtils.clamp(breath,-0.15,0.15)
  embers.emissiveIntensity=(1.34+w*0.92)*(1+b)
  fireLight.intensity=(1.12+w*0.92)*(1+b*0.75)
  flameMat.color.setRGB((1.48+w*0.26)*(1+b*0.25),(0.78+w*0.14)*(1+b*0.20),(0.26+w*0.08)*(1+b*0.15))
  flameCore.color.setRGB((2.15+w*0.22)*(1+b*0.18),(1.78+w*0.18)*(1+b*0.15),(1.08+w*0.14)*(1+b*0.12))
 }
 pose(0,0)
 finishParts(root, 'scottish-first-footing', [
   [/^first-foot-coal$/, tone(0x15152c, 0x344366, 0x8396ac, '.57*keyLight+1.15*P.y+.11*N.x+.1', .81) +
     mineral('P.xy+vec2(.3,.8)*P.z', 1.8) + `
       float facet = wash(P.xz*vec2(16.,7.)+P.y*2.);
       col += vec3(.16,.17,.18)*smoothstep(.62,.88,facet);
       col += vec3(.25,.095,.045)*rim*rim + vec3(.17,.066,.021)*smoothstep(.12,.3,-P.x);
     ` + polish(.31)],
   [/^coal-cloth$/, tone(0x78453b, 0xd8955d, 0xffe2a7, '.64*keyLight+.36*L+.16') + weave('P.xz')],
   [/^(hearth-(lintel|floor)|stone-threshold)/, 'col += vec3(.23,.106,.03)*keyLight;' + mineral('P.xy')],
   [/^hearth-back/, 'col += vec3(.52,.15,.04)*(1.-smoothstep(-.36,.22,P.y));'],
   [/^hearth-mantel/, 'col += vec3(.11,.06,.02);' + woodGrain('P.xz')],
 ])
 return{root,coal,solids,seat,targets:[coal,coal,coal],roots:[coal,coal,coal],anchors:[[0,.23,.16],[0,.23,.16],[0,.23,.16]] as [number,number,number][],pose,setHearthWarmth,dispose(){fireLight.dispose();ownedShadowMap.dispose()}}
}

import { roundedProfile } from '../rounded-profile'
import { finishParts, tone, reflectMetal, polish } from '../named-mesh-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { addOfferingTable } from '../cozy-furniture'

const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z),R=.52,H=.24,half=Math.PI/6
const outline=()=>[new THREE.Vector2(0,0),...Array.from({length:33},(_,i)=>{const a=half-i*2*half/32;return new THREE.Vector2(R*Math.sin(a),R*Math.cos(a))})]
// This side-opening cavity is an authored way to reveal a baked-in coin after serving.
const uv=(u:number,v:number)=>new THREE.Vector2(.5*u-Math.sqrt(3)/2*v,Math.sqrt(3)/2*u+.5*v)
function footprint(notch=false){const p=outline();if(notch)p.splice(1,0,uv(.22,0),uv(.22,.21),uv(.44,.21),uv(.44,0));return p}
function prism(points:THREE.Vector2[],bottom:number,height:number,bevel=false){
 const shape=new THREE.Shape(points)
 const bt=bevel?Math.min(.008,height*.22):0
 const g=new THREE.ExtrudeGeometry(shape,{depth:height-bt*2,bevelEnabled:bevel,bevelThickness:bt,bevelSize:bevel?.0025:0,bevelSegments:bevel?3:0,steps:1,curveSegments:1})
 // Shape x/y becomes world x/-z; flip its second coordinate to preserve winding.
 g.rotateX(-Math.PI/2);g.scale(1,1,-1);const index=g.index;
 if(index){for(let i=0;i<index.count;i+=3){const b=index.getX(i+1);index.setX(i+1,index.getX(i+2));index.setX(i+2,b)}}else{for(const attribute of Object.values(g.attributes)){for(let i=0;i<attribute.count;i+=3)for(let k=0;k<attribute.itemSize;k++){const a=attribute.array,one=(i+1)*attribute.itemSize+k,two=(i+2)*attribute.itemSize+k,tmp=a[one]!;a[one]=a[two]!;a[two]=tmp}}}
 g.translate(0,bottom+bt,0);g.computeVertexNormals();g.computeBoundingBox();return g
}
function plateGeometry(_inner:number,outer:number){return new THREE.LatheGeometry(roundedProfile([[0,0],[outer-.024,0],[outer-.006,.004],[outer,.012],[outer,.021],[outer-.006,.027],[outer-.014,.028],[0,.028]],.32,[1,6]),64)}

/** Precut Vasilopita, a real supported cake server, a side cavity and a removable coin. */
export function createVasilopitaModel(){
 const root=new THREE.Group();root.name='vasilopita-subject';const subject=root
 const bread=new THREE.MeshStandardMaterial({color:0xf4cf8a,roughness:.90}),crust=new THREE.MeshStandardMaterial({color:0xd48e58,roughness:.84}),sugar=new THREE.MeshStandardMaterial({color:0xfff8e6,roughness:.94}),ceramic=new THREE.MeshStandardMaterial({color:0xf6f0de,roughness:.52}),blue=new THREE.MeshStandardMaterial({color:0x62b4b4,roughness:.66}),metal=new THREE.MeshStandardMaterial({color:0xd8e0dc,metalness:.32,roughness:.42,envMapIntensity:.44}),gold=new THREE.MeshStandardMaterial({color:0xf0cc74,metalness:.34,roughness:.42,envMapIntensity:.44})
 applyCraftSurface(ceramic,{kind:'ceramic',strength:.28})
 ;[metal,gold].forEach(material=>applyCraftSurface(material,{kind:'metal',strength:.28}))
 const make=(name:string,g:THREE.BufferGeometry,m:THREE.Material|THREE.Material[],parent:THREE.Object3D=root)=>{const mesh=new THREE.Mesh(g,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh}
 const tableBuild=addOfferingTable(root,{name:'vasilopita-table',topName:'vasilopita-table',width:3,depth:3,surfaceY:.50,thickness:.09,center:[0,.4],groundY:getEnvironmentSurfaceY('greek-vasilopita'),finish:'honey',color:0xcca070,frameColor:0xb08458,planks:4,breadboardEnds:true,legThickness:.14,legInset:.16,apron:true,stretchers:true,bevel:.018})
 const table=tableBuild.top
 const legs=tableBuild.root.children.filter(c=>c.name==='vasilopita-table-leg') as THREE.Mesh[]
 const seenTableNames=new Map<string,number>()
 tableBuild.root.traverse(o=>{const n=seenTableNames.get(o.name)??0;seenTableNames.set(o.name,n+1);if(n>0)o.name=`${o.name}-${n}`})
 const platter=make('vasilopita-platter',plateGeometry(.56,.67),ceramic);platter.position.set(-.58,.50,-.2)
 const familyPlate=make('vasilopita-family-plate',plateGeometry(.49,.59),ceramic);familyPlate.position.set(.65,.50,.2)
 const cake=new THREE.Group();cake.name='vasilopita-cake';cake.position.set(-.58,.528,-.2);root.add(cake)
 const pieces:THREE.Mesh[]=[];for(let i=1;i<6;i++){const piece=make('vasilopita-cake-piece-'+i,prism(footprint(),0,H,true),[crust,bread],cake);piece.rotation.y=i*Math.PI/3;pieces.push(piece)}
 const slice=new THREE.Group();slice.name='vasilopita-family-slice';root.add(slice)
 const sliceBottom=make('vasilopita-slice-bottom',prism(footprint(),0,.025),bread,slice)
 const sliceMiddle=make('vasilopita-slice-pocket',prism(footprint(true),.025,.20),bread,slice)
 const sliceTop=make('vasilopita-slice-top',prism(footprint(),.225,.015,true),crust,slice)
 // Thin closed sugar sectors sit on the actual top surfaces; no floating decals.
 for(let i=0;i<6;i++){const g=prism(outline().map(p=>p.clone().multiplyScalar(.91)),0,.0025);const m=make('vasilopita-sugar-'+i,g,sugar,i===0?slice:cake);m.position.y=H;m.rotation.y=i*Math.PI/3;m.userData.toonSurface={outline:false}}
 const server=new THREE.Group();server.name='vasilopita-server-root';root.add(server)
 const blade=make('vasilopita-server-blade',prism(outline().map(p=>p.clone().multiplyScalar(.92)),-.008,.008),metal,server)
 const neck=make('vasilopita-server-neck',new RoundedBoxGeometry(.045,.008,.20,3,.003),metal,server);neck.position.set(0,-.004,.55)
 const grip=make('vasilopita-grip',new THREE.LatheGeometry(roundedProfile([[0,-.175],[.03,-.17],[.045,-.13],[.044,-.01],[.035,.066],[.031,.147],[.021,.173],[0,.175]],.35),24),blue,server);grip.rotation.x=Math.PI/2;grip.position.set(0,.038,.79)
 const rivet=make('vasilopita-grip-rivet',new THREE.CylinderGeometry(.013,.013,.003,24),metal,server);rivet.position.set(0,.082,.79);rivet.userData.toonSurface={outline:false}
 const coin=make('vasilopita-coin',new THREE.CylinderGeometry(.09,.09,.008,48),gold,slice)
 const coinMark=make('vasilopita-coin-ring',new THREE.TorusGeometry(.064,.002,10,48),gold,coin);coinMark.rotation.x=Math.PI/2;coinMark.position.y=.004;coinMark.userData.toonSurface={outline:false}
 const outward=V(Math.sqrt(3)/2,0,-.5),upright=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),outward),flat=new THREE.Quaternion()
 // Seat the actual faceted coin on the cavity floor, including its rim geometry.
 coin.quaternion.copy(upright);root.updateMatrixWorld(true);const coinFloor=new THREE.Box3().setFromObject(coin,true).min.y
 const home=V(-.58,.536,-.2),lifted=home.clone().add(V(0,.34,0)),served=V(.65,.528,-.01),coinHome2=uv(.33,.10),coinHome=V(coinHome2.x,.025-coinFloor,coinHome2.y),coinEnd=V(1.03,.532,.24)
 const lerp=(a:THREE.Vector3,b:THREE.Vector3,t:number)=>a.clone().lerp(b,t)
 function pose(checkpoint:number,amount:number){
  if(checkpoint<3&&amount>=1){pose(checkpoint+1,0);return}
  const t=THREE.MathUtils.clamp(Number.isFinite(amount)?amount:0,0,1);slice.position.copy(home);server.position.copy(home);coin.position.copy(coinHome);coin.quaternion.copy(upright)
  if(checkpoint===0){slice.position.lerp(lifted,t);server.position.copy(slice.position)}
  else if(checkpoint===1){
   const over=served.clone().add(V(0,.348,0));
   if(t<=.45){slice.position.copy(lerp(lifted,over,t/.45));server.position.copy(slice.position)}
   else if(t<=.65){slice.position.copy(lerp(over,served.clone().add(V(0,.008,0)),(t-.45)/.2));server.position.copy(slice.position)}
   else{const u=(t-.65)/.35,drop=Math.max(0,(u-.8)/.2);slice.position.copy(served).add(V(0,.008*(1-drop),0));server.position.copy(served).add(V(0,.008,.86*Math.min(1,u/.8)));if(u>.8)server.position.y-=.028*drop}
  }else{
   slice.position.copy(served);server.position.copy(served).add(V(0,-.020,.86));
   const n=checkpoint>=3?1:t,worldHome=served.clone().add(coinHome),out=worldHome.clone().addScaledVector(outward,.22),raised=out.clone().add(V(0,.18,0));
   let p:THREE.Vector3;if(n<.35)p=lerp(worldHome,out,n/.35);else if(n<.55)p=lerp(out,raised,(n-.35)/.2);else if(n<.8)p=lerp(raised,coinEnd.clone().add(V(0,.18,0)),(n-.55)/.25);else p=lerp(coinEnd.clone().add(V(0,.18,0)),coinEnd,(n-.8)/.2)
   coin.position.copy(p.sub(served));
   coin.quaternion.slerp(flat,THREE.MathUtils.clamp((n-.55)/.25,0,1))
  }
  root.updateMatrixWorld(true)
 }
 pose(0,0)
 finishParts(root, 'greek-vasilopita', [
   [/^vasilopita-(cake-piece|slice-)/, `
     float crust = smoothstep(.18,.24,P.y)+.52*smoothstep(.44,.51,length(P.xz));
     float crumb = wash((P.xy+P.z*vec2(.94,.25))*95.);
     vec3 cake = mix(vec3(1.,.76,.36),vec3(.75,.28,.075),clamp(crust,0.,1.));
     col = mix(col,cake*(.79+.26*keyLight),.72)*(.89+.18*crumb-.16*smoothstep(.75,.88,crumb));
   `],
   [/-sugar-/, `
     float sugar = wash(P.xz*93.);
     float dust = smoothstep(.32,.49,length(P.xz)+.037*sugar);
     col *= mix(vec3(.99,.93,.82),vec3(.94,.66,.38),dust)*(.93+.1*sugar);
   `],
   [/^vasilopita-(platter|family-plate)/, tone(0x458b92, 0x84d0bc, 0xedf9cd, '.83*keyLight+.19*length(P.xz)') + polish(.63)],
   [/^vasilopita-coin/, reflectMetal(0xaa5321, 0xeea638, 0xffea74)],
   [/^vasilopita-(server|grip-rivet)/, reflectMetal(0x577586, 0x9ccade, 0xfff4d9)],
 ])
 return{root,subject,table,legs,platter,familyPlate,cake,pieces,slice,sliceBottom,sliceMiddle,sliceTop,server,blade,neck,grip,coin,coinMark,home,lifted,served,coinHome,coinEnd,outward,pose,targets:[grip,grip,coin],roots:[server,server,coin],anchors:[V(0,0,0),V(0,0,0),V(0,.004,0)]}
}

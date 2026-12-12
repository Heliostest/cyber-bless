import { finishParts, tone, weave } from '../named-mesh-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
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
import { addObjectCradle, addOfferingTable } from '../cozy-furniture'

// An original wafer and one complementary corner. The relief and fracture are
// product geometry, not a reproduction of a particular family or sacred image.
export const fracture: [number, number][] = [[.12,-.7],[.2,-.66],[.23,-.59],[.31,-.55],[.35,-.47],[.43,-.43],[.47,-.35],[.55,-.3]]
export const mainOutline: [number, number][] = [[-.55,-.7],...fracture,[.55,.7],[-.55,.7]]
export const pieceOutline: [number, number][] = [...fracture.slice().reverse(),[.55,-.7]]
const clamp = THREE.MathUtils.clamp
const smooth = (n: number) => { const t=clamp(n,0,1); return t*t*(3-2*t) }

function dedupeNames(root: THREE.Object3D) {
  const seen = new Map<string, number>()
  root.traverse(o => {
    const n = seen.get(o.name) ?? 0
    seen.set(o.name, n + 1)
    if (n > 0) o.name = `${o.name}-${n}`
  })
}

export function createOplatekModel() {
  const root=new THREE.Group();root.name='oplatek-subject'
  const GROUND_Y=getEnvironmentSurfaceY('polish-oplatek-sharing')
  // Festive wooden dining table and cream woven linen runner grounded cleanly at +0.0175 (product staging only).
  const tableBuild=addOfferingTable(root,{
    name:'oplatek-table',
    topName:'oplatek-table-top',
    width:3.10,
    depth:2.20,
    surfaceY:.86,
    thickness:.085,
    center:[.15,-.38],
    groundY:GROUND_Y,
    finish:'honey',
    color:0xc79868,
    frameColor:0x9f7652,
    planks:4,
    breadboardEnds:true,
    legThickness:.13,
    legInset:.14,
    apron:true,
    stretchers:true,
    bevel:.018,
  })
  const runnerBuild=addObjectCradle(root,{
    name:'oplatek-linen-runner',
    topName:'oplatek-linen-runner-top',
    width:2.56,
    depth:1.12,
    center:[.15,-.38],
    groundY:.86,
    surfaceY:.884,
    style:'pad',
    kind:'fabric',
    color:0xf4ead8,
    bevel:.009,
    roughness:.95,
    surfaceScale:1.5,
    surfaceStrength:.36,
  })
  const runnerHemMat=applyCraftSurface(new THREE.MeshStandardMaterial({color:0xe7dac2,roughness:.95}),{kind:'fabric',strength:.34,scale:1.5})
  for(const [idx,sz] of ([-1,1] as const).entries()){
    const hem=new THREE.Mesh(new RoundedBoxGeometry(2.50,.005,.040,3,.002),runnerHemMat)
    hem.name=`oplatek-linen-hem-${idx}`
    hem.position.set(0,.884-.86+.001,sz*.47)
    hem.castShadow=hem.receiveShadow=true
    hem.userData.toonSurface={outline:false}
    runnerBuild.root.add(hem)
  }
  for(const stand of [tableBuild.root,runnerBuild.root]){
    dedupeNames(stand)
    stand.traverse(o=>{if((o as THREE.Mesh).isMesh)o.userData.intentionalCrop=true})
  }
  const table=tableBuild.root,runner=runnerBuild.root
  const holder=new THREE.Group();holder.name='oplatek-holder';root.add(holder)
  const waferBody=new THREE.Group();waferBody.name='oplatek-wafer-body';holder.add(waferBody)
  const recipient=new THREE.Group();recipient.name='oplatek-recipient';root.add(recipient)
  const pieceCarrier=new THREE.Group();pieceCarrier.name='oplatek-piece-carrier';root.add(pieceCarrier)
  const wafer=new THREE.MeshStandardMaterial({color:0xfff6e0,roughness:.91})
  const relief=new THREE.MeshStandardMaterial({color:0xf8e9c8,roughness:.92})
  const skinA=createStylizedSkinMaterial({color:0xefb88d,tone:'warm-apricot',roughness:.85,scatterStrength:.12,name:'oplatek-giver-skin'})
  const skinB=createStylizedSkinMaterial({color:0xc88967,tone:'terracotta-warm',roughness:.85,scatterStrength:.12,name:'oplatek-receiver-skin'})
  const clothA=createStylizedGarmentMaterial({color:0x7da8aa,roughness:.94,fabricStrength:.28,axis:'z',name:'oplatek-giver-sleeve'})
  const clothB=createStylizedGarmentMaterial({color:0xc9746e,roughness:.94,fabricStrength:.28,axis:'z',name:'oplatek-receiver-sleeve'})
  function solid(points: [number,number][],depth:number,material:THREE.Material,name:string,bevel=0) {
    const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath()
    const inner=bevel>0?Math.max(1e-4,depth-bevel*2):depth
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:inner,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1})
    geometry.rotateX(-Math.PI/2);geometry.translate(0,-inner/2,0)
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;return mesh
  }
  const main=solid(mainOutline,.03,wafer,'oplatek-main');waferBody.add(main)
  const piece=solid(pieceOutline,.03,wafer,'oplatek-piece');pieceCarrier.add(piece)
  // Small closed embossed ribs and a star, on the unbroken central part.
  const star: [number,number][] = Array.from({length:16},(_,i)=>{const a=i*Math.PI/8, r=i%2?.061:i%4===0?.164:.105;return [Math.cos(a)*r,Math.sin(a)*r*1.17-.24]})
  const emblem=solid(star,.008,relief,'oplatek-star',.001);emblem.position.y=.019;emblem.userData.toonSurface={outline:false};waferBody.add(emblem)
  function box(parent:THREE.Object3D,name:string,size:[number,number,number],position:[number,number,number],material:THREE.Material,crop=false) {
    const r=Math.min(.0014,size[0]/3,size[1]/3,size[2]/3)
    const m=new THREE.Mesh(new RoundedBoxGeometry(size[0],size[1],size[2],2,r),material);m.name=name;m.position.set(...position);m.castShadow=m.receiveShadow=true;m.userData.intentionalCrop=crop;m.userData.toonSurface={outline:false};parent.add(m);return m
  }
  function part(parent:THREE.Object3D,name:string,geometry:THREE.BufferGeometry,position:[number,number,number],material:THREE.Material,role:'skin'|'garment',crop=false) {
    const m=new THREE.Mesh(geometry,material);m.name=name;m.position.set(...position);m.castShadow=m.receiveShadow=true;m.userData.intentionalCrop=crop;applyStylizedHumanSurfaceHint(m,role);parent.add(m);return m
  }
  for(const x of [-.49,.49])box(waferBody,'oplatek-rim-x-'+x,[.012,.006,x<0?1.14:.78],[x,.018,x<0?.06:.24],relief)
  for(const z of [-.64,.64])box(waferBody,'oplatek-rim-z-'+z,[z<0?.56:.98,.006,.012],[z<0?-.21:0,.018,z],relief)
  for(let i=0;i<3;i++)box(waferBody,'oplatek-line-'+i,[.41-i*.096,.003,.007-i*.001],[0,.0165,.165+i*.048],relief)
  function hand(parent:THREE.Group,label:string,skin:THREE.Material,cloth:THREE.Material,scale:number,yaw:number,center:[number,number,number]) {
    const g=new THREE.Group();g.name='oplatek-'+label+'-hand';g.position.set(...center);g.rotation.y=yaw;parent.add(g)
    // Warm Loop-subdivided palm and fingers gently cradle the wafer underside cleanly at y = -0.015;
    // wrist, forearm, and rolled cloth sleeve stay strictly below y = -0.015 so they never pierce the wafer.
    const palmW=.46*scale,palmH=.086,palmD=.38*scale
    const palmGeo=createStylizedPalmGeometry({
      width:palmW,thickness:palmH,length:palmD,handedness:'left',palmUp:true,arch:.010,flatContactFace:true,iterations:1,
    })
    part(g,'oplatek-'+label+'-palm',palmGeo,[0,-.015-palmH/2,0],skin,'skin')

    const fingerH=.068
    const fingerSpecs=[
      {len:.25*scale,rx:.047*scale,x:-.148*scale,z:-palmD*.38,splay:-.02},
      {len:.29*scale,rx:.049*scale,x:-.048*scale,z:-palmD*.40,splay:-.005},
      {len:.29*scale,rx:.049*scale,x:.052*scale,z:-palmD*.40,splay:.01},
      {len:.26*scale,rx:.048*scale,x:.155*scale,z:-palmD*.38,splay:.03},
    ]
    for(const [i,f] of fingerSpecs.entries()){
      const fGeo=createStylizedFingerGeometry({
        length:f.len,radiusX:f.rx,radiusY:.050,curl:.02,curlUp:true,splay:f.splay,flatTopY:fingerH/2,iterations:1,
      })
      const finger=part(g,'oplatek-'+label+'-finger-'+i,fGeo,[f.x,-.015-fingerH/2,f.z],skin,'skin')
      finger.rotation.y=(i-1.5)*.025
    }

    const thumbH=.068
    const thumbGeo=createStylizedThumbGeometry({
      length:.29*scale,radiusX:.054*scale,radiusY:.050,curl:.02,curlUp:true,opposition:.012*scale,flatTopY:thumbH/2,iterations:1,
    })
    const thumb=part(g,'oplatek-'+label+'-thumb',thumbGeo,[-.19*scale,-.015-thumbH/2,.08*scale],skin,'skin')
    thumb.rotation.y=.64

    // Wrist, forearm, and thick-walled rolled sleeve remain strictly below y = -0.015.
    const wristGeo=createStylizedForearmGeometry({
      length:.27*scale,wristRadiusX:.128*scale,wristRadiusY:.042,elbowRadiusX:.118*scale,elbowRadiusY:.044,fullness:.03,iterations:1,
    })
    part(g,'oplatek-'+label+'-wrist',wristGeo,[0,-.062,.10*scale],skin,'skin')

    const forearmGeo=createStylizedForearmGeometry({
      length:.62*scale,wristRadiusX:.118*scale,wristRadiusY:.044,elbowRadiusX:.138*scale,elbowRadiusY:.052,fullness:.06,iterations:1,
    })
    part(g,'oplatek-'+label+'-forearm',forearmGeo,[0,-.070,.28*scale],skin,'skin',true)

    const sleeveGeo=createStylizedSleeveCuffGeometry({
      length:.92*scale,cuffRadiusX:.162*scale,cuffRadiusY:.064,sleeveRadiusX:.184*scale,sleeveRadiusY:.072,
      wallThickness:.018*scale,rolledLip:.010*scale,foldDepth:.007*scale,cavityDepthRatio:.36,iterations:1,
    })
    part(g,'oplatek-'+label+'-sleeve',sleeveGeo,[0,-.092,.78*scale],cloth,'garment',true)
    return g
  }
  const holderHand=hand(holder,'giver',skinA,clothA,1.15,0,[-.15,0,.23])
  const recipientHand=hand(recipient,'receiver',skinB,clothB,.96,Math.PI*.75,[.47,0,-.56])
  function pose(step:number,n:number,_update=true) {
    if(n>=1&&step<3){pose(step+1,0,_update);return}
    const t=clamp(n,0,1),offer=step>0?1:smooth(t),reach=step>1?1:step===1?smooth(t/.38):0
    const breakOff=step>1?1:step===1?smooth((t-.42)/.58):0,away=step>2?1:step===2?smooth(t):0
    holder.position.set(-.12,1.35+.18*offer,.18-.28*offer)
    // Clear the main wafer horizontally before lifting the receiving fingers.
    const lift=.08*smooth((breakOff-.92)/.08)+.06*away
    pieceCarrier.position.copy(holder.position).add(new THREE.Vector3(.18*breakOff+.22*away,lift,-.13*breakOff-.30*away))
    recipient.position.copy(holder.position).add(new THREE.Vector3(.80*(1-reach)+.18*breakOff+.22*away,-.16*(1-reach)+lift,-.70*(1-reach)-.13*breakOff-.30*away))
    if(_update)root.updateMatrixWorld(true)
  }
  pose(0,0)
  finishParts(root, 'polish-oplatek-sharing', [
    [/^oplatek-(main|piece)$/, `
      float edge = min(.55-abs(P.x),.70-abs(P.z));
      float crumb = wash(P.xz*168.);
      vec3 wafer = mix(vec3(.79,.51,.26),vec3(1.,.91,.73),smoothstep(.0,.056,edge));
      col = mix(col,wafer,.77)*(.87+.12*keyLight+.087*(crumb-.5));
      col -= .095*smoothstep(.79,.94,crumb);
    `],
    [/^oplatek-(star|rim-|line-)/, tone(0x9f5b27, 0xd59c55, 0xffdaa0, '.77*keyLight+.09') + 'col += .046*rim;'],
    [/^oplatek-linen-(runner-bed|hem)/, tone(0x69838d, 0x9fbfbe, 0xdbe5cf, '.52*keyLight+.11*P.z+.21', .69) + weave('P.xz')],
    [/^oplatek-.*-sleeve/, 'col = mix(vec3(L),col,1.53);' + weave('P.xy')],
  ])
  return {root,table,runner,holder,recipient,main,piece,pieceCarrier,holderHand,recipientHand,pose,tick(_dt:number){},targets:[main,main,piece],roots:[waferBody,waferBody,piece],anchors:[new THREE.Vector3(-.25,.015,0),new THREE.Vector3(-.25,.015,0),new THREE.Vector3(.44,.015,-.59)]}
}

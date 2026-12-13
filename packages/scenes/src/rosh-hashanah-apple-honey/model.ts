import { finishParts, tone, polish } from '../named-mesh-finishes'
import { getEnvironmentSurfaceY } from '@wbr/scene-runtime'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'
import { createVesselLiquid } from '@wbr/scene-runtime/vessel-liquid'
import * as THREE from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { addRoundLowTable } from '../cozy-furniture'

// A prepared apple slice and honey dish; the return to the plate is product staging.
export function createAppleHoneyModel() {
  const root=new THREE.Group();root.name='apple-honey-root'
  const subject=new THREE.Group();subject.name='apple-honey-subject';root.add(subject)
  const mat=(color:string,roughness=.7)=>new THREE.MeshStandardMaterial({color,roughness,metalness:0})
  const cream=mat('#fbf0c8',.82),red=mat('#dd6454',.50),ceramic=mat('#fcf4e1',.54),blue=mat('#9cc2b8',.60),brown=mat('#8d6a4c'),green=mat('#85a868')
  for(const vessel of[ceramic,blue])applyCraftSurface(vessel,{kind:'ceramic',strength:.28})
  const honeyMaterial=createRitualMaterial({color:'#eab542',roughness:.24,metalness:0,transmission:.38,attenuationColor:'#eab542',attenuationDistance:.22},{kind:'honey',thickness:.16,strength:.38})
  const filmMaterial=createRitualMaterial({color:'#e8ae38',roughness:.22,metalness:0,transmission:.25,attenuationColor:'#e8ae38',attenuationDistance:.22},{kind:'honey',thickness:.006,strength:.25})
  // Remove only mathematically degenerate pole triangles while preserving smooth creased normals.
  const finish=(source:THREE.BufferGeometry)=>{
    const creased=toCreasedNormals(source,Math.PI*.38)
    const position=creased.getAttribute('position'),normal=creased.getAttribute('normal'),uv=creased.getAttribute('uv')
    const faces:number[]=[],normals:number[]=[],uvs:number[]=[]
    for(let i=0;i<position.count;i+=3){
      const p=[0,1,2].map(n=>new THREE.Vector3().fromBufferAttribute(position,i+n))
      if(new THREE.Triangle(p[0]!,p[1]!,p[2]!).getArea()>1e-12){
        for(let n=0;n<3;n++){
          const idx=i+n
          faces.push(p[n]!.x,p[n]!.y,p[n]!.z)
          normals.push(normal.getX(idx),normal.getY(idx),normal.getZ(idx))
          if(uv)uvs.push(uv.getX(idx),uv.getY(idx))
        }
      }
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(faces,3))
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3))
    if(uvs.length)geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2))
    geo.computeBoundingBox();geo.computeBoundingSphere()
    if(creased!==source)creased.dispose()
    source.dispose()
    return geo
  }
  const mesh=(name:string,geometry:THREE.BufferGeometry,material:THREE.Material,parent:THREE.Object3D)=>{
    const o=new THREE.Mesh(finish(geometry),material);o.name=name;o.castShadow=true;o.receiveShadow=true;parent.add(o);return o
  }
  const shape=(points:THREE.Vector2[])=>{const s=new THREE.Shape(points);s.closePath();return s}
  const extrude=(points:THREE.Vector2[],depth:number,z:number)=>new THREE.ExtrudeGeometry(shape(points),{depth,bevelEnabled:false,curveSegments:16}).translate(0,0,z)
  const lathe=(points:number[][])=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(p[0]!,p[1]!)),64)
  const boardBuild=addRoundLowTable(root,{
    name:'serving-board',topName:'serving-board',radius:1.43,radiusZ:1.01,surfaceY:.148,thickness:.056,
    center:[-.06,-.06],groundY:getEnvironmentSurfaceY('rosh-hashanah-apple-honey'),
    finish:'honey',color:'#d4af7e',frameColor:'#b38d62',legCount:4,legRadius:.054,apron:true,stretchers:false,segments:64,
  })
  const seenBoardNames=new Map<string,number>()
  boardBuild.root.traverse(o=>{const n=seenBoardNames.get(o.name)??0;seenBoardNames.set(o.name,n+1);if(n>0)o.name=`${o.name}-${n}`})
  const board=boardBuild.top
  const plate=mesh('apple-plate',lathe([[0,0],[.60,0],[.66,.025],[.66,.055],[.62,.055],[.59,.04],[0,.04]]),ceramic,root);plate.position.set(-.72,.148,.12)
  const bowl=mesh('honey-dish',lathe([[0,0],[.43,0],[.59,.10],[.62,.28],[.56,.28],[.42,.06],[0,.06]]),blue,root);bowl.position.set(.72,.148,-.04)
  const honeyRadius=.42+.14*(.22-.06)/(.28-.06)
  const honey=mesh('honey-volume',lathe([[0,.06],[.42,.06],[honeyRadius,.22],[0,.22]]),honeyMaterial,root);honey.position.copy(bowl.position);honey.castShadow=false
  const honeySurface=createVesselLiquid({
    preset:'viscous-honey',radius:honeyRadius-.002,radialSegments:16,angularSegments:48,deformMode:'gpu',
    color:0xeab13c,edgeColor:0xfde28c,deepColor:0xb87624,foamColor:0xfef0b8,foamStrength:.14,
    opacity:.88,roughness:.09,meniscusHeight:.024,maxAmplitude:.036,seed:7027,name:'honey-surface',
  })
  honeySurface.mesh.position.set(bowl.position.x,bowl.position.y+.221,bowl.position.z);root.add(honeySurface.mesh)
  const apple=new THREE.Group();apple.name='apple-slice';subject.add(apple)
  const arc=(radius:number)=>Array.from({length:49},(_,i)=>{const angle=Math.PI+Math.PI*i/48;return new THREE.Vector2(radius*Math.cos(angle),.08+radius*Math.sin(angle))})
  const outer=arc(.44),inner=arc(.416)
  const fleshOutline=[...inner,new THREE.Vector2(.25,.135),new THREE.Vector2(0,.06),new THREE.Vector2(-.25,.135)]
  const flesh=mesh('apple-flesh',extrude(fleshOutline,.12,-.06),cream,apple)
  const peel=mesh('apple-red-peel',extrude([...outer,...inner.slice().reverse()],.12,-.06),red,apple)
  for(const side of[-1,1]){
    const s=new THREE.Shape();s.absellipse(side*.115,-.025,.013,.025,0,Math.PI*2,false,side*.3)
    const seed=mesh('apple-seed-'+side,new THREE.ExtrudeGeometry(s,{depth:.005,bevelEnabled:false,curveSegments:18}).translate(0,0,.06),brown,apple)
    seed.userData.toonSurface={outline:false}
  }
  // At the completed dip the liquid reaches local y=-.232.
  const level=-.232,lower:THREE.Vector2[]=[]
  for(let i=0;i<outer.length-1;i++){const p=outer[i]!,q=outer[i+1]!
    if((p.y>level&&q.y<level)||(p.y<level&&q.y>level))lower.push(p.clone().lerp(q,(level-p.y)/(q.y-p.y)))
    if(q.y<=level)lower.push(q.clone())
  }
  const frontFilm=mesh('honey-film-front',extrude(lower,.006,.06),filmMaterial,apple)
  const backFilm=mesh('honey-film-back',extrude(lower,.006,-.066),filmMaterial,apple)
  const outerFilm=lower.map(p=>new THREE.Vector2(p.x*(.446/.44),.08+(p.y-.08)*(.446/.44)))
  const edgeFilm=mesh('honey-film-peel',extrude([...outerFilm,...lower.slice().reverse()],.12,-.06),filmMaterial,apple)
  const films=[frontFilm,backFilm,edgeFilm];films.forEach(m=>m.castShadow=false)
  const whole=new THREE.Group();whole.name='whole-apple';root.add(whole);whole.position.set(-.83,.418,-.73)
  const appleGeometry=new THREE.SphereGeometry(1,32,20),p=appleGeometry.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),angle=Math.atan2(z,x),theta=Math.acos(THREE.MathUtils.clamp(y,-1,1))
    const r=.254*(1+.15*y+.024*Math.cos(5*angle+.32*y)*(1-y*y))
    p.setXYZ(i,x*r,.29*y-.064*Math.exp(-theta*theta/.076)+.02*Math.exp(-((Math.PI-theta)**2)/.12),z*r)
  }
  const wholeBody=mesh('whole-apple-body',appleGeometry,red,whole)
  const stem=mesh('apple-stem',new THREE.CylinderGeometry(.013,.021,.164,20),brown,whole);stem.position.set(.008,.30,0);stem.rotation.z=-.24
  const blade=new THREE.Shape();blade.moveTo(0,0);blade.bezierCurveTo(.056,.098,.142,.036,.227,.041);blade.bezierCurveTo(.128,-.012,.072,-.049,0,0)
  const leaf=mesh('apple-leaf',new THREE.ExtrudeGeometry(blade,{depth:.004,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2,curveSegments:16}).translate(0,0,-.002),green,whole);leaf.position.set(.021,.35,0);leaf.rotation.x=-.7
  const lerp=THREE.MathUtils.lerp
  const pose=(step:number,amount:number)=>{
    const t=THREE.MathUtils.clamp(Number.isFinite(amount)?amount:0,0,1)
    apple.rotation.set(0,0,0)
    if(step===0){
      if(t<.4){const u=t/.4;apple.position.set(-.72,lerp(.248,.95,u),.12);apple.rotation.x=lerp(-Math.PI/2,0,u)}
      else{const u=(t-.4)/.6;apple.position.set(lerp(-.72,.72,u),.95+Math.sin(Math.PI*u)*.05,lerp(.12,-.04,u))}
    }else if(step===1)apple.position.set(.72,lerp(.95,.60,t),-.04)
    else if(step===2){
      if(t<.38)apple.position.set(.72,lerp(.60,1,t/.38),-.04)
      else if(t<.78){const u=(t-.38)/.4;apple.position.set(lerp(.72,-.72,u),1,lerp(-.04,.12,u))}
      else{const u=(t-.78)/.22;apple.position.set(-.72,lerp(1,.254,u),.12);apple.rotation.x=lerp(0,-Math.PI/2,u)}
    }else{apple.position.set(-.72,.254,.12);apple.rotation.x=-Math.PI/2}
    films.forEach(m=>m.visible=step>1||(step===1&&t===1))
    root.updateMatrixWorld(true)
  }
  pose(0,0)
  let liquidClock=0,disposed=false
  const updateLiquid=(dt:number,reduced:boolean)=>{
    const stepDt=Number.isFinite(dt)&&dt>0?Math.min(dt,.05):0
    if(!reduced)liquidClock+=stepDt
    honeySurface.update(stepDt,liquidClock,reduced)
  }
  const dipHoney=(depth:number,localX=0,localZ=0)=>{
    honeySurface.addDipDepression(localX,localZ,depth,honeyRadius*.48)
    honeySurface.addTiltImpulse(depth>0?.48:-.42,depth>0?-.32:.36)
    if(depth<0)honeySurface.triggerRipple(localX,localZ,.76)
  }
  const resetLiquid=()=>{liquidClock=0;honeySurface.reset()}
  finishParts(root, 'rosh-hashanah-apple-honey', [
    [/^(apple-red-peel|whole-apple-body)/, tone(0x88162a, 0xec2820, 0xff9c44, '.58*keyLight+.17+.94*P.y') + `
      float freckle = wash(112.*(P.xy+P.z*vec2(.43,.82)));
      col += vec3(.11,.22,.09)*smoothstep(.79,.96,freckle);
    ` + polish(1.05)],
    [/^apple-flesh/, tone(0xf69350, 0xffdf8c, 0xfffccf, '.69+.86*P.y+.18*keyLight') + 'col += .04*(wash(P.xy*64.)-.5);' + polish(.32)],
    [/^honey-dish/, tone(0x175660, 0x2cafab, 0xb8f1da, '.42*keyLight+2.3*P.y') + polish(.85)],
    [/^apple-plate/, 'col *= mix(vec3(.77,.89,.8),vec3(1.),smoothstep(.29,.50,length(P.xz)));' + polish(.62)],
  ])
  return {
    root,subject,apple,flesh,peel,films,whole,wholeBody,board,plate,bowl,honey,honeySurface:honeySurface.mesh,honeyRadius:honeyRadius-.002,
    targets:[apple,apple,apple],roots:[apple,apple,apple],anchors:[[0,-.13,.06],[0,-.13,.06],[0,-.13,.06]] as [number,number,number][],
    pose,updateLiquid,dipHoney,resetLiquid,
    dispose:()=>{if(disposed)return;disposed=true;honeySurface.dispose()},
  }
}

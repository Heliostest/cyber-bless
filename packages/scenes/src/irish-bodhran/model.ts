import { turnedSolid } from '../turned-solid'
import * as subjectFinish from '../part-finishes'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'

/** Original assisted frame drum; no force, skin or acoustic simulation. */
export function createBodhranModel(){
 const subject=new THREE.Group();subject.name='bodhran-subject'
 const tipper=new THREE.Group();tipper.name='bodhran-tipper';subject.add(tipper)
 const wood=new THREE.MeshStandardMaterial({color:'#d09f6d',roughness:.78}),cut=new THREE.MeshStandardMaterial({color:'#e9cb9b',roughness:.80}),dark=new THREE.MeshStandardMaterial({color:'#9b745a',roughness:.74})
 const skin=createRitualMaterial({color:'#f7e6be',roughness:.96}, { kind: 'skin', strength: .12, thickness: .018, fiber: false }),green=new THREE.MeshStandardMaterial({color:'#6fa08c',roughness:.74})
 const mesh=(name:string,g:THREE.BufferGeometry,mat:THREE.Material,parent:THREE.Object3D=subject)=>{const o=new THREE.Mesh(g,mat);o.name=name;o.castShadow=o.receiveShadow=true;parent.add(o);return o}
 const ring=(name:string,inner:number,outer:number,back:number,front:number,mat:THREE.Material)=>{const c=Math.min(.006,(outer-inner)/4,(front-back)/4);const g=new THREE.LatheGeometry([[inner+c,back],[outer-c,back],[outer,back+c],[outer,front-c],[outer-c,front],[inner+c,front],[inner,front-c],[inner,back+c],[inner+c,back]].map(([r,z])=>new THREE.Vector2(r!,z!)),64);g.rotateX(Math.PI/2);return mesh(name,g,mat)}
 const frame=ring('bodhran-frame',.86,1,-.12,.12,wood)
 const headGeometry=new THREE.CylinderGeometry(.9,.9,.018,64);headGeometry.rotateX(Math.PI/2)
 const head=mesh('bodhran-head',headGeometry,skin);head.position.z=.125
 const rim=ring('bodhran-rim',.875,.995,.11,.15,green)
 const braces=[0,1].map(i=>{const bar=mesh('bodhran-back-brace-'+i,new RoundedBoxGeometry(1.9,.07,.07,3,.012),cut);bar.position.z=-.07-.01*i;bar.rotation.z=i*Math.PI/2;return bar})
 const rodGeometry=turnedSolid([[.031,-.46],[.036,-.395],[.032,-.347],[.024,-.24],[.021,-.10],[.024,0],[.021,.10],[.024,.24],[.032,.347],[.036,.395],[.031,.46]],24);rodGeometry.rotateZ(Math.PI/2)
 const rod=mesh('bodhran-tipper-rod',rodGeometry,cut,tipper)
 const left=mesh('bodhran-tip-left',new THREE.SphereGeometry(.075,24,16),dark,tipper);left.position.x=-.46
 const right=mesh('bodhran-tip-right',new THREE.SphereGeometry(.075,24,16),dark,tipper);right.position.x=.46
 const tipperMeshes=[rod,left,right],v=new THREE.Vector3()
 headGeometry.computeBoundingBox();const headFront=head.position.z+headGeometry.boundingBox!.max.z
 function pose(step:number,n:number){
  const t=THREE.MathUtils.clamp(Number.isFinite(n)?n:0,0,1),pulse=step<2&&t!==0&&t!==1?Math.sin(Math.PI*t):0
  subject.position.y=0;subject.rotation.z=step<2?0:step===2?.35*t:.35
  tipper.rotation.y=(step===1?-1:1)*.65*pulse;tipper.position.set(0,.1,0);subject.updateMatrixWorld(true)
  let minZ=Infinity
  for(const o of tipperMeshes){const p=o.geometry.attributes.position!;for(let i=0;i<p.count;i++)minZ=Math.min(minZ,v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).z)}
  // Real rigid vertices stay in front of the skin; opposite ends touch at midstroke.
  tipper.position.z=headFront-minZ+.25*(1-pulse);subject.updateMatrixWorld(true)
  let minY=Infinity;const p=frame.geometry.attributes.position!;for(let i=0;i<p.count;i++)minY=Math.min(minY,v.fromBufferAttribute(p,i).applyMatrix4(frame.matrixWorld).y)
  subject.position.y=-minY;subject.updateMatrixWorld(true)
 }
 pose(0,0)
 subjectFinish.apply(subject, 'irish-bodhran-surface', [
   [skin, `
     float radius=length(P.xy);
     float pores=wash(P.xy*120.)-.5;
     vec3 hide=mix(vec3(1.,.96,.80),vec3(.76,.45,.24),.54*radius*radius+.33*smoothstep(.79,.88,radius));
     col=mix(col,hide,.72)+.052*pores+.065*(wash(P.xy*6.)-.5);
   `],
   [green, subjectFinish.dye(0x0d5b5a, 0x6dbb94, '.52+.5*P.y') + `
     col+=.14*ribbon(length(P.xy)-.956,.008);
   `],
   [cut, subjectFinish.timber('x', 0xb5763d, 0xffe597)],
   [dark, subjectFinish.timber('x', 0x67321f, 0xd0783b) + subjectFinish.polish],
 ])
 return{subject,tipper,frame,head,rim,braces,rod,left,right,headFront,tipperMeshes,pose,targets:[right,left,rim],roots:[right,left,rim],anchors:[[0,.025,.06],[0,.025,.06],[.95,.1,.151]] as [number,number,number][]}
}

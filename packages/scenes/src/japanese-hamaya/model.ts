import { finishParts, tone, reflectMetal, woodGrain } from '../named-mesh-finishes'
import { applyCraftSurface } from '@wbr/scene-runtime/craft-surfaces'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Original display geometry; no shrine insignia or replica measurements.
export function createJapaneseHamayaModel(){
 const root=new THREE.Group();root.name='japanese-hamaya-root'
 const subject=new THREE.Group();subject.name='japanese-hamaya-subject';root.add(subject)
 const arrow=new THREE.Group();arrow.name='hamaya-arrow';subject.add(arrow)
 const wood=new THREE.MeshStandardMaterial({color:0xe4c68e,roughness:.66}),dark=new THREE.MeshStandardMaterial({color:0xa0805c,roughness:.74}),standY=new THREE.MeshStandardMaterial({color:0xc69968,roughness:.72}),standX=new THREE.MeshStandardMaterial({color:0xd0a474,roughness:.74}),standZ=new THREE.MeshStandardMaterial({color:0xb88b5c,roughness:.74}),cream=new THREE.MeshStandardMaterial({color:0xfffaf0,roughness:.82}),rib=new THREE.MeshStandardMaterial({color:0xdccfae,roughness:.74}),red=new THREE.MeshStandardMaterial({color:0xc8554d,roughness:.76}),gold=new THREE.MeshStandardMaterial({color:0xe6be68,metalness:.38,roughness:.40})
 const bluntWood=applyCraftSurface(dark.clone(),{kind:'wood',strength:.28,axis:'y'})
 const bellClapper=applyCraftSurface(dark.clone(),{kind:'metal',strength:.30})
 applyCraftSurface(wood,{kind:'wood',strength:.28,axis:'y'})
 applyCraftSurface(standY,{kind:'wood',strength:.30,axis:'y'})
 applyCraftSurface(standX,{kind:'wood',strength:.30,axis:'x'})
 applyCraftSurface(standZ,{kind:'wood',strength:.30,axis:'z'})
 applyCraftSurface(gold,{kind:'metal',strength:.28})
 applyCraftSurface(red,{kind:'cord',strength:.24})
 const mesh=(parent:THREE.Object3D,name:string,g:THREE.BufferGeometry,mat:THREE.Material,x=0,y=0,z=0)=>{const m=new THREE.Mesh(g,mat);m.name=name;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
 const box=(name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material=standY,bevel=.010)=>mesh(subject,name,new RoundedBoxGeometry(w,h,d,3,Math.min(bevel,w/3,h/3,d/3)),mat,x,y,z)
 // Twin chamfered wooden U-cradle stands grounded directly on the courtyard with joined lower stretchers.
 const cradle=(kind:string,i:number,x:number,top:number,z:number)=>{
  box('hamaya-'+kind+'-shoe-'+i,.34,.055,.40,x,-.0725,z,standZ,.012)
  box('hamaya-'+kind+'-foot-'+i,.30,.18,.34,x,-.01,z,standZ,.014)
  box('hamaya-'+kind+'-post-'+i,.085,top-.12,.085,x,(top-.12)/2+.08,z,standY,.012)
  box('hamaya-'+kind+'-seat-'+i,.12,.04,.24,x,top-.02,z,standX,.008)
  for(const side of[-1,1])box('hamaya-'+kind+'-lip-'+i+'-'+side,.12,.09,.045,x,top+.045,z+side*.0975,standY,.008)
 }
 for(const[i,x]of[-.65,.05].entries()){cradle('low',i,-.65+x,.45,.70);cradle('high',i,.65+x,.98,0)}
 box('hamaya-low-rail',.70,.055,.065,-.95,.14,.70,standX,.010)
 box('hamaya-high-rail',.70,.065,.065,.35,.26,0,standX,.010)
 const shaft=mesh(arrow,'hamaya-shaft',new THREE.CylinderGeometry(.04,.04,2.4,40),wood);shaft.rotation.z=-Math.PI/2
 const cap=mesh(arrow,'hamaya-blunt-end',new THREE.CylinderGeometry(.049,.049,.10,40),bluntWood,-1.25);cap.rotation.z=-Math.PI/2
 const end=mesh(arrow,'hamaya-tail-cap',new THREE.SphereGeometry(.042,24,16),wood,1.2);end.scale.x=.5
 // Closed shallow vanes attach along the central shaft. Rib lines are decorative, not textural cut-outs.
 const outline=new THREE.Shape();outline.moveTo(.38,0);outline.bezierCurveTo(.49,.17,.84,.30,1.16,.22);outline.lineTo(1.19,.04);outline.bezierCurveTo(1.16,-.13,.70,-.23,.38,0)
 const featherGeometry=new THREE.ExtrudeGeometry(outline,{depth:.012,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:3,steps:1,curveSegments:28});featherGeometry.translate(0,0,-.006)
 mesh(arrow,'hamaya-feather-front',featherGeometry,cream)
 const other=mesh(arrow,'hamaya-feather-side',featherGeometry,cream);other.rotation.x=Math.PI/2
 const tube=(parent:THREE.Object3D,name:string,points:THREE.Vector3[],radius:number,mat:THREE.Material)=>mesh(parent,name,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),Math.max(16,points.length*6),radius,10,false),mat)
 for(let i=0;i<10;i++){const x=.50+i*.062;for(const side of[-1,1]){const r=tube(arrow,'hamaya-vane-rib-'+i+'-'+side,[new THREE.Vector3(x,0,.0105),new THREE.Vector3(x+.035,side*.025,.0105),new THREE.Vector3(x+.07,side*(side>0?.12:.04),.0105)],.002,rib);r.userData.toonSurface={outline:false}}}
 for(const x of[.39,1.15]){const b=mesh(arrow,'hamaya-feather-binding-'+x,new THREE.CylinderGeometry(.045,.045,.06,32),red,x);b.rotation.z=-Math.PI/2}
 // Red binding and attached closed suspension loop; cup bell stays attached through the whole rigid translation.
 const wrap=mesh(arrow,'hamaya-cord-wrap',new THREE.TorusGeometry(.043,.009,14,44),red,.27);wrap.rotation.y=Math.PI/2
 tube(arrow,'hamaya-cord',[new THREE.Vector3(.27,-.035,.025),new THREE.Vector3(.28,-.11,.06),new THREE.Vector3(.27,-.17,.055)],.009,red)
 const bellRing=mesh(arrow,'hamaya-bell-ring',new THREE.TorusGeometry(.022,.007,12,36),gold,.27,-.174,.055)
 const profile=[new THREE.Vector2(0,0),new THREE.Vector2(.016,0),new THREE.Vector2(.029,-.004),new THREE.Vector2(.039,-.013),new THREE.Vector2(.046,-.029),new THREE.Vector2(.051,-.060),new THREE.Vector2(.056,-.074),new THREE.Vector2(.064,-.082),new THREE.Vector2(.060,-.088),new THREE.Vector2(.054,-.088),new THREE.Vector2(.046,-.072),new THREE.Vector2(.037,-.031),new THREE.Vector2(.019,-.008),new THREE.Vector2(0,-.008)]
 mesh(arrow,'hamaya-bell-shell',new THREE.LatheGeometry(profile,44),gold,.27,-.198,.055)
 mesh(arrow,'hamaya-bell-stem',new THREE.CylinderGeometry(.004,.004,.054,16),gold,.27,-.231,.055)
 mesh(arrow,'hamaya-bell-clapper',new THREE.SphereGeometry(.016,20,14),bellClapper,.27,-.266,.055)
 const checkpoints=[[-.65,.49,.70],[-.65,1.40,.70],[.65,1.40,0],[.65,1.02,0]]as const
 function pose(step:number,n:number){const s=THREE.MathUtils.clamp(Math.floor(step),0,3),t=THREE.MathUtils.clamp(n,0,1),a=checkpoints[s]!,b=checkpoints[Math.min(s+1,3)]!;arrow.position.set(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t);root.updateMatrixWorld(true)}
 pose(0,0)
 finishParts(root, 'japanese-hamaya', [
   [/^hamaya-(shaft|tail-cap)/, tone(0x975223, 0xe69a3e, 0xffdd77, '.78*keyLight+.18*P.y+.15') + woodGrain('P.yx', 1.56)],
   [/^hamaya-(feather-front|feather-side)/, tone(0x9bb4c6, 0xfff3d7, 0xfffdf7, '.61*keyLight+.25+P.y') + 'col += .07*rim;'],
   [/^hamaya-vane-rib/, 'col *= vec3(.91,.77,.72);'],
   [/^hamaya-(cord|feather-binding)/, tone(0x9e1d24, 0xf03124, 0xff8152)],
   [/^hamaya-bell-/, reflectMetal(0x9d4219, 0xef9c29, 0xffe975)],
   [/^hamaya-(low|high)-(post|lip|foot|shoe|seat|rail)/, 'col *= vec3(.9,.74,.66);' + woodGrain('P.yx')],
 ])
 return{root,subject,arrow,targets:[arrow,arrow,arrow],roots:[arrow,arrow,arrow],anchors:[[.85,.10,.025],[.85,.10,.025],[.85,.10,.025]]as[number,number,number][],pose}
}

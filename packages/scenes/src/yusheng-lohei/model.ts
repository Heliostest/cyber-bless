import { roundedProfile } from '../rounded-profile'
import { finishParts, tone, reflectMetal, woodGrain, weave, polish } from '../named-mesh-finishes'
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
import { addRoundLowTable } from '../cozy-furniture'

// Authored geometry is deterministic; cache only measured placement heights, never live objects.
const layoutCache=new Map<string,number[]>()

/** A shared festive platter, with hand-held chopsticks and individual solid ingredients. */
export function createYushengModel() {
  const root = new THREE.Group(); root.name = 'yusheng-root'
  const subject = new THREE.Group(); subject.name = 'yusheng-subject'; root.add(subject)
  const material = (color:string, roughness=.72) => new THREE.MeshStandardMaterial({color,roughness,metalness:0})
  const porcelain=material('#fff5e2',.44), celadon=material('#68b2a8',.48), bamboo=material('#a46b54'), gold=material('#f2c868',.42)
  const cuffCloth=createStylizedGarmentMaterial({ color: '#fff5e2', roughness: .90, fabricStrength: .26, axis: 'y', name: 'yusheng-cuff-cloth' })
  applyCraftSurface(porcelain, { kind: 'ceramic', strength: .45 })
  applyCraftSurface(celadon, { kind: 'ceramic', strength: .45 })
  applyCraftSurface(bamboo, { kind: 'bamboo', strength: .38, axis: 'y' })

  const ingredients=[material('#f8b258'),material('#fbf4d8'),material('#b8d27c'),material('#e68992'),material('#ebd090')]
  const salmon=material('#f6a28e',.50), fishFat=material('#fdedcc',.50), green=material('#6aa66e'), sesame=material('#f0d29c')
  // Cylinder/lathe poles contain mathematical zero-area triangles; retain all real faces and smooth normals.
  const finish=(source:THREE.BufferGeometry)=>{
    if(!source.getAttribute('normal'))source.computeVertexNormals()
    const raw=source.index?source.toNonIndexed():source,p=raw.getAttribute('position'),nAttr=raw.getAttribute('normal'),faces:number[]=[],normals:number[]=[]
    for(let i=0;i<p.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,i),b=new THREE.Vector3().fromBufferAttribute(p,i+1),c=new THREE.Vector3().fromBufferAttribute(p,i+2);if(new THREE.Triangle(a,b,c).getArea()>1e-12){faces.push(...a.toArray(),...b.toArray(),...c.toArray());if(nAttr)for(let k=0;k<3;k++)normals.push(nAttr.getX(i+k),nAttr.getY(i+k),nAttr.getZ(i+k))}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(faces,3));if(normals.length===faces.length)g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));else g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();if(raw!==source)raw.dispose();source.dispose();return g
  }
  const mesh=(name:string,geometry:THREE.BufferGeometry,mat:THREE.Material,parent:THREE.Object3D)=>{const m=new THREE.Mesh(finish(geometry),mat);m.name=name;m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
  const lathe=(p:number[][])=>new THREE.LatheGeometry(roundedProfile(p,.23,[1]),72)
  const tableBuild=addRoundLowTable(root,{
    name:'round-dining-table',topName:'round-dining-table',radius:1.80,surfaceY:.16,thickness:.068,center:[0,0],
    groundY:getEnvironmentSurfaceY('yusheng-lohei'),finish:'chestnut',color:'#ca9568',frameColor:'#aa7a56',
    legCount:6,legRadius:.068,apron:true,stretchers:false,segments:64,
  })
  const seenTableNames=new Map<string,number>()
  tableBuild.root.traverse(o=>{const n=seenTableNames.get(o.name)??0;seenTableNames.set(o.name,n+1);if(n>0)o.name=`${o.name}-${n}`})
  const table=tableBuild.top
  const plate=mesh('shared-porcelain-platter',lathe([[0,0],[.98,0],[1.30,.07],[1.36,.12],[1.36,.15],[1.30,.15],[.99,.078],[0,.078]]),porcelain,root);plate.position.y=.16
  const rim=mesh('celadon-platter-band',lathe([[1.30,.146],[1.355,.146],[1.355,.151],[1.30,.151],[1.30,.146]]),celadon,root);rim.position.copy(plate.position)
  // Small plates and seats identify a shared meal; none is a wish board or altar.
  for(let i=0;i<3;i++){
    const angle=(i*2*Math.PI/3)+.3,x=Math.sin(angle)*1.57,z=Math.cos(angle)*1.57
    const side=mesh('side-plate-'+i,lathe([[0,0],[.20,0],[.26,.025],[.26,.045],[.21,.045],[.19,.018],[0,.018]]),porcelain,root);side.position.set(x,.16,z)
  }
  const food:THREE.Group[]=[],homes:THREE.Vector3[]=[],peaks:THREE.Vector3[]=[],ends:THREE.Vector3[]=[]
  const frac=(n:number)=>n-Math.floor(n)
  function piece(name:string,geometry:THREE.BufferGeometry,mat:THREE.Material,index:number,category:number) {
    const group=new THREE.Group();group.name=name;subject.add(group);mesh(name+'-body',geometry,mat,group)
    const angle=category*2*Math.PI/5+(frac(index*.618)-.5)*1.1,r=.10+.66*Math.sqrt(frac(index*.367))
    const y=.267+.095*frac(index*.723)
    homes.push(new THREE.Vector3(Math.sin(angle)*r,y,Math.cos(angle)*r))
    const finalAngle=index*2.399963,finalR=.10+.68*Math.sqrt(frac(index*.413))
    ends.push(new THREE.Vector3(Math.sin(finalAngle)*finalR,.266+.08*frac(index*.177),Math.cos(finalAngle)*finalR))
    const rises=index%4!==0
    peaks.push(new THREE.Vector3(Math.sin(finalAngle)*(.15+.45*frac(index*.81)),y+(rises?.73+.32*frac(index*.53):.025),Math.cos(finalAngle)*(.16+.50*frac(index*.49))))
    group.userData.turn=index*.473;food.push(group);return group
  }
  for(let i=0;i<168;i++){
    const bend=.012+.023*frac(i*.79),width=.012+(i%3)*.002
    const edge=(side:number)=>Array.from({length:7},(_,k)=>{
      const u=k/6,z=bend*Math.sin(Math.PI*(u*1.47+frac(i*.367)))
      return new THREE.Vector2(-.12+.26*u,z+side*width*(.70+.30*Math.sin(Math.PI*u)))
    })
    const outline=[...edge(1),...edge(-1).reverse()]
    const strip=new THREE.Shape(outline);strip.closePath()
    // Capped extrusions remain solid when the tossed strips turn toward the camera.
    const stripGeo=new THREE.ExtrudeGeometry(strip,{depth:.014,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2}).translate(0,0,.002).rotateX(-Math.PI/2).scale(1+(i%4)*.12,1,1)
    piece('vegetable-strip-'+i,stripGeo,ingredients[i%5]!,i,i%5)
  }
  const fishShape=new THREE.Shape([new THREE.Vector2(-.16,-.07),new THREE.Vector2(.11,-.085),new THREE.Vector2(.17,.04),new THREE.Vector2(-.11,.075)]);fishShape.closePath()
  for(let i=0;i<8;i++){
    const fishGeo=new THREE.ExtrudeGeometry(fishShape,{depth:.018,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:2}).translate(0,0,.003).rotateX(-Math.PI/2)
    const g=piece('fish-slice-'+i,fishGeo,salmon,168+i,i%5)
    for(let j=0;j<3;j++){const stripe=mesh('fish-fat-'+i+'-'+j,new RoundedBoxGeometry(.012,.003,.12,2,.001),fishFat,g);stripe.position.set(-.085+j*.065,.025,0);stripe.rotation.y=.22;stripe.userData.toonSurface={outline:false}}
  }
  for(let i=0;i<14;i++)piece('flour-crisp-'+i,new RoundedBoxGeometry(.105,.032,.095,2,.006),ingredients[4]!,176+i,i%5)
  const leafShape=new THREE.Shape([new THREE.Vector2(-.07,0),new THREE.Vector2(-.11,.045),new THREE.Vector2(-.025,.065),new THREE.Vector2(0,.12),new THREE.Vector2(.035,.07),new THREE.Vector2(.10,.035),new THREE.Vector2(.065,0)]);leafShape.closePath()
  for(let i=0;i<10;i++){
    const leafGeo=new THREE.ExtrudeGeometry(leafShape,{depth:.006,bevelEnabled:true,bevelThickness:.001,bevelSize:.001,bevelSegments:2}).translate(0,0,.001).rotateX(-Math.PI/2)
    piece('coriander-leaf-'+i,leafGeo,green,190+i,i%5)
  }
  for(let i=0;i<16;i++){const sGroup=piece('sesame-'+i,new THREE.SphereGeometry(.017,12,8).scale(.6,.35,1),sesame,200+i,i%5);sGroup.children[0]!.userData.toonSurface={outline:false}}
  const downRay=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0)),sample=new THREE.Vector3(),boundsBox=new THREE.Box3()
  function stack(layout:THREE.Vector3[],yawOffset:number,key:string) {
    const cached=layoutCache.get(key)
    root.updateMatrixWorld(true)
    boundsBox.setFromObject(plate)
    const placed:{object:THREE.Object3D;minX:number;maxX:number;minZ:number;maxZ:number;maxY:number}[]=[
      {object:plate,minX:boundsBox.min.x,maxX:boundsBox.max.x,minZ:boundsBox.min.z,maxZ:boundsBox.max.z,maxY:boundsBox.max.y},
    ]
    for(let i=0;i<food.length;i++){
      const group=food[i]!,location=layout[i]!
      group.position.set(location.x,0,location.z);group.rotation.y=group.userData.turn+yawOffset;group.updateMatrixWorld(true)
      let height=cached?.[i]??-Infinity
      if(!cached){
        // Every unique ingredient vertex samples real surfaces beneath it. Taking the
        // largest required translation provides a contact while clearing those surfaces.
        const samples=new Map<string,THREE.Vector3>()
        group.traverse(o=>{const m=o as THREE.Mesh;if(!m.isMesh)return;const p=m.geometry.getAttribute('position');for(let n=0;n<p.count;n++){sample.fromBufferAttribute(p,n).applyMatrix4(m.matrixWorld);samples.set(sample.toArray().map(v=>Math.round(v*1e6)).join(','),sample.clone())}})
        const bottom=Math.min(...[...samples.values()].map(v=>v.y))
        const candidates:THREE.Object3D[]=[]
        for(const v of samples.values()){
          candidates.length=0
          let maxCandidateY=-Infinity
          for(let pIdx=0;pIdx<placed.length;pIdx++){
            const entry=placed[pIdx]!
            if(v.x>=entry.minX-1e-5&&v.x<=entry.maxX+1e-5&&v.z>=entry.minZ-1e-5&&v.z<=entry.maxZ+1e-5){
              candidates.push(entry.object)
              if(entry.maxY>maxCandidateY)maxCandidateY=entry.maxY
            }
          }
          if(candidates.length===0||maxCandidateY-bottom<=height)continue
          downRay.ray.origin.set(v.x,5,v.z);const hit=downRay.intersectObjects(candidates,true)[0]
          if(hit)height=Math.max(height,hit.point.y-bottom)
        }
      }
      location.y=Number.isFinite(height)?height:.238;group.position.y=location.y;group.updateMatrixWorld(true)
      if(!cached){
        boundsBox.setFromObject(group)
        placed.push({object:group,minX:boundsBox.min.x,maxX:boundsBox.max.x,minZ:boundsBox.min.z,maxZ:boundsBox.max.z,maxY:boundsBox.max.y})
      }
    }
    if(!cached)layoutCache.set(key,layout.map(p=>p.y))
  }
  stack(homes,0,'home-v3');stack(ends,1.6,'end-v3')
  for(let i=0;i<food.length;i++)peaks[i]!.y=homes[i]!.y+(i%4!==0?.73+.32*frac(i*.53):.025)
  const diners:THREE.Group[]=[]
  const skins=[
    createStylizedSkinMaterial({ color: '#dba986', tone: 'warm-apricot', roughness: .85, scatterStrength: .12, name: 'yusheng-skin-0' }),
    createStylizedSkinMaterial({ color: '#ba8463', tone: 'warm-caramel', roughness: .85, scatterStrength: .12, name: 'yusheng-skin-1' }),
    createStylizedSkinMaterial({ color: '#e1ba99', tone: 'warm-peach', roughness: .85, scatterStrength: .12, name: 'yusheng-skin-2' }),
  ]
  const sleeves=[
    createStylizedGarmentMaterial({ color: '#e88d7e', roughness: .92, fabricStrength: .28, axis: 'y', name: 'yusheng-sleeve-0' }),
    createStylizedGarmentMaterial({ color: '#88beb4', roughness: .92, fabricStrength: .28, axis: 'y', name: 'yusheng-sleeve-1' }),
    createStylizedGarmentMaterial({ color: '#96b8ce', roughness: .92, fabricStrength: .28, axis: 'y', name: 'yusheng-sleeve-2' }),
  ]
  const addHumanMesh=(name:string,geometry:THREE.BufferGeometry,mat:THREE.Material,parent:THREE.Object3D,role:'skin'|'garment')=>{
    const m=new THREE.Mesh(geometry,mat);m.name=name;m.castShadow=true;m.receiveShadow=true;applyStylizedHumanSurfaceHint(m,role);parent.add(m);return m
  }
  const rod=(name:string,a:THREE.Vector3,b:THREE.Vector3,parent:THREE.Object3D,mat:THREE.Material,tip=.026,end=.045)=>{
    const delta=b.clone().sub(a),m=mesh(name,new THREE.CylinderGeometry(end,tip,delta.length(),20),mat,parent);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m
  }
  for(let i=0;i<3;i++){
    const group=new THREE.Group();group.name=i===0?'diner-chopsticks':'companion-chopsticks-'+i;subject.add(group);diners.push(group)
    for(const side of[-1,1]){
      rod('chopstick-'+i+'-'+side,new THREE.Vector3(side*.045,0,0),new THREE.Vector3(side*.12,1.50,0),group,bamboo)
      const band=mesh('chopstick-gold-band-'+i+'-'+side,new THREE.CylinderGeometry(.046,.046,.055,20),gold,group);band.position.set(side*.111,1.32,0);band.rotation.z=-side*.05
    }
    // Sculpted chopstick-holding palm cradling the back (-Z) of the paired bamboo shafts,
    // with four curved fingers & opposing thumb softly gripping the upper chopstick waist.
    const palmGeo=createStylizedPalmGeometry({
      width:.275,thickness:.115,length:.285,handedness:'right',palmUp:true,arch:.014,iterations:1,
    })
    palmGeo.rotateX(Math.PI/2)
    palmGeo.computeBoundingBox();palmGeo.computeBoundingSphere()
    const palm=addHumanMesh('diner-palm-'+i,palmGeo,skins[i]!,group,'skin')
    palm.position.set(.018,1.39,-.078)
    palm.rotation.y=-.16

    // Four natural curved fingers wrapping gently around the front (+Z) of the chopsticks.
    const fingerCurves:[THREE.Vector3[],number][]=[
      // Index finger guiding upper-outer chopstick
      [[new THREE.Vector3(-.105,1.28,-.062),new THREE.Vector3(-.138,1.24,.025),new THREE.Vector3(-.045,1.21,.088),new THREE.Vector3(.078,1.215,.074)], .031],
      // Middle finger resting softly between/across chopsticks
      [[new THREE.Vector3(-.108,1.345,-.062),new THREE.Vector3(-.142,1.315,.030),new THREE.Vector3(-.038,1.292,.094),new THREE.Vector3(.086,1.295,.078)], .032],
      // Ring finger supporting lower chopstick
      [[new THREE.Vector3(-.100,1.405,-.062),new THREE.Vector3(-.130,1.385,.024),new THREE.Vector3(-.034,1.372,.082),new THREE.Vector3(.068,1.375,.064)], .030],
      // Little finger curled gracefully beneath
      [[new THREE.Vector3(-.088,1.458,-.062),new THREE.Vector3(-.112,1.445,.012),new THREE.Vector3(-.028,1.438,.062),new THREE.Vector3(.042,1.442,.048)], .026],
    ]
    for(const [finger,[pts,rad]] of fingerCurves.entries()){
      const fGeo=createStylizedFingerGeometry({
        curve:new THREE.CatmullRomCurve3(pts,false,'centripetal'),
        radiusX:rad,radiusY:rad*.94,lengthSegments:3,radialSegments:6,iterations:1,
      })
      addHumanMesh('diner-finger-'+i+'-'+finger,fGeo,skins[i]!,group,'skin')
    }

    // Opposing thumb anchoring the opposite (+X) chopstick waist cleanly in the thumb web.
    const thumbPts=[
      new THREE.Vector3(.112,1.41,-.062),
      new THREE.Vector3(.155,1.355,.006),
      new THREE.Vector3(.126,1.300,.068),
      new THREE.Vector3(.045,1.272,.086),
    ]
    const thumbGeo=createStylizedThumbGeometry({
      curve:new THREE.CatmullRomCurve3(thumbPts,false,'centripetal'),
      radiusX:.036,radiusY:.034,lengthSegments:3,radialSegments:6,iterations:1,
    })
    addHumanMesh('diner-thumb-'+i,thumbGeo,skins[i]!,group,'skin')

    // Wrist emerging cleanly out of the darkened festive sleeve cuff cavity.
    const wristGeo=createStylizedForearmGeometry({
      length:.18,wristRadiusX:.096,wristRadiusY:.082,elbowRadiusX:.112,elbowRadiusY:.096,fullness:.04,iterations:1,
    })
    wristGeo.rotateX(-Math.PI/2)
    wristGeo.computeBoundingBox();wristGeo.computeBoundingSphere()
    const wrist=addHumanMesh('diner-wrist-'+i,wristGeo,skins[i]!,group,'skin')
    wrist.position.set(.022,1.46,-.062)

    const cuffGeo=createStylizedSleeveCuffGeometry({
      length:.095,cuffRadiusX:.158,cuffRadiusY:.144,sleeveRadiusX:.168,sleeveRadiusY:.154,
      wallThickness:.018,rolledLip:.012,foldDepth:.005,cavityDepthRatio:.58,iterations:1,
    })
    cuffGeo.rotateX(-Math.PI/2)
    cuffGeo.computeBoundingBox();cuffGeo.computeBoundingSphere()
    const cuff=addHumanMesh('diner-cuff-'+i,cuffGeo,cuffCloth,group,'garment')
    cuff.position.set(.022,1.52,-.058)

    const sleeveGeo=createStylizedSleeveCuffGeometry({
      length:.36,cuffRadiusX:.162,cuffRadiusY:.148,sleeveRadiusX:.215,sleeveRadiusY:.196,
      wallThickness:.020,rolledLip:.010,foldDepth:.009,cavityDepthRatio:.36,iterations:1,
    })
    sleeveGeo.rotateX(-Math.PI/2)
    sleeveGeo.computeBoundingBox();sleeveGeo.computeBoundingSphere()
    const sleeve=addHumanMesh('diner-sleeve-'+i,sleeveGeo,sleeves[i]!,group,'garment')
    sleeve.position.set(.022,1.585,-.058)
  }
  const direction=new THREE.Vector3(),lerp=THREE.MathUtils.lerp,dipCenters:THREE.Vector3[]=[],dipHeights:number[]=[]
  // Pick an actual broad fish surface for each pair, rather than stopping over a gap.
  food.forEach((f,i)=>{f.position.copy(homes[i]!);f.rotation.y=f.userData.turn});root.updateMatrixWorld(true)
  for(let i=0;i<3;i++){
    const angle=i*2*Math.PI/3+1.3,wanted=new THREE.Vector3(Math.sin(angle)*.28,0,Math.cos(angle)*.28)
    const candidates=food.filter(f=>f.name.startsWith('fish-slice'))
    candidates.sort((a,b)=>Math.hypot(a.position.x-wanted.x,a.position.z-wanted.z)-Math.hypot(b.position.x-wanted.x,b.position.z-wanted.z))
    const picked=candidates[0]!,center=picked.position.clone();dipCenters.push(center)
    downRay.ray.origin.set(center.x,5,center.z);dipHeights.push((downRay.intersectObjects(food,true)[0]?.point.y??center.y)-.008)
  }
  function pose(step:number,amount:number) {
    const s=Number.isFinite(step)?THREE.MathUtils.clamp(step,0,3):0,t=Number.isFinite(amount)?THREE.MathUtils.clamp(amount,0,1):0,phase=Math.min(3,s+t)
    for(let i=0;i<food.length;i++){
      const f=food[i]!,home=homes[i]!,peak=peaks[i]!,end=ends[i]!
      if(phase<=1)f.position.copy(home)
      else if(phase<=2)f.position.lerpVectors(home,peak,phase-1)
      else f.position.lerpVectors(peak,end,1-(3-phase)**2)
      f.rotation.set(0,f.userData.turn+(phase>1?(phase-1)*.8:0),0)
    }
    for(let i=0;i<diners.length;i++){
      const group=diners[i]!,angle=i*2*Math.PI/3+1.3,center=dipCenters[i]!,dip=dipHeights[i]!
      let withdraw=.12,height=dip+.30
      if(phase<=1){height=lerp(dip+.30,dip,phase);withdraw=lerp(.12,0,phase)}
      else if(phase<=2){height=lerp(dip,dip+.87,phase-1);withdraw=lerp(0,.10,phase-1)}
      else{height=lerp(dip+.87,dip+.22,phase-2);withdraw=lerp(.10,.25,phase-2)}
      group.position.set(center.x+Math.sin(angle)*withdraw,height,center.z+Math.cos(angle)*withdraw)
      direction.set(Math.sin(angle)*.91,.57,Math.cos(angle)*.91).normalize();group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction)
    }
    root.updateMatrixWorld(true)
  }
  pose(0,0)
  const primary=diners[0]!
  finishParts(root, 'yusheng-lohei', [
    [/^(vegetable-strip|flour-crisp|coriander-leaf|sesame)/, 'col = mix(vec3(L),col,1.55)*(.8+.35*keyLight);' + polish(.5)],
    [/^fish-slice/, tone(0xc43425, 0xff7255, 0xffbf8c) + polish(.8)],
    [/^chopstick-gold/, reflectMetal(0xbb6321, 0xf3ad39, 0xffea9a)],
    [/^chopstick-/, tone(0x622b20, 0xb64d28, 0xf59a47) + woodGrain('P.yx', 1.7)],
    [/^(shared-porcelain-platter|side-plate)/, `
      float well = smoothstep(.45,1.16,length(P.xz));
      col = mix(col, mix(vec3(.67,.82,.75),vec3(1.,.96,.84),well),.58);
      col *= .91+.1*keyLight-.11*ribbon(length(P.xz)-1.27,.025);
    ` + polish(.58)],
    [/^celadon-platter-band/, tone(0x145769, 0x008d93, 0x5de4c1) + polish()],
    [/^diner-sleeve/, 'col = mix(vec3(L),col,1.48)*(.83+.42*P.y);' + weave('P.xy')],
  ])
  return {root,subject,table,plate,food,diners,primary,targets:[primary,primary,primary],roots:[primary,primary,primary],anchors:[[-.1,1.02,.03],[-.1,1.02,.03],[-.1,1.02,.03]] as [number,number,number][],pose,dispose:()=>{}}
}

import { finishParts, tone, polish, mineral } from '../named-mesh-finishes'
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
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { addSteppedPedestal } from '../cozy-furniture'
import { decodeSculpture } from '../sculpture'
import { surface, vertexCount } from './sculpture.generated'

/** An original stone recumbent ox: no museum object's dimensions or surface art are copied. */
export function createNadeushiModel() {
  const root = new THREE.Group(); root.name = 'nadeushi-subject'; root.position.y = -.012
  const stone = new THREE.MeshStandardMaterial({ color: 0x90a9ac, roughness: .86 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x5c7278, roughness: .82 })
  const skin = createStylizedSkinMaterial({ color: 0xf6c9a4, tone: 'warm-peach', roughness: .84, scatterStrength: .13, name: 'nadeushi-visitor-skin' })
  const cuff = createStylizedGarmentMaterial({ color: 0xe2f5ed, roughness: .91, fabricStrength: .22, axis: 'z', name: 'nadeushi-visitor-cuff' })
  applyCraftSurface(stone,{kind:'stone',strength:.28})
  // Remove the degenerate pole triangles from sphere/lathe primitives while preserving smooth/creased normals.
  const clean = (source: THREE.BufferGeometry) => {
    const raw = toCreasedNormals(source, Math.PI * .42)
    const p = raw.getAttribute('position'), nAttr = raw.getAttribute('normal'), values: number[] = [], normals: number[] = []
    for (let i=0;i<p.count;i+=3) {
      const a = new THREE.Vector3().fromBufferAttribute(p,i), b = new THREE.Vector3().fromBufferAttribute(p,i+1), c = new THREE.Vector3().fromBufferAttribute(p,i+2)
      if (new THREE.Triangle(a,b,c).getArea() > 1e-12) {
        values.push(...a.toArray(),...b.toArray(),...c.toArray())
        for (let k=0;k<3;k++) normals.push(nAttr.getX(i+k),nAttr.getY(i+k),nAttr.getZ(i+k))
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(values,3))
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3))
    g.computeBoundingSphere()
    if (source !== raw) raw.dispose(); source.dispose(); return g
  }
  const mesh = (name:string, g:THREE.BufferGeometry, material:THREE.Material, parent:THREE.Object3D=root) => {
    const m = new THREE.Mesh(clean(g),material); m.name=name; m.castShadow=m.receiveShadow=true; parent.add(m); return m
  }
  const ellipsoid = (name:string,p:number[],s:number[],mat=stone,parent:THREE.Object3D=root) => {
    const m=mesh(name,new THREE.SphereGeometry(1,32,20),mat,parent); m.position.set(p[0]!,p[1]!,p[2]!); m.scale.set(s[0]!,s[1]!,s[2]!); return m
  }
  // Stepped stone plinth grounded at world y = -0.004 (local 0.008) with cap raised +5 mm to seat ox hooves flush at local 0.365.
  const pedestal = addSteppedPedestal(root, {
    name: 'stone-plinth',
    topName: 'plinth-cap',
    shape: 'rect',
    kind: 'stone',
    groundY: .008,
    surfaceY: .365,
    color: 0xd4ddc9,
    trimColor: 0xc6d0c0,
    roughness: .92,
    surfaceStrength: .28,
    tiers: [
      { width: 2.98, depth: 1.46, height: .117, bevel: .014, color: 0xc6d0c0 },
      { width: 2.86, depth: 1.36, height: .155, bevel: .018, color: 0xd4ddc9 },
      { width: 2.78, depth: 1.30, height: .085, bevel: .016, color: 0xe0e7d6 },
    ],
  }).root
  const ox=new THREE.Group();ox.name='recumbent-ox';root.add(ox)
  // Split just the pickable faces. Both halves retain the same smooth field
  // normals, texture coordinates and anatomical contact plane at the brow.
  const body = decodeSculpture(surface,vertexCount)
  const face = new THREE.BufferGeometry()
  const position = body.getAttribute('position')
  const index = body.getIndex()!
  const headFaces: number[] = [], bodyFaces: number[] = []
  for (let i=0;i<index.count;i+=3) {
    const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2)
    const front = position.getX(a)<-.655 && position.getY(a)>.835
    ;(front ? headFaces : bodyFaces).push(a,b,c)
  }
  body.setIndex(bodyFaces)
  face.setIndex(headFaces)
  // Keep the original local frame of the hand's interaction target.
  const head = new THREE.Group()
  head.name='ox-head'
  head.position.set(-.85,1.29,.18)
  head.scale.set(.36,.30,.30)
  ox.add(head)
  const origin = new THREE.Vector3(-1.10,1.10,.32)
  const scale = new THREE.Vector3(.44,.67,.30)
  body.applyMatrix4(new THREE.Matrix4().compose(origin,new THREE.Quaternion(),scale).invert())
  face.setAttribute('position',position)
  face.setAttribute('normal',body.getAttribute('normal'))
  for(const [name,geometry] of [['ox-body',body],['ox-muzzle',face]] as const) {
    const part = new THREE.Mesh(geometry,stone)
    part.name=name
    part.position.copy(origin)
    part.scale.copy(scale)
    part.castShadow=part.receiveShadow=true
    ox.add(part)
    if(geometry===face) head.attach(part)
  }
  for (const side of [-1,1]) {
    const ear=ellipsoid('ox-ear-'+side,[-.603,1.36,.18+side*.312],[.212,.083,.122],stone,ox)
    ear.rotation.set(side*.33,-side*.54,.25)
    const pos=ear.geometry.getAttribute('position')
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      const scoop=Math.max(0,side*z-.59)**2
      pos.setXYZ(i,x,y*(1-.24*x)+.26*x*x,z*(1-.3*x)-side*scoop*3.7)
    }
    ear.geometry.computeVertexNormals()
    ear.geometry.computeBoundingSphere()
    const eye=ellipsoid('eye-'+side,[-1,1.323,.18+side*.275],[.046,.029,.022],dark,ox)
    eye.rotation.set(0,-side*.42,-.14)
    eye.userData.toonSurface={outline:false}
    const nostril=ellipsoid('nostril-'+side,[-1.344,1.134,.317+side*.15],[.019,.027,.04],dark,ox)
    nostril.rotation.y=side*.52
    nostril.userData.toonSurface={outline:false}
    const points=[new THREE.Vector3(-.63,1.40,.18+side*.19),new THREE.Vector3(-.49,1.56,.18+side*.28),new THREE.Vector3(-.52,1.72,.18+side*.32)]
    const curve=new THREE.CatmullRomCurve3(points)
    const rings=18, radial=12, vertices:number[]=[],frames=curve.computeFrenetFrames(rings,false)
    const ring=(i:number,j:number)=>curve.getPoint(i/rings).addScaledVector(frames.normals[i]!,Math.cos(j/radial*Math.PI*2)*(.064*(1-i/(rings+1)))).addScaledVector(frames.binormals[i]!,Math.sin(j/radial*Math.PI*2)*(.064*(1-i/(rings+1))))
    const tri=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3)=>vertices.push(...a.toArray(),...b.toArray(),...c.toArray())
    for(let i=0;i<rings;i++)for(let j=0;j<radial;j++){const k=(j+1)%radial;tri(ring(i,j),ring(i+1,k),ring(i+1,j));tri(ring(i,j),ring(i,k),ring(i+1,k))}
    for(let j=0;j<radial;j++){tri(points[0]!,ring(0,(j+1)%radial),ring(0,j));tri(points[2]!,ring(rings,j),ring(rings,(j+1)%radial))}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));mesh('horn-'+side,g,stone,ox)
  }
  const tailCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(.94,.87,-.3),new THREE.Vector3(1.14,.68,-.35),new THREE.Vector3(1.04,.44,-.22)])
  mesh('stone-tail',new THREE.TubeGeometry(tailCurve,24,.045,10,false),stone,ox)
  ellipsoid('tail-tip',[1.04,.44,-.22],[.09,.065,.065],stone,ox)

  const hand=new THREE.Group();hand.name='visitor-hand';root.add(hand)
  const addHumanPart=(name:string,g:THREE.BufferGeometry,mat:THREE.Material,role:'skin'|'garment')=>{
    const m=new THREE.Mesh(g,mat);m.name=name;m.castShadow=m.receiveShadow=true;applyStylizedHumanSurfaceHint(m,role);hand.add(m);return m
  }
  addHumanPart('palm',createStylizedPalmGeometry({
    width:.225,thickness:.078,length:.255,handedness:'right',palmUp:false,arch:.014,iterations:1,
  }),skin,'skin')
  const fingerLayout:[number,number,number,number,number,number][]=[
    // [x, zBase, length, radius, curl, splay] — gentle stroking fingers curving over the ox brow
    [-.076,-.108,.168,.024,.24,-.055],
    [-.026,-.120,.186,.025,.26,-.015],
    [.025,-.115,.172,.024,.28,.025],
    [.073,-.096,.134,.021,.30,.065],
  ]
  for(const [i,[x,zBase,len,r,curl,splay]] of fingerLayout.entries()){
    const f=addHumanPart('finger-'+i,createStylizedFingerGeometry({
      length:len,radiusX:r,radiusY:r*.94,curl,curlUp:false,splay,iterations:1,
    }),skin,'skin')
    f.position.set(x,-.004,zBase)
  }
  const thumb=addHumanPart('thumb',createStylizedThumbGeometry({
    length:.142,radiusX:.029,radiusY:.027,curl:.20,curlUp:false,opposition:.014,iterations:1,
  }),skin,'skin')
  thumb.position.set(-.102,-.007,.015)
  thumb.rotation.y=.42
  const wrist=addHumanPart('wrist',createStylizedForearmGeometry({
    length:.195,wristRadiusX:.070,wristRadiusY:.042,elbowRadiusX:.078,elbowRadiusY:.049,fullness:.04,iterations:1,
  }),skin,'skin')
  wrist.position.set(0,-.006,.105)
  const sleeveCuff=addHumanPart('sleeve-cuff',createStylizedSleeveCuffGeometry({
    length:.175,cuffRadiusX:.092,cuffRadiusY:.065,sleeveRadiusX:.108,sleeveRadiusY:.078,wallThickness:.014,rolledLip:.009,foldDepth:.005,cavityDepthRatio:.48,iterations:1,
  }),cuff,'garment')
  sleeveCuff.position.set(0,-.006,.225)
  const rest=new THREE.Vector3(-.9,.78,.91)
  hand.updateMatrixWorld(true)
  const handVertexMap=new Map<string,THREE.Vector3>(),handInverse=hand.matrixWorld.clone().invert()
  hand.traverse(o=>{const m=o as THREE.Mesh;if(!m.geometry)return;const p=m.geometry.getAttribute('position');for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).applyMatrix4(handInverse);handVertexMap.set(v.toArray().join(','),v)}})
  const handVertices=[...handVertexMap.values()]
  // Solve the height for the whole hand, including fingertips, against the forehead.
  // The approach goes above the stone first; a diagonal path would cut through it.
  const contact=(t:number)=>{
    const x=-.97+.24*THREE.MathUtils.clamp(t,0,1),z=.36;let y=1.40
    for(const p of handVertices){const horizontal=((x+p.x+.85)/.36)**2+((z+p.z-.18)/.30)**2;if(horizontal<1)y=Math.max(y,1.29+.30*Math.sqrt(1-horizontal)-p.y+.002)}
    return new THREE.Vector3(x,y,z)
  }
  const firstContact=contact(0),lastContact=contact(1)
  const pose=(step:number,amount:number)=>{
    const t=THREE.MathUtils.clamp(amount,0,1)
    if(step===0){
      if(t<.35)hand.position.set(rest.x,THREE.MathUtils.lerp(rest.y,1.90,t/.35),rest.z)
      else if(t<.8)hand.position.lerpVectors(new THREE.Vector3(rest.x,1.90,rest.z),new THREE.Vector3(firstContact.x,1.90,firstContact.z),(t-.35)/.45)
      else hand.position.lerpVectors(new THREE.Vector3(firstContact.x,1.90,firstContact.z),firstContact,(t-.8)/.2)
    }
    else if(step===1)hand.position.copy(contact(t))
    else if(step===2){
      if(t<.2)hand.position.lerpVectors(lastContact,new THREE.Vector3(lastContact.x,1.90,lastContact.z),t/.2)
      else if(t<.65)hand.position.lerpVectors(new THREE.Vector3(lastContact.x,1.90,lastContact.z),new THREE.Vector3(rest.x,1.90,rest.z),(t-.2)/.45)
      else hand.position.set(rest.x,THREE.MathUtils.lerp(1.90,rest.y,(t-.65)/.35),rest.z)
    }
    else hand.position.copy(rest)
    root.updateMatrixWorld(true)
  }
  pose(0,0)
  finishParts(root, 'kitano-nadeushi', [
    [/^(ox-|lower-jaw|folded-|front-hoof|hind-hoof|horn-|stone-tail|tail-tip)/,
      tone(0x274255, 0x56858c, 0xb9dcd0, '.68*keyLight+.21*L+.13*P.y+.08') +
      mineral('P.xy+P.z*vec2(.35,.52)', .78) + polish(.36)],
    [/^(eye-|nostril-)/, tone(0x142437, 0x253e50, 0x486570) + polish(.43)],
    [/^stone-plinth-tier/, tone(0x776c60, 0xadad94, 0xeedeae, 'keyLight', .62) + mineral('P.xy')],
    [/^stone-plinth-cap/, 'col *= vec3(1.,.96,.86)*(.84+.18*keyLight);' + mineral('P.xz')],
  ])
  return {root,ox,head,hand,pedestal,contact,pose,targets:[hand,head,hand],roots:[hand,head,hand],anchors:[[0,0,0],[0,.05,.99],[0,0,0]] as [number,number,number][],dispose(){}}
}

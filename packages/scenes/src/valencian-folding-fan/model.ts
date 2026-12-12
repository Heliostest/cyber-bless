import { turnedSolid } from '../turned-solid'
import * as subjectFinish from '../part-finishes'
import * as THREE from 'three'
import { createRitualMaterial } from '@wbr/scene-runtime/ritual-optics'

/** Original half-open folding fan; analytic accordion, no hand or cloth dynamics. */
export function createFoldingFanModel() {
  const subject=new THREE.Group();subject.name='folding-fan-subject'
  const fan=new THREE.Group();fan.name='fan-body';fan.position.y=.28;subject.add(fan)
  const wood=new THREE.MeshStandardMaterial({color:0xddb984,roughness:.8}),guardMat=new THREE.MeshStandardMaterial({color:0xc8a26e,roughness:.72})
  const brass=new THREE.MeshStandardMaterial({color:0xdbb96e,roughness:.38,metalness:.40})
  const cloth=[0xf4bda0,0xfff5dc,0x84bdb5].map(color=>createRitualMaterial({color,roughness:.92,side:THREE.DoubleSide,flatShading:true}, { kind: 'cloth', strength: .20, fiber: 'linen' }))
  const add=(name:string,g:THREE.BufferGeometry,mat:THREE.Material|THREE.Material[],parent:THREE.Object3D=fan)=>{const m=new THREE.Mesh(g,mat);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);return m}
  const ribs:THREE.Mesh<THREE.ExtrudeGeometry>[]=[],joints:THREE.Group[]=[],leaves:THREE.Mesh<THREE.BufferGeometry>[]=[],spacing=.016,minSpread=1.30,maxSpread=2.72
  for(let i=0;i<17;i++){
    const outer=i===0||i===16,b=.0015,w=(outer?.12:.075)-b*2,depth=outer?.020:.008,core=depth-b*2,s=new THREE.Shape()
    s.moveTo(-.0985,-.0785);s.quadraticCurveTo(0,-.1785,.0985,-.0785);s.lineTo(.0935,.12);s.bezierCurveTo(.0935,.21,w*.42,.26,w*.42,.47);s.lineTo(w/2,2.8585);s.quadraticCurveTo(w/2,2.9185,0,2.9185);s.quadraticCurveTo(-w/2,2.9185,-w/2,2.8585);s.lineTo(-w*.42,.47);s.bezierCurveTo(-w*.42,.26,-.0935,.21,-.0935,.12);s.closePath()
    const hole=new THREE.Path();hole.absarc(0,0,.058+b,0,Math.PI*2,true);s.holes.push(hole)
    const geometry=new THREE.ExtrudeGeometry(s,{depth:core,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:24});geometry.translate(0,0,-core/2)
    const joint=new THREE.Group();joint.name='fan-rib-joint-'+i;joint.position.z=(i-8)*spacing;fan.add(joint);joints.push(joint)
    const rib=add(i===16?'fan-guard-right':i===0?'fan-guard-left':'fan-rib-'+i,geometry,outer?guardMat:wood,joint) as THREE.Mesh<THREE.ExtrudeGeometry>
    ribs.push(rib)
  }
  const cylinder=(name:string,r:number,length:number,z:number)=>{const g=new THREE.CylinderGeometry(r,r,length,48);g.rotateX(Math.PI/2);const m=add(name,g,brass);m.position.z=z;return m}
  const shaft=cylinder('fan-pin',.052,.34,0)
  cylinder('fan-back-washer',.132,.025,-.151);cylinder('fan-front-washer',.132,.025,.151)
  const capGeometry=turnedSolid([[.114,-.0175],[.127,-.014],[.13,-.008],[.13,.008],[.127,.014],[.114,.0175]],48).rotateX(Math.PI/2)
  const backCap=add('fan-back-cap',capGeometry,brass);backCap.position.z=-.18
  const frontCap=add('fan-front-cap',capGeometry,brass);frontCap.position.z=.18
  const rows=[1.42,1.49,1.55,2.50,2.57,2.73]
  for(let i=0;i<16;i++){
    const g=new THREE.BufferGeometry(),indices:number[]=[]
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(rows.length*3*3),3))
    for(let row=0;row<rows.length-1;row++){
      const start=indices.length
      // Keep authored normals towards +Z: DoubleSide lighting cannot fix normal-biased shadow coordinates.
      for(let col=0;col<2;col++){const a=row*3+col,b=a+3;indices.push(a,a+1,b,b,a+1,b+1)}
      g.addGroup(start,indices.length-start,[1,2,0,2,1][row]!)
    }
    g.setIndex(indices);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.6,0),3)
    const pleat=add('fan-pleat-'+i,g,cloth);pleat.userData.toonSurface={outline:false};leaves.push(pleat)
  }
  const state={spread:minSpread,wave:0}
  const pose=(at:number,n:number)=>{
    n=THREE.MathUtils.clamp(n,0,1)
    const interpolate=(from:number,to:number)=>n===0?from:n===1?to:THREE.MathUtils.lerp(from,to,n)
    const spread=at===0?interpolate(minSpread,maxSpread):at===1?maxSpread:at===2?interpolate(maxSpread,minSpread):minSpread
    const wave=at===1&&n>0&&n<1?Math.sin(Math.PI*2*n):0
    fan.rotation.set(0,.24*wave,.08*wave);state.spread=spread;state.wave=wave
    for(let i=0;i<17;i++)joints[i]!.rotation.z=-(i/16-.5)*spread
    for(let i=0;i<16;i++){
      const positions=leaves[i]!.geometry.attributes.position!,a=(i/16-.5)*spread,b=((i+1)/16-.5)*spread,mid=(a+b)/2,z0=(i-8)*spacing+.017,z1=z0+spacing
      for(let row=0;row<rows.length;row++){
        const r=rows[row]!,dx=2*r*Math.sin((b-a)/2),length=Math.hypot(dx,spacing)
        // Offset perpendicular to the 3D chord, so both half-pleat lengths stay fixed.
        const half=Math.hypot(r*Math.sin(maxSpread/32),spacing/2,.028),height=Math.sqrt(Math.max(0,half*half-length*length/4))
        const cx=(r*Math.sin(a)+r*Math.sin(b))/2,cy=(r*Math.cos(a)+r*Math.cos(b))/2
        positions.setXYZ(row*3,r*Math.sin(a),r*Math.cos(a),z0)
        positions.setXYZ(row*3+1,cx-height*spacing*Math.cos(mid)/length,cy+height*spacing*Math.sin(mid)/length,(z0+z1)/2+height*dx/length)
        positions.setXYZ(row*3+2,r*Math.sin(b),r*Math.cos(b),z1)
      }
      positions.needsUpdate=true;leaves[i]!.geometry.computeVertexNormals()
    }
    subject.updateMatrixWorld(true)
  }
  pose(0,0)
  subjectFinish.apply(subject, 'valencian-folding-fan-surface', [
    [leaves, subjectFinish.fibres + `
      float span=length(P.xy);
      float peach=smoothstep(1.54,1.56,span)*(1.-smoothstep(2.49,2.51,span));
      vec3 cloth=mix(vec3(.88,.27,.23),vec3(1.,.82,.58),span-1.54);
      col=mix(col,cloth,.67*peach)*(.76+.31*keyLight);
      col+=.14*ribbon(span-2.47,.009);
    `],
    [[wood, guardMat], subjectFinish.timber('y', 0x944a27, 0xffcd86)],
    [brass, subjectFinish.brass],
  ])
  return {subject,fan,ribs,joints,leaves,frontCap,shaft,spacing,rows,minSpread,maxSpread,state,pose,
    targets:[ribs[16]!,frontCap,ribs[16]!],roots:[joints[16]!,frontCap,joints[16]!],
    anchors:[[0,2.83,.028],[.035,.025,.026],[0,2.83,.028]] as [number,number,number][]}
}

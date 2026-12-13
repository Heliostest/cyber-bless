import * as THREE from 'three'
import { buildFoldModel, buildRenderMesh } from '../../packages/scenes/src/crane/fold-kinematics'
import { applyFinish, palette } from './surface.mjs'

// Project through the original crease pattern. A printed dot stays attached
// to the same part of the sheet while the fold solver moves the triangles.
export function crane(i,targets) {
  const c=palette(i)
  return obj=>{
    if (obj.name==='origami-edges'||obj.name==='origami-creases'){
      const border=obj.name==='origami-edges'
      obj.material.color.setHex([0xb8424e,0x993835,0xe5b46d][i])
      obj.material.transparent=true
      obj.material.depthWrite=false
      obj.material.opacity=border?.79:.32
    }
    if(obj.name!=='origami-sheet')return
    const model=buildFoldModel()
    const render=buildRenderMesh(model)
    const uv=new Float32Array(render.vertex.length*2)
    render.vertex.forEach((v,j)=>{
      uv[2*j]=model.paper[v*2]
      uv[2*j+1]=model.paper[v*2+1]
    })
    if(uv.length!==obj.geometry.attributes.position.count*2)throw Error('Fold topology changed')
    obj.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2))
    obj.userData.toonSurface={outline:false}
    applyFinish(obj,'folded-paper',`
      float facing=.5+.5*dot(N,normalize(vec3(-.52,.56,.38)));
      float fold=.5+.5*dot(N,normalize(vec3(-.96,-.24,.11)));
      float shade=clamp(facing*.7+.3*fold,0.,1.);
      vec3 paper=ramp(${c(0x972443,0xb32d30,0x131f4b)},${c(0xf77188,0xf56a44,0x305597)},${c(0xffddc1,0xffcc89,0x85dfe2)},shade);
      if (!gl_FrontFacing) paper=mix(paper,${c(0xffe7cf,0xffe5a3,0x90b5d7)},.37);
      float edge=1.-max(abs(U.x),abs(U.y));
      float strand=wash(U*vec2(63.,257.))-.5;
      float tooth=(wash(U*190.)-.5)*.055+strand*.049;
      float tip=smoothstep(.94,1.91,abs(U.x)+abs(U.y));
      ${i===0?`
        paper=mix(paper,vec3(1.,.91,.79),.65*tip);
        paper+=vec3(.04,.03,.02)*wash(U*4.)+tooth;
        paper+=vec3(.125,.112,.076)*ribbon(edge-.023,.005);
      `:i===1?`
        vec2 tile=U*4.8;
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 p=fract(tile)-.5;
        float band=blossom(p*2.4);
        float dots=oval(abs(p)-.38,vec2(.036),.15);
        paper=mix(paper,vec3(1.,.92,.705),clamp(.82*band+.69*dots,0.,1.));
        paper=mix(paper,vec3(.99,.81,.41),ribbon(edge,.021));
        paper+=tooth*.77;
      `:`
        float band=sin(U.y*9.+.82*sin(U.x*5.));
        float gilded=ribbon(edge-.014,.012)+.72*ribbon(edge-.052,.005)
                    +.92*foil(U*16.)+.55*ribbon(band-.69,.044);
        paper=mix(paper,vec3(1.,.808,.412),clamp(gilded,0.,1.));
        paper+=tooth*.74;
      `}
      col=paper*(.88+.12*clamp(L,0.,1.))+.025*col;
    `,targets)
  }
}

// Reuse the authored centre lines. Flatten the tube in the local Z direction,
// taper the ends, and conform the ink to the curved face rather than moving
// eye targets, changing the mark count or adding writing.
function brush(mesh,ink,index) {
  const geo=mesh.geometry
  const {path,tubularSegments,radialSegments,radius}=geo.parameters
  const p=geo.attributes.position
  const point=new THREE.Vector3()
  const profile=ink?[.77,.88,.70][index]:.86
  for(let n=0;n<=tubularSegments;n++){
    const t=n/tubularSegments
    const center=path.getPointAt(t)
    const weight=profile*(.09+1.14*Math.pow(Math.sin(t*Math.PI),.66)*(.77+.42*(1.-t)))
    for(let j=0;j<=radialSegments;j++){
      const k=n*(radialSegments+1)+j
      point.fromBufferAttribute(p,k).sub(center)
      const x=center.x+point.x*weight
      const y=center.y+point.y*weight
      const u=THREE.MathUtils.clamp((y-.82)/.9,-1,1)
      const r=.72*Math.sqrt(1-u*u)*(1-u*.12)
      const surface=.82*Math.sqrt(Math.max(0,r*r-x*x))
      const z=surface+(ink?.019:.015)+point.z*.16*weight+.002*radius
      p.setXYZ(k,x,y,z)
    }
  }
  p.needsUpdate=true
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  mesh.castShadow=false
}

export function daruma(i,targets){
  const c=palette(i)
  return obj=>{
    if(obj.parent?.name!=='daruma-doll')return
    const pigment=obj.material.color.getHex()
    if(obj.name==='daruma-shell'){
      applyFinish(obj,'painted-shell',`
        float t=keyLight*.79+.21*smoothstep(0.,1.6,P.y);
        ${i===1?'t=mix(t,.22+.29*smoothstep(.36,.38,t)+.33*smoothstep(.72,.74,t),.55);':''}
        vec3 paint=ramp(${c(0x741027,0x9a162c,0x260f25)},${c(0xd32b23,0xf14236,0x8f1425)},${c(0xff7254,0xff8d59,0xe83224)},t);
        float bloom=pow(gloss,${[20,60,12][i]}.);
        float fibre=wash(P.xy*vec2(90.,180.))-.5;
        paint+=vec3(1.,.78,.61)*(.20*pow(rim,3.)+${[.13,.23,.29][i]}*bloom);
        paint+=.024*(wash(P.xy*vec2(11.,28.))-.5)+fibre*${[.032,.016,.026][i]};
        float stripe=P.y-.149-.022*cos(14.*P.x);
        ${i===1?`
          float line=ribbon(stripe,.008)+.71*ribbon(stripe+.046,.004);
          float flower=blossom(vec2(abs(P.x)-.17,P.y-.351)*11.);
          paint=mix(paint,vec3(1.,.79,.38),clamp(line+flower,0.,1.));
        `:i===2?`
          float ornaments=ribbon(stripe,.007)+.84*foil(P.xy*39.)*(1.-smoothstep(.22,.67,P.y));
          paint=mix(paint,vec3(.98,.74,.354),clamp(ornaments,0.,1.));
          paint+=vec3(.54,.38,.21)*oval(R.xy-vec2(-.35,.77),vec2(.175,.067),.68);
        `:''}
        col=paint*(.90+.1*L)*(.62+.38*smoothstep(0.,.24,P.y));
      `,targets)
    }else if(pigment===0xfff0d8){
      applyFinish(obj,'face',`
        vec2 cheek=vec2(abs(P.x)-.318,P.y-.847);
        float blush=oval(cheek,vec2(.112,.069),.91);
        col=mix(${c(0xffe1ba,0xffeac7,0xf4ca96)},vec3(1.,.979,.87),.87*keyLight);
        col=mix(col,vec3(.992,.41,.33),blush*${[.235,.408,.16][i]});
        col+=.036*(wash(P.xy*170.)-.5);
        col*=.87+.13*smoothstep(.0,.28,N.z);
      `,targets)
    }else if(obj.name.startsWith('daruma-pupil')){
      applyFinish(obj,'pupil',`
        vec2 q=P.xy/vec2(.105,.119);
        float spec=oval(q-vec2(-.33,.48),vec2(.19,.105),.58);
        col=${c(0x302632,0x352133,0x27192a)}+.025*wash(P.xy*72.);
        col+=vec3(.84,.76,.66)*spec*.77;
        col+=.14*oval(q-vec2(-.26,.44),vec2(.46,.25),.63);
      `,targets)
    }else if(obj.geometry.type==='TubeGeometry'){
      const ink=pigment===0x3d3538
      brush(obj,ink,i)
      if(ink) applyFinish(obj,'brush',`
        col=${c(0x36232a,0x372036,0x281628)}+vec3(.045,.024,.015)*wash(U*vec2(8.,51.));
      `,targets)
    }
    if(pigment===0xecc46c){
      applyFinish(obj,'gilt',`
        col=mix(vec3(.84,.433,.127),vec3(1.,.866,.422),keyLight+.08);
        col+=.22*ribbon(sin(P.x*13.+P.y*8.),.19);
      `,targets)
    }
  }
}

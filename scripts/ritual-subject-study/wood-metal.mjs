import * as THREE from 'three'
import { applyFinish, palette } from './surface.mjs'

export function woodfish(i,targets) {
  const c=palette(i)
  const head=new THREE.Vector3()
  const inverse=new THREE.Matrix4()
  let mallet
  return obj=>{
    const name=obj.name
    if(name==='woodfish-base-cushion-body'){
      applyFinish(obj,'cushion',`
        float weave=sin(P.x*360.)*sin(P.z*365.);
        col=${c(0xd95648,0x219e95,0x334067)}*(.65+.44*keyLight+.026*weave);
        col*=.68+.32*smoothstep(.82,1.135,length(P.xz));
      `,targets)
    }
    if(name.startsWith('woodfish-base-cushion-')&&name.endsWith('piping')){
      applyFinish(obj,'piping',`col=mix(vec3(.88,.48,.18),vec3(1.,.935,.65),keyLight);`,targets)
    }
    if(name==='Mallet') mallet=obj
    if(name!=='WoodfishBody' && name!=='Mallet') return
    const body=name==='WoodfishBody'
    // The local Y axis of the head is not the axis of the carved handle.
    const axis=body?'P':'vec3(dot(P,vec3(.581,-.804,.09)),dot(P,vec3(.81,.585,0.)),P.z)'
    const dark=body?c(0x692c1b,0x77241e,0x32182a):c(0x461e1a,0x7e351f,0x461828)
    const middle=body?c(0xd77c36,0xdf4531,0x81302c):c(0x974729,0xe79841,0xa04a2d)
    const bright=body?c(0xffce7a,0xff9860,0xd96537):c(0xfba257,0xffe794,0xf5b05b)
    applyFinish(obj,name,`
      vec3 axis=${axis};
      float y=axis.y+.035*sin(3.2*axis.x+1.6*axis.z)+.013*sin(7.*axis.x+axis.y*3.);
      vec2 flow=vec2(axis.x+.38*axis.z,y);
      float line=y+.063*wash(flow*vec2(1.5,4.))+.053*axis.z+.028*axis.x*axis.x;
      float grain=wash(vec2(axis.x*5.,line*135.))-.5;
      float rings=.5+.5*sin(line*92.+wash(flow*vec2(2.,17.))*4.);
      float vein=pow(rings,6.)*smoothstep(0.,.8,wash(flow*vec2(6.,9.)));
      float diffuse=.65*keyLight+.35*L;
      ${i===1?'diffuse=mix(diffuse,.17+.37*smoothstep(.30,.325,diffuse)+.31*smoothstep(.69,.705,diffuse),.66);':''}
      vec3 timber=ramp(${dark},${middle},${bright},diffuse);
      timber*=1.+${[.078,.035,.071][i]}*grain-${[.065,.027,.045][i]}*vein;
      float spark=pow(gloss,${[8.,36.,16.][i].toFixed(1)});
      timber+=vec3(1.,.79,.57)*(spark*${[.13,.14,.32][i]}+pow(rim,3.)*.20);
      ${body?`
        float gap=distance(P,headLocal);
        timber*=.68+.32*smoothstep(.24,.55,gap);
        ${i===1?`
          vec2 floral=vec2(P.x+.58,P.y-.405);
          float mark=blossom(floral*5.1)+blossom((floral-vec2(.29,.15))*9.)
                     +blossom((floral-vec2(-.03,.274))*13.);
          timber=mix(timber,vec3(1.,.837,.47),clamp(mark,0.,1.)*.89);
          timber=mix(timber,vec3(1.,.82,.42),ribbon(P.y+.48-.07*sin(P.x*5.),.009)*.94);
        `:''}
        ${i===2?`
          float wave=P.y+.47-.055*sin(P.x*5.+.6)-.025*sin(P.x*8.);
          float trim=ribbon(wave,.011)+ribbon(wave+.047,.004);
          timber=mix(timber,vec3(1.,.735,.36),clamp(trim+.82*foil(P.xy*17.)*smoothstep(.12,.5,-P.y),0.,1.));
        `:''}
        // Preserve the imported occlusion and dark resonator cutout.
        col=mix(col*.68,timber,smoothstep(.245,.495,L));
      `:`
        float ringsOnHandle=ribbon(axis.x-.45,.022)+ribbon(axis.x-.51,.009)+ribbon(axis.x-1.015,.018);
        col=mix(timber,vec3(.98,.74,.38)*(.6+.5*keyLight),clamp(ringsOnHandle,0.,1.));
      `}
    `,targets,body?{
      declarations:'uniform vec3 headLocal;\n', uniforms:{headLocal:new THREE.Uniform(head)},
      update(){
        if(mallet)head.setFromMatrixPosition(mallet.matrixWorld).applyMatrix4(inverse.copy(obj.matrixWorld).invert())
      },
    }:{})
  }
}

export function suzu(i,targets){
  const c=palette(i)
  return obj=>{
    const n=obj.name
    if(obj.parent?.name==='suzu-round-split-bell'){
      if(obj.material.color.getHex()===0x967658){
        applyFinish(obj,'slot',`col=${c(0x533013,0x712517,0x382025)}*(.72+.4*keyLight);`,targets)
        return
      }
      const torus=obj.geometry.type==='TorusGeometry'
      applyFinish(obj,torus?'bell-rim':'bell-metal',`
        float sky=smoothstep(-.09,.13,R.y+.055*sin(R.x*5.));
        float land=.18+.55*smoothstep(.18,.95,-R.y);
        float t=mix(land,.65+.35*R.y,sky);
        t+=.085*R.x+.165*sin(5.5*R.x-.8)*smoothstep(.35,.95,abs(R.x));
        ${i===1?'t=mix(t,.35+.28*smoothstep(.51,.53,t)+.26*smoothstep(.80,.81,t),.71);':''}
        vec3 metal=ramp(${c(0x924115,0xac451c,0x703515)},${c(0xe79a2d,0xffaa24,0xc27a2c)},${c(0xffe88d,0xffed79,0xffde88)},t);
        float window=oval((R.xy-vec2(-.54,.57))*vec2(1.,1.),vec2(.245,.151),${[.72,.12,.32][i]});
        float streak=ribbon(R.x-.76+.13*R.y,.067)*smoothstep(-.63,-.1,R.y);
        float glint=pow(gloss,19.)*.32+.32*pow(rim,2.)+.64*window+streak*.43;
        metal=mix(metal,vec3(1.,.99,.875),clamp(glint,0.,1.));
        metal+=.032*(wash(P.xy*vec2(55.,380.))-.5);
        ${torus?'metal=mix(metal,vec3(1.,.849,.41),.29);':i===1?`
          float band=abs(P.y-.106+.018*sin(P.x*27.));
          metal=mix(metal,vec3(1.,.96,.62),.94*ribbon(band,.005));
        `:i===2?`
          float band=P.y-.133+.022*cos(P.x*22.);
          metal=mix(metal,vec3(.074,.26,.266),ribbon(band,.024));
          metal=mix(metal,vec3(1.,.885,.51),ribbon(abs(band)-.025,.004));
        `:''}
        col=mix(metal, col,.09);
      `,targets)
    }
    if(n.startsWith('suzu-braid-strand-')){
      const j=Number(n.at(-1))
      const strand=[c(0xffedc7,0xffeed0,0xffdd91),c(0xe6542d,0xe33935,0x246a68),c(0x407d69,0x2361ad,0x2b334f)][j]
      applyFinish(obj,'strand'+j,`
        float thread=sin(P.y*220.+P.x*90.)*.055;
        col=${strand}*(.59+.47*keyLight+thread)+.08*rim;
      `,targets)
    }
    if(n==='suzu-column-post'||n==='suzu-lintel'||n==='suzu-eave-cap'||n==='suzu-column-capital'||n==='suzu-column-base'){
      applyFinish(obj,'frame',`col*=${c(0xecceae,0xdca16a,0xa68d9f)};`,targets)
    }
  }
}

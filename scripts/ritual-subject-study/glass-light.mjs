import * as THREE from 'three'
import { applyFinish, palette } from './surface.mjs'

export function furin(i, targets) {
  const c=palette(i)
  return obj=>{
    const n=obj.name
    if(n==='furin-bell'){
      obj.material.transmission=[.82,.64,.67][i]
      obj.material.roughness=[.105,.14,.08][i]
      obj.material.clearcoat=.5
      obj.material.depthWrite=true
      applyFinish(obj,'glass',`
        #ifdef USE_TRANSMISSION
          material.transmissionAlpha=max(.86,material.transmissionAlpha);
        #endif
        float h=P.y/.26;
        float lip=1.-smoothstep(-.16,.35,h);
        float silhouette=pow(rim,1.65);
        float depth=${i===0?'.018+.23*lip+.39*silhouette':'.061+.43*lip+.40*silhouette'};
        vec3 tint=${c(0x249fc9,0x10b5ae,0x3b42aa)};
        col=mix(col,tint,clamp(depth+.045,0.,.94));
        vec2 d=vec2(N.x*.8+N.y*.6,N.y*.8-N.x*.6);
        float arc=oval(d-vec2(-.18,.795),vec2(.31,.060),.36);
        float dotLight=oval(N.xy-vec2(-.735,.29),vec2(.049,.060),.31);
        float moon=ribbon(length(N.xy)-.945,.015)*smoothstep(.42,.90,N.x);
        float base=ribbon(h+.103,.011);
        ${i===1?`
          float wave=h-.075*sin(6.*P.x/.26)-.065;
          col=mix(col,vec3(.02,.65,.75),ribbon(wave,.075)*.72);
          col=mix(col,vec3(.97,1.,.99),ribbon(wave-.079,.016)*.86);
          float beads=ribbon(sin(P.x*53.),.24)*ribbon(wave-.16,.029);
          col+=.5*beads;
        `:i===2?`
          col=mix(col,vec3(.125,.13,.53),.39*(1.-smoothstep(-.14,.72,h)));
          float line=ribbon(h-.042-.051*sin(P.x*23.),.013);
          float speck=foil(P.xy*47.)*(1.-smoothstep(.0,.62,h));
          col=mix(col,vec3(1.,.76,.31),clamp(line+.91*speck,0.,1.));
        `:''}
        col=mix(col,vec3(.98,1.,1.),clamp(arc+.91*dotLight+.87*moon+.53*base,0.,1.));
        col+=vec3(.095,.11,.14)*pow(gloss,6.);
      `,targets)
    } else if (obj.parent?.name==='furin-pivot' && obj.material.color?.getHex()===0xc6ebfa){
      applyFinish(obj,'mouth',`
        col=mix(${c(0x267baf,0x198894,0xcca357)},${c(0xd2ffff,0xfffbd4,0xffdf95)},keyLight);
        col+=.18*pow(gloss,6.);
      `,targets)
    } else if (n.startsWith('furin-painted-')){
      const center=n.endsWith('center')
      if(center)obj.material=obj.material.clone()
      const coral=obj.material.color.getHex()===0xef564c
      const pigment=center?c(0xffd570,0xffed91,0xffab39):coral?c(0xf23e40,0xff3936,0xfff6c7):c(0xff7560,0xff842a,0xffd185)
      applyFinish(obj,center?'pollen':coral?'petal':'petalLight',`col=${pigment}*(.905+.105*keyLight);`,targets)
    } else if(n==='furin-ribbon-strip'){
      applyFinish(obj,'paper-strip',`
        vec2 q=vec2(U.x-.5,U.y);
        float edge=ribbon(abs(q.x)-.436,.017)+ribbon(q.y-.038,.006);
        vec3 top=${c(0xffc8aa,0x45c6bb,0x7462ad)};
        vec3 bottom=${c(0xe24268,0x097585,0x152d6e)};
        vec3 paper=mix(bottom,top,smoothstep(.0,1.,q.y))*(.83+.18*L);
        float paint=blossom(vec2(q.x+.083,(q.y-.21)*3.76)*3.1);
        ${i===0?`
          paper=mix(paper,vec3(1.,.906,.77),.7*paint);
        `:i===1?`
          float lines=ribbon(sin(q.y*53.+2.4*q.x*q.x),.18)*(1.-smoothstep(.14,.49,q.y));
          float mark=blossom(vec2(q.x-.03,3.76*(q.y-.70))*3.2);
          paper=mix(paper,vec3(.97,1.,.86),clamp(lines+mark,0.,1.)*.94);
        `:`
          float flakes=foil(q*vec2(7.,28.));
          paper=mix(paper,vec3(1.,.835,.46),clamp(.49*edge+.91*paint+flakes,0.,1.));
        `}
        col=paper+.038*(wash(U*vec2(26.,98.))-.5);
      `,targets)
    } else if(n==='furin-ribbon-strip-edge'){
      obj.material.color.setHex([0xf4a086,0x62c7b9,0xdeb271][i])
    } else if(n==='furin-clapper'){
      obj.material.color.setHex([0xb46124,0xe79738,0xd7a544][i])
    }
  }
}

export function candle(i,targets) {
  const c=palette(i)
  const glow=new THREE.Uniform(0)
  let mainFlame
  // Follow the real wick, including the unlit state, pause and reduced motion.
  const light={
    uniforms:{studyGlow:glow},
    declarations:'uniform float studyGlow;\n',
    update(){glow.value=mainFlame?.visible?mainFlame.scale.y:0},
  }
  return obj=>{
    const type=obj.geometry.type
    const pigment=obj.material.color?.getHex()
    const main=obj.parent?.name==='votive-main-candle'
    if(obj.userData.ritualFocusShell && obj.parent?.parent?.name==='votive-main-candle') mainFlame=obj.parent
    if(type==='CylinderGeometry' && pigment===0xfff0c6){
      // A shared cylinder is also used by the four smaller, always-lit candles.
      if(main)obj.material=obj.material.clone()
      obj.userData.toonSurface={outline:false}
      applyFinish(obj,main?'wax-main':'wax-small',`
        float y=P.y+.47;
        float lit=${main?'studyGlow':'1.'};
        float scatter=exp(-max(0.,.94-y)*5.)*lit*(.68+.32*N.z);
        float waxLight=.03+.57*keyLight+.27*N.z+.116*smoothstep(0.,.79,y);
        vec3 wax=mix(${c(0x9b6952,0x842534,0x754c45)},${c(0xffe3b8,0xff7651,0xffdc9c)},waxLight);
        wax*=.64+.36*smoothstep(0.,.12,y);
        wax*=.76+.24*smoothstep(.1,.87,N.z);
        wax+=vec3(.11,.058,.028)*pow(rim,1.3)+.02*(wash(P.xy*96.)-.5);
        ${i===1?`
          float swash=y-.226+.055*cos(21.*P.x);
          float brush=ribbon(swash,.009)+ribbon(y-.107,.008);
          float dotted=ribbon(swash-.077,.013)*ribbon(sin(P.x*71.),.63);
          wax=mix(wax,vec3(1.,.87,.49),clamp(brush+dotted,0.,1.));
        `:i===2?`
          wax=mix(wax,vec3(.68,.337,.106),ribbon(y-.121,.019)+ribbon(y-.177,.006));
          wax+=.21*foil(P.xy*33.)*(1.-smoothstep(.28,.42,y));
        `:''}
        col=mix(wax,vec3(1.47,1.01,.33),clamp(scatter*.97,0.,1.));
        col+=vec3(.19,.067,.018)*scatter;
      `,targets,light)
    }else if(type==='CapsuleGeometry' && pigment===0xfff0c6){
      applyFinish(obj,'drips',`
        col=mix(${c(0xe3ab77,0xe35b44,0xc38955)},${c(0xffe8b8,0xffaf6f,0xffdd94)},keyLight)+.065*rim;
      `,targets)
    }else if(type==='LatheGeometry' && obj.material.isMeshBasicMaterial){
      const outer=obj.userData.ritualFocusShell
      applyFinish(obj,outer?'flame':'fire-core',outer?`
        float h=clamp(P.y/.29,0.,1.);
        float core=smoothstep(.023,.053,abs(P.x));
        vec3 tip=vec3(1.22,.55,.13);
        col=mix(vec3(1.6,1.34,.73),tip,clamp(h*.91+core*.33,0.,1.));
        col+=vec3(.24,.09,.05)*smoothstep(.0,.08,P.y);
      `:`col=vec3(1.72,1.512,1.12);`,targets)
    }else if(pigment===0xeadac4 || pigment===0xd8c8b6){
      const arch=type==='ExtrudeGeometry'
      const stone=c(0xf5caad,0x67b4af,0x565480)
      applyFinish(obj,arch?'arch':'stone',`
        vec3 stone=${stone}*(.28+.62*L);
        vec2 grain=P.xy+vec2(.42,.86)*P.z;
        stone+=.017*(wash(grain*51.)-.5)+.014*(wash(grain*13.)-.5);
        ${arch?`
          float light=exp(-dot(vec2(P.x,P.y-1.94),vec2(P.x,P.y-1.94))*2.68)*studyGlow;
          float border=ribbon(P.y-2.454+.086*P.x*P.x,.008)+ribbon(abs(P.x)-1.151,.007);
          stone+=vec3(.64,.31,.074)*light;
          ${i===0?'':i===1?`
            stone=mix(stone,vec3(.95,.79,.49),.72*border);
            stone+=vec3(.8,.63,.34)*blossom(vec2(abs(P.x)-.988,P.y-2.215)*8.);
          `:`
            float spangle=foil(P.xy*19.);
            stone=mix(stone,vec3(1.,.734,.29),clamp(.92*border+.68*spangle,0.,1.));
          `}
        `:''}
        col=stone;
      `,targets,light)
    }else if(pigment===0x82899a){
      applyFinish(obj,'stand',`
        col=mix(${c(0x3b3040,0x143341,0x291e36)},${c(0xc38651,0xedab65,0xe7a641)},.19+.56*keyLight);
        col+=vec3(.18,.12,.043)*pow(rim,3.)+vec3(.20,.09,.024)*studyGlow*exp(-12.*P.x*P.x);
        col+=vec3(.14,.101,.067)*ribbon(R.y-.68,.082);
      `,targets,light)
    }
  }
}

import * as THREE from 'three'
import { applySubjectFinish, finishMeshes, rgb } from '@wbr/scene-runtime/subject-finish'

export function finishFurin(glass: THREE.Mesh, lip: THREE.Mesh, crown: THREE.Mesh, paper: THREE.Mesh) {
  applySubjectFinish(glass, 'furin-glass', `
        #ifdef USE_TRANSMISSION
          material.transmissionAlpha=max(.86,material.transmissionAlpha);
        #endif
        float h=P.y/.26;
        float lip=1.-smoothstep(-.16,.35,h);
        float silhouette=pow(rim,1.65);
        float depth=.018+.23*lip+.39*silhouette;
        vec3 tint=${rgb(0x249fc9)};
        col=mix(col,tint,clamp(depth+.045,0.,.94));
        vec2 d=vec2(N.x*.8+N.y*.6,N.y*.8-N.x*.6);
        float arc=oval(d-vec2(-.18,.795),vec2(.31,.060),.36);
        float dotLight=oval(N.xy-vec2(-.735,.29),vec2(.049,.060),.31);
        float moon=ribbon(length(N.xy)-.945,.015)*smoothstep(.42,.90,N.x);
        float base=ribbon(h+.103,.011);
        col=mix(col,vec3(.98,1.,1.),clamp(arc+.91*dotLight+.87*moon+.53*base,0.,1.));
        col+=vec3(.095,.11,.14)*pow(gloss,6.);`)
  for (const part of [lip, crown]) {
    applySubjectFinish(part, 'furin-rim', `
        col=mix(${rgb(0x267baf)},${rgb(0xd2ffff)},keyLight);
        col+=.18*pow(gloss,6.);`)
  }
  finishMeshes(glass, part => {
    if (!part.name.startsWith('furin-painted-')) return
    const center = part.name.endsWith('center')
    const pigment = center ? 0xffd570 : Number(part.name.at(-1)) % 2 ? 0xff7560 : 0xf23e40
    applySubjectFinish(part, 'furin-paint-' + pigment, `col=${rgb(pigment)}*(.905+.105*keyLight);`)
  })
  applySubjectFinish(paper, 'furin-strip', `
        vec2 q=vec2(U.x-.5,U.y);
        vec3 top=${rgb(0xffc8aa)};
        vec3 bottom=${rgb(0xe24268)};
        vec3 paper=mix(bottom,top,smoothstep(.0,1.,q.y))*(.83+.18*L);
        float paint=blossom(vec2(q.x+.083,(q.y-.21)*3.76)*3.1);
          paper=mix(paper,vec3(1.,.906,.77),.7*paint);
        col=paper+.038*(wash(U*vec2(26.,98.))-.5);`)
}

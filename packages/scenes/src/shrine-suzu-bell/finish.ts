import * as THREE from 'three'
import { applySubjectFinish, finishMeshes, rgb } from '@wbr/scene-runtime/subject-finish'

export function finishBell(timber: THREE.Group, bell: THREE.Group, slot: THREE.Material) {
  finishMeshes(timber, part => {
    if (/^suzu-(column-(post|capital|base)|lintel|eave-cap)$/.test(part.name)) {
      applySubjectFinish(part, 'suzu-frame', `col*=${rgb(0xecceae)};`)
    }
  })
  finishMeshes(bell, part => {
    if (part.material === slot) {
      applySubjectFinish(part, 'suzu-slot', `col=${rgb(0x533013)}*(.72+.4*keyLight);`)
      return
    }
    // Reflect a warm ground and bright sky as the suspended bell swings.
    const rim = part.geometry.type === 'TorusGeometry'
    applySubjectFinish(part, rim ? 'suzu-rim' : 'suzu-body', `
        float sky=smoothstep(-.09,.13,R.y+.055*sin(R.x*5.));
        float land=.18+.55*smoothstep(.18,.95,-R.y);
        float t=mix(land,.65+.35*R.y,sky);
        t+=.085*R.x+.165*sin(5.5*R.x-.8)*smoothstep(.35,.95,abs(R.x));
        vec3 metal=ramp(${rgb(0x924115)},${rgb(0xe79a2d)},${rgb(0xffe88d)},t);
        float window=oval((R.xy-vec2(-.54,.57))*vec2(1.,1.),vec2(.245,.151),0.72);
        float streak=ribbon(R.x-.76+.13*R.y,.067)*smoothstep(-.63,-.1,R.y);
        float glint=pow(gloss,19.)*.32+.32*pow(rim,2.)+.64*window+streak*.43;
        metal=mix(metal,vec3(1.,.99,.875),clamp(glint,0.,1.));
        metal+=.032*(wash(P.xy*vec2(55.,380.))-.5);
        ${rim ? 'metal=mix(metal,vec3(1.,.849,.41),.29);' : ''}
        col=mix(metal, col,.09);`)
  })
}

export function finishStrand(mesh: THREE.Mesh, index: number) {
  const strand = [0xffedc7, 0xe6542d, 0x407d69][index]
  applySubjectFinish(mesh, 'suzu-strand-' + index, `
        float thread=sin(P.y*220.+P.x*90.)*.055;
        col=${rgb(strand)}*(.59+.47*keyLight+thread)+.08*rim;`)
}

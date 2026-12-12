import * as THREE from 'three'
import { applySubjectFinish, finishMeshes, rgb } from '@wbr/scene-runtime/subject-finish'

export function finishVotive(world: THREE.Group, main: { group: THREE.Group, flame: THREE.Group }, surface: {
  stone: THREE.Material, stoneFace: THREE.Material, steel: THREE.Material, waxBody: THREE.Material,
  wax: THREE.Material, fireMat: THREE.Material, coreMat: THREE.Material,
}) {
  const glow = new THREE.Uniform(0)
  const light = {
    uniforms: { wickGlow: glow },
    declarations: 'uniform float wickGlow;\n',
    update() { glow.value = main.flame.visible ? main.flame.scale.y : 0 },
  }
  finishMeshes(world, part => {
    const mat = part.material
    if (mat === surface.waxBody) {
      const held = part.parent === main.group
      // Keep the movable candle dark until it is lit. The other four are always lit.
      if (held) part.material = surface.waxBody.clone()
      part.userData.toonSurface = { outline: false }
      applySubjectFinish(part, held ? 'votive-main' : 'votive-side', `
        float y=P.y+.47;
        float lit=${held ? 'wickGlow' : '1.'};
        float scatter=exp(-max(0.,.94-y)*5.)*lit*(.68+.32*N.z);
        float waxLight=.03+.57*keyLight+.27*N.z+.116*smoothstep(0.,.79,y);
        vec3 wax=mix(${rgb(0x842534)},${rgb(0xff7651)},waxLight);
        wax*=.64+.36*smoothstep(0.,.12,y);
        wax*=.76+.24*smoothstep(.1,.87,N.z);
        wax+=vec3(.11,.058,.028)*pow(rim,1.3)+.02*(wash(P.xy*96.)-.5);
          float swash=y-.226+.055*cos(21.*P.x);
          float brush=ribbon(swash,.009)+ribbon(y-.107,.008);
          float dotted=ribbon(swash-.077,.013)*ribbon(sin(P.x*71.),.63);
          wax=mix(wax,vec3(1.,.87,.49),clamp(brush+dotted,0.,1.));
        col=mix(wax,vec3(1.47,1.01,.33),clamp(scatter*.97,0.,1.));
        col+=vec3(.19,.067,.018)*scatter;`, light)
    } else if (mat === surface.wax) {
      applySubjectFinish(part, 'votive-drips', `
        col=mix(${rgb(0xe35b44)},${rgb(0xffaf6f)},keyLight)+.065*rim;`)
    } else if (mat === surface.fireMat) {
      applySubjectFinish(part, 'votive-flame', `
        float h=clamp(P.y/.29,0.,1.);
        float core=smoothstep(.023,.053,abs(P.x));
        vec3 tip=vec3(1.22,.55,.13);
        col=mix(vec3(1.6,1.34,.73),tip,clamp(h*.91+core*.33,0.,1.));
        col+=vec3(.24,.09,.05)*smoothstep(.0,.08,P.y);`)
    } else if (mat === surface.coreMat) {
      applySubjectFinish(part, 'votive-core', `col=vec3(1.72,1.512,1.12);`)
    } else if (mat === surface.stone || mat === surface.stoneFace) {
      const arch = mat === surface.stoneFace
      applySubjectFinish(part, arch ? 'votive-arch' : 'votive-stone', `
        vec3 stone=${rgb(0x67b4af)}*(.28+.62*L);
        vec2 grain=P.xy+vec2(.42,.86)*P.z;
        stone+=.017*(wash(grain*51.)-.5)+.014*(wash(grain*13.)-.5);
          ${arch ? `
          float light=exp(-dot(vec2(P.x,P.y-1.94),vec2(P.x,P.y-1.94))*2.68)*wickGlow;
          float border=ribbon(P.y-2.454+.086*P.x*P.x,.008)+ribbon(abs(P.x)-1.151,.007);
          stone+=vec3(.64,.31,.074)*light;
            stone=mix(stone,vec3(.95,.79,.49),.72*border);
            stone+=vec3(.8,.63,.34)*blossom(vec2(abs(P.x)-.988,P.y-2.215)*8.);

        ` : ''}
        col=stone;`, light)
    } else if (mat === surface.steel) {
      applySubjectFinish(part, 'votive-stand', `
        col=mix(${rgb(0x143341)},${rgb(0xedab65)},.19+.56*keyLight);
        col+=vec3(.18,.12,.043)*pow(rim,3.)+vec3(.20,.09,.024)*wickGlow*exp(-12.*P.x*P.x);
        col+=vec3(.14,.101,.067)*ribbon(R.y-.68,.082);`, light)
    }
  })
}

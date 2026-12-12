import * as THREE from 'three'
import { applySubjectFinish, finishMeshes, rgb } from '@wbr/scene-runtime/subject-finish'

function timber(dark: number, mid: number, light: number) {
  return `
      float y=axis.y+.035*sin(3.2*axis.x+1.6*axis.z)+.013*sin(7.*axis.x+axis.y*3.);
      vec2 flow=vec2(axis.x+.38*axis.z,y);
      float line=y+.063*wash(flow*vec2(1.5,4.))+.053*axis.z+.028*axis.x*axis.x;
      float grain=wash(vec2(axis.x*5.,line*135.))-.5;
      float rings=.5+.5*sin(line*92.+wash(flow*vec2(2.,17.))*4.);
      float vein=pow(rings,6.)*smoothstep(0.,.8,wash(flow*vec2(6.,9.)));
      float diffuse=.65*keyLight+.35*L;
      vec3 timber=ramp(${rgb(dark)},${rgb(mid)},${rgb(light)},diffuse);
      timber*=1.+0.078*grain-0.065*vein;
      float spark=pow(gloss,8.0);
      timber+=vec3(1.,.79,.57)*(spark*0.13+pow(rim,3.)*.20);
  `
}

export function finishCushion(cushion: THREE.Group) {
  finishMeshes(cushion, part => {
    if (part.name === 'woodfish-base-cushion-body') {
      applySubjectFinish(part, 'woodfish-cushion', `
        float weave=sin(P.x*360.)*sin(P.z*365.);
        col=${rgb(0xd95648)}*(.65+.44*keyLight+.026*weave);
        col*=.68+.32*smoothstep(.82,1.135,length(P.xz));`)
    } else if (part.name.endsWith('piping')) {
      applySubjectFinish(part, 'woodfish-piping', `col=mix(vec3(.88,.48,.18),vec3(1.,.935,.65),keyLight);`)
    }
  })
}

export function finishWoodfish(body: THREE.Mesh, mallet: THREE.Mesh) {
  // Transform the moving head into the body's local coordinates for contact shading.
  const head = new THREE.Vector3()
  const inverse = new THREE.Matrix4()
  applySubjectFinish(body, 'woodfish-body', `
      vec3 axis=P;
      ${timber(0x692c1b, 0xd77c36, 0xffce7a)}
      float gap=distance(P,headLocal);
        timber*=.68+.32*smoothstep(.24,.55,gap);
        // Preserve the imported occlusion and dark resonator cutout.
        col=mix(col*.68,timber,smoothstep(.245,.495,L));
  `, {
    declarations: 'uniform vec3 headLocal;\n',
    uniforms: { headLocal: new THREE.Uniform(head) },
    update() {
      head.setFromMatrixPosition(mallet.matrixWorld).applyMatrix4(inverse.copy(body.matrixWorld).invert())
    },
  })
  // The handle's grain follows the diagonal axis of the carved mesh.
  applySubjectFinish(mallet, 'woodfish-mallet', `
      vec3 axis=vec3(dot(P,vec3(.581,-.804,.09)),dot(P,vec3(.81,.585,0.)),P.z);
      ${timber(0x461e1a, 0x974729, 0xfba257)}
      float ringsOnHandle=ribbon(axis.x-.45,.022)+ribbon(axis.x-.51,.009)+ribbon(axis.x-1.015,.018);
        col=mix(timber,vec3(.98,.74,.38)*(.6+.5*keyLight),clamp(ringsOnHandle,0.,1.));
  `)
}

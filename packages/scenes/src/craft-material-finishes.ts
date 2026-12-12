import * as THREE from 'three'
import { applySubjectFinish, finishMeshes, rgb } from '@wbr/scene-runtime/subject-finish'

// A material shared between parts gets one finish, including when the renderer
// substitutes a toon material. Work on the listed prop materials only. Keeping
// the source maps and outgoing light lets shadows and changing pigments through.
type Treatment = readonly [THREE.Material | readonly THREE.Material[], string]

// All variants are static, including the per-prop swatches. Intern each distinct
// fragment once so repeated draws use short, collision-free program keys.
const variants = new Map<string, string>()

export function finishCraft(root: THREE.Object3D, ...treatments: Treatment[]) {
  const byMaterial = new Map<THREE.Material, string>()
  for (const [targets, shader] of treatments) {
    for (const target of Array.isArray(targets) ? targets : [targets]) byMaterial.set(target, shader)
  }
  finishMeshes(root, part => {
    if (!(part.material instanceof THREE.MeshStandardMaterial)) return
    const shader = byMaterial.get(part.material)
    if (!shader) return
    let key = variants.get(shader)
    if (!key) {
      key = 'craft/' + variants.size
      variants.set(shader, key)
    }
    applySubjectFinish(part, key, shader)
  })
}

// Timber follows the local long axis, including on the reverse side. Vary the
// width of the growth lines as well as their colour to avoid parallel stripes.
export function timber(axis: 'x' | 'y' | 'z', tint: number, strength = .44) {
  return `
    vec3 board=P.${axis === 'x' ? 'xyz' : axis === 'y' ? 'yxz' : 'zxy'};
    float bend=wash(board.xy*vec2(1.6,4.)+board.z)*.034;
    float ring=board.y+board.z*.76+bend+.013*sin(board.x*3.2+board.y*13.);
    vec2 grainUV=vec2(board.x,ring);
    float vein=wash(grainUV*vec2(3.,68.));
    float pore=wash(grainUV*vec2(11.,160.));
    float cut=(.58*vein+.42*pore)-.53;
    vec3 base=${rgb(tint)}*(.58+.46*keyLight+.1*L);
    col=mix(col,base,${strength.toFixed(3)})+cut*vec3(.146,.16,.105);
    col+=.073*pow(gloss,7.)+.1*rim*rim;
  `
}

// Satin paint, ceramic and other smoothly coloured surfaces. The separate
// narrow and broad reflections move across the local curvature with the view.
export function satin(shade: number, light: number, shine = .18, coverage = .68) {
  return `
    float lit=clamp(.66*keyLight+.34*L+.14*N.y,0.,1.);
    vec3 enamel=mix(${rgb(shade)},${rgb(light)},lit)*(.87+.16*L);
    col=mix(col,enamel,${coverage.toFixed(3)});
    float softBox=pow(gloss,12.)*.56+pow(gloss,70.);
    float sideLight=ribbon(R.x-.78-.12*R.y,.068)*smoothstep(.12,.59,R.y);
    col+=${shine.toFixed(3)}*(softBox+.58*sideLight+.81*rim*rim)*vec3(1.,.97,.89);
    col+=.026*(wash(P.xy*90.)-.5);
  `
}

export function burnish(low: number, body: number, high: number, coverage = .79) {
  return `
    float horizon=R.y+.08*sin(R.x*4.);
    float reflection=mix(.12+.46*abs(R.y),.76+.23*R.y,smoothstep(-.14,.13,horizon));
    reflection+=.13*sin(8.*R.x-.7)+.08*keyLight;
    vec3 metal=ramp(${rgb(low)},${rgb(body)},${rgb(high)},reflection);
    float strip=ribbon(R.x+.42-.22*R.y,.09)*smoothstep(-.35,.23,R.y);
    float sparkle=pow(gloss,18.)*.57+strip*.41+pow(rim,2.)*.48;
    metal=mix(metal,vec3(1.,.986,.92),clamp(sparkle,0.,1.));
    col=mix(col,metal*(.83+.23*L),${coverage.toFixed(3)});
  `
}

// Low-contrast cross fibres for cloth. Use the mesh UVs for sheets that
// change shape. The direction of a stitch or a strip comes from the model.
export function woven(dye: number, weight = .45, uv = 'P.xy+P.z') {
  return `
    vec2 loom=${uv};
    float warp=wash(loom*vec2(170.,13.));
    float weft=wash(loom*vec2(16.,143.));
    float nap=.063*(warp+weft-1.)+.045*(wash(loom*12.)-.5);
    col=mix(col,${rgb(dye)}*(.51+.43*keyLight+.19*L),${weight.toFixed(3)});
    col+=nap+.085*pow(rim,2.)+.064*pow(gloss,6.);
  `
}

export function paper(warm: number, cool: number) {
  return `
    float edge=min(min(U.x,1.-U.x),min(U.y,1.-U.y));
    float fibre=.068*(wash(U*vec2(53.,312.))-.5)+.05*(wash(U*20.)-.5);
    vec3 tone=mix(${rgb(warm)},${rgb(cool)},clamp(U.y*.74+U.x*.26,0.,1.));
    col*=mix(tone,vec3(1.),.14)+fibre;
    col+=L*(.06-.14*(1.-smoothstep(.0,.046,edge)));
  `
}

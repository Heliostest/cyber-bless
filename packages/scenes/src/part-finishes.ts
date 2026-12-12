import type * as THREE from 'three'
import { applySubjectFinish, finishMeshes, rgb } from '@wbr/scene-runtime/subject-finish'

type Part = THREE.Material | THREE.Mesh
type Finish = readonly [Part | readonly Part[], string]

/**
 * Register one finish per shared surface after assembly. Multi-material
 * meshes are selected by mesh so one fragment handles all their groups.
 * Keep each role stable across instances for the renderer's program cache.
 */
export function apply(root: THREE.Object3D, name: string, finishes: readonly Finish[]) {
  const lookup = new Map<Part, number>()
  finishes.forEach(([parts], i) => {
    for (const part of Array.isArray(parts) ? parts : [parts]) lookup.set(part, i)
  })
  finishMeshes(root, mesh => {
    const i = lookup.get(mesh) ?? (Array.isArray(mesh.material) ? undefined : lookup.get(mesh.material))
    if (i !== undefined) applySubjectFinish(mesh, name + '-' + i, finishes[i]![1])
  })
}

// The grain lives in the unposed piece. Project across both transverse
// axes so it also reads on the narrow sides of boards and turned handles.
export function timber(axis: 'x' | 'y' | 'z', heart: number, sap: number) {
  const cross = { x: 'P.z+.63*P.y', y: 'P.x+.67*P.z', z: 'P.x+.71*P.y' }[axis]
  return `
    vec2 board=vec2(P.${axis},${cross});
    float knot=wash(board*vec2(2.2,5.7));
    float flow=board.y+.034*knot+.009*sin(board.x*5.+board.y*7.);
    float cut=wash(vec2(board.x*3.,flow*42.));
    float pore=wash(vec2(board.x*14.,flow*167.));
    float tone=.27*knot+.36*cut+.16*pore+.47*keyLight-.10;
    vec3 wood=mix(${rgb(heart)},${rgb(sap)},clamp(tone,0.,1.));
    col=mix(col,wood,.76)+.16*pow(gloss,12.)+.057*rim;
  `
}

// Preserve the original paint, print and lighting beneath a curved highlight.
export const polish = `
    col=mix(vec3(L),col,1.12)*(.76+.32*keyLight);
    col+=vec3(1.,.93,.81)*(.27*pow(gloss,20.)+.11*pow(gloss,4.));
    col+=vec3(.69,.94,1.)*rim*rim*.16;
`

export function dye(low: number, high: number, t: string) {
  return `
    vec3 dyed=mix(${rgb(low)},${rgb(high)},clamp(${t},0.,1.));
    col=mix(col,dyed*(.75+.30*keyLight),.77);
  `
}

export function alloy(shade: number, body: number, sky: number) {
  return `
    float horizon=R.y+.12*sin(R.x*4.+.5);
    float gleam=.16+.43*abs(horizon)+.31*smoothstep(-.1,.12,horizon);
    gleam+=.11*cos(9.*R.x)*smoothstep(.3,.9,abs(R.x));
    vec3 reflection=ramp(${rgb(shade)},${rgb(body)},${rgb(sky)},gleam);
    col=mix(col,reflection,.8)+.29*pow(gloss,16.)+.12*rim;
    col+=.12*ribbon(horizon-.19,.035);
  `
}

export const brass = alloy(0x99521e, 0xe79a38, 0xffec9e)
export const steel = alloy(0x41526a, 0x93aebb, 0xf2fcff)

// Broad mineral clouds with finer inclusions. Keep the underlying AO.
export function mineral(shade: number, light: number) {
  return `
    vec2 face=P.xz+vec2(.42,1.27)*P.y;
    float drift=wash(face*5.)*.36+wash(face*15.)*.16+.094;
    float grit=wash(face*105.);
    float stoneTone=clamp(drift+.39*keyLight+.18*grit-.12,0.,1.);
    col=mix(col,mix(${rgb(shade)},${rgb(light)},stoneTone),.77);
    col+=.085*rim-.045*(1.-smoothstep(.06,.19,grit));
  `
}

export const fibres = `
    vec2 sheet=P.xy+vec2(.35,1.)*P.z;
    float pulp=wash(sheet*vec2(68.,161.))*.59+wash(sheet*vec2(182.,44.))*.41;
    col+=.13*(pulp-.5)+.055*rim;
`

import { MeshStandardMaterial, type Object3D } from 'three'
import { applySubjectFinish, finishMeshes, rgb } from '@wbr/scene-runtime/subject-finish'

type Treatment = readonly [part: RegExp, fragment: string]

/** Assign by authored mesh family, never by the base colour. Meshes sharing a
 * material use the same treatment. Keep the original material (including its
 * deformation hooks, textures, shadows and live opacity) through style swaps. */
export function finishParts(root: Object3D, scene: string, treatments: Treatment[]) {
  finishMeshes(root, mesh => {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    if (!materials.every(material => material instanceof MeshStandardMaterial)) return
    const index = treatments.findIndex(([part]) => part.test(mesh.name))
    if (index < 0) return
    applySubjectFinish(mesh, scene + ':' + index, treatments[index][1])
  })
}

// A body colour under the existing lighting, with an optional local falloff.
// All functions return snippets in the display-space scope of subject-finish.
export function tone(dark: number, middle: number, light: number, value = 'keyLight', strength = .72) {
  return `
    vec3 dye = ramp(${rgb(dark)}, ${rgb(middle)}, ${rgb(light)}, ${value});
    col = mix(col, dye * (.82 + .23 * min(L, 1.)), ${strength});`
}

/** Wide reflected sky and a narrower side glint on rounded, smooth surfaces. */
export function polish(gain = .6) {
  return `
    float pane = oval(R.xy - vec2(-.46,.55), vec2(.27,.13), .56) * smoothstep(.0,.38,R.z);
    float sideLight = ribbon(R.x-.71+.15*R.y,.048) * smoothstep(-.38,.46,R.y);
    float reflection = .64*pane + .26*sideLight + .52*pow(gloss,16.) + .31*rim*rim;
    col = mix(col, vec3(1.,.99,.91), min(.94, reflection*${gain.toFixed(3)}));`
}

export function reflectMetal(dark: number, middle: number, light: number) {
  return `
    float yReflect = R.y+.09*R.x+.035*sin(6.*R.x);
    float band = mix(.23+.50*smoothstep(.05,.94,-yReflect),
                     .67+.32*yReflect, smoothstep(-.12,.14,yReflect));
    band += .13*sin(R.x*6.+.5) + .08*sun;
    ${tone(dark, middle, light, 'band', .88)}
    col += .035*(wash(P.xy*vec2(44.,260.))-.5);
    ${polish(1.08)}`
}

/** Grain follows each part's long axis in object space, including when carried. */
export function woodGrain(coords: string, scale = 1) {
  return `
    vec2 cut = (${coords}) * ${scale.toFixed(3)};
    float bend = wash(cut*vec2(2.,5.));
    float ring = cut.y*89. + bend*4.2 + .64*sin(cut.x*7.8);
    float pore = wash(vec2(cut.x*7.,ring*1.65));
    float line = sin(ring) * (1.-smoothstep(.8,3.2,fwidth(ring)));
    col *= 1. + .13*(pore-.5) + .046*line + .08*(bend-.5);
    col += vec3(.085,.066,.047)*pow(gloss,5.) + .055*rim*rim;`
}

/** Cross fibres with the finest threads fading into the softer nap at distance. */
export function weave(coords: string, scale = 1) {
  return `
    vec2 yarn = (${coords}) * ${scale.toFixed(3)};
    vec2 phase = yarn * vec2(255.,235.);
    vec2 thread = sin(phase)*(1.-smoothstep(vec2(1.),vec2(3.6),fwidth(phase)));
    float fibre = wash(yarn*vec2(24.,126.)) + wash(yarn*vec2(112.,16.)) - 1.;
    col *= 1. + .068*fibre + .026*(thread.x+thread.y);
    col += .086*rim*rim;`
}

/** Irregular short fibres without a repeating warp or weft. */
export function paperFibres(coords: string, scale = 1) {
  return `
    vec2 sheet = (${coords}) * ${scale.toFixed(3)};
    float pulp = wash(sheet*vec2(47.,183.))-.5;
    float strands = wash(vec2(sheet.x+.37*sheet.y,sheet.y)*vec2(129.,21.))-.5;
    col *= 1. + .084*pulp + .047*strands;
    col += .052*rim*rim;`
}

export function mineral(coords: string, scale = 1) {
  return `
    vec2 rock = (${coords}) * ${scale.toFixed(3)};
    float cloud = wash(rock*5. + 1.7*wash(rock*3.));
    float mica = wash(rock*80.);
    col *= .91+.16*cloud+.095*(mica-.45);
    col += vec3(.056,.058,.061)*smoothstep(.78,.94,mica) + .067*rim;`
}

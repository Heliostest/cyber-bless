import * as THREE from 'three'
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing'
import { createKomorebiGrade, type RenderStyleHooks } from 'three-render-styles/webgl'
import { calibrateIconPigment } from './icon-style'
import { wbrRenderStyleHooks } from './wbr-render-style-hooks'

// Work in display space after the shared highlight shoulder and colour curves.
// Limit chroma gain by the headroom in each channel. Leaves should stay behind
// the object, especially when the meadow fills most of the frame.
const DAY = `
    const vec3 lumaW = vec3(.2126, .7152, .0722);
    float gray = dot(rgb, lumaW);
    float chroma = max(rgb.r, max(rgb.g, rgb.b)) - min(rgb.r, min(rgb.g, rgb.b));
    float leaf = smoothstep(.01, .075, rgb.g - max(rgb.r, rgb.b));
    float pink = smoothstep(.05, .18, rgb.r - rgb.g) * smoothstep(.01, .095, rgb.b - rgb.g);
    float midtones = smoothstep(.10, .35, gray) * (1. - smoothstep(.75, .97, gray));
    float gain = mix(.34, -.105, leaf) * smoothstep(.02, .18, chroma) * (1. - smoothstep(.37, .84, chroma));
    rgb += rgb * (1. - rgb) * (.76 * (rgb - .435) + .078) * (1. - smoothstep(.77, .96, gray)) * (1. - .72 * leaf);
    rgb -= vec3(0., .05, .02) * pink * smoothstep(.78, .89, gray);
    vec3 delta = (rgb - dot(rgb, lumaW)) * gain;
    vec3 headroom = max(vec3(.001), mix(rgb, 1. - rgb, step(vec3(0.), delta)));
    rgb += delta * midtones / (1. + abs(delta) / headroom);
    float zone = mix(dot(rgb, lumaW), max(rgb.r, max(rgb.g, rgb.b)), .42);
    rgb *= 1. - .34 * (1. - smoothstep(.20, .75, zone));
    rgb += .062 * (1. - rgb) * smoothstep(.48, .80, zone);
`

// Keep AgX's highlight rolloff for HDR flame cores. Separate the surrounding
// amber light from cool shadows before applying the shared vignette.
const NIGHT = `
    const vec3 lumaW = vec3(.2126, .7152, .0722);
    vec3 ink = pow(max(graded, vec3(0.)), vec3(1. / 2.2));
    float gray = dot(ink, lumaW);
    float amber = smoothstep(.04, .31, ink.r - ink.b) * smoothstep(0., .17, ink.g - ink.b);
    float midtones = smoothstep(.14, .53, gray) * (1. - smoothstep(.62, .89, gray));
    float blue = smoothstep(.025, .17, ink.b - ink.r);
    ink += (.21 - .12 * blue + .26 * amber) * (ink - gray)
         + ink * (1. - ink) * (.76 * (ink - .56) + .07 * midtones + .39 * amber - .16 * blue);
    float zone = mix(dot(ink, lumaW), max(ink.r, max(ink.g, ink.b)), .42);
    float shade = 1. - smoothstep(.23, .76, zone);
    ink *= 1. - .32 * shade;
    ink.b += .07 * blue * shade;
    ink += .095 * (1. - ink) * smoothstep(.48, .86, zone);
    graded = pow(clamp(ink, 0., 1.), vec3(2.2));
`

export function createRitualGrade(night: boolean) {
  const base = createKomorebiGrade(night)
  const shader = base.getFragmentShader()
  const fragment = night
    ? shader.replace('* 0.045 * nightLiftMask', '* 0.009 * nightLiftMask')
        .replace('vec2 q =', NIGHT + '    vec2 q =')
    : shader.replace('float toeLift = 0.038', 'float toeLift = 0.002')
        .replace('* 0.095 * creamMask', '* 0.018 * creamMask')
        .replace('vec3 hostLinear =', DAY + '    vec3 hostLinear =')
  return new Effect('RitualGrade', fragment, {
    blendFunction: BlendFunction.NORMAL,
    attributes: EffectAttribute.DEPTH,
    uniforms: base.uniforms,
  })
}

// Only the cloned cel materials get stronger shading. Keep the upstream
// surface hooks for paper, glass, craft details, vegetation and wind.
const installed = new WeakSet<THREE.Material>()
function tuneCelShadows(target: THREE.Material) {
  if (installed.has(target)) return
  installed.add(target)
  const key = target.customProgramCacheKey()
  if (!key.includes('wbr-creamy-cel-v1')) return
  const previous = target.onBeforeCompile
  target.customProgramCacheKey = () => key + '|ritual-contrast-v1'
  target.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer)
    shader.fragmentShader = shader.fragmentShader
      .replace('celFloor = mix(0.78, 0.62', 'celFloor = mix(0.54, 0.38')
      .replace('celFloor = mix(0.72, 0.58', 'celFloor = mix(0.51, 0.43')
      .replace('celMidVal = mix(0.92, 0.82', 'celMidVal = mix(0.82, 0.70')
      .replace('celMidVal = mix(0.89, 0.80', 'celMidVal = mix(0.80, 0.76')
      .replace('celTintStrength = mix(0.11,', 'celTintStrength = mix(0.06,')
      .replace('celTintStrength = mix(0.16,', 'celTintStrength = mix(0.085,')
      .replace('celNdotV, 4.0) * 0.035;', 'celNdotV, 4.0) * 0.015;')
      .replace('celNdotV, 4.0) * 0.07;', 'celNdotV, 4.0) * 0.040;')
  }
}

export const ritualStyleHooks: RenderStyleHooks = {
  ...wbrRenderStyleHooks,
  calibratePigment(target, source, id) {
    calibrateIconPigment(target, source, id)
    const { h, s, l } = target.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace)
    if (l > .1 && l < .82 && s > .1) {
      target.setHSL(h, s + .50 * s * (1 - s), l + .06 * l * (1 - l), THREE.SRGBColorSpace)
    }
  },
  syncAdaptedMaterial(source, target, context) {
    wbrRenderStyleHooks.syncAdaptedMaterial?.(source, target, context)
    tuneCelShadows(target)
  },
}

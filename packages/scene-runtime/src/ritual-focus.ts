import * as THREE from 'three'
import { BlendFunction, Effect, EffectAttribute, EffectPass, type EffectComposer } from 'postprocessing'

// Opt in by actual camera composition. Even two courtyard scenes can show
// very different amounts of roof, fence and foliage behind the interaction.
type Focus = readonly [height: number, margin: number, falloff: number, sigmaCss: number]
const standard: Focus = [.7, 1.1, 3.4, .94]
const wide: Focus = [1.1, 1.6, 3.8, .85]
const profiles = new Map<string, Focus>([
  ['furin-wind-chime', [1.45, 0.4, 3.7, 1.1]],
  ['daruma-eye-painting', [0.97, 0.55, 3.5, 1.07]],
  ['crane', [0.9, 0.36, 3.25, 1.1]],
  ['shinto-torii', [1.55, 0.55, 4.15, 0.84]],
  ['woodfish', [-0.04, 0.58, 1.75, 0.8]],
  ['votive-candle-catholic', [1.05, 0.65, 3.65, 0.88]],
])
for (const id of [
  'bonfim-ribbon',
  'chinowa-kuguri',
  'japanese-koinobori',
  'japanese-shishi-odoshi',
  'japanese-wagasa',
  'lam-tsuen-wishing-tree',
  'sri-lankan-bodhi-puja',
]) profiles.set(id, wide)
for (const id of [
  'alasita-miniature-house',
  'amazigh-woven-rug',
  'andalusian-ceramic-tile',
  'bai-indigo-cloth',
  'barcelos-clay-rooster',
  'basque-sunflower',
  'breton-banner',
  'catalan-festival-giant',
  'chinese-diabolo',
  'chinese-fu-paper',
  'chinese-incense',
  'chinese-longevity-lock',
  'chinese-rattle-drum',
  'chinese-ruyi-scepter',
  'chinese-steelyard',
  'chinese-woodblock-print',
  'croatian-licitar-heart',
  'czech-bead-star',
  'ema-votive-plaque',
  'fgs-buddha-bathing',
  'finnish-virpominen',
  'german-jumping-jack',
  'greek-new-year-pomegranate',
  'hiiragi-iwashi',
  'hindu-coconut-offering',
  'hungarian-embroidery-hoop',
  'indian-charkha',
  'indonesian-angklung',
  'italian-ex-voto',
  'japanese-daruma-otoshi',
  'japanese-hamaya',
  'japanese-kadomatsu',
  'japanese-kendama',
  'japanese-kumade',
  'kagami-biraki-sake',
  'kagami-mochi-offering',
  'kameido-usokae',
  'kitano-nadeushi',
  'lithuanian-straw-garden',
  'mexican-metate',
  'mexican-molinillo',
  'mexican-tortilla-press',
  'mezuzah-doorpost',
  'milagros',
  'nanakusa-gayu',
  'navruz-sumalak',
  'ndebele-painted-house',
  'omamori-cycle',
  'omikuji',
  'peruvian-engraved-gourd',
  'pucara-rooftop-bulls',
  'purepecha-copper-bowl',
  'setsubun-mamemaki',
  'shichigosan-chitose-ame',
  'shrine-suzu-bell',
  'sicilian-painted-cart',
  'slovak-wire-bird',
  'spanish-twelve-grapes',
  'st-brigids-cross',
  'tamagushi-offering',
  'tanzaku-tanabata',
  'turkish-ebru-paper',
  'turkish-nazar-bead',
  'uchide-wishing-mallet',
  'uzbek-clay-bowl',
  'valencian-folding-fan',
  'yusheng-lohei',
  'zeniarai-coin-washing',
]) profiles.set(id, standard)

export const ritualFocus: ReadonlyMap<string, Focus> = profiles

// Keep the whole working area sharp. The falloff is measured in view space
// so camera movement and orthographic views use the same world-space band.
export function updateFocusBand(
  band: THREE.Vector3, camera: THREE.Camera, [height, margin, falloff, sigma]: Focus, pixelRatio: number,
) {
  const near = -band.set(0, height, 0).applyMatrix4(camera.matrixWorldInverse).z + margin
  return band.set(near, near + falloff, Math.min(2.4, sigma * pixelRatio))
}

// Separable Gaussian with foreground rejection on both axes. Using the
// original scene depth for both passes keeps saturated edges out of the sky.
const fragment = `
  uniform vec2 blurAxis;
  uniform vec3 focusBand;

  float behindFocus(vec2 p) {
    return smoothstep(focusBand.x, focusBand.y, -getViewZ(readDepth(p)));
  }
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    float sigma = focusBand.z * behindFocus(uv);
    if (sigma < .28) { outputColor = inputColor; return; }
    vec3 sum = inputColor.rgb;
    float weights = 1.;
    vec2 stepUV = blurAxis * texelSize;
    float inverseWidth = -.5 / (sigma * sigma);
    for (int i = 1; i <= 7; i++) {
      float r = float(i);
      if (r > 3. * sigma + .5) break;
      float gaussian = exp(r * r * inverseWidth);
      vec2 a = uv - stepUV * r;
      vec2 b = uv + stepUV * r;
      float wa = gaussian * smoothstep(.001, .12, behindFocus(a));
      float wb = gaussian * smoothstep(.001, .12, behindFocus(b));
      sum += wa * texture2D(inputBuffer, a).rgb + wb * texture2D(inputBuffer, b).rgb;
      weights += wa + wb;
    }
    outputColor = vec4(sum / weights, inputColor.a);
  }
`

export function addRitualFocus(
  composer: EffectComposer, renderer: THREE.WebGLRenderer, camera: THREE.Camera, profile: Focus,
) {
  const band = new THREE.Vector3()
  for (const axis of [new THREE.Vector2(1, 0), new THREE.Vector2(0, 1)]) {
    const effect = new Effect('RitualFocus', fragment, {
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['blurAxis', new THREE.Uniform(axis)],
        ['focusBand', new THREE.Uniform(band)],
      ]),
    })
    effect.update = () => { updateFocusBand(band, camera, profile, renderer.getPixelRatio()) }
    composer.addPass(new EffectPass(camera, effect))
  }
}

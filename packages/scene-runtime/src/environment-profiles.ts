import type { GardenKind } from './garden-layout';
type Kind = GardenKind;

/** Shared authored environment settings; safe to read without loading Three.js. */
export type EnvironmentProfile = {
  readonly kind: Kind;
  readonly floor: number;
  readonly night?: boolean;
  readonly warmLight?: boolean;
  readonly coastal?: boolean;
};
export const environmentProfiles: Readonly<Record<string, EnvironmentProfile>> = {
  "ukrainian-didukh": {kind:"courtyard",floor:-.15,warmLight:true},
  "sri-lankan-bodhi-puja": {kind:"garden",floor:-.14},
  "nanakusa-gayu": {kind:"courtyard",floor:0},
  "brat-bride-cloth": {kind:"courtyard",floor:0,night:true,warmLight:true},
  "korean-sotdae": {kind:"courtyard",floor:0},
  "japanese-kadomatsu": {kind:"courtyard",floor:0},
  "pucara-rooftop-bulls": {kind:"courtyard",floor:0},
  "chinese-longevity-lock": {kind:"courtyard",floor:0},
  "uchide-wishing-mallet": {kind:"courtyard",floor:0},
  "mezuzah-doorpost": {kind:"courtyard",floor:0},
  "alasita-miniature-house": {kind:"courtyard",floor:0},
  "yusheng-lohei": {kind:"garden",floor:-.12},
  "kitano-nadeushi": {kind:"garden",floor:-.012},
  "lao-baci-wrist": {kind:"courtyard",floor:-.055},
  "finnish-virpominen": {kind:"courtyard",floor:0},
  "scottish-first-footing": {kind:"courtyard",floor:-.12,night:true,warmLight:true},
  "hiiragi-iwashi": {kind:"garden",floor:-.012},
  "tamagushi-offering": {kind:"courtyard",floor:0},
  "tibetan-water-bowls": {kind:"garden",floor:-.02},
  "kagami-biraki-sake": {kind:"garden",floor:-.02},
  "tibetan-prayer-flags": {kind:"courtyard",floor:0},
  "rosh-hashanah-apple-honey": {kind:"garden",floor:-.02},
  "thai-songkran-elders": {kind:"courtyard",floor:0},
  "kameido-usokae": {kind:"garden",floor:-.02},
  "persian-esfand": {kind:"courtyard",floor:0},
  "mochigase-nagashibina": {kind:"garden",floor:-.29},
  "greek-vasilopita": {kind:"courtyard",floor:0},
  "tibetan-khata-greeting": {kind:"garden",floor:-.08},
  "shichigosan-chitose-ame": {kind:"courtyard",floor:-.065},
  "mongolian-ovoo": {kind:"garden",floor:-.09},
  "fgs-buddha-bathing": {kind:"courtyard",floor:-.065},
  "balinese-canang-sari": {kind:"courtyard",floor:-.065},
  "bulgarian-survakane": {kind:"courtyard",floor:-.065},
  "lanna-sand-pagoda": {kind:"courtyard",floor:-.08},
  "chinese-fu-paper": {kind:"courtyard",floor:-.10},
  "turkish-nazar-bead": {kind:"courtyard",floor:-.10},
  "japanese-hamaya": {kind:"courtyard",floor:-.10},
  "vietnamese-five-fruit-tray": {kind:"courtyard",floor:-.10},
  "chinese-ruyi-scepter": {kind:"courtyard",floor:-.10},
  "japanese-kumade": {kind:"courtyard",floor:-.10},
  "neapolitan-cornicello": {kind:"courtyard",floor:-.12},
  "spanish-twelve-grapes": {kind:"courtyard",floor:-.12},
  "horseshoe-doorway-luck": {kind:"courtyard",floor:-.12},
  "setsubun-mamemaki": {kind:"courtyard",floor:-.065},
  "sternsinger-house-blessing": {kind:"courtyard",floor:-.065},
  "lam-tsuen-wishing-tree": {kind:"courtyard",floor:-.065},
  "kagami-mochi-offering": {kind:"courtyard",floor:-.12},
  "romanian-martisor": {kind:"courtyard",floor:-.075},
  "sumiyoshi-godairiki": {kind:"courtyard",floor:-.075},
  "polish-oplatek-sharing": {kind:"courtyard",floor:0},
  "greek-new-year-pomegranate": {kind:"courtyard",floor:0},
  "hindu-coconut-offering": {kind:"courtyard",floor:0},
  "bonfim-ribbon": {kind:"courtyard",floor:0},
  "chinowa-kuguri": {kind:"courtyard",floor:0},
  "zeniarai-coin-washing": {kind:"courtyard",floor:0},
  'udo-undama': {kind:'river',floor:-.04,coastal:true},
  'malawi-sansi': { kind: 'garden', floor: -0.04 },
  'japanese-koinobori': { kind: 'garden', floor: -0.04 },
  'russian-matryoshka': { kind: 'garden', floor: -0.04 },
  'korean-yutnori': { kind: 'garden', floor: -0.04 },
  'chinese-diabolo': { kind: 'garden', floor: -0.04 },
  'chinese-tangram': { kind: 'garden', floor: -0.04 },
  'japanese-daruma-otoshi': {kind:'garden',floor:0},
  'paper-pinwheel': {kind:'garden',floor:0},
  'chinese-steelyard': {kind:'garden',floor:0},
  'garden-croquet': { kind: 'garden', floor: -.04 },
  'welsh-drop-spindle': { kind: 'garden', floor: 0 },
  'scottish-plunge-churn': { kind: 'garden', floor: 0 },
  'irish-bodhran': { kind: 'garden', floor: 0 },
  'french-coffee-mill': { kind: 'garden', floor: 0 },
  'japanese-wagasa': { kind: 'garden', floor: 0 },
  'spanish-castanets': { kind: 'garden', floor: 0 },
  'japanese-shishi-odoshi': { kind: 'garden', floor: 0 },
  'german-jumping-jack': { kind: 'garden', floor: 0 },
  'finnish-kantele': { kind: 'garden', floor: 0 },
  'estonian-village-swing': { kind: 'garden', floor: 0 },
  'french-petanque': { kind: 'garden', floor: 0 },
  'english-hearth-bellows': { kind: 'garden', floor: 0 },
  'mexican-metate': { kind: 'garden', floor: 0 },
  'czech-wooden-ratchet': { kind: 'garden', floor: 0 },
  'puerto-rican-guiro': { kind: 'garden', floor: 0 },
  'valencian-folding-fan': { kind: 'garden', floor: 0 },
  'mexican-tortilla-press': { kind: 'garden', floor: 0 },
  'ghanaian-oware': { kind: 'garden', floor: 0 },
  'chinese-rattle-drum': { kind: 'garden', floor: -0.04 },
  'japanese-kendama': { kind: 'garden', floor: -0.04 },
  'indian-charkha': { kind: 'garden', floor: -0.04 },
  'german-nutcracker': { kind: 'garden', floor: -0.04 },
  'mexican-molinillo': { kind: 'garden', floor: -0.04 },
  'chinese-suanpan': { kind: 'garden', floor: -0.04 },
  'mongolian-felt-ger': { kind: 'garden', floor: -0.04 },
  'peruvian-engraved-gourd': { kind: 'garden', floor: -0.04 },
  'venetian-glass-bead': { kind: 'veranda', floor: -0.04 },
  'korean-bojagi-wrap': { kind: 'veranda', floor: -0.04 },
  'vietnamese-bamboo-dragonfly': { kind: 'garden', floor: -0.04 },
  'turkish-ebru-paper': { kind: 'veranda', floor: -0.04 },
  'indonesian-angklung': { kind: 'veranda', floor: -0.04 },
  'weifang-paper-kite': { kind: 'garden', floor: -0.04 },
  'chinese-shadow-puppet': { kind: 'courtyard', floor: -0.04, night: true, warmLight: true },
  'polish-paper-cut': { kind: 'veranda', floor: -0.04 },
  'faroese-wool-knit': { kind: 'veranda', floor: -0.04 },
  'niue-shell-necklace': { kind: 'veranda', floor: -0.04 },
  'uzbek-clay-bowl': { kind: 'veranda', floor: -0.04 },
  'chinese-woodblock-print': { kind: 'veranda', floor: -0.04 },
  'czech-bead-star': { kind: 'veranda', floor: -0.04 },
  'fijian-woven-fan': { kind: 'veranda', floor: -0.04 },
  'amazigh-woven-rug': { kind: 'courtyard', floor: -0.04 },
  'slovak-wire-bird': { kind: 'veranda', floor: -0.04 },
  'hungarian-embroidery-hoop': { kind: 'veranda', floor: -0.04 },
  'andalusian-ceramic-tile': { kind: 'courtyard', floor: -0.04 },
  'sicilian-painted-cart': { kind: 'courtyard', floor: -0.04 },
  'bai-indigo-cloth': { kind: 'veranda', floor: -0.04 },
  'ndebele-painted-house': { kind: 'courtyard', floor: -0.04 },
  'purepecha-copper-bowl': { kind: 'veranda', floor: -0.04 },
  'welsh-love-spoon': { kind: 'veranda', floor: -0.04 },
  'barcelos-clay-rooster': { kind: 'veranda', floor: -0.04 },
  'finnish-birch-basket': { kind: 'veranda', floor: -0.04 },
  'croatian-licitar-heart': { kind: 'courtyard', floor: -0.04 },
  'catalan-festival-giant': { kind: 'courtyard', floor: -0.04 },
  'sorbian-painted-egg': { kind: 'veranda', floor: -0.04 },
  'basque-sunflower': { kind: 'courtyard', floor: -0.04 },
  'breton-banner': { kind: 'courtyard', floor: -0.04 },
  'lithuanian-straw-garden': { kind: 'veranda', floor: -0.04 },
  'dalarna-wooden-horse': { kind: 'veranda', floor: -0.04 },
  'aland-votive-ship': { kind: 'veranda', floor: -0.04 },
  'blang-tea': { kind: 'garden', floor: -0.04 },
  'minangkabau-spinning-top': { kind: 'courtyard', floor: -0.04 },
  'chinese-incense': { kind: 'courtyard', floor: -0.04 },
  'hongsheng-red-string': { kind: 'veranda', floor: -0.04 },
  'italian-ex-voto': { kind: 'veranda', floor: -0.04 },
  'czech-pilgrim-journal': { kind: 'garden', floor: -0.04 },
  omikuji: { kind: 'courtyard', floor: -0.04 },
  'polish-blessing-basket': { kind: 'veranda', floor: -0.04 },
  'navruz-sumalak': { kind: 'courtyard', floor: -0.04 },
  'floating-lantern-loy-krathong': { kind: 'river', floor: -0.04, night: true, warmLight: true },
  'omamori-cycle': { kind: 'veranda', floor: -0.04 },
  'shrine-suzu-bell': { kind: 'courtyard', floor: -0.04 },
  'st-brigids-cross': { kind: 'veranda', floor: -0.04 },
  bokjori: { kind: 'veranda', floor: -0.04 },
  'ema-votive-plaque': { kind: 'veranda', floor: -0.04 },
  'clootie-well-rag': { kind: 'garden', floor: -0.04 },
  'diya-oil-lamp': { kind: 'courtyard', floor: -0.04, night: true, warmLight: true },
  'votive-candle-catholic': { kind: 'courtyard', floor: -0.04, night: true, warmLight: true },
  'daruma-eye-painting': { kind: 'veranda', floor: -0.04 },
  mizuhiki: { kind: 'veranda', floor: -0.04 },
  milagros: { kind: 'veranda', floor: -0.04 },
  'phuang-malai': { kind: 'garden', floor: -0.04 },
  woodfish: { kind: "veranda", floor: -0.95 },
  "celtic-folk-spring": { kind: "garden", floor: -0.025 },
  "theravada-water": { kind: "courtyard", floor: -0.09 },
  "furin-wind-chime": { kind: "veranda", floor: -0.04 },
  "shinto-torii": { kind: "courtyard", floor: -0.035 },
  "tibetan-wheel": { kind: "veranda", floor: -0.035 },
  "tanzaku-tanabata": { kind: "garden", floor: -0.04 },
  crane: { kind: "table", floor: -0.65 },
  "slavic-wreath": { kind: "river", floor: -0.055 },
  lantern: { kind: "veranda", floor: -0.04, night: true },
  yeondeunghoe: { kind: "garden", floor: -0.04, night: true },
};

/** Return the authored environment profile for a known scene ID, or undefined. */
export function getEnvironmentProfile(id: string): EnvironmentProfile | undefined {
  return Object.hasOwn(environmentProfiles, id) ? environmentProfiles[id] : undefined;
}

/**
 * Shared environment surface elevation matching cozy-environment.ts and courtyard-stone-path.ts:
 * - veranda: floor + 0.005 (deck plank top)
 * - garden: floor + 0.008 (garden-path sand oval top)
 * - courtyard: floor + 0.0175 (courtyard flagstone mean top, floor + 0.0162..0.0192)
 * - table: floor - 0.015 (table-deck top: (floor - 0.08) + 0.13 / 2)
 * - river: floor + 0.075 (bank top when non-coastal) or floor (coastal)
 * Falls back to 0 only if id is unknown.
 */
export function getEnvironmentSurfaceY(id: string): number {
  const profile = getEnvironmentProfile(id);
  if (!profile) return 0;
  switch (profile.kind) {
    case "veranda":
      return profile.floor + 0.005;
    case "garden":
      return profile.floor + 0.008;
    case "courtyard":
      return profile.floor + 0.0175;
    case "table":
      return profile.floor - 0.015;
    case "river":
      return profile.coastal ? profile.floor : profile.floor + 0.075;
  }
}

/**
 * Shared riverbed elevation for river environments (floor - 0.30, matching meadow-ground).
 * Returns getEnvironmentSurfaceY(id) for non-river profiles and 0 for unknown IDs.
 */
export function getEnvironmentRiverbedY(id: string): number {
  const profile = getEnvironmentProfile(id);
  if (!profile) return 0;
  return profile.kind === "river" ? profile.floor - 0.3 : getEnvironmentSurfaceY(id);
}

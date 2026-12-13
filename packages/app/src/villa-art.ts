import type { VillaRoomId } from '@wbr/core';

type VillaLight = {
  kind: 'lamplight' | 'water' | 'glass' | 'leaf-shadow';
  bounds: readonly [left: number, top: number, width: number, height: number];
  angle?: number;
  phase?: number;
};

// The header and the first shelf share a 4:3 lighting plane. The window
// centres sit at 20% and 80% in every room, independently of shelf count.
export const VILLA_ROOM_LIGHTS: Record<VillaRoomId, readonly VillaLight[]> = {
  foyer: [],
  gallery: [],
  tea: [{ kind: 'water', bounds: [43, 16, 14, 7], phase: -1 }],
  collection: [{ kind: 'glass', bounds: [13, 6, 14, 16], angle: -28 }],
  water: [
    { kind: 'water', bounds: [39, 16, 22, 8], phase: -2 },
    { kind: 'water', bounds: [43, 18, 14, 6], angle: 8, phase: -3.8 },
  ],
  light: [
    { kind: 'lamplight', bounds: [35, 6, 15, 19], phase: -1.1 },
    { kind: 'lamplight', bounds: [43, 12, 14, 18], phase: -2.5 },
    { kind: 'lamplight', bounds: [50, 6, 15, 19], phase: -3.2 },
  ],
  season: [],
  ceremony: [{ kind: 'lamplight', bounds: [43, 8, 14, 16], phase: -2.9 }],
  prayer: [{ kind: 'glass', bounds: [73, 6, 14, 16], angle: -27, phase: -3 }],
  library: [],
  wishes: [{ kind: 'leaf-shadow', bounds: [0, 12, 21, 22], angle: 14, phase: -2.8 }],
  garden: [{ kind: 'leaf-shadow', bounds: [0, 10, 29, 27], angle: -12, phase: -2 }],
};

type VillaBeam = {
  from: readonly [x: number, y: number];
  to: readonly [x: number, y: number];
  width: number;
  strength: number;
};

const windowBeam: VillaBeam = { from: [20, 10], to: [52, 91], width: 48, strength: .8 };

export function villaRoomBeam(id: VillaRoomId): VillaBeam {
  if (id === 'garden' || id === 'water' || id === 'tea') return { ...windowBeam, width: 55, strength: 1 };
  if (id === 'light' || id === 'prayer') return { ...windowBeam, strength: .5 };
  return windowBeam;
}

export const VILLA_BEAM_DUST = [
  { x: 48, y: 20, size: 1.9, dx: 5, dy: -14, seconds: 5.9, phase: -1.5 },
  { x: 44, y: 36, size: 2.6, dx: -7, dy: -19, seconds: 7.2, phase: -2 },
  { x: 57, y: 33, size: 1.6, dx: 5, dy: -14, seconds: 6.4, phase: -4.4 },
  { x: 39, y: 51, size: 2.1, dx: -8, dy: -19, seconds: 8.4, phase: -3.3 },
  { x: 52, y: 49, size: 2.3, dx: 7, dy: -20, seconds: 6.5, phase: -1 },
  { x: 62, y: 63, size: 2.8, dx: 9, dy: -24, seconds: 9, phase: -5 },
  { x: 47, y: 69, size: 1.8, dx: -6, dy: -16, seconds: 7.8, phase: -5.3 },
  { x: 32, y: 65, size: 1.7, dx: 5, dy: -14, seconds: 6, phase: -3.6 },
  { x: 55, y: 78, size: 2.2, dx: -10, dy: -22, seconds: 8.4, phase: -4.1 },
] as const;

// A transparent icon's contact point is relative to its original square canvas.
export const VILLA_ICON_ANCHORS: Record<string, number> = {
  'nanakusa-gayu': 83.6,
  'korean-sotdae': 93.4,
  'japanese-kadomatsu': 93.4,
  'pucara-rooftop-bulls': 91.8,
  'chinese-longevity-lock': 93,
  'uchide-wishing-mallet': 93,
  'ukrainian-didukh': 93,
  'alasita-miniature-house': 93.4,
  'yusheng-lohei': 84.4,
  'finnish-virpominen': 93.4,
  'scottish-first-footing': 90.6,
  'kagami-biraki-sake': 88.3,
  'rosh-hashanah-apple-honey': 80.9,
  'kameido-usokae': 93.4,
  'greek-vasilopita': 80.1,
  'shichigosan-chitose-ame': 93,
  'bulgarian-survakane': 93.4,
  'turkish-nazar-bead': 5.9,
  'vietnamese-five-fruit-tray': 82,
  'chinese-ruyi-scepter': 76.6,
  'japanese-kumade': 93,
  'neapolitan-cornicello': 84.8,
  'spanish-twelve-grapes': 82.8,
  'horseshoe-doorway-luck': 5.9,
  'romanian-martisor': 6.3,
  'greek-new-year-pomegranate': 92.6,
  'japanese-koinobori': 89.5,
  'korean-bojagi-wrap': 86.7,
  'barcelos-clay-rooster': 93.4,
  'croatian-licitar-heart': 6.3,
  'sorbian-painted-egg': 93,
  'lithuanian-straw-garden': 6.3,
  'aland-votive-ship': 93.4,
  'polish-blessing-basket': 93,
  'navruz-sumalak': 93.4,
  'bokjori': 92.2,
  'daruma-eye-painting': 92.6,
  'phuang-malai': 93.4,
  'woodfish': 83.2,
  'furin-wind-chime': 6.3,
  'crane': 80.9,
  'lantern': 93.4,
  'uzbek-clay-bowl': 89.1,
  'japanese-hamaya': 85.5,
  'shinto-torii': 89.5,
  'tibetan-water-bowls': 83.2,
  'mochigase-nagashibina': 77.3,
  'floating-lantern-loy-krathong': 86.3,
  'kitano-nadeushi': 87.5,
  'sumiyoshi-godairiki': 89.5,
  'udo-undama': 73.4,
  'lao-baci-wrist': 77.3,
  'tamagushi-offering': 89.5,
  'tibetan-prayer-flags': 80.5,
  'balinese-canang-sari': 86.7,
  'hindu-coconut-offering': 80.1,
  'persian-esfand': 89.5,
  'diya-oil-lamp': 83.6,
  'yeondeunghoe': 80.1,
  'kagami-mochi-offering': 89.1,
  'badge': 87,
};

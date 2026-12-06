import type { VillaRoomId } from '@wbr/core';

export type VillaAnchor = { x: number; y: number; width: number; light: number; cast: number };

export const VILLA_STOREYS_ART = [
  { top: 70.7, height: 19.8 },
  { top: 52.5, height: 17 },
  { top: 34.1, height: 17.2 },
  { top: 14.5, height: 18.2 },
];
export const VILLA_BAYS_ART = [
  { left: 7.4, width: 27.5 },
  { left: 37.6, width: 25.8 },
  { left: 66.7, width: 25.9 },
];

const position = (x: number, y: number, width: number, light = 1.02, cast = 8): VillaAnchor => ({ x, y, width, light, cast });
const shelf = (y: number, width = 18, light = 1.02, cast = 8) => ({
  left: position(25, y, width, light, cast),
  center: position(50, y, width, light, cast),
  right: position(75, y, width, light, cast),
});

export const VILLA_ROOM_ART: Record<VillaRoomId, Record<string, VillaAnchor>> = {
  foyer: { left: position(42, 60, 17), center: position(62, 60, 17), right: position(82, 60, 17) },
  gallery: {
    case: position(50.5, 73.4, 28),
    'left-niche': position(58.7, 40.2, 16, 1.05, 1),
    'right-niche': position(81.4, 40.2, 16, 1.05, 1),
    hook: position(24.5, 19.5, 15),
  },
  tea: {
    hook: position(63.9, 19.4, 24),
    'table-left': position(41.8, 65.4, 17, 1.035),
    'table-right': position(58.3, 65.8, 17, 1.035),
  },
  collection: shelf(61.8, 17),
  water: shelf(65.7, 19),
  light: {
    left: position(26, 59.6, 18, 1.07, 2),
    center: position(52.5, 59.6, 18, 1.07, 2),
    right: position(79, 59.6, 18, 1.07, 2),
  },
  season: shelf(66, 18),
  ceremony: shelf(60.7, 19),
  prayer: shelf(59.7, 17, 1.04, 2),
  library: { left: position(31, 57, 17), center: position(55, 57, 17), right: position(78, 57, 17) },
  wishes: {
    left: position(29, 61, 17), center: position(51, 61, 17), right: position(72, 61, 17),
    hook: position(79, 39.4, 11),
  },
  garden: { ...shelf(62.6), hook: position(32, 18.5, 16), 'hook-right': position(67.5, 18.5, 16) },
};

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

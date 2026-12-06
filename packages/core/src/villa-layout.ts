import type { Collectible } from './index';

export const VILLA_FLOORS = [
  ['foyer', 'gallery', 'tea'],
  ['collection', 'water', 'light'],
  ['season', 'ceremony', 'prayer'],
  ['library', 'wishes', 'garden'],
] as const;

export type VillaRoomId = (typeof VILLA_FLOORS)[number][number];
export type VillaDisplay = 'object' | 'hang';
export type VillaSlot = { id: string; kind: 'surface' | 'hook' };
export type VillaPlacement = { collectibleId: string; roomId: VillaRoomId; slotId: string };
export type VillaLayout = { version: 1; placements: VillaPlacement[] };

const surfaces = [
  { id: 'left', kind: 'surface' },
  { id: 'center', kind: 'surface' },
  { id: 'right', kind: 'surface' },
] as const;
const hook = { id: 'hook', kind: 'hook' } as const;
export const VILLA_SLOTS: Record<VillaRoomId, readonly VillaSlot[]> = {
  foyer: surfaces,
  gallery: [
    { id: 'case', kind: 'surface' },
    { id: 'left-niche', kind: 'surface' },
    { id: 'right-niche', kind: 'surface' },
    hook,
  ],
  tea: [hook, { id: 'table-left', kind: 'surface' }, { id: 'table-right', kind: 'surface' }],
  collection: surfaces,
  water: surfaces,
  light: surfaces,
  season: surfaces,
  ceremony: surfaces,
  prayer: surfaces,
  library: surfaces,
  wishes: [...surfaces, hook],
  garden: [...surfaces, hook, { id: 'hook-right', kind: 'hook' }],
};

// Each collectible type has one room. Historical types without an explicit
// assignment can still be displayed in the collection room.
const mainDisplay: Partial<Record<VillaRoomId, Partial<Record<VillaDisplay, readonly string[]>>>> = {
  tea: {
    object: ['nanakusa-gayu', 'yusheng-lohei', 'kagami-biraki-sake', 'rosh-hashanah-apple-honey', 'greek-vasilopita', 'vietnamese-five-fruit-tray', 'spanish-twelve-grapes', 'greek-new-year-pomegranate', 'polish-blessing-basket', 'navruz-sumalak'],
    hang: ['furin-wind-chime'],
  },
  foyer: {
    object: ['brat-bride-cloth', 'mezuzah-doorpost', 'hiiragi-iwashi', 'japanese-hamaya', 'sternsinger-house-blessing', 'chinowa-kuguri', 'shrine-suzu-bell', 'shinto-torii'],
  },
  collection: {
    object: ['korean-sotdae', 'japanese-kumade', 'aland-votive-ship', 'woodfish'],
  },
  garden: {
    object: ['japanese-kadomatsu', 'ukrainian-didukh', 'finnish-virpominen', 'bulgarian-survakane', 'japanese-koinobori', 'phuang-malai', 'basque-sunflower', 'slavic-wreath'],
    hang: ['romanian-martisor', 'lithuanian-straw-garden'],
  },
  gallery: {
    object: ['pucara-rooftop-bulls', 'alasita-miniature-house', 'scottish-first-footing', 'kameido-usokae', 'shichigosan-chitose-ame', 'neapolitan-cornicello', 'barcelos-clay-rooster', 'sorbian-painted-egg', 'crane'],
    hang: ['turkish-nazar-bead', 'horseshoe-doorway-luck'],
  },
  wishes: {
    object: ['chinese-longevity-lock', 'uchide-wishing-mallet', 'chinese-ruyi-scepter', 'daruma-eye-painting', 'badge', 'lam-tsuen-wishing-tree', 'ema-votive-plaque', 'tanzaku-tanabata'],
    hang: ['croatian-licitar-heart'],
  },
  water: {
    object: ['sri-lankan-bodhi-puja', 'tibetan-water-bowls', 'mochigase-nagashibina', 'fgs-buddha-bathing', 'zeniarai-coin-washing', 'floating-lantern-loy-krathong', 'clootie-well-rag'],
  },
  prayer: {
    object: ['kitano-nadeushi', 'mongolian-ovoo', 'sumiyoshi-godairiki', 'bonfim-ribbon', 'udo-undama', 'italian-ex-voto', 'omamori-cycle', 'milagros'],
  },
  ceremony: {
    object: ['lao-baci-wrist', 'tamagushi-offering', 'tibetan-prayer-flags', 'thai-songkran-elders', 'tibetan-khata-greeting', 'balinese-canang-sari', 'hindu-coconut-offering', 'tibetan-wheel'],
  },
  light: {
    object: ['persian-esfand', 'chinese-incense', 'diya-oil-lamp', 'votive-candle-catholic', 'yeondeunghoe'],
  },
  season: {
    object: ['lanna-sand-pagoda', 'setsubun-mamemaki', 'kagami-mochi-offering', 'polish-oplatek-sharing', 'st-brigids-cross', 'bokjori'],
  },
  library: {
    object: ['chinese-fu-paper', 'welsh-love-spoon', 'omikuji', 'mizuhiki', 'korean-bojagi-wrap'],
  },
};
export const VILLA_COLLECTIBLE_PROFILES = new Map<string, { roomId: VillaRoomId; display: VillaDisplay }>();
for (const roomId of VILLA_FLOORS.flat()) {
  const groups = mainDisplay[roomId];
  for (const display of ['object', 'hang'] as const) {
    for (const key of groups?.[display] ?? []) {
      if (VILLA_COLLECTIBLE_PROFILES.has(key)) throw new Error(`Duplicate villa profile: ${key}`);
      VILLA_COLLECTIBLE_PROFILES.set(key, { roomId, display });
    }
  }
}

const legacyDisplay = new Map<string, { roomId: VillaRoomId; display: VillaDisplay }>([
  ['lantern', { roomId: 'wishes', display: 'object' }],
  ['polish-paper-cut', { roomId: 'library', display: 'object' }],
  ['uzbek-clay-bowl', { roomId: 'garden', display: 'object' }],
]);

export function villaCollectibleProfile(item: Collectible) {
  const key = item.kind === 'scene' ? item.sceneId ?? '' : item.kind;
  return VILLA_COLLECTIBLE_PROFILES.get(key) ?? legacyDisplay.get(key)
    ?? { roomId: 'collection' as const, display: 'object' as const };
}

export function villaSlotFits(roomId: VillaRoomId, slot: VillaSlot, item: Collectible) {
  const profile = villaCollectibleProfile(item);
  return profile.roomId === roomId && (slot.kind === 'hook') === (profile.display === 'hang');
}

function matchesPlacement(value: unknown, items: ReadonlyMap<string, Collectible>): value is VillaPlacement {
  if (!value || typeof value !== 'object') return false;
  const { collectibleId, roomId, slotId } = value as Partial<VillaPlacement>;
  if (typeof collectibleId !== 'string' || !roomId || !Object.hasOwn(VILLA_SLOTS, roomId)) return false;
  const item = items.get(collectibleId);
  const slot = VILLA_SLOTS[roomId].find(entry => entry.id === slotId);
  return !!item && !!slot && villaSlotFits(roomId, slot, item);
}

const sameSlot = (a: VillaPlacement, b: VillaPlacement) => a.roomId === b.roomId && a.slotId === b.slotId;

function replacePlacement(entries: VillaPlacement[], { collectibleId, roomId, slotId }: VillaPlacement): VillaPlacement[] {
  const next = { collectibleId, roomId, slotId };
  return [...entries.filter(entry => entry.collectibleId !== collectibleId && !sameSlot(entry, next)), next];
}

export function placeVillaCollectible(layout: VillaLayout | undefined, collectibles: Collectible[],
  candidate: VillaPlacement, replaces?: string): VillaLayout | undefined {
  const items = new Map(collectibles.map(item => [item.id, item]));
  if (!matchesPlacement(candidate, items)) return layout;
  const entries = layout?.placements ?? [];
  const occupant = entries.find(entry => sameSlot(entry, candidate));
  if (occupant?.collectibleId === candidate.collectibleId || occupant?.collectibleId !== replaces) return layout;
  return { version: 1, placements: replacePlacement(entries, candidate) };
}

export function restoreVillaLayout(value: unknown, collectibles: Collectible[]): VillaLayout | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { version, placements } = value as Partial<VillaLayout>;
  if (version !== 1 || !Array.isArray(placements)) return undefined;
  const items = new Map(collectibles.map(item => [item.id, item]));
  let clean: VillaPlacement[] = [];
  for (const entry of placements) {
    if (matchesPlacement(entry, items)) clean = replacePlacement(clean, entry);
  }
  return { version: 1, placements: clean };
}

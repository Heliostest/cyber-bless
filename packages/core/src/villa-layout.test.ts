import { describe, expect, it } from 'vitest';
import { createState, reduce, restore, VILLA_COLLECTIBLE_PROFILES, VILLA_FLOORS, VILLA_SLOTS, villaExhibition, villaSlotFits, type Collectible } from './index';
import { BLESSING_SCENE_IDS, WISH_SCENE_IDS, builtInScenes, isSceneVisibleInApp } from './daily-scenes';

const at = '2026-12-06T10:00:00.000Z';
const crane: Collectible = { id: 'daily:2026-12-06:crane', kind: 'scene', sceneId: 'crane', title: '纸鹤', at };
const otherCrane: Collectible = { id: 'opening:crane', kind: 'scene', sceneId: 'crane', title: '纸鹤', at };
const chime: Collectible = { id: 'opening:furin-wind-chime', kind: 'scene', sceneId: 'furin-wind-chime', title: '风铃', at };
const oldLantern: Collectible = { id: 'ritual:old-lantern', kind: 'lantern', title: '暖心灯', at };
const sample = () => ({ ...createState(), collectibles: [crane, otherCrane, chime, oldLantern] });
const caseCrane = { collectibleId: crane.id, roomId: 'gallery', slotId: 'case' } as const;
const tableCrane = { collectibleId: crane.id, roomId: 'tea', slotId: 'table-right' } as const;
const hookChime = { collectibleId: chime.id, roomId: 'tea', slotId: 'hook' } as const;

describe('the fixed exhibition', () => {
  it('reserves exactly one stable spot for each current type, including undiscovered ones', () => {
    const empty = villaExhibition([]);
    expect(empty.map(room => room.id)).toEqual(VILLA_FLOORS.flat());
    const keys = empty.flatMap(room => room.rows.flat().map(spot => spot.key));
    expect(keys.sort()).toEqual([...VILLA_COLLECTIBLE_PROFILES.keys()].sort());
    expect(keys).toHaveLength(92);
    expect(empty.every(room => room.found === 0 && room.rows.every(row => row.length <= 4))).toBe(true);
    const filled = villaExhibition(sample().collectibles);
    for (const room of empty) {
      const next = filled.find(entry => entry.id === room.id)!;
      room.rows.forEach((row, i) => {
        expect(next.rows[i].map(spot => spot.key)).toEqual(row.map(spot => spot.key));
      });
    }
    expect(filled.find(room => room.id === 'gallery')).toMatchObject({ found: 1, total: 11 });
    expect(filled.find(room => room.id === 'gallery')?.rows[0][1].items).toEqual([crane, otherCrane]);
    expect(filled.find(room => room.id === 'tea')?.rows[0][1].items).toEqual([chime]);
  });

  it('shows spent, retired and historical collectibles without mutating their records or displacing current types', () => {
    const spent = { ...crane, spentAt: at };
    const oldCrane = { ...otherCrane, kind: 'crane' as const, sceneId: undefined };
    const retired = { ...chime, sceneId: 'unknown-old-scene' };
    const items = [spent, oldCrane, retired, oldLantern];
    const exhibition = villaExhibition(items);
    expect(exhibition.find(room => room.id === 'gallery')?.rows[0][1].items).toEqual([spent, oldCrane]);
    expect(exhibition.find(room => room.id === 'collection')?.rows[2][0].items).toEqual([retired]);
    expect(exhibition.find(room => room.id === 'wishes')?.rows[3][0].items).toEqual([oldLantern]);
    expect(items).toEqual([spent, oldCrane, retired, oldLantern]);
  });
});

describe('villa placements in the personal save', () => {
  it('has one usable primary room for every current ritual collectible and wish badge', () => {
    const pool = new Set<string>([...BLESSING_SCENE_IDS, ...WISH_SCENE_IDS]);
    const visible = builtInScenes.filter(entry => pool.has(entry.id) && isSceneVisibleInApp(entry)).map(entry => entry.id);
    expect([...VILLA_COLLECTIBLE_PROFILES.keys()].sort()).toEqual([...visible, 'badge'].sort());
    expect(new Set(VILLA_FLOORS.flat()).size).toBe(12);
    for (const [id, profile] of VILLA_COLLECTIBLE_PROFILES) {
      const item: Collectible = id === 'badge' ? { kind: 'badge', id, at, title: id }
        : { kind: 'scene', id, sceneId: id, at, title: id };
      const rooms = VILLA_FLOORS.flat().filter(room => VILLA_SLOTS[room].some(slot => villaSlotFits(room, slot, item)));
      expect(rooms, id).toEqual([profile.roomId]);
    }
  });

  it('only allows the assigned room and keeps different instances of one ritual', () => {
    let state = sample();
    state = reduce(state, { type: 'villa.place', ...caseCrane });
    expect(reduce(state, { type: 'villa.place', ...tableCrane })).toBe(state);
    const niche = { ...caseCrane, slotId: 'left-niche' } as const;
    state = reduce(state, { type: 'villa.place', ...niche });
    state = reduce(state, { type: 'villa.place', ...caseCrane, collectibleId: otherCrane.id });
    const loaded = restore(JSON.stringify(state));
    expect(loaded.villaLayout?.placements).toEqual([niche, { ...caseCrane, collectibleId: otherCrane.id }]);
    expect(loaded.collectibles).toEqual(sample().collectibles);
  });

  it('requires an owned compatible item and the expected occupant before replacing', () => {
    const state = reduce(sample(), { type: 'villa.place', ...caseCrane });
    expect(reduce(state, { type: 'villa.place', ...caseCrane })).toBe(state);
    expect(reduce(state, { type: 'villa.place', ...hookChime, collectibleId: crane.id })).toBe(state);
    expect(reduce(state, { type: 'villa.place', ...caseCrane, collectibleId: 'missing' })).toBe(state);
    expect(reduce(state, { type: 'villa.place', ...caseCrane, collectibleId: otherCrane.id })).toBe(state);
    const replaced = reduce(state, { type: 'villa.place', ...caseCrane, collectibleId: otherCrane.id, replaces: crane.id });
    expect(replaced.villaLayout?.placements).toEqual([{ ...caseCrane, collectibleId: otherCrane.id }]);
    expect(reduce(replaced, { type: 'villa.remove', collectibleId: otherCrane.id }).collectibles).toEqual(state.collectibles);
  });

  it('keeps legacy collectibles and repairs invalid or duplicate placement entries independently', () => {
    const previous = sample();
    expect(restore(JSON.stringify(previous)).villaLayout).toBeUndefined();
    const repaired = restore(JSON.stringify({
      ...previous, villaLayout: { version: 1, placements: [
        caseCrane, tableCrane, hookChime, { ...hookChime, roomId: 'garden' },
        { ...tableCrane, collectibleId: otherCrane.id },
        { ...hookChime, collectibleId: crane.id },
        { ...caseCrane, slotId: 'retired-slot' },
        { collectibleId: oldLantern.id, roomId: 'wishes', slotId: 'center' },
        null,
      ] },
    }));
    expect(repaired.collectibles).toEqual(previous.collectibles);
    expect(repaired.villaLayout?.placements).toEqual([
      caseCrane, hookChime,
      { collectibleId: oldLantern.id, roomId: 'wishes', slotId: 'center' },
    ]);
  });
});

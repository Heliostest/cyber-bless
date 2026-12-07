// @vitest-environment jsdom
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createState, restore, VILLA_FLOORS, VILLA_SLOTS } from '@wbr/core';
import { BlessingApp } from './App';
import { clickOn, renderUI, settle } from './dom-test-utils';
import { VILLA_ROOM_ART } from './villa-art';

const crane = 'daily:2026-12-06:crane';
const wheel = 'opening:tibetan-wheel';
const at = '2026-12-06T10:00:00Z';

describe('the villa from the World tab', () => {
  it('registers a picture anchor for every display surface and hook', () => {
    for (const room of VILLA_FLOORS.flat()) {
      const anchors = VILLA_ROOM_ART[room];
      expect(Object.keys(anchors).sort()).toEqual(VILLA_SLOTS[room].map(slot => slot.id).sort());
      for (const { x, y, width } of Object.values(anchors)) {
        expect(x - width / 2).toBeGreaterThan(0);
        expect(x + width / 2).toBeLessThan(100);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(100);
      }
    }
  });

  it('places a real collectible and retains the placement on reopening from storage', async () => {
    const initial = createState();
    initial.collectibles.push({ id: crane, kind: 'scene', sceneId: 'crane', title: '折一只纸鹤', at });
    initial.collectibles.push({ id: wheel, kind: 'scene', sceneId: 'tibetan-wheel', title: '廊前轻转', at });
    let saved = JSON.stringify(initial);
    const host = { read: async () => saved, write: async (raw: string) => { saved = raw; } };
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    let ui = renderUI(createElement(BlessingApp, { host, initialRoute: { page: 'world' } }));
    const tap = async (selector: string) => {
      const target = ui.host.querySelector(selector);
      expect(target, selector).not.toBeNull();
      clickOn(target!);
      await settle();
    };
    try {
      await settle();
      expect(ui.host.querySelector('.villa-floor-buttons, .villa-floor-directory')).toBeNull();
      const hotspots = [...ui.host.querySelectorAll<HTMLButtonElement>('[data-villa-room]')];
      expect(hotspots.map(room => room.dataset.villaRoom)).toEqual([...VILLA_FLOORS].reverse().flat());
      expect(hotspots.every(room => room.tabIndex === 0 && room.getAttribute('aria-label'))).toBe(true);
      await tap('[data-villa-room="garden"]');
      expect(ui.host.querySelector('[data-villa-stage="garden"]')).not.toBeNull();
      await tap('.back-button');
      expect(ui.host.querySelector(`[data-collectible-id="${wheel}"] .villa-collection-room`)?.textContent).toBe('礼仪展厅');
      await tap('[data-villa-room="gallery"]');
      await tap('[data-villa-edit]');
      expect(ui.host.querySelector(`[data-villa-select="${wheel}"]`)).toBeNull();
      await tap(`[data-villa-select="${crane}"]`);
      expect(restore(saved).villaLayout).toBeUndefined();
      expect(ui.host.querySelector('[data-villa-preview] > .collectible-cutout > img')).not.toBeNull();
      await tap('[data-villa-confirm]');
      expect(restore(saved).villaLayout?.placements).toEqual([{ collectibleId: crane, roomId: 'gallery', slotId: 'case' }]);
      ui.unmount();

      ui = renderUI(createElement(BlessingApp, { host, initialRoute: { page: 'world' } }));
      await settle();
      await tap('[data-villa-room="gallery"]');
      await tap(`[data-villa-placed="${crane}"]`);
      expect(ui.host.querySelector('.app-shell')?.getAttribute('data-page')).toBe('collection');
      expect(restore(saved).collectibles).toEqual(initial.collectibles);
    } finally {
      ui.unmount();
      scroll.mockRestore();
    }
  });
});

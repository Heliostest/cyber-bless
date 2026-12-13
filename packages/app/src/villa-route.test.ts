// @vitest-environment jsdom
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createState, restore, VILLA_FLOORS, villaExhibition } from '@wbr/core';
import { BlessingApp } from './App';
import { assetUrl } from './assets';
import { sceneIconFile } from './scene-icon-assets';
import { clickOn, renderUI, settle } from './dom-test-utils';

const crane = 'daily:2026-12-06:crane';
const wheel = 'opening:tibetan-wheel';
const at = '2026-12-06T10:00:00Z';

describe('the villa from the World tab', () => {
  it('pauses room motion with the native host and resumes in the same room', async () => {
    const host = { read: async () => JSON.stringify(createState()), write: async () => {} };
    const render = (active: boolean) =>
      createElement(BlessingApp, { host, active, initialRoute: { page: 'villa-room', id: 'tea' } });
    const ui = renderUI(render(true));
    try {
      await settle();
      const stage = ui.host.querySelector('[data-villa-stage="tea"]');
      expect(stage?.hasAttribute('data-villa-motion-paused')).toBe(false);
      ui.rerender(render(false));
      expect(stage?.hasAttribute('data-villa-motion-paused')).toBe(true);
      ui.rerender(render(true));
      expect(stage?.hasAttribute('data-villa-motion-paused')).toBe(false);
    } finally {
      ui.unmount();
    }
  });

  it('uses each collection illustration for its locked silhouette and hides the name and controls', async () => {
    const host = { read: async () => JSON.stringify(createState()), write: async () => {} };
    for (const room of villaExhibition([])) {
      const ui = renderUI(createElement(BlessingApp, { host, initialRoute: { page: 'villa-room', id: room.id } }));
      try {
        await settle();
        const cabinet = ui.host.querySelector('.villa-cabinet')!;
        const slots = cabinet.querySelectorAll('.villa-locked[aria-hidden="true"]');
        expect(slots).toHaveLength(room.total);
        expect(cabinet.querySelector('button, [title], [aria-label], [data-scene]')).toBeNull();
        expect(cabinet.textContent).toBe('');
        room.rows.flat().forEach(({ key }, index) => {
          const slot = slots[index];
          expect(slot.querySelector('.villa-question'), key).not.toBeNull();
          if (key === 'badge') {
            expect(slot.querySelector('.villa-cover .badge-medallion')).not.toBeNull();
          } else {
            const image = slot.querySelector('.villa-cover img.scene-icon');
            expect(image?.getAttribute('src'), key).toBe(assetUrl(sceneIconFile(key)!));
            expect(image?.getAttribute('alt')).toBe('');
          }
        });
      } finally {
        ui.unmount();
      }
    }
  });

  it('shows named rooms, conceals locked items and finds an owned instance without manual placement', async () => {
    const initial = createState();
    initial.collectibles.push({ id: crane, kind: 'scene', sceneId: 'crane', title: '折一只纸鹤', at });
    const newer = 'daily:2026-12-07:crane';
    initial.collectibles.push({ ...initial.collectibles[0], id: newer, at: '2026-12-07T10:00:00Z' });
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
      expect(hotspots.every(room => room.tabIndex === 0 && room.querySelector('strong')?.textContent)).toBe(true);
      expect(ui.host.querySelector('[data-villa-room="gallery"] .villa-progress')?.textContent).toBe('1/11');
      await tap('[data-villa-room="garden"]');
      expect(ui.host.querySelectorAll('.villa-locked')).toHaveLength(10);
      expect(ui.host.querySelectorAll('.villa-locked[data-hang] .villa-question')).toHaveLength(2);
      const ambience = ui.host.querySelector('[data-villa-stage="garden"] .villa-ambience');
      expect(ambience?.getAttribute('aria-hidden')).toBe('true');
      expect(ambience?.querySelector('.villa-sunbeam-glow')).not.toBeNull();
      expect(ambience?.querySelectorAll('.villa-sunbeam .villa-dust-mote').length).toBeGreaterThan(0);
      await tap('.back-button');
      expect(ui.host.querySelector(`[data-collectible-id="${wheel}"] + .villa-collection-room`)?.textContent).toBe('礼仪展厅');
      await tap(`[data-collectible-id="${crane}"] + .villa-collection-room`);
      expect(ui.host.querySelector('[data-villa-stage="gallery"] .villa-ambience')).not.toBeNull();
      expect(ui.host.querySelectorAll('.villa-locked')).toHaveLength(10);
      expect(ui.host.querySelector('[data-villa-edit], [data-villa-confirm]')).toBeNull();
      expect(ui.host.querySelector('.villa-shelf:first-child > :nth-child(2)[data-focused]')?.getAttribute('data-villa-placed')).toBe(crane);
      expect(ui.host.querySelector('[data-focused] .villa-cover')).toBeNull();
      expect(ui.host.querySelector('[data-focused] small')?.textContent).toBe('×2');
      expect(restore(saved).villaLayout).toBeUndefined();
      ui.unmount();

      ui = renderUI(createElement(BlessingApp, { host, initialRoute: { page: 'world' } }));
      await settle();
      await tap('[data-villa-room="gallery"]');
      expect(ui.host.querySelectorAll('[data-villa-placed]')).toHaveLength(1);
      await tap(`[data-villa-placed="${newer}"]`);
      expect(ui.host.querySelector('.app-shell')?.getAttribute('data-page')).toBe('collection');
      expect(restore(saved).collectibles).toEqual(initial.collectibles);
    } finally {
      ui.unmount();
      scroll.mockRestore();
    }
  });
});

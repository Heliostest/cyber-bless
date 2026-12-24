// @vitest-environment jsdom
import { act, createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createState, restore, VILLA_FLOORS, villaExhibition } from '@wbr/core';
import { BlessingApp } from './App';
import { assetUrl } from './assets';
import { sceneIconFile } from './scene-icon-assets';
import { clickOn, renderUI, settle } from './dom-test-utils';

const crane = 'daily:2026-12-06:crane';
const newerCrane = 'daily:2026-12-07:crane';
const torii = 'daily:2026-12-06:shinto-torii';
const wheel = 'opening:tibetan-wheel';
const at = '2026-12-06T10:00:00Z';

function pointer(target: Element, type: string, x: number, y = 200, extra: Record<string, unknown> = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, {
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
    clientX: x,
    clientY: y,
    ...extra,
  });
  act(() => { target.dispatchEvent(event); });
}

function swipe(target: Element, fromX: number, toX: number, fromY = 200, toY = 200, pointerType = 'touch') {
  const midX = (fromX + toX) / 2;
  const midY = (fromY + toY) / 2;
  pointer(target, 'pointerdown', fromX, fromY, { pointerType });
  pointer(target, 'pointermove', midX, midY, { pointerType });
  pointer(target, 'pointermove', toX, toY, { pointerType });
  pointer(target, 'pointerup', toX, toY, { pointerType });
}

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

  it('enters foyer directly without cutaway overview, cycles rooms on left/right swipe, and ignores vertical drags', async () => {
    const initial = createState();
    initial.collectibles.push({ id: torii, kind: 'scene', sceneId: 'shinto-torii', title: '鸟居前轻轻一礼', at });
    const host = { read: async () => JSON.stringify(initial), write: async () => {} };
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const ui = renderUI(createElement(BlessingApp, { host, initialRoute: { page: 'world' } }));
    const stageId = () => ui.host.querySelector('[data-villa-stage]')?.getAttribute('data-villa-stage');
    const viewport = () => ui.host.querySelector('.villa-stage-viewport')!;
    const expectedOrder = VILLA_FLOORS.flat();
    try {
      await settle();
      expect(ui.host.querySelector('.villa-cutaway, .villa-overview, [data-villa-room], .villa-floor-buttons')).toBeNull();
      expect(stageId()).toBe('foyer');
      expect(ui.host.querySelector('.villa-room-name')?.textContent).toBe('门厅');
      expect(ui.host.querySelector('.villa-room-counter')?.textContent).toBe('1 / 12');

      // Vertical scroll gesture must not change rooms.
      swipe(viewport(), 200, 212, 300, 120);
      expect(stageId()).toBe('foyer');

      // Bubbling lostpointercapture from a child node during touch swipe must not cancel it.
      const lockedChild = ui.host.querySelector('.villa-locked')!;
      pointer(lockedChild, 'pointerdown', 280, 200, { pointerType: 'touch' });
      pointer(lockedChild, 'pointermove', 240, 200, { pointerType: 'touch' });
      pointer(lockedChild, 'lostpointercapture', 220, 200, { pointerType: 'touch' });
      pointer(lockedChild, 'pointerup', 160, 200, { pointerType: 'touch' });
      expect(stageId()).toBe('garden');
      expect(ui.host.querySelector('.villa-room-name')?.textContent).toBe('花房');
      expect(ui.host.querySelector('.villa-room-counter')?.textContent).toBe('12 / 12');
      expect(ui.host.querySelectorAll('.villa-locked')).toHaveLength(10);
      expect(ui.host.querySelectorAll('.villa-locked[data-hang] .villa-question')).toHaveLength(2);
      const ambience = ui.host.querySelector('[data-villa-stage="garden"] .villa-ambience');
      expect(ambience?.getAttribute('aria-hidden')).toBe('true');
      expect(ambience?.querySelector('.villa-sunbeam-glow')).not.toBeNull();
      expect(ambience?.querySelectorAll('.villa-sunbeam .villa-dust-mote').length).toBeGreaterThan(0);

      // Left swipe again moves to previous room (wishes).
      swipe(viewport(), 280, 160);
      expect(stageId()).toBe('wishes');

      // Right swipe twice wraps from wishes -> garden -> foyer.
      swipe(viewport(), 120, 240);
      expect(stageId()).toBe('garden');
      swipe(viewport(), 120, 240);
      expect(stageId()).toBe('foyer');

      // Right swipe (dx > 0) traverses every room in VILLA_FLOORS.flat() order and loops back to foyer.
      const visited: string[] = [stageId()!];
      for (let step = 0; step < expectedOrder.length; step++) {
        swipe(viewport(), 100, 220, 200, 200, step % 2 === 0 ? 'touch' : 'mouse');
        visited.push(stageId()!);
      }
      expect(visited).toEqual([...expectedOrder, expectedOrder[0]]);

      // Swiping over a placed item suppresses its trailing click instead of opening detail.
      const placed = ui.host.querySelector(`[data-villa-placed="${torii}"]`)!;
      expect(placed).not.toBeNull();
      swipe(placed, 100, 220, 200, 200, 'mouse');
      act(() => { placed.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); });
      await settle();
      expect(ui.host.querySelector('.app-shell')?.getAttribute('data-page')).toBe('world');
      expect(stageId()).toBe('gallery');

      // Swipe left back to foyer, then deliberately tap the item to open its detail.
      swipe(viewport(), 260, 140);
      expect(stageId()).toBe('foyer');
      const foyerItem = ui.host.querySelector(`[data-villa-placed="${torii}"]`)!;
      pointer(foyerItem, 'pointerdown', 180);
      pointer(foyerItem, 'pointerup', 180);
      act(() => { foyerItem.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); });
      await settle();
      expect(ui.host.querySelector('.app-shell')?.getAttribute('data-page')).toBe('collection');
    } finally {
      ui.unmount();
      scroll.mockRestore();
    }
  });

  it('supports arrow buttons, keyboard navigation, archive locate, detail locate, and bottom-tab default reset', async () => {
    const initial = createState();
    initial.collectibles.push({ id: crane, kind: 'scene', sceneId: 'crane', title: '折一只纸鹤', at });
    initial.collectibles.push({ ...initial.collectibles[0], id: newerCrane, at: '2026-12-07T10:00:00Z' });
    initial.collectibles.push({ id: wheel, kind: 'scene', sceneId: 'tibetan-wheel', title: '廊前轻转', at });
    let saved = JSON.stringify(initial);
    const host = { read: async () => saved, write: async (raw: string) => { saved = raw; } };
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const ui = renderUI(createElement(BlessingApp, { host, initialRoute: { page: 'world' } }));
    const stageId = () => ui.host.querySelector('[data-villa-stage]')?.getAttribute('data-villa-stage');
    const tap = async (selector: string) => {
      const target = ui.host.querySelector(selector);
      expect(target, selector).not.toBeNull();
      clickOn(target!);
      await settle();
    };
    try {
      await settle();
      expect(stageId()).toBe('foyer');

      // Arrow buttons wrap circularly.
      await tap('[data-villa-nav="prev"]');
      expect(stageId()).toBe('garden');
      await tap('[data-villa-nav="next"]');
      expect(stageId()).toBe('foyer');
      await tap('[data-villa-nav="next"]');
      expect(stageId()).toBe('gallery');

      // Keyboard ArrowLeft / ArrowRight switch rooms, except while typing in archive search.
      act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
      await settle();
      expect(stageId()).toBe('tea');
      const search = ui.host.querySelector<HTMLInputElement>('.villa-search')!;
      search.focus();
      act(() => { search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); });
      await settle();
      expect(stageId()).toBe('tea');
      act(() => { ui.host.querySelector<HTMLElement>('.villa-stage-viewport')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); });
      await settle();
      expect(stageId()).toBe('gallery');

      // Archive locates a specific historical copy directly in its room and allows swiping onward.
      expect(ui.host.querySelector(`[data-collectible-id="${wheel}"] + .villa-collection-room`)?.textContent).toBe('礼仪展厅');
      await tap(`[data-collectible-id="${crane}"] + .villa-collection-room`);
      expect(stageId()).toBe('gallery');
      expect(ui.host.querySelector('[data-villa-stage="gallery"] .villa-ambience')).not.toBeNull();
      expect(ui.host.querySelectorAll('.villa-locked')).toHaveLength(10);
      expect(ui.host.querySelector('[data-villa-edit], [data-villa-confirm]')).toBeNull();
      expect(ui.host.querySelector('.villa-shelf:first-child > :nth-child(2)[data-focused]')?.getAttribute('data-villa-placed')).toBe(crane);
      expect(ui.host.querySelector('[data-focused] .villa-cover')).toBeNull();
      expect(ui.host.querySelector('[data-focused] small')?.textContent).toBe('×2');
      expect(restore(saved).villaLayout).toBeUndefined();

      // Open placed item -> collection detail -> locate back to room -> swipe to next room.
      await tap(`[data-villa-placed="${crane}"]`);
      expect(ui.host.querySelector('.app-shell')?.getAttribute('data-page')).toBe('collection');
      await tap('.villa-detail-locate');
      expect(ui.host.querySelector('.app-shell')?.getAttribute('data-page')).toBe('world');
      expect(stageId()).toBe('gallery');
      expect(ui.host.querySelector(`[data-villa-placed="${crane}"][data-focused]`)).not.toBeNull();
      swipe(ui.host.querySelector('.villa-stage-viewport')!, 100, 220);
      expect(stageId()).toBe('tea');

      // Navigating to another tab and returning via the 小天地 tab resets to foyer.
      await tap('[data-tab="today"]');
      await tap('[data-tab="world"]');
      expect(stageId()).toBe('foyer');
      await tap('[data-villa-nav="next"]');
      expect(stageId()).toBe('gallery');
      expect(ui.host.querySelectorAll('[data-villa-placed]')).toHaveLength(1);
      await tap(`[data-villa-placed="${newerCrane}"]`);
      expect(ui.host.querySelector('.app-shell')?.getAttribute('data-page')).toBe('collection');
      await tap('.back-button');
      expect(stageId()).toBe('gallery');
      expect(restore(saved).collectibles).toEqual(initial.collectibles);
    } finally {
      ui.unmount();
      scroll.mockRestore();
    }
  });

  it('supports circular swipe on the standalone villa-room route too', async () => {
    const host = { read: async () => JSON.stringify(createState()), write: async () => {} };
    const ui = renderUI(createElement(BlessingApp, { host, initialRoute: { page: 'villa-room', id: 'foyer' } }));
    const stageId = () => ui.host.querySelector('[data-villa-stage]')?.getAttribute('data-villa-stage');
    try {
      await settle();
      expect(stageId()).toBe('foyer');
      swipe(ui.host.querySelector('.villa-stage-viewport')!, 260, 120);
      expect(stageId()).toBe('garden');
      swipe(ui.host.querySelector('.villa-stage-viewport')!, 120, 260);
      expect(stageId()).toBe('foyer');
      swipe(ui.host.querySelector('.villa-stage-viewport')!, 120, 260);
      expect(stageId()).toBe('gallery');
    } finally {
      ui.unmount();
    }
  });
});

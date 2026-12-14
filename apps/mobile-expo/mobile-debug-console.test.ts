// @vitest-environment jsdom
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { builtInScenes } from '@wbr/core/daily-scenes';
import { clickOn, renderUI, settle, typeInto } from '../../packages/app/src/dom-test-utils';
import { MobileDebugConsole } from './MobileDebugConsole';
import { doubleTapMs } from './DebugTrigger';
import { recordTrial } from './ab-verdict';
import { sceneTitle } from './debug-scenes';
import type { DebugBridge } from './use-debug-bridge';

const native = vi.hoisted(() => ({
  stored: null as string | null,
  share: vi.fn(async (_data: { message: string }) => {}),
  post: vi.fn(async (_url: string, _init: RequestInit) => ({ ok: false })),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {
  getItem: async () => native.stored,
  setItem: async (_key: string, value: string) => { native.stored = value; },
} }));
vi.mock('expo-constants', () => ({ default: { platform: { ios: { model: 'iPhone' } } } }));
vi.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'div', useSafeAreaInsets: () => ({ top: 40, bottom: 20, left: 0, right: 0 }),
}));
vi.mock('react-native', async () => {
  const { createElement: h } = await import('react');
  type Box = { children: ReactNode };
  const View = ({ children }: Box) => h('div', {}, children);
  return {
    View, ScrollView: View, KeyboardAvoidingView: View,
    // Keep only the weight so tests can see which variant letter is emphasized.
    Text: ({ children, style }: Box & { style?: unknown }) => h('span', {
      style: { fontWeight: [style].flat(Infinity).reduce<string | undefined>((weight, item) =>
        (item ? (item as { fontWeight?: string }).fontWeight : undefined) ?? weight, undefined) },
    }, children),
    Modal: ({ visible, children }: Box & { visible: boolean }) => visible ? h('div', {}, children) : null,
    Pressable: ({ children, onPress, disabled, accessibilityLabel }:
      Box & { onPress(): void; disabled?: boolean; accessibilityLabel?: string }) =>
      h('button', { onClick: onPress, disabled, 'aria-label': accessibilityLabel }, children),
    TextInput: ({ value, onChangeText }: { value: string; onChangeText(text: string): void }) =>
      h('input', { value, onChange: event => onChangeText(event.currentTarget.value) }),
    FlatList: ({ data, renderItem }: { data: { id: string }[]; renderItem(props: unknown): ReactNode }) =>
      h('ul', {}, data.map(item => h('li', { key: item.id }, renderItem({ item })))),
    StyleSheet: { create: (styles: unknown) => styles },
    Platform: { OS: 'ios' }, Share: { share: native.share },
    PanResponder: { create: () => ({ panHandlers: {} }) }, useWindowDimensions: () => ({ width: 390, height: 844 }),
  };
});

beforeEach(() => {
  native.stored = null;
  vi.stubEnv('EXPO_PUBLIC_AB_WEBHOOK_URL', 'https://example.invalid/hook');
  vi.stubEnv('EXPO_PUBLIC_AB_WEBHOOK_TOKEN', 'fake-test-only');
  vi.stubGlobal('fetch', native.post);
});
const mounted: ReturnType<typeof renderUI>[] = [];
afterEach(() => {
  mounted.splice(0).forEach(ui => ui.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks();
});

function open({ sceneId = 'crane', variant = 'A' as 'A' | 'B', visible = true } = {}) {
  const bridge: DebugBridge = {
    visible, ready: true, request: { variant }, trial: recordTrial(undefined, sceneId, variant),
    jump: vi.fn(), report: vi.fn(), select: vi.fn(), setVisible: vi.fn(), storageError: false,
  };
  const app = (active = true, shown = visible, override: Partial<DebugBridge> = {}) => createElement(MobileDebugConsole, {
    bridge: { ...bridge, visible: shown, ...override }, locale: 'en', active, available: true,
    info: { platform: 'ios', osVersion: '17', appVersion: '1.0', buildNumber: '2' },
  });
  const ui = renderUI(app());
  mounted.push(ui);
  const button = (text: string) => [...ui.host.querySelectorAll('button')].find(b => b.textContent === text)!;
  const labelled = (label: string) => ui.host.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!;
  const weight = (letter: 'A' | 'B') => [...labelled('Viewing').querySelectorAll('span')]
    .find(span => span.textContent === letter)!.style.fontWeight;
  return { ...ui, button, labelled, weight, bridge, app };
}

it('keeps localized Share available with an empty webhook configuration', async () => {
  vi.stubEnv('EXPO_PUBLIC_AB_WEBHOOK_TOKEN', '   ');
  const ui = open(); await settle();
  clickOn(ui.button('A is better'));
  expect(ui.button('Send verdict').disabled).toBe(true);
  expect(ui.host.textContent).toContain('Webhook not configured');
  clickOn(ui.button('Share verdict')); await settle();
  expect(native.share.mock.calls[0][0].message).toContain('A is better');
  expect(native.post).not.toHaveBeenCalled();
});

it('searches the directory and forwards a paper scene ID to the host', async () => {
  const ui = open(); await settle();
  clickOn(ui.button('Scene directory'));
  typeInto(ui.host.querySelector('input')!, 'paper-pinwheel');
  clickOn(ui.host.querySelector('li button')!);
  expect(ui.bridge.jump).toHaveBeenCalledWith('paper-pinwheel');
});

it('goes to the next scene in full directory order and wraps from the last to the first', async () => {
  const index = builtInScenes.findIndex(scene => scene.id === 'crane');
  const following = builtInScenes[index + 1].id;
  const ui = open(); await settle();
  const label = `Next scene: ${sceneTitle('en', following)}`;
  // Both the floating button beside A/B and the panel button jump directly.
  const floating = ui.labelled(label);
  expect(floating.textContent).toBe('Next');
  clickOn(floating);
  expect(ui.bridge.jump).toHaveBeenLastCalledWith(following);
  clickOn(ui.button(label));
  expect(ui.bridge.jump).toHaveBeenLastCalledWith(following);

  const last = builtInScenes[builtInScenes.length - 1].id, first = builtInScenes[0].id;
  const end = open({ sceneId: last, visible: false }); await settle();
  clickOn(end.labelled(`Last scene. Back to the first: ${sceneTitle('en', first)}`));
  expect(end.bridge.jump).toHaveBeenCalledWith(first);
});

it('hides the next-scene button outside a directory scene', async () => {
  const ui = open({ sceneId: 'not-in-directory', visible: false }); await settle();
  expect(ui.host.querySelector('button[aria-label^="Next scene"]')).toBeNull();
  expect(ui.labelled('Viewing A')).toBeTruthy();
});

it('starts on A with A bold, then one tap switches to B', async () => {
  vi.useFakeTimers();
  const ui = open({ visible: false }); await settle();
  expect(ui.weight('A')).toBe('900');
  expect(ui.weight('B')).toBe('400');
  expect(ui.labelled('Viewing A').getAttribute('aria-label')).toContain('Tap to switch to B');
  clickOn(ui.labelled('Viewing A'));
  expect(ui.bridge.select).not.toHaveBeenCalled();
  vi.advanceTimersByTime(doubleTapMs);
  expect(ui.bridge.select).toHaveBeenCalledExactlyOnceWith('B');
  expect(ui.bridge.setVisible).not.toHaveBeenCalled();
});

it('bolds B after the switch and opens the existing verdict panel on the next tap', async () => {
  const ui = open({ visible: false }); await settle();
  ui.rerender(ui.app(true, false, { request: { variant: 'B' }, trial: recordTrial(ui.bridge.trial, 'crane', 'B') }));
  expect(ui.weight('B')).toBe('900');
  expect(ui.weight('A')).toBe('400');
  clickOn(ui.labelled('Viewing B'));
  expect(ui.bridge.setVisible).toHaveBeenCalledExactlyOnceWith(true);
  expect(ui.bridge.select).not.toHaveBeenCalled();
  // The panel opened is the existing verdict form.
  ui.rerender(ui.app(true, true, { request: { variant: 'B' }, trial: recordTrial(ui.bridge.trial, 'crane', 'B') }));
  expect(ui.button('B is better')).toBeTruthy();
  expect(ui.button('Send verdict')).toBeTruthy();
});

it.each(['A', 'B'] as const)('opens the verdict panel at once on a double tap from %s', async variant => {
  vi.useFakeTimers();
  const ui = open({ variant, visible: false }); await settle();
  const trigger = ui.labelled(`Viewing ${variant}`);
  clickOn(trigger);
  vi.advanceTimersByTime(doubleTapMs / 2);
  clickOn(trigger);
  vi.advanceTimersByTime(doubleTapMs * 2);
  expect(ui.bridge.setVisible).toHaveBeenCalledWith(true);
  expect(ui.bridge.select).not.toHaveBeenCalled();
});

it('shows a successful send and accepts another verdict only after an edit', async () => {
  native.post.mockResolvedValueOnce({ ok: true });
  const ui = open(); await settle();
  clickOn(ui.button('About the same'));
  clickOn(ui.button('Send verdict')); await settle();
  expect(ui.host.textContent).toContain('Verdict sent.');
  expect(ui.button('Send verdict').disabled).toBe(true);
  typeInto(ui.host.querySelector('input')!, 'Another observation');
  expect(ui.button('Send verdict').disabled).toBe(false);
});

it('uses the same verdict for share, native send, console open, foreground and manual retries', async () => {
  const ui = open(); await settle();
  clickOn(ui.button('Both have problems'));
  clickOn(ui.button('Gesture recognition'));
  clickOn(ui.button('Touch tolerance'));
  typeInto(ui.host.querySelector('input')!, 'Fold twice');
  clickOn(ui.button('Send verdict')); await settle();
  expect(ui.host.textContent).toContain('Queued for retry');
  expect(ui.button('Send verdict').disabled).toBe(true);
  const body = JSON.parse(String(native.post.mock.calls[0][1].body));
  expect(body).toMatchObject({ sceneId: 'crane', verdict: 'both-bad', tags: ['gesture-recognition', 'touch-tolerance'],
    note: 'Fold twice', device: { model: 'iPhone' }, variantsTried: ['A'] });
  clickOn(ui.button('Share verdict')); await settle();
  const { message } = native.share.mock.calls[0][0];
  expect(message).toContain(body.timestamp);
  expect(message).toContain(body.note);
  ui.rerender(ui.app(true, false)); await settle();
  ui.rerender(ui.app()); await settle();
  expect(native.post).toHaveBeenCalledTimes(2);
  ui.rerender(ui.app(false)); await settle();
  ui.rerender(ui.app()); await settle();
  expect(native.post).toHaveBeenCalledTimes(3);
  native.post.mockResolvedValueOnce({ ok: true });
  clickOn(ui.button('Retry queued (1)')); await settle();
  expect(ui.host.textContent).toContain('All queued verdicts sent');
  expect(ui.button('Send verdict').disabled).toBe(true);
  expect(native.post).toHaveBeenCalledTimes(4);
  expect(native.stored).toBe('[]');
});

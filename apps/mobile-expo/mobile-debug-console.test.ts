// @vitest-environment jsdom
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clickOn, renderUI, settle, typeInto } from '../../packages/app/src/dom-test-utils';
import { MobileDebugConsole } from './MobileDebugConsole';
import { recordTrial } from './ab-verdict';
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
    View, ScrollView: View, KeyboardAvoidingView: View, Text: ({ children }: Box) => h('span', {}, children),
    Modal: ({ visible, children }: Box & { visible: boolean }) => visible ? h('div', {}, children) : null,
    Pressable: ({ children, onPress, disabled }: Box & { onPress(): void; disabled?: boolean }) =>
      h('button', { onClick: onPress, disabled }, children),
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
  vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks();
});

function open() {
  const bridge: DebugBridge = {
    visible: true, ready: true, request: { variant: 'A' }, trial: recordTrial(undefined, 'crane', 'A'),
    jump: vi.fn(), report: vi.fn(), select: vi.fn(), setVisible: vi.fn(), storageError: false,
  };
  const app = (active = true, visible = true) => createElement(MobileDebugConsole, {
    bridge: { ...bridge, visible }, locale: 'en', active, available: true,
    info: { platform: 'ios', osVersion: '17', appVersion: '1.0', buildNumber: '2' },
  });
  const ui = renderUI(app());
  mounted.push(ui);
  const button = (text: string) => [...ui.host.querySelectorAll('button')].find(b => b.textContent === text)!;
  return { ...ui, button, bridge, app };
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

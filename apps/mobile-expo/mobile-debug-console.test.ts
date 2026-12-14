// @vitest-environment jsdom
import { act, createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { builtInScenes } from '@wbr/core/daily-scenes';
import type { SupportedLocale } from '@wbr/i18n/locales';
import { clickOn, renderUI, settle, typeInto } from '../../packages/app/src/dom-test-utils';
import { MobileDebugConsole } from './MobileDebugConsole';
import { recordTrial } from './ab-verdict';
import { debugCopy, debugHintCopy } from './debug-copy';
import { debugHints } from './debug-hints.generated';
import { sceneTitle } from './debug-scenes';
import type { DebugBridge } from './use-debug-bridge';

const native = vi.hoisted(() => ({
  stored: null as string | null,
  drag: (_dx: number, _dy: number) => {},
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
  const { createElement: h, useLayoutEffect } = await import('react');
  type Box = { children: ReactNode };
  const View = ({ children, pointerEvents, style, onLayout }: Box & {
    pointerEvents?: string; style?: unknown; onLayout?(event: unknown): void;
  }) => {
    useLayoutEffect(() => {
      if (pointerEvents === 'box-none') onLayout?.({ nativeEvent: { layout: { height: 100 } } });
    }, [pointerEvents, onLayout]);
    return h('div', { 'data-events': pointerEvents, style: Object.assign({}, ...[style].flat()) }, children);
  };
  return {
    View, ScrollView: View, KeyboardAvoidingView: View,
    // Keep only the weight so tests can see which segment is emphasized.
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
    PanResponder: { create: (handlers: Record<string, (event: unknown, gesture: { dx: number; dy: number }) => void>) => {
      native.drag = (dx, dy) => {
        handlers.onPanResponderGrant({}, { dx: 0, dy: 0 });
        handlers.onPanResponderMove({}, { dx, dy });
        handlers.onPanResponderRelease({}, { dx, dy });
      };
      return { panHandlers: {} };
    } },
    useWindowDimensions: () => ({ width: 390, height: 844 }),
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

function open({
  sceneId = 'crane' as string | null,
  variant = 'A' as 'A' | 'B',
  visible = true,
  locale = 'en' as SupportedLocale,
} = {}) {
  const bridge: DebugBridge = {
    visible, ready: true, request: { variant },
    trial: sceneId ? recordTrial(undefined, sceneId, variant) : undefined,
    jump: vi.fn(), report: vi.fn(), select: vi.fn(), setVisible: vi.fn(), storageError: false,
  };
  const app = (active = true, shown = visible, override: Partial<DebugBridge> = {}) => createElement(MobileDebugConsole, {
    bridge: { ...bridge, visible: shown, ...override }, locale, active, available: true,
    info: { platform: 'ios', osVersion: '17', appVersion: '1.0', buildNumber: '2' },
  });
  const ui = renderUI(app());
  mounted.push(ui);
  const button = (text: string) => [...ui.host.querySelectorAll('button')].find(b => b.textContent === text)!;
  const trigger = () => ui.host.querySelector('button')!;
  const weight = (part: string) => [...trigger().querySelectorAll('span')]
    .find(span => span.textContent === part)!.style.fontWeight;
  return { ...ui, button, trigger, weight, bridge, app };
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

it('renders a single three-part A/B/下一步 floating control in directory scenes', async () => {
  const zh = open({ visible: false, locale: 'zh-Hans' }); await settle();
  expect(zh.host.querySelectorAll('button')).toHaveLength(2); // combined trigger + hint close
  expect(zh.trigger().textContent).toBe('A/B/下一步');
  expect(zh.weight('A')).toBe('900');
  expect(zh.weight('B')).toBe('400');
  expect(zh.weight('下一步')).toBe('400');

  const en = open({ visible: false, locale: 'en' }); await settle();
  expect(en.host.querySelectorAll('button')).toHaveLength(2);
  expect(en.trigger().textContent).toBe('A/B/Next');
});

it('shows the B change on both variants and keeps dismissal local to the acknowledged trial', async () => {
  const ui = open({ visible: false, locale: 'zh-Hans' }); await settle();
  const dismiss = () => ui.host.querySelector('button[aria-label="关闭 B 版改动提示"]');
  expect(ui.host.textContent).toContain('B 版改动');
  expect(ui.host.textContent).toContain('最大移动达到 12 px 时不再算折纸点按');
  ui.rerender(ui.app(false, false));
  expect(dismiss()).toBeNull();
  ui.rerender(ui.app(true, false));
  clickOn(dismiss()!);
  expect(ui.host.textContent).toBe('A/B/下一步');
  expect(ui.bridge.select).not.toHaveBeenCalled();
  expect(ui.bridge.setVisible).not.toHaveBeenCalled();
  expect(ui.bridge.jump).not.toHaveBeenCalled();
  expect(native.post).not.toHaveBeenCalled();
  ui.rerender(ui.app(false, false));
  ui.rerender(ui.app(true, false, { trial: recordTrial(ui.bridge.trial, 'crane', 'A') }));
  expect(dismiss()).toBeNull();

  const request = { variant: 'B' as const, run: 1 };
  ui.rerender(ui.app(true, false, { request, ready: false }));
  expect(ui.host.textContent).toBe('');
  const trial = recordTrial(ui.bridge.trial, 'crane', 'B');
  ui.rerender(ui.app(true, false, { request, trial }));
  expect(ui.host.textContent).toContain('最大移动达到 12 px 时不再算折纸点按');
  clickOn(dismiss()!);
  ui.rerender(ui.app(true, true, { request, trial })); await settle();
  ui.rerender(ui.app(true, false, { request, trial }));
  expect(dismiss()).toBeNull();

  const restart = { variant: 'B' as const, run: 2 };
  ui.rerender(ui.app(true, false, { request: restart, trial }));
  clickOn(dismiss()!);
  ui.rerender(ui.app(true, false, { request: restart, trial: recordTrial(undefined, 'paper-pinwheel', 'B') }));
  expect(ui.host.textContent).toContain('手柄的小幅偏移不会拿起或收回风车');
});

it('distinguishes a shared gesture change from a missing difference', async () => {
  const ui = open({ sceneId: 'bonfim-ribbon', visible: false }); await settle();
  expect(ui.host.textContent).toContain('Changes in B · Shared gestures');
  expect(ui.host.textContent).toContain('false start');
  expect(ui.host.textContent).not.toContain('arrow');
  ui.rerender(ui.app(true, false, { ready: false, request: { variant: 'A', target: 'woodfish' } }));
  expect(ui.host.textContent).toBe('');
  ui.rerender(ui.app(true, false, { trial: recordTrial(undefined, 'woodfish', 'A') }));
  expect(ui.host.textContent).toContain('No B difference recorded');
  ui.rerender(ui.app(true, false, { trial: undefined }));
  expect(ui.host.textContent).toBe('A/B');
});

it('keeps the measured hint clear of a dragged trigger and passes scene touches through the text', async () => {
  const ui = open({ visible: false }); await settle();
  const hint = ui.host.querySelector<HTMLElement>('[data-events="box-none"]')!;
  expect(hint.querySelector('[data-events="none"]')?.textContent).toContain('Changes in B');
  expect(hint.style.bottom).toBe('28px'); // 20 pt safe area + 8 pt margin
  act(() => native.drag(0, 612)); // from y=108 to y=720, overlapping the 100 pt banner
  expect(hint.style.bottom).toBe('132px'); // screen height - trigger top + margin
  act(() => native.drag(-300, 200)); // docked at the bottom left
  expect(hint.style.bottom).toBe('76px');
  clickOn(ui.trigger());
  expect(ui.bridge.select).toHaveBeenCalledExactlyOnceWith('B');
});

it('covers the audited directory with short localized changes and explicit gaps', () => {
  const ids = builtInScenes.map(scene => scene.id);
  expect(ids.filter(id => !debugHints.has(id)).sort()).toEqual([
    'kagami-mochi-offering', 'spanish-twelve-grapes', 'sumiyoshi-godairiki', 'woodfish',
  ]);
  expect([...debugHints.keys()].filter(id => !ids.includes(id))).toEqual([]);
  expect([...debugHints.values()].filter(key => key.startsWith('debug.shared.'))).toHaveLength(23);
  for (const copy of Object.values(debugCopy)) {
    expect(debugHintCopy(copy, 'unknown').body).toBe(copy['debug.hintEmpty']);
    for (const id of debugHints.keys()) {
      const { title, body } = debugHintCopy(copy, id);
      expect(title).toContain('B');
      expect(body.trim()).not.toBe('');
      expect(body).not.toBe(copy['debug.hintEmpty']);
      expect(body.length).toBeLessThanOrEqual(150);
    }
  }
});

it('advances single taps through A → B → feedback dialog → Next → jump next scene on A', async () => {
  const index = builtInScenes.findIndex(scene => scene.id === 'crane');
  const following = builtInScenes[index + 1].id;
  const ui = open({ sceneId: 'crane', visible: false }); await settle();

  // Step 1: starts on A with A bold; one tap switches to B.
  expect(ui.host.querySelectorAll('button')).toHaveLength(2);
  expect(ui.weight('A')).toBe('900');
  expect(ui.weight('B')).toBe('400');
  expect(ui.weight('Next')).toBe('400');
  expect(ui.trigger().getAttribute('aria-label')).toContain('Viewing A');
  clickOn(ui.trigger());
  expect(ui.bridge.select).toHaveBeenCalledExactlyOnceWith('B');
  expect(ui.bridge.setVisible).not.toHaveBeenCalled();

  // Step 2: B is now bold; one tap opens the existing verdict dialog without pre-filling verdict.
  const trialB = recordTrial(ui.bridge.trial, 'crane', 'B');
  ui.rerender(ui.app(true, false, { request: { variant: 'B' }, trial: trialB }));
  expect(ui.weight('A')).toBe('400');
  expect(ui.weight('B')).toBe('900');
  expect(ui.weight('Next')).toBe('400');
  expect(ui.trigger().getAttribute('aria-label')).toContain('Viewing B');
  clickOn(ui.trigger());
  expect(ui.bridge.setVisible).toHaveBeenCalledExactlyOnceWith(true);
  expect(ui.bridge.select).toHaveBeenCalledTimes(1);

  ui.rerender(ui.app(true, true, { request: { variant: 'B' }, trial: trialB })); await settle();
  expect(ui.button('B is better')).toBeTruthy();
  expect(ui.host.textContent).not.toContain('Changes in B');
  expect(ui.button('Send verdict').disabled).toBe(true);

  // Step 3: closing the dialog advances bold to Next; one tap jumps to the next scene.
  clickOn(ui.button('Close'));
  expect(ui.bridge.setVisible).toHaveBeenLastCalledWith(false);
  ui.rerender(ui.app(true, false, { request: { variant: 'B' }, trial: trialB }));
  expect(ui.weight('A')).toBe('400');
  expect(ui.weight('B')).toBe('400');
  expect(ui.weight('Next')).toBe('900');
  expect(ui.host.textContent).not.toContain('Changes in B');
  expect(ui.trigger().getAttribute('aria-label')).toBe(`Next scene: ${sceneTitle('en', following)}`);

  clickOn(ui.trigger());
  expect(ui.bridge.jump).toHaveBeenCalledExactlyOnceWith(following);

  // Step 4: entering the next scene resets bold back to A.
  ui.rerender(ui.app(true, false, { request: { variant: 'A' }, trial: recordTrial(undefined, following, 'A') }));
  expect(ui.weight('A')).toBe('900');
  expect(ui.weight('B')).toBe('400');
  expect(ui.weight('Next')).toBe('400');
});

it('wraps from the last directory scene back to the first and keeps manual panel actions aligned', async () => {
  const last = builtInScenes[builtInScenes.length - 1].id, first = builtInScenes[0].id;
  const trialB = recordTrial(recordTrial(undefined, last, 'A'), last, 'B');
  const ui = open({ sceneId: last, variant: 'B', visible: false }); await settle();

  // Open feedback from B, then pick B manually in the panel: stays on B rather than skipping to Next.
  clickOn(ui.trigger());
  ui.rerender(ui.app(true, true, { request: { variant: 'B' }, trial: trialB })); await settle();
  clickOn(ui.button('B · Revised'));
  expect(ui.bridge.select).toHaveBeenCalledExactlyOnceWith('B');
  ui.rerender(ui.app(true, false, { request: { variant: 'B' }, trial: trialB }));
  expect(ui.weight('B')).toBe('900');
  expect(ui.weight('Next')).toBe('400');

  // Open feedback from B again and close normally: Next bolds and wraps to the first scene.
  clickOn(ui.trigger());
  ui.rerender(ui.app(true, true, { request: { variant: 'B' }, trial: trialB })); await settle();
  ui.rerender(ui.app(true, false, { request: { variant: 'B' }, trial: trialB }));
  expect(ui.weight('Next')).toBe('900');
  expect(ui.trigger().getAttribute('aria-label')).toBe(`Last scene. Back to the first: ${sceneTitle('en', first)}`);
  clickOn(ui.trigger());
  expect(ui.bridge.jump).toHaveBeenCalledExactlyOnceWith(first);
});

it('omits the Next segment outside a directory scene and opens the panel directly when no scene is open', async () => {
  const custom = open({ sceneId: 'not-in-directory', variant: 'B', visible: false }); await settle();
  expect(custom.host.querySelectorAll('button')).toHaveLength(2);
  expect(custom.host.textContent).toContain('No B difference recorded');
  expect(custom.trigger().textContent).toBe('A/B');
  expect(custom.weight('B')).toBe('900');
  clickOn(custom.trigger());
  custom.rerender(custom.app(true, true)); await settle();
  custom.rerender(custom.app(true, false));
  expect(custom.trigger().textContent).toBe('A/B');
  expect(custom.weight('B')).toBe('900');

  const idle = open({ sceneId: null, visible: false }); await settle();
  expect(idle.trigger().textContent).toBe('A/B');
  clickOn(idle.trigger());
  expect(idle.bridge.setVisible).toHaveBeenCalledExactlyOnceWith(true);
  expect(idle.bridge.select).not.toHaveBeenCalled();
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

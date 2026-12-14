// @vitest-environment jsdom
import { act, createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderUI, settle } from '../../packages/app/src/dom-test-utils';
import { useDebugBridge, type DebugBridge } from './use-debug-bridge';

const storage = vi.hoisted(() => ({
  getItem: vi.fn(async (_key: string) => 'B'), setItem: vi.fn(async (_key: string, _value: string) => {}),
}));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: storage }));

afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('internal build gate', () => {
  it.each([
    ['ios', false, true, true, '1', false],
    ['android', false, true, true, '1', false],
    ['ios', true, false, false, undefined, false],
    ['android', true, false, false, undefined, false],
    ['ios', true, false, false, '1', true],
    ['android', true, false, false, '1', true],
    ['ios', true, false, false, 'true', false],
    ['android', true, false, false, '0', false],
    ['android', true, false, true, undefined, true],
    ['ios', true, true, false, undefined, true],
  ] as const)('platform %s, tools %s, dev %s, updates %s, flag %s', async (platform, enabled, dev, updates, flag, expected) => {
    vi.resetModules();
    vi.stubGlobal('__DEV__', dev);
    vi.stubEnv('EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE', flag);
    vi.doMock('react-native', () => ({ Platform: { OS: platform } }));
    vi.doMock('@wbr/app/internal-tools-config', () => ({ INTERNAL_TOOLS_ENABLED: enabled }));
    vi.doMock('expo-updates', () => ({ isEnabled: updates }));
    const tools = await import('./internal-tools');
    expect(tools.debugConsoleEnabled).toBe(expected);
    expect(tools.internalUpdatesEnabled).toBe(enabled && updates);
    expect(tools.internalToolsEnabled).toBe(enabled && (platform === 'android' || dev || updates));
  });
});

it('exposes no bridge or storage operations when disabled', async () => {
  function Shell() {
    expect(useDebugBridge(false, { current: 0 })).toBeUndefined();
    return null;
  }
  const ui = renderUI(createElement(Shell));
  await settle();
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
  ui.unmount();
});

it('restores the native choice, issues monotonic fresh-run tokens and remembers trials by scene', async () => {
  let bridge!: DebugBridge;
  const generation = { current: 0 };
  function Shell() {
    bridge = useDebugBridge(true, generation)!;
    return null;
  }
  const ui = renderUI(createElement(Shell));
  await settle();
  expect(bridge.request).toEqual({ variant: 'B' });
  await act(() => bridge.report(0, null, 'B'));
  expect(bridge.ready).toBe(true);
  // A directory entry always starts fresh on A, even when B was remembered.
  act(() => bridge.jump('paper-pinwheel'));
  expect(bridge.request).toEqual({ variant: 'A', target: 'paper-pinwheel', run: 1 });
  expect(bridge.trial).toBeUndefined();
  await settle();
  expect(storage.setItem).toHaveBeenLastCalledWith('cyber-bless:interaction-variant', 'A');
  await act(() => bridge.report(0, 'paper-pinwheel', 'A', 1));
  expect(bridge.request).toEqual({ variant: 'A', run: 1 });
  expect(bridge.ready).toBe(true);
  act(() => bridge.select('B'));
  expect(bridge.request).toEqual({ variant: 'B', run: 2 });
  await settle();
  expect(storage.setItem).toHaveBeenLastCalledWith('cyber-bless:interaction-variant', 'B');
  expect(bridge.ready).toBe(false);
  // Stale reports from an earlier run are ignored until run 2 reports back.
  await act(() => bridge.report(0, 'paper-pinwheel', 'A', 1));
  expect(bridge.ready).toBe(false);
  await act(() => bridge.report(0, 'paper-pinwheel', 'B', 2));
  expect(bridge.ready).toBe(true);
  expect(bridge.trial?.variantsTried).toEqual(['A', 'B']);
  // The next scene starts fresh on A again.
  act(() => bridge.jump('crane'));
  expect(bridge.request).toEqual({ variant: 'A', target: 'crane', run: 3 });
  expect(bridge.ready).toBe(false);
  await act(() => bridge.report(0, 'crane', 'A', 3));
  expect(bridge.ready).toBe(true);
  expect(bridge.trial?.variantsTried).toEqual(['A']);
  generation.current++;
  await act(() => bridge.report(1, 'paper-pinwheel', 'A', 3));
  await act(() => bridge.report(0, 'crane', 'B', 3));
  expect(bridge.trial?.variantsTried).toEqual(['A', 'B']);
  ui.unmount();
});

it('re-entering the open scene or re-selecting the active variant requests a fresh run', async () => {
  storage.getItem.mockResolvedValueOnce('A');
  let bridge!: DebugBridge;
  const generation = { current: 0 };
  function Shell() {
    bridge = useDebugBridge(true, generation)!;
    return null;
  }
  const ui = renderUI(createElement(Shell));
  await settle();
  await act(() => bridge.report(0, 'crane', 'A'));
  expect(bridge.ready).toBe(true);
  act(() => bridge.jump('crane'));
  expect(bridge.request).toEqual({ variant: 'A', run: 1 });
  expect(bridge.visible).toBe(false);
  expect(bridge.ready).toBe(false);
  await act(() => bridge.report(0, 'crane', 'A', 1));
  expect(bridge.ready).toBe(true);
  expect(bridge.trial?.currentVariant).toBe('A');
  act(() => bridge.select('A'));
  expect(bridge.request).toEqual({ variant: 'A', run: 2 });
  expect(bridge.ready).toBe(false);
  await act(() => bridge.report(0, 'crane', 'A', 2));
  expect(bridge.ready).toBe(true);
  ui.unmount();
});

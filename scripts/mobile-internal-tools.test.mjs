import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { transformSync } = require('@babel/core');
const filename = new URL('../apps/mobile-expo/internal-tools.ts', import.meta.url);

function mobileTools({ enabled = true, updatesEnabled = false, dev = false, platform = 'ios', flag } = {}) {
  const previous = process.env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE;
  let code;
  try {
    if (flag === undefined) delete process.env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE;
    else process.env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE = flag;
    ({ code } = transformSync(readFileSync(filename, 'utf8'), { filename: filename.pathname, babelrc: false, configFile: false,
      presets: [require.resolve('babel-preset-expo')], caller: { name: 'metro', platform, isDev: dev, isServer: false, bundler: 'metro', supportsStaticESM: false } }));
  } finally {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE;
    else process.env.EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE = previous;
  }
  if (!dev) assert.doesNotMatch(code, /EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE/);
  const module = { exports: {} };
  const context = { module, exports: module.exports, __DEV__: dev, require: name => {
    if (name === '@wbr/app/internal-tools-config') return { INTERNAL_TOOLS_ENABLED: enabled };
    if (name === 'react-native') return { Platform: { OS: platform } };
    if (name === 'expo-updates') return { isEnabled: updatesEnabled };
    if (dev && name === 'expo/virtual/env') return { env: { EXPO_PUBLIC_MOBILE_DEBUG_CONSOLE: flag } };
    if (name === 'expo') return { requireOptionalNativeModule: () => { throw Error('Build access must not depend on a store receipt'); } };
    if (name.startsWith('@babel/runtime/')) return require(name);
    throw Error(`Unexpected import ${name}`);
  } };
  vm.runInNewContext(code, context);
  return module.exports;
}

test('iOS distribution uses its native build setting for both internal tools and manual updates', () => {
  for (const updatesEnabled of [false, true]) {
    const tools = mobileTools({ updatesEnabled });
    assert.equal(tools.internalToolsEnabled, updatesEnabled);
    assert.equal(tools.internalUpdatesEnabled, updatesEnabled);
    assert.equal(tools.debugConsoleEnabled, updatesEnabled);
  }
});

test('development and Android retain feedback access independently of update transport', () => {
  for (const options of [{ dev: true }, { platform: 'android' }]) {
    const tools = mobileTools(options);
    assert.equal(tools.internalToolsEnabled, true);
    assert.equal(tools.internalUpdatesEnabled, false);
    assert.equal(tools.debugConsoleEnabled, !!options.dev);
  }
});

test('Expo inlines only the literal 1 opt-in for store bundles without changing feedback or updates', () => {
  for (const platform of ['ios', 'android']) for (const flag of ['1', '0', 'true', ' 1']) {
    const tools = mobileTools({ platform, flag });
    assert.equal(tools.debugConsoleEnabled, flag === '1');
    assert.equal(tools.internalToolsEnabled, platform === 'android');
    assert.equal(tools.internalUpdatesEnabled, false);
  }
});

test('the shared kill switch still closes all tools on every platform', () => {
  for (const platform of ['ios', 'android']) for (const dev of [true, false]) {
    const tools = mobileTools({ enabled: false, updatesEnabled: true, platform, dev, flag: '1' });
    assert.equal(tools.internalToolsEnabled, false);
    assert.equal(tools.internalUpdatesEnabled, false);
    assert.equal(tools.debugConsoleEnabled, false);
  }
});

test('the native bridge exposes internal actions only while enabled, and web keeps its own gate', () => {
  const native = readFileSync(new URL('../apps/mobile-expo/App.tsx', import.meta.url), 'utf8');
  const dom = readFileSync(new URL('../apps/mobile-expo/BlessingDom.tsx', import.meta.url), 'utf8');
  const browser = readFileSync(new URL('../apps/cyber-bless/src/App.tsx', import.meta.url), 'utf8');
  assert.match(native, /internalToolsEnabled=\{internalToolsEnabled\}/);
  for (const action of ['readTestFeedback', 'writeTestFeedback', 'submitTestFeedback', 'fetchTestFeedbackStatus']) {
    assert.ok(native.includes(`${action}={internalToolsEnabled ? ${action} : undefined}`), action);
  }
  assert.match(native, /requestInternalUpdate=\{internalUpdatesEnabled \? requestInternalUpdate : undefined\}/);
  assert.match(native, /debugConsoleEnabled && debug && <MobileDebugConsole/);
  assert.match(native, /debugConsoleEnabled=\{debugConsoleEnabled\}/);
  assert.match(native, /debugRequest=\{debugConsoleEnabled \? debug\?\.request : undefined\}/);
  assert.match(native, /onDebugScene=\{debugConsoleEnabled \? debug\?\.report : undefined\}/);
  assert.match(dom, /debugConsoleEnabled && debugRequest && onDebugScene/);
  assert.match(dom, /sceneReviewEnabled=\{debugConsoleEnabled\}/);
  assert.doesNotMatch(dom, /AB_WEBHOOK|ab-verdict-queue|MobileDebugConsole/);
  assert.match(dom, /testFeedback: internalToolsEnabled \? feedbackHost : undefined/);
  assert.match(browser, /if \(INTERNAL_TOOLS_ENABLED\) host\.testFeedback/);
  assert.match(browser, /internalToolsEnabled=\{INTERNAL_TOOLS_ENABLED\}/);
});

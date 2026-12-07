import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('clean Expo prebuild opts SDK 57 into the iOS scene lifecycle', () => {
  const { expo } = JSON.parse(readFileSync(new URL('../../apps/mobile-expo/app.json', import.meta.url), 'utf8'));
  const buildProperties = expo.plugins.find(plugin => Array.isArray(plugin) && plugin[0] === 'expo-build-properties');
  assert.equal(buildProperties?.[1]?.ios?.enableSceneSupport, true);
});

test('the release check rejects missing, empty, and incomplete window scene configurations', async () => {
  const { assertIOSSceneLifecycle } = await import('./scene-lifecycle.mjs');
  const withConfigurations = configurations => ({
    UIApplicationSceneManifest: { UISceneConfigurations: { UIWindowSceneSessionRoleApplication: configurations } },
  });

  for (const plist of [
    { DTSDKName: 'iphoneos27.2' },
    withConfigurations([]),
    withConfigurations([{ UISceneConfigurationName: 'Default Configuration' }]),
    withConfigurations([{ UISceneDelegateClassName: '   ' }]),
    withConfigurations([{ UISceneDelegateClassName: ' EXExpoAppSceneDelegate' }]),
  ]) {
    assert.throws(() => assertIOSSceneLifecycle(plist, 'app Info.plist'), /app Info\.plist.*UIScene/);
  }

  assert.deepEqual(assertIOSSceneLifecycle(withConfigurations([
    { UISceneConfigurationName: 'Default Configuration', UISceneDelegateClassName: 'EXExpoAppSceneDelegate' },
  ]), 'app Info.plist'), ['EXExpoAppSceneDelegate']);
});

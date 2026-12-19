import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import plugin from '../apps/mobile-expo/plugins/withWidgetSceneVisibility.cjs';
import { APP_HIDDEN_SCENE_IDS, builtInScenes, isSceneVisibleInApp } from '../packages/core/src/daily-scenes.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'assets/widgets/today');
const visibleIds = builtInScenes.filter(isSceneVisibleInApp).map(scene => scene.id).sort();

test('the extension resource bundle includes the exact current cover for each visible scene and family', async t => {
  const target = await mkdtemp(path.join(tmpdir(), 'blessing-widget-resources-'));
  t.after(() => rm(target, { recursive: true, force: true }));
  const { scenes } = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));
  assert.deepEqual(scenes.map(scene => scene.id).sort(), visibleIds);
  const expected = new Map();
  for (const scene of scenes) {
    assert.ok(!APP_HIDDEN_SCENE_IDS.includes(scene.id));
    for (const size of ['small', 'medium', 'large']) {
      const cover = scene[size];
      expected.set(cover.file, cover.sha256);
      if (scene.id === 'woodfish') expected.set(`generic-${size}.png`, cover.sha256);
    }
  }
  const bundle = await plugin.stageWidgetCovers(target);
  assert.equal(bundle, path.join(target, 'BlessingWidgetCovers.bundle'));
  const names = (await readdir(bundle)).filter(name => name.endsWith('.png'));
  assert.deepEqual(names.sort(), [...expected.keys()].sort());
  for (const [name, sha256] of expected) {
    const bytes = await readFile(path.join(bundle, name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
  }
});

test('Android prebuild staging copies visible and generic covers from assets/widgets/today and prunes obsolete covers', async t => {
  const projectRoot = await mkdtemp(path.join(tmpdir(), 'blessing-android-prebuild-'));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));
  const target = path.join(projectRoot, 'modules/blessing-widgets/android/src/main/res/drawable-nodpi');
  const { scenes } = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));
  const expected = new Map();
  for (const scene of scenes) {
    for (const size of ['small', 'medium', 'large']) {
      expected.set(`blessing_preview_${scene.id.replaceAll('-', '_')}_${size}.png`, scene[size].sha256);
      if (scene.id === 'woodfish') expected.set(`blessing_preview_generic_${size}.png`, scene[size].sha256);
    }
  }
  const config = plugin({ name: 'Test', slug: 'test', ios: {}, android: {} });
  await config.mods.android.dangerous({
    ...config,
    modResults: {},
    modRequest: { platform: 'android', modName: 'dangerous', projectRoot, platformProjectRoot: path.join(projectRoot, 'android'), introspect: false },
  });
  await writeFile(path.join(target, 'blessing_preview_lantern_small.png'), 'obsolete hidden cover');
  plugin.stageAndroidWidgetCovers(target);
  const names = (await readdir(target)).filter(name => name.endsWith('.png'));
  assert.deepEqual(names.sort(), [...expected.keys()].sort());
  for (const [name, sha256] of expected) {
    const bytes = await readFile(path.join(target, name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, name);
  }
});

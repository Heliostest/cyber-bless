import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { APP_HIDDEN_SCENE_IDS, builtInScenes, isSceneVisibleInApp, WISH_SCENE_IDS } from '../packages/core/src/daily-scenes.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const directory = path.join(root, 'assets/widgets/today');
const visibleScenes = builtInScenes.filter(isSceneVisibleInApp);

test('every visible scene and generic fallback has matching real-rendered covers and stages byte-identical Android drawables', async t => {
  const manifest = JSON.parse(await readFile(path.join(directory, 'manifest.json'), 'utf8'));
  assert.equal(manifest.renderer, 'project-threejs-scenes');
  assert.deepEqual(manifest.scenes.map(s => s.id).sort(), visibleScenes.map(s => s.id).sort());
  for (const hiddenId of APP_HIDDEN_SCENE_IDS) {
    assert.ok(!manifest.scenes.some(scene => scene.id === hiddenId), `hidden scene ${hiddenId} must not appear in widget manifest`);
  }
  const nativeCatalog = JSON.parse(await readFile(path.join(root,
    'apps/mobile-expo/modules/blessing-widgets/android/src/test/resources/widget-catalog.json'), 'utf8'));
  assert.deepEqual(nativeCatalog, builtInScenes.map(scene => ({
    id: scene.id, title: scene.title, category: WISH_SCENE_IDS.includes(scene.id) ? 'wish' : 'blessing',
  })));
  const catalogSource = await readFile(path.join(root,
    'apps/mobile-expo/modules/blessing-widgets/android/src/main/java/com/helio/blessingwidgets/WidgetCatalog.kt'), 'utf8');
  for (const hiddenId of APP_HIDDEN_SCENE_IDS) {
    assert.ok(!catalogSource.includes(`R.drawable.blessing_preview_${hiddenId.replaceAll('-', '_')}_`),
      `WidgetCatalog.kt cover() must not reference hidden drawable for ${hiddenId}`);
  }
  for (const ignoreFile of ['.gitignore', '.easignore']) {
    const rules = (await readFile(path.join(root, ignoreFile), 'utf8')).split(/\r?\n/).map(line => line.trim());
    assert.ok(rules.includes('apps/mobile-expo/modules/blessing-widgets/android/src/main/res/drawable-nodpi/'),
      `${ignoreFile} must ignore generated Android drawable-nodpi widget covers`);
  }

  const stagedAndroid = await mkdtemp(path.join(tmpdir(), 'blessing-android-covers-'));
  t.after(() => rm(stagedAndroid, { recursive: true, force: true }));
  const { stageAndroidWidgetCovers } = require('../apps/mobile-expo/plugins/withWidgetSceneVisibility.cjs');
  stageAndroidWidgetCovers(stagedAndroid);

  const expectedSourceFiles = new Set();
  const expectedAndroidFiles = new Set();
  for (const scene of manifest.scenes) {
    assert.equal(scene.engine, visibleScenes.find(s => s.id === scene.id).engine);
    for (const [size, width, height] of [['small', 600, 600], ['medium', 1280, 600], ['large', 1200, 1200]]) {
      const item = scene[size];
      expectedSourceFiles.add(item.file);
      const bytes = await readFile(path.join(directory, item.file));
      assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
      assert.equal(bytes.readUInt32BE(16), width);
      assert.equal(bytes.readUInt32BE(20), height);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), item.sha256);
      const androidFile = `blessing_preview_${scene.id.replaceAll('-', '_')}_${size}.png`;
      expectedAndroidFiles.add(androidFile);
      const native = await readFile(path.join(stagedAndroid, androidFile));
      assert.ok(native.equals(bytes), `${scene.id}/${size} differs between platforms`);
      assert.ok(item.webgl === true, 'capture must confirm a real WebGL render');
    }
  }
  for (const size of ['small', 'medium', 'large']) {
    const genericFile = `generic-${size}.png`;
    expectedSourceFiles.add(genericFile);
    const generic = await readFile(path.join(directory, genericFile));
    assert.ok(generic.equals(await readFile(path.join(directory, `woodfish-${size}.png`))));
    const androidGeneric = `blessing_preview_generic_${size}.png`;
    expectedAndroidFiles.add(androidGeneric);
    const native = await readFile(path.join(stagedAndroid, androidGeneric));
    assert.ok(generic.equals(native), `generic/${size} differs between platforms`);
  }
  const actualSourcePngs = (await readdir(directory)).filter(name => name.endsWith('.png'));
  assert.deepEqual(actualSourcePngs.sort(), [...expectedSourceFiles].sort(), 'assets/widgets/today must contain only visible scenes and generic covers');
  const actualAndroidPngs = (await readdir(stagedAndroid)).filter(name => name.endsWith('.png'));
  assert.deepEqual(actualAndroidPngs.sort(), [...expectedAndroidFiles].sort(), 'staged Android covers must contain only visible scenes and generic covers');
});

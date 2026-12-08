import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { builtInScenes } from '../packages/core/src/daily-scenes.ts';
const allIds = builtInScenes.map(scene => scene.id);
const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const { transformSync } = require('@babel/core');
function setup({ gate = Promise.resolve(), failOnce = false } = {}) {
  const files = new Map(), copies = [];
  const manifest = JSON.parse(readFileSync(path.join(root, 'assets/widgets/today/manifest.json'), 'utf8'));
  class Directory {
    constructor(...parts) { const [first, ...rest] = parts.map(p => p.uri ?? p); this.uri = [first.replace(/\/$/, ''), ...rest].join('/'); }
    create() {}
  }
  class File extends Directory {
    get exists() { return files.has(this.uri); }
    get size() { return files.get(this.uri) ?? 0; }
    delete() { files.delete(this.uri); }
    async copy(target) { copies.push(target.uri); await gate; files.set(target.uri, 100); if (failOnce) { failOnce = false; throw Error('copy failed'); } }
    async move(target) { files.set(target.uri, this.size); this.delete(); }
  }
  const cache = new Map();
  function compile(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const instance = { exports: {} }; cache.set(filename, instance);
    const code = transformSync(readFileSync(filename, 'utf8'), { filename, configFile: false, babelrc: false,
      presets: [require.resolve('babel-preset-expo')], caller: { name: 'metro', platform: 'ios', isDev: false, bundler: 'metro', supportsStaticESM: false } }).code;
    const mockedRequire = name => {
      if (name.startsWith('@babel/runtime/')) return require(name);
      if (name === 'expo-asset') return { Asset: { fromModule: id => ({ downloadAsync: async () => ({ localUri: `file:///asset/${id}`, }) }) } };
      if (name === 'expo-file-system') return { Directory, File };
      if (name.endsWith('.png')) return name;
      if (name.endsWith('assets/widgets/today/manifest.json')) return manifest;
      if (name.startsWith('.')) return compile(path.resolve(path.dirname(filename), `${name}.ts`));
      throw Error(`Unexpected image helper dependency: ${name}`);
    };
    vm.runInNewContext(code, { module: instance, exports: instance.exports, require: mockedRequire });
    return instance.exports;
  }
  return { ...compile(path.join(root, 'apps/mobile-expo/widget-images.ts')), files, copies, manifest };
}
test('copies all three sizes to versioned App Group paths before returning, then reuses them', async () => {
  let release;
  const context = setup({ gate: new Promise(resolve => { release = resolve; }) });
  let complete = false;
  const pending = context.prepareWidgetImages('file:///group/ExpoWidgets', allIds).then(paths => { complete = true; return paths; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(complete, false);
  release();
  const paths = await pending;
  assert.deepEqual(Object.keys(paths).sort(), [...builtInScenes.map(scene => scene.id), 'generic'].sort());
  assert.equal(context.copies.length, builtInScenes.length * 3);
  assert.equal(paths.generic.small, paths.woodfish.small);
  assert.match(paths.crane.small, /^file:\/\/\/group\/ExpoWidgets\/covers\/[a-f0-9]{64}-crane-small\.png$/);
  assert.ok(paths.crane.medium.endsWith('crane-medium.png'));
  assert.ok(paths.crane.large.endsWith('crane-large.png'));
  assert.equal([...context.files.keys()].filter(uri => uri.endsWith('.tmp')).length, 0);
  await context.prepareWidgetImages('file:///group/ExpoWidgets', allIds);
  assert.equal(context.copies.length, builtInScenes.length * 3);
  context.manifest.revision = 'updated';
  context.manifest.scenes.find(s => s.id === 'crane').small.sha256 = '1'.repeat(64);
  const updated = await context.prepareWidgetImages('file:///group/ExpoWidgets', allIds);
  assert.equal(context.copies.length, builtInScenes.length * 3 + 1);
  assert.notEqual(updated.crane.small, paths.crane.small);
  assert.equal(updated.crane.medium, paths.crane.medium);
  assert.equal(updated.woodfish.small, paths.woodfish.small);
  assert.ok(context.files.has(paths.crane.small));
});
test('a failed copy leaves no partial final image and allows the next refresh to retry', async () => {
  const context = setup({ failOnce: true });
  await assert.rejects(context.prepareWidgetImages('file:///group/ExpoWidgets', ['crane']), /copy failed/);
  assert.equal(context.files.size, 0);
  const paths = await context.prepareWidgetImages('file:///group/ExpoWidgets', ['crane', 'crane']);
  assert.ok(context.files.has(paths.generic.small));
  assert.deepEqual(Object.keys(paths).sort(), ['crane', 'generic']);
  assert.equal(context.files.size, 6);
  const next = await context.prepareWidgetImages('file:///group/ExpoWidgets', ['crane', 'woodfish', 'furin-wind-chime']);
  assert.equal(next.crane.small, paths.crane.small);
  assert.equal(next.woodfish.small, paths.generic.small);
  assert.equal(context.files.size, 9);
});

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { refreshWidgetPreviews, withWidgetPreviewLock } from './render-widget-previews.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const sizes = [['small', 600, 600], ['medium', 1280, 600], ['large', 1200, 1200]];
async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'widget-render-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const catalog = ['woodfish', 'crane'].map(id => ({ id, engine: id + '@1' }));
  const revisions = new Map(catalog.map(({ id }) => [id, digest(id)]));
  const captures = [];
  const images = new Map();
  async function capture(scenes, onImage, onScene) {
    for (const scene of scenes) {
      captures.push(scene.id);
      for (const [size, width, height] of sizes) {
        const color = '#' + revisions.get(scene.id).slice(0, 6);
        const key = color + size;
        if (!images.has(key)) images.set(key, await sharp({ create: { width, height, channels: 3, background: color } }).png().toBuffer());
        const bytes = images.get(key);
        await onImage(scene, size, bytes, { file: scene.id + '-' + size + '.png', width, height, sha256: digest(bytes), webgl: true });
      }
      await onScene(scene);
    }
  }
  const metadata = () => new Map([['catalog.txt', catalog.map(scene => scene.id).join('\n')]]);
  const options = { directory, catalog, inputs: async () => new Map(revisions), metadata, capture };
  return { ...options, captures, revisions, run: extras => refreshWidgetPreviews({ ...options, ...extras }),
    source: id => path.join(directory, 'assets/widgets/today', id + '-small.png'),
    android: id => path.join(directory, 'apps/mobile-expo/modules/blessing-widgets/android/src/main/res/drawable-nodpi', 'blessing_preview_' + id + '_small.png') };
}

test('renderer checks without writes, updates one changed scene and repairs copies without a browser', async t => {
  const f = await fixture(t);
  await assert.rejects(f.run({ check: true }), /need rendering/);
  assert.equal(f.captures.length, 0);
  await assert.rejects(readFile(f.source('woodfish')), { code: 'ENOENT' });
  const initial = await f.run();
  assert.deepEqual(initial.rendered, ['woodfish', 'crane']);
  assert.deepEqual(await f.run(), { changed: 0, rendered: [], revision: initial.revision });
  const previousCrane = await readFile(f.source('crane'));
  f.revisions.set('woodfish', digest('new'));
  await assert.rejects(f.run({ check: true }), /need rendering.*woodfish/);
  const update = await f.run();
  assert.deepEqual(update.rendered, ['woodfish']);
  assert.notEqual(update.revision, initial.revision);
  const woodfish = await readFile(f.source('woodfish'));
  assert.deepEqual(await readFile(f.source('generic')), woodfish);
  assert.deepEqual(await readFile(f.android('generic')), woodfish);
  assert.deepEqual(await readFile(f.source('crane')), previousCrane);
  await writeFile(f.source('woodfish'), 'damaged iOS source');
  await writeFile(f.android('crane'), 'damaged Android source');
  await assert.rejects(f.run({ check: true }), /differs/);
  assert.equal(await readFile(f.source('woodfish'), 'utf8'), 'damaged iOS source');
  assert.deepEqual(await f.run(), { changed: 2, rendered: [], revision: update.revision });
  assert.deepEqual(await readFile(f.source('woodfish')), woodfish);
  assert.deepEqual(await readFile(f.android('crane')), previousCrane);
  assert.equal((await f.run({ check: true })).changed, 0);
  assert.deepEqual((await f.run({ all: true })).rendered, ['woodfish', 'crane']);
  f.catalog.pop();
  f.revisions.delete('crane');
  assert.deepEqual((await f.run()).rendered, []);
  await assert.rejects(readFile(f.source('crane')), { code: 'ENOENT' });
  await assert.rejects(readFile(f.android('crane')), { code: 'ENOENT' });
  assert.equal(await readFile(path.join(f.directory, 'catalog.txt'), 'utf8'), 'woodfish');
});

test('interrupted captures leave the published set intact and a retry reuses completed scenes', async t => {
  const f = await fixture(t);
  await f.run();
  const previous = await readFile(f.source('woodfish'));
  for (const scene of f.catalog) f.revisions.set(scene.id, digest('updated ' + scene.id));
  await assert.rejects(f.run({ capture: async (scenes, onImage, onScene) => {
    await f.capture(scenes.slice(0, 1), onImage, onScene);
    throw Error('browser interrupted');
  }}), /interrupted/);
  assert.deepEqual(await readFile(f.source('woodfish')), previous);
  const staged = path.join(f.directory, 'artifacts/widget-preview-staging');
  assert.ok((await readdir(path.join(staged, 'woodfish', f.revisions.get('woodfish')))).includes('record.json'));
  await assert.rejects(f.run({ check: true }), /need rendering/);
  assert.deepEqual((await f.run()).rendered, ['crane']);
  await assert.rejects(readdir(staged), { code: 'ENOENT' });
  assert.notDeepEqual(await readFile(f.source('woodfish')), previous);
  assert.equal((await f.run({ check: true })).changed, 0);
});

test('a live edit invalidates only its scene checkpoint, including when earlier inputs are restored', async t => {
  const f = await fixture(t);
  const original = f.revisions.get('crane');
  await assert.rejects(f.run({ capture: async (scenes, onImage, onScene) => {
    await f.capture(scenes.slice(0, 1), onImage, onScene);
    f.revisions.set('crane', digest('editing during capture'));
    await f.capture(scenes.slice(1), onImage, onScene);
  }}), /inputs changed/);
  await assert.rejects(readFile(f.source('woodfish')), { code: 'ENOENT' });
  f.revisions.set('crane', original);
  assert.deepEqual((await f.run()).rendered, ['crane']);
});

test('a second renderer acquires the same checkout only after the first releases it', async t => {
  const { directory } = await fixture(t);
  const order = [];
  let allowFirst, notifyFirst;
  const firstEntered = new Promise(resolve => { notifyFirst = resolve; });
  const releaseFirst = new Promise(resolve => { allowFirst = resolve; });
  const first = withWidgetPreviewLock(directory, async () => {
    order.push('first'); notifyFirst(); await releaseFirst;
    order.push('released'); throw Error('render failed');
  });
  await firstEntered;
  try {
    await assert.rejects(withWidgetPreviewLock(directory, () => assert.fail(), 0), /Timed out/);
    const second = withWidgetPreviewLock(directory, () => order.push('second'));
    allowFirst();
    await assert.rejects(first, /render failed/);
    await second;
  } finally { allowFirst(); }
  assert.deepEqual(order, ['first', 'released', 'second']);
});

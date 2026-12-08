import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { widgetPreviewInputs } from './widget-preview-inputs.mjs';

test('only affected widget covers go stale for scene code, a shared material, assets and capture changes', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'widget-inputs-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const write = async (file, data) => {
    const target = path.join(root, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
  };
  const catalog = ['a', 'b', 'woodfish'].map(id => ({ id, engine: id + '@1' }));
  for (const name of ['scripts/widget-preview-capture.mjs', 'scripts/widget-preview/scene.ts',
    'packages/scenes/src/scene-localization.ts', 'packages/scene-runtime/src/index.ts',
    'scripts/publish-scene-content.mjs', 'packages/app/src/woodfish-scene.ts', 'packages/app/src/procedural-scene.ts']) {
    await write(name, 'export {};\n');
  }
  await write('scripts/widget-preview/index.html', '<div id="stage"></div>\n');
  await write('packages/app/src/style.css', '@import "./stage.css";\n');
  await write('packages/app/src/stage.css', '#stage { background: white; }\n');
  await write('packages/app/src/scene-engines.ts', `const engines={
    'a@1':()=>import('./procedural-scene'), 'b@1':()=>import('./procedural-scene'),
    'woodfish@1':()=>import('./woodfish-scene') };`);
  await write('packages/scenes/src/registry.ts', `function load(id) {switch(id) {
    case 'a': return import('./a'); case 'b': return import('./b'); }}`);
  await write('packages/scenes/src/a/index.ts', "import '../material';\n");
  await write('packages/scenes/src/b/index.ts', "import '../material';\n");
  await write('packages/scenes/src/material.ts', 'export const color = 1;\n');
  await write('packages/app/src/content.tsx', "import '../../content/src/bundled';\n");
  await write('packages/content/src/bundled.ts', 'export const sha = 1;\n');
  await write('content/woodfish/bundled.json', '{}');
  const model = 'assets/woodfish/blender-v2/woodfish.glb';
  await write(model, Buffer.from([1, 2, 3]));
  await write('assets/environments/kloppenheim-06-sky-1k.hdr', Buffer.from([1]));
  const tree = 'assets/environments/trees/simple-tree/toona-';
  for (const size of ['round', 'cluster']) {
    await write(tree + size + '.glb', Buffer.from([1]));
  }
  await write('package-lock.json', JSON.stringify({ packages: {} }));

  const calculate = () => widgetPreviewInputs({ root, scenes: catalog });
  const changed = (before, after) => [...after.keys()].filter(id => before.get(id) !== after.get(id)).sort();
  const original = await calculate();
  assert.equal(original.size, 3);
  for (const value of original.values()) assert.match(value, /^[a-f0-9]{64}$/);
  await write('packages/scenes/src/a/index.ts', "import '../material';\r\n");
  await write('scripts/widget-preview/index.html', '<div id="stage"></div>\r\n');
  assert.deepEqual(await calculate(), original);
  await write('packages/scenes/src/a/index.ts', "import '../material'; export const prop = 42;\n");
  const edited = await calculate();
  assert.deepEqual(changed(original, edited), ['a']);
  await write('packages/scenes/src/material.ts', 'export const color = 2;\n');
  const material = await calculate();
  assert.deepEqual(changed(edited, material), ['a', 'b']);
  await write(model, Buffer.from([1, 2, 4]));
  const rebuilt = await calculate();
  assert.deepEqual(changed(material, rebuilt), ['woodfish']);
  await write('packages/content/src/bundled.ts', 'export const sha = 2;\n');
  assert.deepEqual(await calculate(), rebuilt);
  await write(tree + 'round.glb', Buffer.from([2]));
  const replanted = await calculate();
  assert.deepEqual(changed(rebuilt, replanted), ['woodfish']);
  await write('packages/app/src/stage.css', '#stage { background: red; }\n');
  const restyled = await calculate();
  assert.deepEqual(changed(replanted, restyled), ['a', 'b', 'woodfish']);
  await write('scripts/widget-preview-capture.mjs', 'export const frames = 3;\n');
  assert.deepEqual(changed(restyled, await calculate()), ['a', 'b', 'woodfish']);
});

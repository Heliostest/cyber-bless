import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import plugin from '../apps/mobile-expo/plugins/withWidgetSceneVisibility.cjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'assets/widgets/today');

test('the extension resource bundle includes the exact current cover for each scene and family', async t => {
  const target = await mkdtemp(path.join(tmpdir(), 'blessing-widget-resources-'));
  t.after(() => rm(target, { recursive: true, force: true }));
  const { scenes } = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));
  const expected = new Map();
  for (const scene of scenes) {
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

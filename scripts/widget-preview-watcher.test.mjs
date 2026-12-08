import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { watchWidgetPreviews } from './watch-widget-previews.mjs';

test('an edit during a dev capture is picked up, while generated covers do not trigger another pass', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'widget-preview-watch-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const workspaces = ['app', 'scenes', 'scene-runtime', 'gestures', 'shared', 'content', 'core', 'i18n', 'runtime'];
  for (const directory of [
    ...workspaces.map(name => `packages/${name}/src`), 'scripts/widget-preview',
    'assets/environments', 'assets/woodfish', 'assets/widgets/today', 'content/woodfish',
  ]) await mkdir(path.join(root, directory), { recursive: true });
  // Hold the first real child process open so the edit lands during generation.
  await writeFile(path.join(root, 'scripts/render-widget-previews.mjs'), `
    import { appendFile, stat } from 'node:fs/promises';
    import { setTimeout as delay } from 'node:timers/promises';
    await appendFile('runs', 'start\\n');
    while (!await stat('release').then(() => true, () => false)) await delay(25);
    await appendFile('runs', 'end\\n');
  `);
  const readRuns = () => readFile(path.join(root, 'runs'), 'utf8').catch(() => '');
  async function waitForRuns(expected) {
    for (let attempt = 0; attempt < 200; attempt++) {
      if (await readRuns() === expected) return;
      await delay(50);
    }
    assert.equal(await readRuns(), expected);
  }
  const stop = watchWidgetPreviews(root);
  try {
    await waitForRuns('start\n');
    await writeFile(path.join(root, 'packages/scenes/src/example.ts'), 'new model');
    await delay(900);
    await writeFile(path.join(root, 'release'), '');
    const finished = 'start\nend\nstart\nend\n';
    await waitForRuns(finished);
    await writeFile(path.join(root, 'assets/widgets/today/example-small.png'), 'generated');
    await writeFile(path.join(root, 'packages/app/src/scene-testing-revisions.generated.ts'), 'generated');
    await delay(1100);
    assert.equal(await readRuns(), finished);
  } finally { stop(); }
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_PROMO_ROOT,
  REPO_ROOT,
  assertBrandAndReplyCompliance,
  assertNoForbiddenTokens,
  assertOutputDirectoryGitIgnored,
  formatDeliverableBaseName,
  loadPromoCatalog,
  loadPromoConfigs,
} from './catalog.mjs';

test('catalog loads all 91 visible rituals with non-empty audited English and Chinese copy', () => {
  const catalog = loadPromoCatalog();
  assert.equal(catalog.length, 91);
  for (const item of catalog) {
    assert.ok(item.visibleInApp, `${item.id} must be visible in App`);
    assert.ok(item.zhTitle.length > 0, `${item.id} missing zhTitle`);
    assert.ok(item.enTitle.length > 0, `${item.id} missing enTitle`);
    assert.ok(item.zhNarrative.length > 20, `${item.id} missing zhNarrative`);
    assert.ok(item.enNarrative.length > 30, `${item.id} missing enNarrative`);
    assert.ok(item.steps >= 3, `${item.id} unexpected step count ${item.steps}`);
  }
});

test('sample set rituals all exist in visible catalog with expected stages and step counts', () => {
  const { sampleSets, videoSpec } = loadPromoConfigs();
  const catalog = new Map(loadPromoCatalog().map((entry) => [entry.id, entry]));
  assert.deepEqual(sampleSets.sets.samples, [
    'crane',
    'woodfish',
    'furin-wind-chime',
    'floating-lantern-loy-krathong',
    'lam-tsuen-wishing-tree',
    'tibetan-water-bowls',
  ]);
  for (const id of sampleSets.sets.samples) {
    assert.ok(catalog.has(id), `Sample ${id} missing from visible catalog`);
  }
  assert.equal(catalog.get('floating-lantern-loy-krathong').stage, 'night');
  assert.equal(catalog.get('crane').stage, 'day');
  assert.equal(catalog.get('woodfish').steps, 12);
  assert.equal(catalog.get('furin-wind-chime').steps, 5);
  assert.equal(catalog.get('tibetan-water-bowls').steps, 9);

  // Tentative 19.5:9 default and unconfirmed 9:16 preset
  assert.equal(videoSpec.defaultAspect, 'iphone-19.5x9');
  assert.equal(videoSpec.aspects['iphone-19.5x9'].width, 1080);
  assert.equal(videoSpec.aspects['iphone-19.5x9'].height, 2340);
  assert.equal(videoSpec.aspects['vertical-9x16'].width, 1080);
  assert.equal(videoSpec.aspects['vertical-9x16'].height, 1920);
  assert.equal(videoSpec.burnSubtitlesIntoVideo, false);
});

test('brand and reply compliance rejects legacy name and non-iOS tokens', () => {
  const { bookends, copyTemplates } = loadPromoConfigs();
  assertBrandAndReplyCompliance(bookends, copyTemplates);
  assert.throws(() => assertNoForbiddenTokens('欢迎下载一日一念体验'), /Forbidden token/);
  assert.throws(
    () =>
      assertBrandAndReplyCompliance(bookends, {
        ...copyTemplates,
        reply: { ...copyTemplates.reply, enPrimary: 'Download on Android and iOS https://apps.apple.com/app/id6821271597' },
      }),
    /Forbidden token "Android"/,
  );
});

test('gitignore scopes strictly to /promo-videos/ and does not globally ignore *.mp4 elsewhere', () => {
  assert.equal(assertOutputDirectoryGitIgnored(DEFAULT_PROMO_ROOT), DEFAULT_PROMO_ROOT);
  assert.equal(
    assertOutputDirectoryGitIgnored(path.join(DEFAULT_PROMO_ROOT, 'samples', 'videos')),
    path.join(DEFAULT_PROMO_ROOT, 'samples', 'videos'),
  );
  // Tracked source tree must NOT ignore .mp4 globally (Rule H).
  const checkSourceMp4 = spawnSync('git', ['check-ignore', '-q', 'scripts/promo-video/not-ignored.mp4'], {
    cwd: REPO_ROOT,
  });
  assert.notEqual(checkSourceMp4.status, 0, '.gitignore must not globally ignore *.mp4 outside /promo-videos/');
  assert.throws(
    () => assertOutputDirectoryGitIgnored(path.join(REPO_ROOT, 'scripts', 'promo-video')),
    /Refusing to write promo videos to unignored repository path/,
  );
});

test('deliverable filenames preserve order, Chinese title, and sceneId safely', () => {
  assert.equal(
    formatDeliverableBaseName({ index: 91, zhTitle: '折一只纸鹤', id: 'crane', sampleIndex: 1 }),
    'sample-01_折一只纸鹤_crane',
  );
  assert.equal(
    formatDeliverableBaseName({ index: 87, zhTitle: '风铃一响', id: 'furin-wind-chime' }),
    '087_风铃一响_furin-wind-chime',
  );
});

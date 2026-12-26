import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPromoCatalog, loadPromoConfigs } from './catalog.mjs';
import { buildRitualCopyData, formatSingleRitualCopyMarkdown } from './copy/render-copy.mjs';
import { buildNarrativeSrt, splitEnglishSentences } from './editor/srt-generator.mjs';

test('English sentence splitter preserves St. abbreviation and splits narrative cleanly', () => {
  const catalog = new Map(loadPromoCatalog().map((r) => [r.id, r]));
  const brat = catalog.get('brat-bride-cloth');
  const sentences = splitEnglishSentences(brat.enNarrative);
  assert.ok(sentences.length >= 3);
  assert.ok(
    sentences.every((s) => s !== 'Ireland celebrates St.'),
    'Must not split after St. abbreviation',
  );
});

test('SRT generator keeps all cue timestamps strictly within ritual body window', () => {
  const catalog = new Map(loadPromoCatalog().map((r) => [r.id, r]));
  const crane = catalog.get('crane');
  const srt = buildNarrativeSrt({
    narrative: crane.enNarrative,
    locale: 'en',
    introSeconds: 1.8,
    bodyDurationSeconds: 12.4,
  });

  const times = [...srt.matchAll(/(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})/g)];
  assert.ok(times.length >= 2, 'Expected multiple SRT cues from narrative sentences');

  const toSec = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;
  for (const match of times) {
    const start = toSec(match[1], match[2], match[3], match[4]);
    const end = toSec(match[5], match[6], match[7], match[8]);
    assert.ok(start >= 1.8, `Cue starts inside intro (${start}s < 1.8s)`);
    assert.ok(end <= 1.8 + 12.4, `Cue leaks into outro (${end}s > 14.2s)`);
    assert.ok(end > start, 'Cue end must exceed start');
  }
});

test('copy exporter puts English post body first, includes iOS search + link, and excludes non-iOS text', () => {
  const { bookends, copyTemplates } = loadPromoConfigs();
  const crane = loadPromoCatalog().find((r) => r.id === 'crane');
  const copyData = buildRitualCopyData({
    ritual: crane,
    copyTemplates,
    bookendsConfig: bookends,
  });
  const md = formatSingleRitualCopyMarkdown({
    ritual: crane,
    baseName: 'sample-01_折一只纸鹤_crane',
    copyData,
  });

  const enPos = md.indexOf('Post Body — English Primary');
  const zhPos = md.indexOf('帖子正文 — 中文对照');
  assert.ok(enPos > 0 && zhPos > enPos, 'English post body must precede Chinese reference');
  assert.ok(copyData.enReply.includes('One Day, One Wish'));
  assert.ok(copyData.enReply.includes('一日一愿'));
  assert.ok(copyData.enReply.includes('https://apps.apple.com/app/id6821271597'));
  assert.ok(!copyData.enReply.includes('一日一念'));
  assert.ok(!/android|安卓/i.test(md));
});

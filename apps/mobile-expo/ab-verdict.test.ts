import { describe, expect, it } from 'vitest';
import { builtInScenes } from '@wbr/core/daily-scenes';
import { SUPPORTED_LOCALES } from '@wbr/i18n/locales';
import { buildVerdict, recordTrial, shareVerdictText } from './ab-verdict';
import { debugCopy } from './debug-copy';
import { sceneTitle, searchScenes } from './debug-scenes';

const info = {
  platform: 'ios', osVersion: '17.5', model: 'iPhone', appVersion: '1.0.2', buildNumber: '24',
  updateSourceCommit: 'a'.repeat(40), updateId: 'update-id',
} as const;
const time = new Date('2026-12-13T00:01:02Z');
const first = recordTrial(undefined, 'paper-pinwheel', 'A');
const trial = recordTrial(first, 'paper-pinwheel', 'B');
const input = { ...trial, sceneTitle: sceneTitle('en', trial.sceneId), verdict: 'B' as const };

describe('native scene comparison', () => {
  it('tracks unique variants in trial order and never transfers trials across scenes', () => {
    expect(recordTrial(trial, trial.sceneId, 'A').variantsTried).toEqual(['A', 'B']);
    expect(recordTrial(trial, 'crane', 'B').variantsTried).toEqual(['B']);
    expect(first.variantsTried).toEqual(['A']);
  });

  it('sends only the contracted fields, including actual release provenance', () => {
    const payload = buildVerdict({ ...input, note: '  Missed a tap  ', tags: ['touch-tolerance', 'touch-tolerance'] }, info, time);
    expect(payload).toEqual({
      kind: 'cyber-bless-ab-verdict', sceneId: 'paper-pinwheel', sceneTitle: input.sceneTitle,
      verdict: 'B', tags: ['touch-tolerance'], note: 'Missed a tap', variantsTried: ['A', 'B'],
      currentVariant: 'B', device: { platform: 'ios', osVersion: '17.5', model: 'iPhone' },
      appVersion: '1.0.2', commit: info.updateSourceCommit, timestamp: '2026-12-13T00:01:02.000Z',
    });
    const shared = shareVerdictText(payload, debugCopy.en);
    for (const part of [input.sceneTitle, input.sceneId, 'B is better', 'A / B', 'Touch tolerance',
      'Missed a tap', 'iPhone', '17.5', info.appVersion, info.updateSourceCommit, payload.timestamp]) {
      expect(shared).toContain(part);
    }
  });

  it('supports one variant, omitted fields and an embedded build with no known commit', () => {
    const payload = buildVerdict({ ...input, ...first, verdict: 'both-bad' },
      { ...info, model: undefined, updateSourceCommit: undefined });
    expect(payload).toMatchObject({ note: '', tags: [], variantsTried: ['A'], currentVariant: 'A', commit: null });
    expect(payload.device).not.toHaveProperty('model');
    expect(shareVerdictText(payload, debugCopy['zh-Hans'])).toContain('都有问题');
  });

  it.each(SUPPORTED_LOCALES)('searches the whole bundled catalog in %s, including hidden paper scenes', locale => {
    const scenes = searchScenes(locale, '');
    expect(scenes.map(scene => scene.id)).toEqual(builtInScenes.map(scene => scene.id));
    expect(scenes.every(scene => !!scene.title && scene.title !== scene.id)).toBe(true);
    const [pinwheel] = searchScenes(locale, 'PAPER-PINWHEEL');
    expect(searchScenes(locale, pinwheel.title)).toContainEqual(pinwheel);
    expect(searchScenes(locale, 'no-such-ritual')).toEqual([]);
  });
});

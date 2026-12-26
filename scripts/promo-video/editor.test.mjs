import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAtempoChain } from './editor/audio-mixer.mjs';
import { buildBodyEditPlan } from './editor/timeline-cutter.mjs';

test('timeline cutter keeps 10..14s ritual untouched at 1.0x', () => {
  const plan = buildBodyEditPlan({
    sceneId: 'furin-wind-chime',
    rawDurationSec: 11.8,
    steps: [],
    events: [],
  });
  assert.equal(plan.segments.length, 1);
  assert.equal(plan.segments[0].speed, 1.0);
  assert.equal(plan.padTailSec, 0);
  assert.equal(plan.editedBodyDurationSec, 11.8);
});

test('timeline cutter condenses >14s multi-step ritual smoothly into [10, 14]s while preserving 1.0x opening & finale', () => {
  const plan = buildBodyEditPlan({
    sceneId: 'tibetan-water-bowls',
    rawDurationSec: 17.4,
    steps: Array.from({ length: 9 }, (_, i) => ({
      index: i + 1,
      startSec: 0.9 + i * 1.65,
      endSec: 0.9 + (i + 1) * 1.65,
    })),
    events: [{ name: 'post_complete_start', timeSec: 15.8 }],
  });
  assert.ok(
    plan.editedBodyDurationSec >= 10.0 && plan.editedBodyDurationSec <= 14.0,
    `Expected edited body within [10, 14]s, got ${plan.editedBodyDurationSec}`,
  );
  assert.equal(plan.segments[0].speed, 1.0);
  assert.equal(plan.segments.at(-1).speed, 1.0);
});

test('timeline cutter gently expands <10s ritual to reach >= 10.0s minimum body duration', () => {
  const plan = buildBodyEditPlan({
    sceneId: 'quick-ritual',
    rawDurationSec: 8.2,
    steps: [],
    events: [],
  });
  assert.ok(
    plan.editedBodyDurationSec >= 10.0 && plan.editedBodyDurationSec <= 14.0,
    `Expected expanded body within [10, 14]s, got ${plan.editedBodyDurationSec}`,
  );
});

test('atempo chain stays within FFmpeg [0.5, 2.0] stage bounds', () => {
  assert.equal(buildAtempoChain(1.0), '');
  assert.equal(buildAtempoChain(1.35), 'atempo=1.3500');
  assert.equal(buildAtempoChain(2.4), 'atempo=2.0,atempo=1.2000');
});

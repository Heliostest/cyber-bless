import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from '../catalog.mjs';

export function ensureBgmSlotDirectory(audioMixConfig) {
  const slotDir = path.resolve(REPO_ROOT, audioMixConfig.bgm.slotDir);
  fs.mkdirSync(slotDir, { recursive: true });
  const readmePath = path.join(slotDir, 'README.txt');
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(
      readmePath,
      [
        'Suno BGM Slot for One Day, One Wish (一日一愿) Promo Videos',
        '===========================================================',
        'Drop your Suno background music file here (git-ignored):',
        '  - default.wav / default.mp3 / default.m4a  (used for all rituals)',
        '  - day.wav / day.mp3                        (optional override for day-stage rituals)',
        '  - night.wav / night.mp3                    (optional override for night-stage rituals)',
        '',
        'When this folder has no audio file, promo videos use natural ritual animation SFX only.',
        'After adding BGM, run `npm run promo:samples -- --stage edit` to remix without re-recording 3D scenes.',
        '',
      ].join('\n'),
      'utf8',
    );
  }
  return slotDir;
}

/**
 * Resolves an optional Suno BGM file for a ritual (`explicitBgmPath` -> stage candidate -> default candidate).
 * Returns `null` when the Suno BGM slot is empty (default F).
 */
export function resolveBgmForRitual({ audioMixConfig, stage = 'day', explicitBgmPath = null }) {
  if (explicitBgmPath) {
    const resolved = path.resolve(explicitBgmPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Specified --bgm file not found: ${resolved}`);
    }
    return resolved;
  }

  const slotDir = ensureBgmSlotDirectory(audioMixConfig);
  const stageCandidates = audioMixConfig.bgm?.candidates?.[stage] ?? [];
  const defaultCandidates = audioMixConfig.bgm?.candidates?.default ?? [];

  for (const rel of [...stageCandidates, ...defaultCandidates]) {
    const candidate = path.join(slotDir, rel);
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

export function buildAtempoChain(speed) {
  const s = Number(speed);
  if (!Number.isFinite(s) || Math.abs(s - 1.0) < 0.005) return '';
  // FFmpeg atempo accepts [0.5, 2.0] per stage
  const stages = [];
  let rem = s;
  while (rem > 2.0) {
    stages.push('atempo=2.0');
    rem /= 2.0;
  }
  while (rem < 0.5) {
    stages.push('atempo=0.5');
    rem /= 0.5;
  }
  stages.push(`atempo=${rem.toFixed(4)}`);
  return stages.join(',');
}

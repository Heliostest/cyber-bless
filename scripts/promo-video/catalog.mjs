import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLESSING_SCENE_IDS,
  WISH_SCENE_IDS,
  builtInScenes,
  isSceneVisibleInApp,
} from '../../packages/core/src/daily-scenes.ts';
import { sceneIntention } from '../../packages/core/src/scene-intentions.ts';
import { APP_STORE_URL } from '../../packages/core/src/scene-share.ts';
import { sceneStepCount } from '../../packages/core/src/scene-steps.ts';

export const PROMO_SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(PROMO_SCRIPT_DIR, '..', '..');
export const DEFAULT_PROMO_ROOT = path.join(REPO_ROOT, 'promo-videos');

/** Keep synchronized with packages/app/src/scene-placement.ts NIGHT_STAGE_SCENE_IDS. */
export const NIGHT_STAGE_SCENE_IDS = new Set([
  'lantern',
  'yeondeunghoe',
  'diya-oil-lamp',
  'votive-candle-catholic',
  'chinese-shadow-puppet',
  'brat-bride-cloth',
  'floating-lantern-loy-krathong',
]);

const wishSet = new Set(WISH_SCENE_IDS);
const blessingSet = new Set(BLESSING_SCENE_IDS);

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8'));
}

export function loadPromoConfigs() {
  const videoSpec = readJson('scripts/promo-video/config/video-spec.json');
  const bookends = readJson('scripts/promo-video/config/bookends.json');
  const audioMix = readJson('scripts/promo-video/config/audio-mix.json');
  const copyTemplates = readJson('scripts/promo-video/config/copy-templates.json');
  const sampleSets = readJson('scripts/promo-video/config/sample-sets.json');

  assertBrandAndReplyCompliance(bookends, copyTemplates);
  return { videoSpec, bookends, audioMix, copyTemplates, sampleSets };
}

export function assertNoForbiddenTokens(text, label = 'text', extraForbidden = []) {
  const forbidden = ['一日一念', ...extraForbidden];
  for (const token of forbidden) {
    if (typeof text === 'string' && text.includes(token)) {
      throw new Error(`Forbidden token "${token}" detected in ${label}`);
    }
  }
}

export function assertBrandAndReplyCompliance(bookends, copyTemplates) {
  if (bookends?.brand?.zhName !== '一日一愿' || copyTemplates?.brand?.zhName !== '一日一愿') {
    throw new Error('Brand zhName must be strictly "一日一愿"');
  }
  if (bookends?.brand?.enName !== 'One Day, One Wish' || copyTemplates?.brand?.enName !== 'One Day, One Wish') {
    throw new Error('Brand enName must be strictly "One Day, One Wish"');
  }
  if (copyTemplates?.brand?.appStoreUrl !== APP_STORE_URL) {
    throw new Error(`Expected App Store URL ${APP_STORE_URL}, got ${copyTemplates?.brand?.appStoreUrl}`);
  }
  const forbidden = copyTemplates?.brand?.forbiddenTokens ?? ['一日一念'];
  assertNoForbiddenTokens(JSON.stringify(bookends.intro), 'bookends.intro', ['一日一念']);
  assertNoForbiddenTokens(JSON.stringify(bookends.outro), 'bookends.outro', ['一日一念']);
  assertNoForbiddenTokens(copyTemplates.reply?.enPrimary ?? '', 'reply.enPrimary', forbidden);
  assertNoForbiddenTokens(copyTemplates.reply?.zhBackup ?? '', 'reply.zhBackup', forbidden);
  if (!copyTemplates.reply?.enPrimary?.includes(APP_STORE_URL)) {
    throw new Error('English primary reply must include the official iOS App Store URL');
  }
  if (!copyTemplates.reply?.zhBackup?.includes(APP_STORE_URL)) {
    throw new Error('Chinese backup reply must include the official iOS App Store URL');
  }
}

export function sanitizeFilenameSegment(raw) {
  return String(raw)
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, '-');
}

export function formatDeliverableBaseName({ index, zhTitle, id, sampleIndex }) {
  const safeZh = sanitizeFilenameSegment(zhTitle);
  const safeId = sanitizeFilenameSegment(id);
  if (typeof sampleIndex === 'number' && sampleIndex > 0) {
    return `sample-${String(sampleIndex).padStart(2, '0')}_${safeZh}_${safeId}`;
  }
  return `${String(index).padStart(3, '0')}_${safeZh}_${safeId}`;
}

export function loadPromoCatalog({ includeHidden = false } = {}) {
  const sceneSource = readJson('packages/i18n/src/scene-source.json');
  const enScenes = readJson('packages/i18n/src/catalogs/en/scenes.json');
  const enNarratives = readJson('packages/i18n/src/catalogs/en/narratives.json');

  const visibleEntries = builtInScenes.filter(isSceneVisibleInApp);
  const visibleOrder = new Map(visibleEntries.map((entry, idx) => [entry.id, idx + 1]));
  const entries = includeHidden ? builtInScenes : visibleEntries;

  return entries.map((entry, idx) => {
    const zhTitle = entry.title.trim();
    const zhNarrative = (entry.narrative ?? '').trim();
    const titleKey = sceneSource[zhTitle];
    const narrativeKey = sceneSource[zhNarrative];

    // Fallback prefix scan in case whitespace normalized differently
    const enTitle =
      (titleKey && enScenes[titleKey]) ||
      Object.entries(enScenes).find(([k]) => k.startsWith(`scene.${entry.id}.title.`))?.[1] ||
      zhTitle;
    const enNarrative =
      (narrativeKey && enNarratives[narrativeKey]) ||
      Object.entries(enNarratives).find(([k]) => k.startsWith(`scene.${entry.id}.narrative.`))?.[1] ||
      '';

    const intention = sceneIntention(entry.id) ?? null;
    const category = wishSet.has(entry.id)
      ? 'wish'
      : blessingSet.has(entry.id)
        ? 'blessing'
        : (intention?.kind ?? 'other');
    const stage = NIGHT_STAGE_SCENE_IDS.has(entry.id) ? 'night' : 'day';
    const steps = sceneStepCount(entry);
    const catalogIndex = visibleOrder.get(entry.id) ?? idx + 1;

    assertNoForbiddenTokens(zhTitle, `${entry.id}.zhTitle`);
    assertNoForbiddenTokens(zhNarrative, `${entry.id}.zhNarrative`);
    assertNoForbiddenTokens(enTitle, `${entry.id}.enTitle`);
    assertNoForbiddenTokens(enNarrative, `${entry.id}.enNarrative`);

    return {
      id: entry.id,
      index: catalogIndex,
      visibleInApp: isSceneVisibleInApp(entry),
      engine: entry.engine,
      traditionSlug: entry.traditionSlug ?? null,
      category,
      stage,
      steps,
      zhTitle,
      enTitle: enTitle.trim(),
      zhNarrative,
      enNarrative: enNarrative.trim(),
      intention,
    };
  });
}

/**
 * Ensures any output directory inside the repository is git-ignored so generated
 * videos and binary artifacts can never enter Git or Git LFS.
 */
export function assertOutputDirectoryGitIgnored(targetDir, repoRoot = REPO_ROOT) {
  const resolved = path.resolve(targetDir);
  const rel = path.relative(repoRoot, resolved);
  const insideRepo = rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
  if (!insideRepo) {
    throw new Error(
      `Promo outputs must remain under ${repoRoot} (got ${resolved})`,
    );
  }
  const probeTarget = path.join(resolved, '__git_ignore_probe__.mp4');
  const relProbe = path.relative(repoRoot, probeTarget).replaceAll('\\', '/');
  const check = spawnSync('git', ['check-ignore', '-q', relProbe], {
    cwd: repoRoot,
    stdio: 'ignore',
  });
  if (check.status !== 0) {
    throw new Error(
      `Refusing to write promo videos to unignored repository path: ${relProbe}. Output must be inside /promo-videos/ or another git-ignored directory.`,
    );
  }
  return resolved;
}

#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PROMO_ROOT,
  REPO_ROOT,
  assertOutputDirectoryGitIgnored,
  formatDeliverableBaseName,
  loadPromoCatalog,
  loadPromoConfigs,
} from './catalog.mjs';
import { captureRitualRaw } from './choreographer/auto-driver.mjs';
import { writeBatchCopySummaries, writeRitualCopyFile } from './copy/render-copy.mjs';
import { ensureBgmSlotDirectory, resolveBgmForRitual } from './editor/audio-mixer.mjs';
import { ensureBookends } from './editor/bookends-generator.mjs';
import { assemblePromoVideo } from './editor/ffmpeg-pipeline.mjs';
import { probeMediaFile, resolveFfmpeg } from './editor/ffmpeg-utils.mjs';
import { writeRitualSubtitles } from './editor/srt-generator.mjs';
import { buildBodyEditPlan } from './editor/timeline-cutter.mjs';
import { launchPromoBrowser, startPromoHarnessServer } from './harness/server.mjs';

function printUsage(stream = process.stdout) {
  stream.write(
    [
      'One Day, One Wish (一日一愿) — Batch Promo Video Production CLI',
      '',
      'Usage:',
      '  node scripts/promo-video/cli.mjs [options] [ritual-id ...]',
      '  npm run promo:samples',
      '  npm run promo:batch -- --concurrency 2',
      '',
      'Options:',
      '  --list                 List all 91 visible App rituals and exit',
      '  --check                Run environment, GPU, FFmpeg, brand, and gitignore preflight checks',
      '  --set <name>           Select preset set (samples, night, wish, blessing)',
      '  --all                  Select all 91 App-visible rituals in catalog order',
      '  --include-hidden       Allow hidden historical scenes when combined with --all or explicit IDs',
      '  --aspect <id>          Aspect preset: iphone-19.5x9 (default tentative, 1080x2340) or vertical-9x16 (1080x1920)',
      '  --stage <stage>        Pipeline stage: all (default), capture, edit, copy',
      '  --out <dir>            Output directory inside /promo-videos/ (default: promo-videos/samples for --set samples, else promo-videos/output)',
      '  --bgm <file>           Optional explicit Suno BGM file override',
      '  --concurrency <n>      Parallel ritual workers (1..4, default: 2)',
      '  --force                Re-capture and re-render even when cached outputs exist',
      '  --retry-failed         Re-run only failed rituals from the previous manifest in --out',
      '  --dry-run              Print execution plan without launching browser or FFmpeg',
      '  -h, --help             Show help',
      '',
    ].join('\n'),
  );
}

export function parseCliArgs(argv) {
  const opts = {
    list: false,
    check: false,
    help: false,
    all: false,
    includeHidden: false,
    setName: null,
    aspectId: null,
    stage: 'all',
    outDir: null,
    bgmPath: null,
    concurrency: 2,
    force: false,
    retryFailed: false,
    dryRun: false,
    requestedIds: [],
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--list') opts.list = true;
    else if (arg === '--check') opts.check = true;
    else if (arg === '--all') opts.all = true;
    else if (arg === '--include-hidden') opts.includeHidden = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--retry-failed') opts.retryFailed = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--set' || arg.startsWith('--set=')) {
      opts.setName = arg === '--set' ? argv[++i] : arg.slice('--set='.length);
    } else if (arg === '--aspect' || arg.startsWith('--aspect=')) {
      opts.aspectId = arg === '--aspect' ? argv[++i] : arg.slice('--aspect='.length);
    } else if (arg === '--stage' || arg.startsWith('--stage=')) {
      opts.stage = arg === '--stage' ? argv[++i] : arg.slice('--stage='.length);
    } else if (arg === '--out' || arg.startsWith('--out=')) {
      const val = arg === '--out' ? argv[++i] : arg.slice('--out='.length);
      opts.outDir = path.resolve(REPO_ROOT, val);
    } else if (arg === '--bgm' || arg.startsWith('--bgm=')) {
      opts.bgmPath = arg === '--bgm' ? argv[++i] : arg.slice('--bgm='.length);
    } else if (arg === '--concurrency' || arg.startsWith('--concurrency=')) {
      const val = Number(
        arg === '--concurrency' ? argv[++i] : arg.slice('--concurrency='.length),
      );
      if (!Number.isInteger(val) || val < 1 || val > 6) {
        throw new Error(`--concurrency must be an integer between 1 and 6`);
      }
      opts.concurrency = val;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown CLI option: ${arg}`);
    } else {
      opts.requestedIds.push(arg);
    }
  }

  if (!['all', 'capture', 'edit', 'copy'].includes(opts.stage)) {
    throw new Error(`Invalid --stage "${opts.stage}" (expected all, capture, edit, or copy)`);
  }

  return opts;
}

function currentGitHead() {
  const res = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' });
  return res.status === 0 ? res.stdout.trim() : 'unknown';
}

async function runPreflightCheck(configs) {
  const catalog = loadPromoCatalog();
  const outConfirmed = assertOutputDirectoryGitIgnored(DEFAULT_PROMO_ROOT);
  const bgmSlot = ensureBgmSlotDirectory(configs.audioMix);
  const activeBgmDay = resolveBgmForRitual({ audioMixConfig: configs.audioMix, stage: 'day' });
  const activeBgmNight = resolveBgmForRitual({ audioMixConfig: configs.audioMix, stage: 'night' });
  const ffmpeg = resolveFfmpeg();

  const browser = await launchPromoBrowser();
  let browserVersion = 'unknown';
  try {
    browserVersion = browser.version();
  } finally {
    await browser.close();
  }

  const report = {
    ok: true,
    brand: `${configs.bookends.brand.zhName} / ${configs.bookends.brand.enName}`,
    visibleRituals: catalog.length,
    defaultAspect: configs.videoSpec.defaultAspect,
    aspectDimensions: `${configs.videoSpec.aspects[configs.videoSpec.defaultAspect].width}x${configs.videoSpec.aspects[configs.videoSpec.defaultAspect].height}`,
    fps: configs.videoSpec.fps,
    promoRootGitIgnored: outConfirmed,
    bgmSlotDir: bgmSlot,
    bgmPresent: { day: activeBgmDay, night: activeBgmNight },
    ffmpeg,
    chromiumVersion: browserVersion,
  };
  console.log(JSON.stringify(report, null, 2));
}

async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        results[idx] = await worker(items[idx], idx);
      }
    },
  );
  await Promise.all(runners);
  return results;
}

async function main() {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    printUsage(process.stderr);
    process.exit(2);
  }

  if (opts.help) {
    printUsage(process.stdout);
    return;
  }

  const configs = loadPromoConfigs();

  if (opts.check) {
    await runPreflightCheck(configs);
    return;
  }

  const catalog = loadPromoCatalog({ includeHidden: opts.includeHidden });
  const catalogMap = new Map(catalog.map((entry) => [entry.id, entry]));

  if (opts.list) {
    for (const item of catalog) {
      console.log(
        `${String(item.index).padStart(3, '0')}  ${item.id.padEnd(32)}  ${item.zhTitle.padEnd(8)}  [${item.stage}/${item.category}/${item.steps}steps]  ${item.enTitle}`,
      );
    }
    return;
  }

  const aspectId = opts.aspectId ?? configs.videoSpec.defaultAspect;
  const aspect = configs.videoSpec.aspects[aspectId];
  if (!aspect) {
    throw new Error(
      `Unknown --aspect "${aspectId}". Available: ${Object.keys(configs.videoSpec.aspects).join(', ')}`,
    );
  }

  const isSampleSet = opts.setName === 'samples';
  const outRoot =
    opts.outDir ??
    path.join(DEFAULT_PROMO_ROOT, isSampleSet ? 'samples' : 'output');
  const cacheRoot = path.join(DEFAULT_PROMO_ROOT, '_cache');

  // Enforce Git-ignore safety before creating any folders or files
  assertOutputDirectoryGitIgnored(DEFAULT_PROMO_ROOT);
  assertOutputDirectoryGitIgnored(outRoot);
  assertOutputDirectoryGitIgnored(cacheRoot);
  ensureBgmSlotDirectory(configs.audioMix);

  let selectedIds = [];
  if (opts.retryFailed) {
    const manifestName = isSampleSet ? 'samples-manifest.json' : 'batch-manifest.json';
    const prevManifestPath = path.join(outRoot, manifestName);
    if (!fs.existsSync(prevManifestPath)) {
      throw new Error(`No previous manifest found at ${prevManifestPath} for --retry-failed`);
    }
    const prev = JSON.parse(fs.readFileSync(prevManifestPath, 'utf8'));
    selectedIds = (prev.failures ?? []).map((f) => f.id);
    if (selectedIds.length === 0) {
      console.log('No failed rituals in previous manifest. Nothing to retry.');
      return;
    }
  } else {
    if (opts.all) {
      selectedIds.push(...catalog.map((c) => c.id));
    }
    if (opts.setName) {
      if (opts.setName === 'wish') {
        selectedIds.push(...catalog.filter((c) => c.category === 'wish').map((c) => c.id));
      } else if (opts.setName === 'blessing') {
        selectedIds.push(...catalog.filter((c) => c.category === 'blessing').map((c) => c.id));
      } else if (configs.sampleSets.sets[opts.setName]) {
        selectedIds.push(...configs.sampleSets.sets[opts.setName]);
      } else {
        throw new Error(
          `Unknown --set "${opts.setName}". Available: ${Object.keys(configs.sampleSets.sets).join(', ')}, wish, blessing`,
        );
      }
    }
    selectedIds.push(...opts.requestedIds);
  }

  // Deduplicate while preserving order
  selectedIds = [...new Set(selectedIds)];
  if (selectedIds.length === 0) {
    console.error('Error: Specify --set samples, --all, or one or more ritual IDs (use --list to inspect).');
    printUsage(process.stderr);
    process.exit(2);
  }

  const unknown = selectedIds.filter((id) => !catalogMap.has(id));
  if (unknown.length > 0) {
    throw new Error(`Unknown or hidden ritual ID(s): ${unknown.join(', ')}`);
  }

  const planItems = selectedIds.map((id, idx) => {
    const ritual = catalogMap.get(id);
    const baseName = formatDeliverableBaseName({
      index: ritual.index,
      zhTitle: ritual.zhTitle,
      id: ritual.id,
      sampleIndex: isSampleSet ? idx + 1 : undefined,
    });
    return {
      order: isSampleSet ? idx + 1 : ritual.index,
      ritual,
      baseName,
      rawDir: path.join(cacheRoot, 'raw', aspect.id, ritual.id),
      workDir: path.join(cacheRoot, 'work', aspect.id, ritual.id),
      videoPath: path.join(outRoot, 'videos', `${baseName}.mp4`),
      coverPath: path.join(outRoot, 'covers', `${baseName}.jpg`),
      subtitlesDir: path.join(outRoot, 'subtitles'),
      copyDir: path.join(outRoot, 'copy'),
    };
  });

  if (opts.dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          aspect,
          fps: configs.videoSpec.fps,
          stage: opts.stage,
          outRoot,
          count: planItems.length,
          items: planItems.map((p) => ({
            id: p.ritual.id,
            zhTitle: p.ritual.zhTitle,
            enTitle: p.ritual.enTitle,
            videoPath: p.videoPath,
          })),
        },
        null,
        2,
      ),
    );
    return;
  }

  const fps = configs.videoSpec.fps;
  const needCapture = opts.stage === 'all' || opts.stage === 'capture';
  const needEdit = opts.stage === 'all' || opts.stage === 'edit';
  const needCopy = opts.stage === 'all' || opts.stage === 'copy' || opts.stage === 'edit';

  let server = null;
  let browser = null;
  let bookends = null;

  const startedAt = new Date().toISOString();
  const t0 = Date.now();
  const copySummaryItems = [];
  const failures = [];

  try {
    if (needCapture || needEdit) {
      browser = await launchPromoBrowser();
    }
    if (needCapture) {
      server = await startPromoHarnessServer();
    }
    if (needEdit) {
      bookends = await ensureBookends({
        browser,
        bookendsConfig: configs.bookends,
        aspect,
        fps,
        cacheRoot,
        force: opts.force,
      });
    }

    const records = await runWithConcurrency(
      planItems,
      needCapture ? opts.concurrency : Math.min(4, opts.concurrency * 2),
      async (item) => {
        const itemStart = Date.now();
        const { ritual, baseName } = item;
        try {
          const rawVideoPath = path.join(item.rawDir, 'raw.mp4');
          const rawAudioPath = path.join(item.rawDir, 'sfx.wav');
          const timelinePath = path.join(item.rawDir, 'timeline.json');

          const hasValidCache =
            !opts.force &&
            fs.existsSync(rawVideoPath) &&
            fs.existsSync(rawAudioPath) &&
            fs.existsSync(timelinePath);

          let timeline;
          if (needCapture && !hasValidCache) {
            console.log(`[capture] ${baseName} (${ritual.stage}, ${ritual.steps} steps)...`);
            const cap = await captureRitualRaw({
              browser,
              origin: server.origin,
              ritual,
              aspect,
              fps,
              rawDir: item.rawDir,
            });
            timeline = cap.timeline;
          } else if (fs.existsSync(timelinePath)) {
            timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
          } else if (needEdit) {
            throw new Error(
              `Missing cached raw capture for ${ritual.id} at ${item.rawDir}. Run with --stage all or capture first.`,
            );
          }

          let editResult = null;
          let bodyDurationSeconds = 12.0;

          if (needEdit && timeline) {
            const editPlan = buildBodyEditPlan(timeline, {
              minBodySec: configs.videoSpec.durations.bodyMinSeconds,
              maxBodySec: configs.videoSpec.durations.bodyMaxSeconds,
            });
            bodyDurationSeconds = editPlan.editedBodyDurationSec;

            const reuseExistingVideo =
              !opts.force &&
              opts.stage === 'all' &&
              hasValidCache &&
              fs.existsSync(item.videoPath) &&
              fs.existsSync(item.coverPath);

            if (reuseExistingVideo) {
              editResult = {
                outVideoPath: item.videoPath,
                outCoverPath: item.coverPath,
                bgmMixed: false,
                bgmPath: null,
                editedBodyDurationSec: bodyDurationSeconds,
                probe: probeMediaFile(item.videoPath),
              };
            } else {
              console.log(
                `[edit]    ${baseName} (raw ${timeline.rawDurationSec.toFixed(2)}s -> body ${bodyDurationSeconds.toFixed(2)}s)...`,
              );
              editResult = await assemblePromoVideo({
                rawVideoPath,
                rawAudioPath,
                rawAudioPeakAbs: timeline.audioPeakAbs,
                editPlan,
                bookends,
                aspect,
                fps,
                stage: ritual.stage,
                audioMixConfig: configs.audioMix,
                explicitBgmPath: opts.bgmPath,
                workDir: item.workDir,
                outVideoPath: item.videoPath,
                outCoverPath: item.coverPath,
              });
            }
          } else if (timeline) {
            const editPlan = buildBodyEditPlan(timeline, {
              minBodySec: configs.videoSpec.durations.bodyMinSeconds,
              maxBodySec: configs.videoSpec.durations.bodyMaxSeconds,
            });
            bodyDurationSeconds = editPlan.editedBodyDurationSec;
          }

          let srtPaths = null;
          let copyPath = null;
          let copyData = null;

          if (needCopy) {
            srtPaths = writeRitualSubtitles({
              ritual,
              subtitlesDir: item.subtitlesDir,
              baseName,
              introSeconds: configs.bookends.intro.durationSeconds,
              bodyDurationSeconds,
            });
            const writtenCopy = writeRitualCopyFile({
              ritual,
              baseName,
              copyDir: item.copyDir,
              copyTemplates: configs.copyTemplates,
              bookendsConfig: configs.bookends,
            });
            copyPath = writtenCopy.copyPath;
            copyData = writtenCopy.copyData;
          }

          const elapsedSec = Number(((Date.now() - itemStart) / 1000).toFixed(2));
          console.log(
            `[done]    ${baseName} in ${elapsedSec}s` +
              (editResult
                ? ` -> ${editResult.probe.width}x${editResult.probe.height} @ ${editResult.probe.fps}fps, ${editResult.probe.durationSeconds}s, audio=${editResult.probe.hasAudio}`
                : ''),
          );

          return {
            ok: true,
            order: item.order,
            id: ritual.id,
            zhTitle: ritual.zhTitle,
            enTitle: ritual.enTitle,
            stage: ritual.stage,
            steps: ritual.steps,
            baseName,
            elapsedSec,
            capture: timeline
              ? {
                  completed: timeline.completed,
                  finalProgress: timeline.finalProgress,
                  rawDurationSec: timeline.rawDurationSec,
                  soundTriggers: timeline.soundTriggers,
                  audioPeakAbs: timeline.audioPeakAbs,
                  framingAudit: timeline.framingAudit ?? null,
                  pageErrors: timeline.pageErrors,
                  shaderErrors: timeline.shaderErrors,
                }
              : null,
            video: editResult
              ? {
                  path: editResult.outVideoPath,
                  coverPath: editResult.outCoverPath,
                  editedBodyDurationSec: editResult.editedBodyDurationSec,
                  bgmMixed: editResult.bgmMixed,
                  ...editResult.probe,
                }
              : null,
            subtitles: srtPaths,
            copyPath,
            copyData,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`[FAIL]    ${baseName}: ${msg}`);
          failures.push({ id: ritual.id, zhTitle: ritual.zhTitle, baseName, error: msg });
          return {
            ok: false,
            order: item.order,
            id: ritual.id,
            zhTitle: ritual.zhTitle,
            enTitle: ritual.enTitle,
            baseName,
            error: msg,
          };
        }
      },
    );

    if (needCopy) {
      for (const rec of records) {
        if (rec.ok && rec.copyData) {
          copySummaryItems.push({
            order: rec.order,
            baseName: rec.baseName,
            ritual: catalogMap.get(rec.id),
            copyData: rec.copyData,
          });
        }
      }
      if (copySummaryItems.length > 0) {
        writeBatchCopySummaries({
          items: copySummaryItems,
          outRoot,
          prefix: isSampleSet ? 'samples' : 'catalog',
        });
      }
    }

    const manifestName = isSampleSet ? 'samples-manifest.json' : 'batch-manifest.json';
    const manifestPath = path.join(outRoot, manifestName);
    const manifest = {
      schemaVersion: 1,
      app: {
        zhName: configs.bookends.brand.zhName,
        enName: configs.bookends.brand.enName,
      },
      gitHead: currentGitHead(),
      startedAt,
      finishedAt: new Date().toISOString(),
      totalElapsedSec: Number(((Date.now() - t0) / 1000).toFixed(2)),
      stage: opts.stage,
      aspect,
      fps,
      outRoot,
      requestedCount: planItems.length,
      succeededCount: records.filter((r) => r.ok).length,
      failedCount: failures.length,
      failures,
      items: records.map(({ copyData: _omit, ...rest }) => rest),
    };
    fs.mkdirSync(outRoot, { recursive: true });
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    console.log(`\nManifest written to: ${manifestPath}`);

    if (failures.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) await browser.close();
    if (server) await server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}

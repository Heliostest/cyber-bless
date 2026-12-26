import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, assertNoForbiddenTokens } from '../catalog.mjs';
import { createFramePipeEncoder, probeMediaFile, runFfmpeg } from './ffmpeg-utils.mjs';

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildBookendHtml({ kind, cfg, iconDataUrl }) {
  assertNoForbiddenTokens(cfg.zhTitle, `${kind}.zhTitle`);
  assertNoForbiddenTokens(cfg.enTitle, `${kind}.enTitle`);

  const isIntro = kind === 'intro';
  const subEn = isIntro ? cfg.enTagline : cfg.platformBadge;
  const subZh = isIntro ? cfg.zhTagline : cfg.zhPlatformBadge;
  assertNoForbiddenTokens(subEn, `${kind}.subEn`);
  assertNoForbiddenTokens(subZh, `${kind}.subZh`);

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: linear-gradient(180deg, #cceee4 0%, #e4f5ee 38%, #f8f4e8 78%, #f3ead6 100%);
    color: #2f3e38;
  }
  .backdrop-glow {
    position: fixed;
    inset: 0;
    background:
      radial-gradient(circle at 50% 42%, rgba(255, 253, 246, 0.85) 0%, rgba(255, 249, 235, 0.35) 38%, transparent 70%),
      radial-gradient(rgba(255, 255, 255, 0.55) 1.6px, transparent 2.2px) 0 0 / 22px 22px;
  }
  .card {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 36px 28px;
    text-align: center;
  }
  .icon-wrap {
    width: 86px;
    height: 86px;
    border-radius: 22px;
    padding: 3px;
    background: rgba(255, 255, 255, 0.92);
    box-shadow:
      0 14px 34px rgba(68, 92, 82, 0.14),
      0 0 0 6px rgba(255, 255, 255, 0.42);
    margin-bottom: 22px;
    overflow: hidden;
  }
  .icon-wrap img {
    width: 100%;
    height: 100%;
    border-radius: 19px;
    display: block;
    object-fit: cover;
  }
  .zh-title {
    font-size: 30px;
    font-weight: 600;
    letter-spacing: 0.12em;
    color: #263731;
    margin-bottom: 7px;
  }
  .en-title {
    font-size: 17px;
    font-weight: 500;
    letter-spacing: 0.04em;
    color: #4f665d;
    margin-bottom: 24px;
  }
  .divider {
    width: 36px;
    height: 2px;
    border-radius: 2px;
    background: rgba(113, 151, 135, 0.38);
    margin-bottom: 22px;
  }
  .pill {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    padding: ${isIntro ? '8px 18px' : '12px 20px'};
    border-radius: 18px;
    background: ${isIntro ? 'rgba(255, 253, 248, 0.62)' : 'rgba(255, 253, 248, 0.86)'};
    border: 1px solid rgba(113, 151, 135, 0.24);
    box-shadow: 0 6px 20px rgba(72, 94, 84, 0.06);
  }
  .sub-en {
    font-size: 13.5px;
    font-weight: 500;
    letter-spacing: 0.02em;
    color: #364b43;
  }
  .sub-zh {
    font-size: 12.5px;
    font-weight: 400;
    letter-spacing: 0.06em;
    color: #657c73;
  }
  #veil {
    position: fixed;
    inset: 0;
    background: #eef7f3;
    opacity: 0;
    pointer-events: none;
  }
</style>
</head>
<body>
  <div class="backdrop-glow"></div>
  <div class="card" id="content">
    <div class="icon-wrap"><img src="${iconDataUrl}" alt="" /></div>
    <div class="zh-title">${escapeHtml(cfg.zhTitle)}</div>
    <div class="en-title">${escapeHtml(cfg.enTitle)}</div>
    <div class="divider"></div>
    <div class="pill">
      <div class="sub-en">${escapeHtml(subEn)}</div>
      <div class="sub-zh">${escapeHtml(subZh)}</div>
    </div>
  </div>
  <div id="veil"></div>
  <script>
    window.__setBookendProgress = function(p, isIntro) {
      const content = document.getElementById('content');
      const veil = document.getElementById('veil');
      const enter = Math.min(1, p / 0.24);
      const enterEase = 1 - Math.pow(1 - enter, 3);
      const liftY = (1 - enterEase) * 12;
      const scale = 0.985 + enterEase * 0.015;
      content.style.opacity = String(enterEase.toFixed(4));
      content.style.transform = 'translateY(' + liftY.toFixed(2) + 'px) scale(' + scale.toFixed(4) + ')';

      // Gentle cross-veil at tail
      const exitStart = isIntro ? 0.80 : 0.84;
      const exitP = p > exitStart ? (p - exitStart) / (1 - exitStart) : 0;
      const exitEase = exitP * exitP * (3 - 2 * exitP);
      veil.style.opacity = String((exitEase * (isIntro ? 0.88 : 0.35)).toFixed(4));
    };
  </script>
</body>
</html>`;
}

async function normalizeExternalBookend({ srcPath, outPath, durationSeconds, aspect, fps }) {
  const probe = probeMediaFile(srcPath);
  const audioInputs = probe.hasAudio
    ? []
    : ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000'];

  const filterComplex = probe.hasAudio
    ? `[0:v]scale=${aspect.width}:${aspect.height}:force_original_aspect_ratio=decrease,pad=${aspect.width}:${aspect.height}:(ow-iw)/2:(oh-ih)/2:color=#e4f5ee,fps=${fps},setsar=1,format=yuv420p[v];[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${durationSeconds}[a]`
    : `[0:v]scale=${aspect.width}:${aspect.height}:force_original_aspect_ratio=decrease,pad=${aspect.width}:${aspect.height}:(ow-iw)/2:(oh-ih)/2:color=#e4f5ee,fps=${fps},setsar=1,format=yuv420p[v];[1:a]atrim=0:${durationSeconds}[a]`;

  await runFfmpeg([
    '-y',
    '-i',
    srcPath,
    ...audioInputs,
    '-filter_complex',
    filterComplex,
    '-map',
    '[v]',
    '-map',
    '[a]',
    '-t',
    String(durationSeconds),
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '16',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-ac',
    '2',
    outPath,
  ]);
}

async function renderPlaceholderBookend({
  browser,
  kind,
  cfg,
  aspect,
  fps,
  outPath,
}) {
  const durationSeconds = cfg.durationSeconds;
  const totalFrames = Math.max(12, Math.round(durationSeconds * fps));
  const iconPath = path.join(REPO_ROOT, 'apps/mobile-expo/assets/icon.png');
  const iconBase64 = fs.readFileSync(iconPath).toString('base64');
  const iconDataUrl = `data:image/png;base64,${iconBase64}`;

  const html = buildBookendHtml({ kind, cfg, iconDataUrl });
  const silentVideoPath = `${outPath}.video-only.mp4`;

  const context = await browser.newContext({
    viewport: { width: aspect.cssWidth, height: aspect.cssHeight },
    deviceScaleFactor: aspect.deviceScaleFactor,
  });
  const page = await context.newPage();
  const encoder = createFramePipeEncoder({ outPath: silentVideoPath, fps });

  try {
    await page.setContent(html, { waitUntil: 'load' });
    const isIntro = kind === 'intro';
    for (let i = 0; i < totalFrames; i++) {
      const p = totalFrames > 1 ? i / (totalFrames - 1) : 1;
      await page.evaluate(
        ([prog, introFlag]) => window.__setBookendProgress(prog, introFlag),
        [p, isIntro],
      );
      const jpeg = await page.screenshot({ type: 'jpeg', quality: 97 });
      await encoder.writeFrame(jpeg);
    }
    await encoder.finish();
  } catch (err) {
    encoder.abort();
    throw err;
  } finally {
    await context.close();
  }

  // Attach gentle UI chime sound or clean stereo silence at 48 kHz
  const soundPath = cfg.soundAsset ? path.join(REPO_ROOT, cfg.soundAsset) : null;
  const delayMs = Math.max(0, Math.round((cfg.soundOffsetSeconds ?? 0.15) * 1000));
  const gainDb = Number(cfg.soundGainDb ?? -6);

  if (soundPath && fs.existsSync(soundPath)) {
    const filter = [
      `[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${gainDb}dB,adelay=${delayMs}|${delayMs}[cue]`,
      `[2:a]atrim=0:${durationSeconds}[bed]`,
      `[bed][cue]amix=inputs=2:duration=first:dropout_transition=0,afade=t=out:st=${Math.max(0.1, durationSeconds - 0.25).toFixed(3)}:d=0.25[a]`,
    ].join(';');

    await runFfmpeg([
      '-y',
      '-i',
      silentVideoPath,
      '-i',
      soundPath,
      '-f',
      'lavfi',
      '-i',
      'anullsrc=channel_layout=stereo:sample_rate=48000',
      '-filter_complex',
      filter,
      '-map',
      '0:v',
      '-map',
      '[a]',
      '-t',
      String(durationSeconds),
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-ac',
      '2',
      outPath,
    ]);
  } else {
    await runFfmpeg([
      '-y',
      '-i',
      silentVideoPath,
      '-f',
      'lavfi',
      '-i',
      'anullsrc=channel_layout=stereo:sample_rate=48000',
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-t',
      String(durationSeconds),
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-ac',
      '2',
      outPath,
    ]);
  }

  fs.unlinkSync(silentVideoPath);
}

export async function ensureBookends({
  browser,
  bookendsConfig,
  aspect,
  fps = 60,
  cacheRoot,
  force = false,
}) {
  const dir = path.join(cacheRoot, 'bookends', aspect.id);
  fs.mkdirSync(dir, { recursive: true });

  const cfgHash = createHash('sha256')
    .update(JSON.stringify({ bookendsConfig, aspect, fps, v: 1 }))
    .digest('hex')
    .slice(0, 10);

  const introPath = path.join(dir, `intro-${cfgHash}.mp4`);
  const outroPath = path.join(dir, `outro-${cfgHash}.mp4`);

  for (const [kind, targetPath, subCfg] of [
    ['intro', introPath, bookendsConfig.intro],
    ['outro', outroPath, bookendsConfig.outro],
  ]) {
    if (!force && fs.existsSync(targetPath)) continue;

    const extCandidate = subCfg.externalFile
      ? path.resolve(REPO_ROOT, subCfg.externalFile)
      : null;

    if (bookendsConfig.mode === 'external-file' && extCandidate && fs.existsSync(extCandidate)) {
      await normalizeExternalBookend({
        srcPath: extCandidate,
        outPath: targetPath,
        durationSeconds: subCfg.durationSeconds,
        aspect,
        fps,
      });
    } else {
      await renderPlaceholderBookend({
        browser,
        kind,
        cfg: subCfg,
        aspect,
        fps,
        outPath: targetPath,
      });
    }
  }

  return {
    introPath,
    outroPath,
    introSeconds: bookendsConfig.intro.durationSeconds,
    outroSeconds: bookendsConfig.outro.durationSeconds,
  };
}

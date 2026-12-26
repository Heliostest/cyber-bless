import fs from 'node:fs';
import path from 'node:path';
import { buildAtempoChain, resolveBgmForRitual } from './audio-mixer.mjs';
import { probeMediaFile, resolveFfmpeg, runFfmpeg } from './ffmpeg-utils.mjs';

/**
 * Renders the edited ritual body (`10..14s`), extracts a high-resolution cover JPEG,
 * concatenates `[intro (1.8s)] + [edited body] + [outro (2.8s)]`, and mixes optional
 * Suno BGM if present in the BGM slot. Zero subtitles or text are burned into the video.
 */
export async function assemblePromoVideo({
  rawVideoPath,
  rawAudioPath,
  rawAudioPeakAbs = null,
  editPlan,
  bookends,
  aspect,
  fps = 60,
  stage = 'day',
  audioMixConfig,
  explicitBgmPath = null,
  workDir,
  outVideoPath,
  outCoverPath,
}) {
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(path.dirname(outVideoPath), { recursive: true });
  if (outCoverPath) {
    fs.mkdirSync(path.dirname(outCoverPath), { recursive: true });
  }

  const ffmpeg = resolveFfmpeg();
  const editedBodyPath = path.join(workDir, 'edited-body.mp4');

  // Step A: Build edited ritual body MP4 from raw.mp4 + sfx.wav according to editPlan
  const vParts = [];
  const aParts = [];
  const concatInputs = [];

  editPlan.segments.forEach((seg, idx) => {
    const start = seg.rawStartSec.toFixed(4);
    const end = seg.rawEndSec.toFixed(4);
    const ptsExpr =
      Math.abs(seg.speed - 1.0) < 0.005
        ? 'PTS-STARTPTS'
        : `(PTS-STARTPTS)/${seg.speed.toFixed(5)}`;
    vParts.push(
      `[0:v]trim=start=${start}:end=${end},setpts=${ptsExpr},fps=${fps},format=yuv420p[v${idx}]`,
    );

    const atempo = buildAtempoChain(seg.speed);
    const atempoSuffix = atempo ? `,${atempo}` : '';
    const segFadeOutStart = Math.max(0.01, seg.outDurationSec - 0.035).toFixed(4);
    aParts.push(
      `[1:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS${atempoSuffix},aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,afade=t=in:st=0:d=0.025,afade=t=out:st=${segFadeOutStart}:d=0.035[a${idx}]`,
    );
    concatInputs.push(`[v${idx}][a${idx}]`);
  });

  const nSegs = editPlan.segments.length;
  const padVideo =
    editPlan.padTailSec > 0.005
      ? `,tpad=stop_mode=clone:stop_duration=${editPlan.padTailSec.toFixed(3)}`
      : '';
  const padAudio =
    editPlan.padTailSec > 0.005
      ? `,apad=pad_dur=${editPlan.padTailSec.toFixed(3)}`
      : '';

  const bodyDur = editPlan.editedBodyDurationSec;
  const bodyFadeOutStart = Math.max(0.2, bodyDur - 0.24).toFixed(3);
  const baseSfxGainDb = Number(audioMixConfig?.sfx?.gainDb ?? 0);
  const targetPeak = Number(audioMixConfig?.sfx?.targetPeakLinear ?? 0.22);
  const maxAutoGainDb = Number(audioMixConfig?.sfx?.maxAutoGainDb ?? 22);
  let autoGainDb = 0;
  if (typeof rawAudioPeakAbs === 'number' && rawAudioPeakAbs > 1e-5 && targetPeak > 0) {
    const neededDb = 20 * Math.log10(targetPeak / rawAudioPeakAbs);
    autoGainDb = Math.max(-6, Math.min(maxAutoGainDb, neededDb));
  }
  const sfxGainDb = Number((baseSfxGainDb + autoGainDb).toFixed(2));

  const bodyFilter = [
    ...vParts,
    ...aParts,
    `${concatInputs.join('')}concat=n=${nSegs}:v=1:a=1[vc][ac]`,
    `[vc]scale=${aspect.width}:${aspect.height},setsar=1${padVideo},fade=t=in:st=0:d=0.18:color=#e4f5ee,fade=t=out:st=${bodyFadeOutStart}:d=0.24:color=#e4f5ee,format=yuv420p[vbody]`,
    `[ac]volume=${sfxGainDb}dB${padAudio},afade=t=in:st=0:d=0.08,afade=t=out:st=${bodyFadeOutStart}:d=0.22[abody]`,
  ].join(';');

  const bodyCodec = ffmpeg.nvencUsable
    ? ['-c:v', 'h264_nvenc', '-preset', 'p5', '-cq', '16']
    : ['-c:v', 'libx264', '-preset', 'fast', '-crf', '16'];

  await runFfmpeg([
    '-y',
    '-i',
    rawVideoPath,
    '-i',
    rawAudioPath,
    '-filter_complex',
    bodyFilter,
    '-map',
    '[vbody]',
    '-map',
    '[abody]',
    '-t',
    bodyDur.toFixed(3),
    ...bodyCodec,
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-ar',
    '48000',
    '-ac',
    '2',
    editedBodyPath,
  ]);

  // Step B: Extract crisp highlight cover frame from 72% through the pure 3D ritual body
  if (outCoverPath) {
    const coverTime = Math.max(0.5, Math.min(bodyDur - 0.4, bodyDur * 0.72)).toFixed(2);
    await runFfmpeg([
      '-y',
      '-ss',
      coverTime,
      '-i',
      editedBodyPath,
      '-frames:v',
      '1',
      '-q:v',
      '2',
      outCoverPath,
    ]);
  }

  // Step C: Concatenate Intro (1.8s) + Edited Body (10..14s) + Outro (2.8s), plus optional Suno BGM mix
  const bgmPath = resolveBgmForRitual({
    audioMixConfig,
    stage,
    explicitBgmPath,
  });

  const totalExpectedSec =
    Number(bookends.introSeconds) + bodyDur + Number(bookends.outroSeconds);

  const finalCodec = ffmpeg.nvencUsable
    ? ['-c:v', 'h264_nvenc', '-preset', 'p6', '-cq', '18', '-b:v', '0']
    : ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18'];

  if (bgmPath) {
    const bgmGainDb = Number(audioMixConfig?.bgm?.gainDb ?? -15);
    const fadeIn = Number(audioMixConfig?.bgm?.fadeInSeconds ?? 0.8);
    const fadeOut = Number(audioMixConfig?.bgm?.fadeOutSeconds ?? 1.5);
    const fadeOutStart = Math.max(0.5, totalExpectedSec - fadeOut).toFixed(3);
    const loopArgs = audioMixConfig?.bgm?.loopIfShorter ? ['-stream_loop', '-1'] : [];

    const mixFilter = [
      `[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[vcat][asfx]`,
      `[3:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${totalExpectedSec.toFixed(3)},volume=${bgmGainDb}dB,afade=t=in:st=0:d=${fadeIn},afade=t=out:st=${fadeOutStart}:d=${fadeOut}[abgm]`,
      `[asfx][abgm]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.94[aout]`,
    ].join(';');

    await runFfmpeg([
      '-y',
      '-i',
      bookends.introPath,
      '-i',
      editedBodyPath,
      '-i',
      bookends.outroPath,
      ...loopArgs,
      '-i',
      bgmPath,
      '-filter_complex',
      mixFilter,
      '-map',
      '[vcat]',
      '-map',
      '[aout]',
      ...finalCodec,
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(fps),
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      outVideoPath,
    ]);
  } else {
    const concatFilter = `[0:v][0:a][1:v][1:a][2:v][2:a]concat=n=3:v=1:a=1[vcat][acat];[acat]alimiter=limit=0.94[aout]`;

    await runFfmpeg([
      '-y',
      '-i',
      bookends.introPath,
      '-i',
      editedBodyPath,
      '-i',
      bookends.outroPath,
      '-filter_complex',
      concatFilter,
      '-map',
      '[vcat]',
      '-map',
      '[aout]',
      ...finalCodec,
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(fps),
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      outVideoPath,
    ]);
  }

  const probe = probeMediaFile(outVideoPath);
  return {
    outVideoPath,
    outCoverPath,
    bgmMixed: Boolean(bgmPath),
    bgmPath,
    editedBodyDurationSec: bodyDur,
    probe,
  };
}

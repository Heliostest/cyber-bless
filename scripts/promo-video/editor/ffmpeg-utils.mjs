import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

let cachedFfmpegInfo = null;

function inspectFfmpegBinary(exePath) {
  if (!exePath || !fs.existsSync(exePath)) return null;
  const enc = spawnSync(exePath, ['-hide_banner', '-encoders'], {
    encoding: 'utf8',
    timeout: 8000,
  });
  if (enc.error || enc.status !== 0) return null;
  const text = `${enc.stdout ?? ''}\n${enc.stderr ?? ''}`;
  const hasLibx264 = /\blibx264\b/.test(text);
  const hasNvenc = /\bh264_nvenc\b/.test(text);
  const hasAac = /\baac\b/.test(text);
  if ((!hasLibx264 && !hasNvenc) || !hasAac) return null;

  // Probe whether h264_nvenc actually opens on this GPU driver
  let nvencUsable = false;
  if (hasNvenc && process.env.WBR_DISABLE_NVENC !== '1') {
    const testNvenc = spawnSync(
      exePath,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=c=black:s=256x256:d=0.1:r=30',
        '-c:v',
        'h264_nvenc',
        '-f',
        'null',
        '-',
      ],
      { encoding: 'utf8', timeout: 8000 },
    );
    nvencUsable = !testNvenc.error && testNvenc.status === 0;
  }

  return {
    path: exePath,
    hasLibx264,
    hasNvenc,
    nvencUsable,
    hasAac,
  };
}

export function resolveFfmpeg() {
  if (cachedFfmpegInfo) return cachedFfmpegInfo;

  const candidates = [];
  if (process.env.WBR_FFMPEG) {
    candidates.push(process.env.WBR_FFMPEG);
  }

  // Check PATH via where.exe on Windows or which on POSIX
  const finder = process.platform === 'win32' ? 'where.exe' : 'which';
  const whereRes = spawnSync(finder, ['ffmpeg'], { encoding: 'utf8', timeout: 5000 });
  if (!whereRes.error && whereRes.status === 0 && whereRes.stdout) {
    for (const line of whereRes.stdout.split(/\r?\n/)) {
      if (line.trim()) candidates.push(line.trim());
    }
  }

  // Check Python imageio_ffmpeg binary
  const pyRes = spawnSync(
    'python',
    ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'],
    { encoding: 'utf8', timeout: 6000 },
  );
  if (!pyRes.error && pyRes.status === 0 && pyRes.stdout?.trim()) {
    candidates.push(pyRes.stdout.trim());
  }

  // Scan AppData Python user site-packages fallback on Windows
  if (process.env.APPDATA) {
    const pyRoot = path.join(process.env.APPDATA, 'Python');
    if (fs.existsSync(pyRoot)) {
      for (const sub of fs.readdirSync(pyRoot)) {
        const binDir = path.join(pyRoot, sub, 'site-packages', 'imageio_ffmpeg', 'binaries');
        if (fs.existsSync(binDir)) {
          for (const f of fs.readdirSync(binDir)) {
            if (/^ffmpeg.*\.exe$/i.test(f)) candidates.push(path.join(binDir, f));
          }
        }
      }
    }
  }

  for (const candidate of candidates) {
    const info = inspectFfmpegBinary(candidate);
    if (info) {
      cachedFfmpegInfo = info;
      return info;
    }
  }

  throw new Error(
    'No full-featured FFmpeg binary (with H.264 + AAC) found. Install FFmpeg or `python -m pip install --user imageio-ffmpeg`, or set WBR_FFMPEG.',
  );
}

export function runFfmpeg(args, { timeoutMs = 300000 } = {}) {
  const { path: ffmpegPath } = resolveFfmpeg();
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, ['-hide_banner', ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`FFmpeg timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`FFmpeg exited with code ${code}:\n${stderr.slice(-1600)}`));
      }
    });
  });
}

export function createFramePipeEncoder({ outPath, fps = 60 }) {
  const ffmpeg = resolveFfmpeg();
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const vCodecArgs = ffmpeg.nvencUsable
    ? ['-c:v', 'h264_nvenc', '-preset', 'p4', '-cq', '14', '-g', '15']
    : ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-g', '15'];

  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-framerate',
    String(fps),
    '-i',
    '-',
    ...vCodecArgs,
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    outPath,
  ];

  const child = spawn(ffmpeg.path, args, {
    stdio: ['pipe', 'ignore', 'pipe'],
  });

  let stderr = '';
  let childErr = null;
  let aborted = false;
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString('utf8');
  });
  child.on('error', (err) => {
    childErr = err;
  });

  const closedPromise = new Promise((resolve, reject) => {
    child.on('close', (code) => {
      if (aborted) {
        resolve();
      } else if (childErr) {
        reject(childErr);
      } else if (code !== 0) {
        reject(new Error(`FFmpeg frame pipe failed (${code}): ${stderr.trim()}`));
      } else {
        resolve();
      }
    });
  });
  closedPromise.catch(() => {});

  return {
    async writeFrame(jpegBuffer) {
      if (aborted) return;
      if (childErr) throw childErr;
      const ok = child.stdin.write(jpegBuffer);
      if (!ok) {
        await new Promise((resolve) => child.stdin.once('drain', resolve));
      }
    },
    async finish() {
      if (!aborted) child.stdin.end();
      await closedPromise;
    },
    abort() {
      aborted = true;
      try {
        child.stdin.destroy();
        child.kill('SIGKILL');
      } catch {
        // Ignore cleanup errors.
      }
    },
  };
}

/**
 * Inspects a media file via `ffmpeg -i` output without requiring a separate ffprobe binary.
 */
export function probeMediaFile(filePath) {
  const { path: ffmpegPath } = resolveFfmpeg();
  if (!fs.existsSync(filePath)) {
    throw new Error(`Media file does not exist: ${filePath}`);
  }
  const res = spawnSync(ffmpegPath, ['-hide_banner', '-i', filePath], {
    encoding: 'utf8',
    timeout: 15000,
  });
  const info = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;

  const durMatch = info.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
  const durationSeconds = durMatch
    ? Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3])
    : 0;

  const videoLine = info
    .split(/\r?\n/)
    .find((line) => /Stream #\d+:\d+.*:\s*Video:/.test(line));
  const audioLine = info
    .split(/\r?\n/)
    .find((line) => /Stream #\d+:\d+.*:\s*Audio:/.test(line));

  let width = 0;
  let height = 0;
  let fps = 0;
  let videoCodec = null;

  if (videoLine) {
    const codecMatch = videoLine.match(/Video:\s*([a-zA-Z0-9_]+)/);
    videoCodec = codecMatch ? codecMatch[1] : null;
    const dimMatch = videoLine.match(/,\s*(\d{2,5})x(\d{2,5})(?:[\s,\[])/);
    if (dimMatch) {
      width = Number(dimMatch[1]);
      height = Number(dimMatch[2]);
    }
    const fpsMatch = videoLine.match(/(\d+(?:\.\d+)?)\s*fps/);
    if (fpsMatch) {
      fps = Number(fpsMatch[1]);
    }
  }

  let audioCodec = null;
  let sampleRate = 0;
  if (audioLine) {
    const aCodecMatch = audioLine.match(/Audio:\s*([a-zA-Z0-9_]+)/);
    audioCodec = aCodecMatch ? aCodecMatch[1] : null;
    const srMatch = audioLine.match(/(\d+)\s*Hz/);
    if (srMatch) sampleRate = Number(srMatch[1]);
  }

  return {
    filePath,
    bytes: fs.statSync(filePath).size,
    durationSeconds: Number(durationSeconds.toFixed(3)),
    hasVideo: Boolean(videoLine),
    videoCodec,
    width,
    height,
    fps,
    hasAudio: Boolean(audioLine),
    audioCodec,
    sampleRate,
  };
}

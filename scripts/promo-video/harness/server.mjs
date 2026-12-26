import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PROMO_SCRIPT_DIR, REPO_ROOT } from '../catalog.mjs';
import { rapierWasmPlugin } from '../../vite-rapier-wasm.mjs';

for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy']) {
  delete process.env[key];
}
process.env.NO_PROXY = '127.0.0.1,localhost';
process.env.no_proxy = '127.0.0.1,localhost';

const REPO_NODE_MODULES = path.join(REPO_ROOT, 'node_modules');
const HARNESS_ROOT = path.join(PROMO_SCRIPT_DIR, 'harness');
const HARNESS_ENTRY = path.join(HARNESS_ROOT, 'main.ts');

function buildWbrAliases(targetRoot) {
  const norm = targetRoot.replaceAll('\\', '/');
  const harnessNorm = HARNESS_ROOT.replaceAll('\\', '/');
  return [
    { find: '@src', replacement: norm },
    {
      find: '@wbr/scene-runtime/debug-render-style',
      replacement: `${harnessNorm}/promo-debug-render-style.ts`,
    },
    { find: /^@wbr\/scenes\/(.+)$/, replacement: `${norm}/packages/scenes/src/$1` },
    { find: '@wbr/scenes', replacement: `${norm}/packages/scenes/src/index.ts` },
    { find: /^@wbr\/scene-runtime\/(.+)$/, replacement: `${norm}/packages/scene-runtime/src/$1` },
    { find: '@wbr/scene-runtime', replacement: `${norm}/packages/scene-runtime/src/index.ts` },
    { find: /^@wbr\/runtime\/(.+)$/, replacement: `${norm}/packages/runtime/src/$1` },
    { find: '@wbr/runtime', replacement: `${norm}/packages/runtime/src/index.ts` },
    { find: /^@wbr\/core\/(.+)$/, replacement: `${norm}/packages/core/src/$1` },
    { find: '@wbr/core', replacement: `${norm}/packages/core/src/index.ts` },
    { find: /^@wbr\/gestures\/(.+)$/, replacement: `${norm}/packages/gestures/src/$1` },
    { find: '@wbr/gestures', replacement: `${norm}/packages/gestures/src/index.ts` },
    { find: /^@wbr\/shared\/(.+)$/, replacement: `${norm}/packages/shared/src/$1` },
    { find: '@wbr/shared', replacement: `${norm}/packages/shared/src/index.ts` },
    { find: /^@wbr\/content\/(.+)$/, replacement: `${norm}/packages/content/src/$1` },
    { find: '@wbr/content', replacement: `${norm}/packages/content/src/index.ts` },
    { find: /^@wbr\/i18n\/(.+)$/, replacement: `${norm}/packages/i18n/src/$1` },
    { find: '@wbr/i18n', replacement: `${norm}/packages/i18n/src/index.ts` },
    { find: /^@wbr\/app\/(.+)$/, replacement: `${norm}/packages/app/src/$1` },
    { find: '@wbr/app', replacement: `${norm}/packages/app/src/App.tsx` },
  ];
}

export async function startPromoHarnessServer() {
  const { createServer } = await import(
    pathToFileURL(path.join(REPO_NODE_MODULES, 'vite/dist/node/index.js')).href
  );
  const cacheHash = createHash('sha256').update(HARNESS_ENTRY).digest('hex').slice(0, 12);
  const cacheDir =
    process.env.WBR_CACHE ?? path.join(os.tmpdir(), `wbr-promo-video-vite-${cacheHash}`);
  const fsAllow = Array.from(
    new Set([REPO_ROOT, fs.realpathSync(REPO_NODE_MODULES), cacheDir]),
  );

  const server = await createServer({
    configFile: false,
    root: HARNESS_ROOT,
    cacheDir,
    publicDir: path.join(REPO_ROOT, 'assets'),
    plugins: [rapierWasmPlugin()],
    optimizeDeps: { exclude: ['@dimforge/rapier3d-simd'] },
    resolve: {
      alias: buildWbrAliases(REPO_ROOT),
      dedupe: ['three'],
    },
    define: { 'process.env.EXPO_BASE_URL': JSON.stringify('/') },
    server: {
      host: '127.0.0.1',
      port: 0,
      fs: { allow: fsAllow },
      hmr: { overlay: false },
    },
    logLevel: 'error',
  });

  await server.listen();
  const origin = server.resolvedUrls.local[0];
  return {
    origin,
    async close() {
      await server.close();
    },
  };
}

export async function resolveChromiumExecutable(chromium) {
  if (process.env.WBR_CHROME && fs.existsSync(process.env.WBR_CHROME)) {
    return process.env.WBR_CHROME;
  }
  const bundled = chromium.executablePath();
  if (bundled && fs.existsSync(bundled)) return bundled;
  const hostBundled = bundled.replace(
    /AppData[/\\]Local[/\\]Packages[/\\][^/\\]+[/\\]AC[/\\]/,
    'AppData/Local/',
  );
  if (hostBundled && fs.existsSync(hostBundled)) return hostBundled;

  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('No Chromium/Chrome/Edge executable found (set WBR_CHROME to override)');
}

export async function launchPromoBrowser({ softwareGl = false } = {}) {
  const { chromium } = await import(
    pathToFileURL(path.join(REPO_NODE_MODULES, 'playwright/index.mjs')).href
  );
  const executablePath = await resolveChromiumExecutable(chromium);
  const gpuArgs = softwareGl
    ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : [
        '--enable-webgl',
        '--enable-webgl2',
        '--ignore-gpu-blocklist',
        '--enable-gpu-rasterization',
        '--use-angle=d3d11',
      ];

  return chromium.launch({
    headless: true,
    executablePath,
    args: [
      ...gpuArgs,
      '--hide-scrollbars',
      '--disable-dev-shm-usage',
      '--no-sandbox',
      '--no-proxy-server',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
}

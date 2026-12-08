import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';
import { prepareBundledContent } from './publish-scene-content.mjs';
import { rapierWasmPlugin } from './vite-rapier-wasm.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const sizes = [['small', 600, 600], ['medium', 1280, 600], ['large', 1200, 1200]];

function browserOptions() {
  if (process.env.WBR_CHROME) return { executablePath: process.env.WBR_CHROME };
  if (existsSync(chromium.executablePath())) return { channel: 'chromium' };
  const installed = process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
      .filter(Boolean).flatMap(base => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map(relative => path.join(base, relative)))
    : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const executablePath = installed.find(file => existsSync(file));
  return executablePath ? { executablePath } : {};
}

async function capture(page, origin, scene, size, width, height) {
  const query = new URLSearchParams({ scene: scene.id, width, height });
  await page.setViewportSize({ width, height });
  await page.goto(`${origin}?${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => {
    if (window.__widgetError) return true;
    const canvas = document.querySelector('#stage canvas');
    return window.__widgetReady && canvas && (!canvas.dataset.environment || canvas.dataset.environmentReady === 'true')
      && canvas.dataset.treeStatus !== 'loading';
  }, undefined, { timeout: 120000 });
  const evidence = await page.evaluate(async () => {
    if (window.__widgetError) throw Error(window.__widgetError);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return window.__widgetCapture();
  });
  const screenshot = await page.locator('#stage').screenshot({ timeout: 90000 });
  const bytes = await sharp(screenshot).png({ compressionLevel: 9 }).toBuffer();
  const stats = await sharp(bytes).stats();
  if (stats.channels.slice(0, 3).every(channel => channel.stdev < 2)) throw Error('Empty stage image');
  return { bytes, item: { file: `${scene.id}-${size}.png`, width, height,
    sha256: createHash('sha256').update(bytes).digest('hex'), ...evidence } };
}

/** Capture only the selected engines, using the same bundled models and stage as the App. */
export async function captureWidgetScenes(scenes, onImage, onScene) {
  if (!scenes.length) return;
  if (scenes.some(scene => scene.id === 'woodfish')) await prepareBundledContent();
  const server = await createServer({
    configFile: false, root: path.join(root, 'scripts/widget-preview'), publicDir: path.join(root, 'assets'),
    plugins: [rapierWasmPlugin()], optimizeDeps: { exclude: ['@dimforge/rapier3d-simd'] },
    resolve: { dedupe: ['three'] }, define: { 'process.env.EXPO_BASE_URL': JSON.stringify('/') },
    server: { host: '127.0.0.1', port: 0, fs: { allow: [root] }, watch: null, hmr: false }, logLevel: 'warn',
  });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({
      ...browserOptions(),
      headless: true, args: process.env.WBR_WIDGET_GPU === '1' ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    let next = 0;
    const count = Math.min(2, scenes.length);
    await Promise.all(Array.from({ length: count }, async () => {
      const page = await browser.newPage({ deviceScaleFactor: 1 });
      page.on('pageerror', error => console.error('Widget capture page:', error.message));
      await page.addInitScript(() => { let seed = 42; Math.random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296); });
      while (next < scenes.length) {
        const scene = scenes[next++];
        for (const [size, width, height] of sizes) {
          try {
            const { bytes, item } = await capture(page, server.resolvedUrls.local[0], scene, size, width, height);
            await onImage(scene, size, bytes, item);
          } catch (error) { throw Error(`${scene.id}/${size}: ${error.message}`, { cause: error }); }
        }
        await onScene(scene);
        console.log(`Captured ${scene.id} (small, medium, large)`);
      }
    }));
  } finally {
    await browser?.close();
    await server.close();
  }
}

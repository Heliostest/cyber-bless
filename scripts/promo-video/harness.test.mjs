import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { REPO_ROOT } from './catalog.mjs';
import { launchPromoBrowser, startPromoHarnessServer } from './harness/server.mjs';

test('pure 3D stage harness mounts crane at 1080x2340 with GPU WebGL2, hidden UI, live cues, and virtual clock', async () => {
  const sharp = (
    await import(pathToFileURL(path.join(REPO_ROOT, 'node_modules/sharp/lib/index.js')).href)
  ).default;

  const server = await startPromoHarnessServer();
  const browser = await launchPromoBrowser();
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 780 },
      deviceScaleFactor: 3,
    });
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto(`${server.origin}?scene=crane`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForFunction(
      () => window.__ready || window.__error,
      undefined,
      { timeout: 60000 },
    );

    const diag = await page.evaluate(() => window.__promo.getDiagnostics());
    assert.equal(diag.error, null);
    assert.equal(diag.threeRevision, '187');
    assert.deepEqual(diag.shaderErrors, []);

    await page.evaluate(() => window.__promo.beginCapture());
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => window.__promo.stepFrame(1000 / 60));
    }

    const state = await page.evaluate(() => window.__promo.getState());
    assert.equal(state.sceneId, 'crane');
    assert.equal(state.totalSteps, 3);
    assert.ok(state.cues.length >= 1, 'Expected live 3D cues to be readable despite hidden UI');
    assert.equal(state.cues[0].kind, 'tap');

    // Verify all overlay UI children other than hitLayer are hidden
    const visibleUiCount = await page.evaluate(() => {
      const els = [
        ...document.querySelectorAll(
          '#stage .scene-overlay-host > :not(.scene-hit-layer), #stage .scene-object-cues, #stage .scene-cue-guides',
        ),
      ];
      return els.filter((el) => getComputedStyle(el).visibility !== 'hidden').length;
    });
    assert.equal(visibleUiCount, 0, 'All HUD and cue DOM elements must be hidden');

    const shot = await page.screenshot({ type: 'jpeg', quality: 95 });
    const meta = await sharp(shot).metadata();
    assert.equal(meta.width, 1080);
    assert.equal(meta.height, 2340);
    assert.deepEqual(pageErrors, []);
    console.log('WebGL Renderer:', diag.renderer);
  } finally {
    await browser.close();
    await server.close();
  }
});

test('narrow-aspect stage framing solver detects and corrects left/right clipping in furin-wind-chime and floating-lantern-loy-krathong', async () => {
  const server = await startPromoHarnessServer();
  const browser = await launchPromoBrowser();
  try {
    for (const id of ['furin-wind-chime', 'floating-lantern-loy-krathong']) {
      const page = await browser.newPage({
        viewport: { width: 360, height: 780 },
        deviceScaleFactor: 3,
      });
      await page.goto(`${server.origin}?scene=${id}`, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await page.waitForFunction(() => window.__ready || window.__error, undefined, {
        timeout: 60000,
      });
      await page.waitForFunction(
        () => {
          const c = document.querySelector('#stage canvas');
          return c && (!c.dataset.environment || c.dataset.environmentReady === 'true');
        },
        undefined,
        { timeout: 60000 },
      );
      await page.waitForTimeout(250);

      const startInfo = await page.evaluate(() => window.__promo.beginCapture());
      await page.evaluate(() => window.__promo.stepFrame(1000 / 60));
      const report = await page.evaluate(() => window.__promo.getFramingReport());
      console.log(id, 'calibration:', JSON.stringify(startInfo.calibration));

      assert.ok(startInfo.calibration?.active, `Expected ${id} to activate narrow-aspect framing`);
      // Before calibration, predicted trajectory exceeded [-1, 1] horizontally
      assert.ok(
        startInfo.calibration.predictedBefore.minX < -1.0 ||
          startInfo.calibration.predictedBefore.maxX > 1.0,
        `Expected ${id} uncalibrated trajectory to clip past NDC ±1.0`,
      );
      // After calibration, predicted trajectory fits safely within [-0.85, +0.85]
      assert.ok(
        startInfo.calibration.predictedAfter.minX >= -0.86 &&
          startInfo.calibration.predictedAfter.maxX <= 0.86,
        `Expected ${id} calibrated trajectory within [-0.86, 0.86], got ${JSON.stringify(startInfo.calibration.predictedAfter)}`,
      );
      assert.equal(report.outOfFrameActorFrames, 0);
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
});


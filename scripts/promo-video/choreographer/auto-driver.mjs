import fs from 'node:fs';
import path from 'node:path';
import { createFramePipeEncoder } from '../editor/ffmpeg-utils.mjs';
import { loadSceneRecipe, runWoodfishAdapter } from './adapters.mjs';

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(u) {
  const x = clamp(u, 0, 1);
  return x * x * (3 - 2 * x);
}

function createDriverHelpers({ page, encoder, fps, viewport }) {
  let frameIndex = 0;
  let lastTipPos = { x: viewport.cssWidth * 0.5, y: viewport.cssHeight * 0.55 };
  const events = [];
  const stepSpans = [];

  const currentTimeSec = () => Number((frameIndex / fps).toFixed(4));

  function markEvent(name, extra = {}) {
    events.push({ name, frame: frameIndex, timeSec: currentTimeSec(), ...extra });
  }

  function recordStepSpan(span) {
    stepSpans.push(span);
  }

  async function setFingertip(opts) {
    if (typeof opts.x === 'number') lastTipPos.x = opts.x;
    if (typeof opts.y === 'number') lastTipPos.y = opts.y;
    await page.evaluate((payload) => window.__promo.setFingertip(payload), opts);
  }

  async function recordFrames(count, beforeFrame) {
    const n = Math.max(0, Math.round(count));
    const dtMs = 1000 / fps;
    for (let i = 0; i < n; i++) {
      if (beforeFrame) {
        await beforeFrame(i, n);
      }
      await page.evaluate((dt) => window.__promo.stepFrame(dt), dtMs);
      const jpeg = await page.screenshot({ type: 'jpeg', quality: 96 });
      await encoder.writeFrame(jpeg);
      frameIndex++;
    }
  }

  async function holdIdle(seconds) {
    await setFingertip({ visible: false, pressed: false });
    await recordFrames(Math.round(seconds * fps));
  }

  async function getState() {
    return page.evaluate(() => window.__promo.getState());
  }

  async function glideFingertipTo(target, seconds = 0.2) {
    const from = { ...lastTipPos };
    const frames = Math.max(3, Math.round(seconds * fps));
    await recordFrames(frames, async (i, total) => {
      const e = smoothstep((i + 1) / total);
      const x = from.x + (target.x - from.x) * e;
      const y = from.y + (target.y - from.y) * e;
      await page.mouse.move(x, y);
      await setFingertip({ x, y, visible: true, pressed: false });
    });
  }

  async function performTap(point, { approachSec = 0.2, pressSec = 0.11, releaseSec = 0.14 } = {}) {
    const safePt = {
      x: clamp(point.x, 12, viewport.cssWidth - 12),
      y: clamp(point.y, 12, viewport.cssHeight - 12),
    };
    await glideFingertipTo(safePt, approachSec);

    const pressFrames = Math.max(3, Math.round(pressSec * fps));
    await recordFrames(pressFrames, async (i) => {
      if (i === 0) {
        await page.mouse.move(safePt.x, safePt.y);
        await page.mouse.down();
        await setFingertip({
          x: safePt.x,
          y: safePt.y,
          visible: true,
          pressed: true,
          ripple: true,
        });
      }
    });

    const releaseFrames = Math.max(3, Math.round(releaseSec * fps));
    await recordFrames(releaseFrames, async (i) => {
      if (i === 0) {
        await page.mouse.up();
        await setFingertip({ pressed: false });
      }
      if (i === releaseFrames - 1) {
        await setFingertip({ visible: false });
      }
    });
  }

  async function performDrag(
    from,
    to,
    {
      approachSec = 0.18,
      dragSec = 0.74,
      arcPx = 12,
      holdEndSec = 0.08,
      releaseSec = 0.12,
      initialProgress = null,
      stopEarlyOnProgress = true,
    } = {},
  ) {
    const p0 = {
      x: clamp(from.x, 10, viewport.cssWidth - 10),
      y: clamp(from.y, 10, viewport.cssHeight - 10),
    };
    const p1 = {
      x: clamp(to.x, 10, viewport.cssWidth - 10),
      y: clamp(to.y, 10, viewport.cssHeight - 10),
    };

    await glideFingertipTo(p0, approachSec);

    // Press down at source
    await recordFrames(3, async (i) => {
      if (i === 0) {
        await page.mouse.move(p0.x, p0.y);
        await page.mouse.down();
        await setFingertip({ x: p0.x, y: p0.y, visible: true, pressed: true, ripple: true });
      }
    });

    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Perpendicular unit vector for subtle natural hand curve
    const nx = -dy / dist;
    const ny = dx / dist;
    const effectiveArc = dist < 32 ? 0 : arcPx;

    const dragFrames = Math.max(10, Math.round(dragSec * fps));
    let autoCommitted = false;

    for (let i = 0; i < dragFrames; i++) {
      const u = (i + 1) / dragFrames;
      const e = smoothstep(u);
      // Fade out arc completely in the last 20% so final approach aligns straight into target
      const arcWeight = Math.sin(Math.PI * u) * (1 - smoothstep((u - 0.75) / 0.25));
      const x = clamp(p0.x + dx * e + nx * effectiveArc * arcWeight, 8, viewport.cssWidth - 8);
      const y = clamp(p0.y + dy * e + ny * effectiveArc * arcWeight, 8, viewport.cssHeight - 8);

      await recordFrames(1, async () => {
        await page.mouse.move(x, y);
        await setFingertip({ x, y, visible: true, pressed: true });
      });

      if (stopEarlyOnProgress && initialProgress !== null && i % 4 === 3) {
        const st = await getState();
        if (st.progress > initialProgress || st.completed) {
          autoCommitted = true;
          break;
        }
      }
    }

    if (!autoCommitted && holdEndSec > 0) {
      await recordFrames(Math.max(2, Math.round(holdEndSec * fps)), async (i) => {
        if (i === 0) {
          await page.mouse.move(p1.x, p1.y);
          await setFingertip({ x: p1.x, y: p1.y, visible: true, pressed: true });
        }
      });
    }

    const releaseFrames = Math.max(3, Math.round(releaseSec * fps));
    await recordFrames(releaseFrames, async (i) => {
      if (i === 0) {
        await page.mouse.up();
        await setFingertip({ pressed: false });
      }
      if (i === releaseFrames - 1) {
        await setFingertip({ visible: false });
      }
    });
  }

  return {
    page,
    fps,
    viewport,
    getFrameCount: () => frameIndex,
    currentTimeSec,
    getEvents: () => events,
    getStepSpans: () => stepSpans,
    markEvent,
    recordStepSpan,
    setFingertip,
    recordFrames,
    holdIdle,
    getState,
    performTap,
    performDrag,
  };
}

/**
 * Steps virtual frames while the scene is actively animating a transition,
 * folding crease, pouring stream, ringing chime, or running a 3s QuietEnding.
 */
async function waitForStepSettlement(driver, prevProgress, prevCueKey, maxWaitSec = 10.0) {
  const maxFrames = Math.round(maxWaitSec * driver.fps);
  let elapsedFrames = 0;
  let quietSeen = false;

  while (elapsedFrames < maxFrames) {
    const st = await driver.getState();
    if (st.completed) {
      return { state: st, settledReason: 'completed', quietSeen };
    }

    if (st.quietEnding) {
      quietSeen = true;
      await driver.recordFrames(4);
      elapsedFrames += 4;
      continue;
    }

    if (
      st.closeInspectionPhase === 'approaching' ||
      st.closeInspectionPhase === 'returning'
    ) {
      await driver.recordFrames(3);
      elapsedFrames += 3;
      continue;
    }

    const btnBusy = Boolean(st.actionButton && st.actionButton.disabled && !st.actionButton.hidden);
    const ringWait = Boolean(
      st.actionButton && st.actionButton.hidden && st.cues.length === 0 && !st.completed,
    );

    if (btnBusy || ringWait) {
      await driver.recordFrames(3);
      elapsedFrames += 3;
      continue;
    }

    const curCue = st.cues[0];
    const curCueKey = curCue ? `${curCue.kind}:${curCue.label}` : '';
    if (
      st.progress > prevProgress ||
      st.closeInspectionPhase === 'viewing' ||
      (curCue && curCueKey !== prevCueKey) ||
      (curCue && elapsedFrames >= 12)
    ) {
      return { state: st, settledReason: 'ready-next', quietSeen };
    }

    await driver.recordFrames(3);
    elapsedFrames += 3;
  }

  return { state: await driver.getState(), settledReason: 'timeout', quietSeen };
}

function choosePrimaryCue(cues, recipe) {
  if (!cues.length) return null;
  if (recipe.preferDragOverTapOnRing) {
    const dragCue = cues.find((c) => c.kind === 'drag' && (c.target || c.direction));
    if (dragCue) return dragCue;
  }
  return cues[0];
}

/**
 * L1 Generic Cue-Driven Choreographer + L2 Engine Adapters + L3 Recipe Overrides.
 * Captures a pure 3D 60fps raw master video, natural stereo SFX WAV, and timeline.json.
 */
export async function captureRitualRaw({
  browser,
  origin,
  ritual,
  aspect,
  fps = 60,
  rawDir,
}) {
  fs.mkdirSync(rawDir, { recursive: true });
  const rawVideoPath = path.join(rawDir, 'raw.mp4');
  const rawAudioPath = path.join(rawDir, 'sfx.wav');
  const timelinePath = path.join(rawDir, 'timeline.json');
  const recipe = loadSceneRecipe(ritual.id);

  const context = await browser.newContext({
    viewport: { width: aspect.cssWidth, height: aspect.cssHeight },
    deviceScaleFactor: aspect.deviceScaleFactor,
    locale: 'zh-CN',
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 260));
  });

  const encoder = createFramePipeEncoder({ outPath: rawVideoPath, fps });

  try {
    const query = new URLSearchParams({
      scene: ritual.id,
      hideControls: '1',
      hideCues: '1',
      fingertip: '1',
    });
    await page.goto(`${origin}?${query.toString()}`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });

    await page.waitForFunction(
      () => window.__ready || window.__error,
      undefined,
      { timeout: 120000 },
    );

    const initDiag = await page.evaluate(() => window.__promo.getDiagnostics());
    if (initDiag.error) {
      throw new Error(`Scene mount error for ${ritual.id}: ${initDiag.error}`);
    }

    // Wait for async HDR sky & 3D trees before recording Frame 0
    await page.waitForFunction(
      () => {
        const c = document.querySelector('#stage canvas');
        if (!c) return false;
        const envReady = !c.dataset.environment || c.dataset.environmentReady === 'true';
        const treeReady = c.dataset.treeStatus !== 'loading';
        return envReady && treeReady;
      },
      undefined,
      { timeout: 120000 },
    );
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(450);

    // Switch seamlessly into deterministic 60 fps virtual clock
    await page.evaluate(() => window.__promo.beginCapture());

    const driver = createDriverHelpers({
      page,
      encoder,
      fps,
      viewport: aspect,
    });

    if (ritual.engine === 'woodfish@1') {
      await runWoodfishAdapter({ driver, recipe, viewport: aspect });
    } else {
      // L1 Universal Cue-Driven Choreographer
      driver.markEvent('establish_start');
      await driver.holdIdle(recipe.establishSec ?? 1.0);
      driver.markEvent('establish_end');

      // Handle initial craft variant choices if present
      let state = await driver.getState();
      if (state.choiceCount > 0) {
        await page.evaluate(() => {
          const btn = document.querySelector('#stage .scene-craft-choices button');
          if (btn) btn.click();
        });
        await driver.recordFrames(10);
      }

      const maxActions = Math.max(24, ritual.steps * 4);
      let stuckAttempts = 0;
      let lastSignature = '';

      for (let actIdx = 0; actIdx < maxActions; actIdx++) {
        state = await driver.getState();
        if (state.completed) break;

        // 1. Wait out active QuietEnding without touching controls
        if (state.quietEnding) {
          driver.markEvent('quiet_ending_start');
          await waitForStepSettlement(driver, state.progress, '', 8.0);
          driver.markEvent('quiet_ending_end');
          state = await driver.getState();
          if (state.completed) break;
        }

        // 2. Handle Close Inspection viewing stage (orbit + tap background corner to return)
        if (state.closeInspectionPhase === 'viewing') {
          const stepStartSec = driver.currentTimeSec();
          const cx = aspect.cssWidth * 0.5;
          const cy = aspect.cssHeight * 0.48;
          await driver.performDrag(
            { x: cx - 54, y: cy + 8 },
            { x: cx + 58, y: cy - 10 },
            {
              approachSec: 0.16,
              dragSec: recipe.inspectionOrbitSec ?? 1.2,
              arcPx: -10,
              holdEndSec: 0.16,
              stopEarlyOnProgress: false,
            },
          );
          await driver.holdIdle(0.22);
          // Tap clean top-left sky corner to exit close inspection
          await driver.performTap(
            { x: 28, y: 76 },
            { approachSec: 0.16, pressSec: 0.09, releaseSec: 0.12 },
          );
          await waitForStepSettlement(driver, state.progress, 'close-inspection', 4.0);
          driver.recordStepSpan({
            index: driver.getStepSpans().length + 1,
            kind: 'inspect',
            label: 'close-inspection-orbit',
            startSec: stepStartSec,
            endSec: driver.currentTimeSec(),
            gestureMode: 'pointer',
          });
          continue;
        }

        // 3. Handle explicit continuous-play finish button if no primary cues remain
        if (state.hasFinishButton && state.cues.length === 0) {
          await page.evaluate(() => {
            const finish = document.querySelector(
              '#stage .scene-continuous-finish, #stage .scene-sansi-finish, #stage .scene-woodfish-finish, #stage .scene-yut-finish',
            );
            if (finish) finish.click();
          });
          await waitForStepSettlement(driver, state.progress, 'finish-btn', 4.0);
          continue;
        }

        const cue = choosePrimaryCue(state.cues, recipe);
        if (!cue) {
          // Wait briefly in case a step handover is still unveiling cues
          const settled = await waitForStepSettlement(driver, state.progress, '', 2.5);
          if (settled.state.completed) break;
          if (!settled.state.cues.length) {
            const clicked = await page.evaluate(() => window.__promo.triggerAssistiveAction());
            if (!clicked) break;
            await waitForStepSettlement(driver, state.progress, 'assistive', 5.0);
          }
          continue;
        }

        const cueKey = `${cue.kind}:${cue.label}`;
        const sig = `${state.progress}:${state.closeInspectionPhase ?? ''}:${cueKey}:${Math.round(cue.source.x)}:${Math.round(cue.source.y)}`;
        if (sig === lastSignature) {
          stuckAttempts++;
        } else {
          stuckAttempts = 0;
          lastSignature = sig;
        }

        const stepStartSec = driver.currentTimeSec();
        let gestureMode = 'pointer';

        if (stuckAttempts >= 2) {
          // Fallback assistive trigger so batch runs never stall on an occluded mesh
          gestureMode = 'assistive-fallback';
          await driver.performTap(cue.source, {
            approachSec: 0.14,
            pressSec: 0.08,
            releaseSec: 0.08,
          });
          await page.evaluate(() => window.__promo.triggerAssistiveAction());
          stuckAttempts = 0;
        } else if (cue.kind === 'tap') {
          await driver.performTap(cue.source, {
            approachSec: recipe.tapApproachSec ?? 0.2,
            pressSec: 0.1,
            releaseSec: 0.12,
          });
        } else if (cue.kind === 'drag' && cue.target) {
          await driver.performDrag(cue.source, cue.target, {
            approachSec: 0.18,
            dragSec: recipe.dragSec ?? 0.74,
            arcPx: recipe.arcPx ?? 12,
            holdEndSec: 0.08,
            initialProgress: state.progress,
            stopEarlyOnProgress: true,
          });
        } else if (cue.kind === 'drag' && cue.direction) {
          const [dx, dy] = cue.direction;
          const len = Math.hypot(dx, dy) || 1;
          const distPx = 92 + stuckAttempts * 26;
          const target = {
            x: cue.source.x + (dx / len) * distPx,
            y: cue.source.y + (dy / len) * distPx,
          };
          await driver.performDrag(cue.source, target, {
            approachSec: 0.18,
            dragSec: recipe.dragSec ?? 0.72,
            arcPx: 0,
            holdEndSec: 0.08,
            initialProgress: state.progress,
            stopEarlyOnProgress: false,
          });
        } else if (cue.kind === 'rotate') {
          const target = {
            x: cue.source.x + 68,
            y: cue.source.y - 10,
          };
          await driver.performDrag(
            { x: cue.source.x - 42, y: cue.source.y + 8 },
            target,
            {
              approachSec: 0.18,
              dragSec: 0.95,
              arcPx: -12,
              holdEndSec: 0.1,
              stopEarlyOnProgress: false,
            },
          );
        } else {
          await driver.performTap(cue.source);
        }

        const settled = await waitForStepSettlement(driver, state.progress, cueKey, 9.5);
        driver.recordStepSpan({
          index: driver.getStepSpans().length + 1,
          kind: cue.kind,
          label: cue.label,
          startSec: stepStartSec,
          endSec: driver.currentTimeSec(),
          progressAfter: settled.state.progress,
          gestureMode,
        });

        if (settled.state.completed) break;
        if (!settled.state.quietEnding && (recipe.betweenStepPauseSec ?? 0) > 0) {
          await driver.holdIdle(recipe.betweenStepPauseSec);
        }
      }

      const finalCheck = await driver.getState();
      if (finalCheck.quietEnding && !finalCheck.completed) {
        driver.markEvent('quiet_ending_start');
        await waitForStepSettlement(driver, finalCheck.progress, '', 8.0);
        driver.markEvent('quiet_ending_end');
      }

      driver.markEvent('post_complete_start');
      await driver.holdIdle(recipe.postCompleteHoldSec ?? 1.8);
      driver.markEvent('capture_end');
    }

    await encoder.finish();

    // Render sample-accurate 48 kHz stereo WAV from recorded WebAudio graph
    const audioRender = await page.evaluate(() => window.__promo.renderCapturedAudioWav());
    fs.writeFileSync(rawAudioPath, Buffer.from(audioRender.wavBase64, 'base64'));

    const finalState = await page.evaluate(() => window.__promo.getState());
    const finalDiag = await page.evaluate(() => window.__promo.getDiagnostics());
    const checkpoints = await page.evaluate(() => window.__promo.getCheckpoints());
    const framingAudit = await page.evaluate(() => window.__promo.getFramingReport());

    const timeline = {
      schemaVersion: 1,
      sceneId: ritual.id,
      zhTitle: ritual.zhTitle,
      enTitle: ritual.enTitle,
      engine: ritual.engine,
      stage: ritual.stage,
      aspect: aspect.id,
      width: aspect.width,
      height: aspect.height,
      fps,
      totalFrames: driver.getFrameCount(),
      rawDurationSec: driver.currentTimeSec(),
      completed: finalState.completed,
      finalProgress: finalState.progress,
      expectedSteps: ritual.steps,
      soundTriggers: audioRender.triggerCount,
      audioPeakAbs: Number(audioRender.peakAbs.toFixed(5)),
      webglRenderer: finalDiag.renderer,
      shaderErrors: finalDiag.shaderErrors,
      pageErrors,
      consoleErrors,
      framingAudit,
      events: driver.getEvents(),
      steps: driver.getStepSpans(),
      checkpoints,
    };

    fs.writeFileSync(timelinePath, `${JSON.stringify(timeline, null, 2)}\n`, 'utf8');
    return {
      rawVideoPath,
      rawAudioPath,
      timelinePath,
      timeline,
    };
  } catch (err) {
    encoder.abort();
    throw err;
  } finally {
    await context.close();
  }
}

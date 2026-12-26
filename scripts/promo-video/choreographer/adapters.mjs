import fs from 'node:fs';
import path from 'node:path';
import { PROMO_SCRIPT_DIR } from '../catalog.mjs';

const DEFAULT_RECIPE = {
  establishSec: 1.0,
  betweenStepPauseSec: 0.32,
  postCompleteHoldSec: 1.8,
  dragSec: 0.72,
  arcPx: 12,
  tapApproachSec: 0.22,
  inspectionOrbitSec: 1.25,
  preferDragOverTapOnRing: false,
};

const BUILTIN_SCENE_TUNING = {
  crane: {
    establishSec: 0.85,
    betweenStepPauseSec: 0.16,
    postCompleteHoldSec: 0.95,
    dragSec: 0.78,
    tapApproachSec: 0.16,
  },
  'furin-wind-chime': {
    establishSec: 0.8,
    betweenStepPauseSec: 0.24,
    postCompleteHoldSec: 0.85,
    dragSec: 0.76,
    inspectionOrbitSec: 1.2,
    preferDragOverTapOnRing: true,
  },
  'floating-lantern-loy-krathong': {
    establishSec: 1.15,
    betweenStepPauseSec: 0.5,
    postCompleteHoldSec: 4.1,
    dragSec: 0.96,
    arcPx: 14,
  },
  'lam-tsuen-wishing-tree': {
    establishSec: 1.1,
    betweenStepPauseSec: 0.45,
    postCompleteHoldSec: 2.6,
    dragSec: 0.76,
    arcPx: 8,
  },
  'tibetan-water-bowls': {
    establishSec: 0.85,
    betweenStepPauseSec: 0.12,
    postCompleteHoldSec: 1.45,
    dragSec: 0.38,
    arcPx: 6,
  },
  woodfish: {
    establishSec: 0.95,
    strikeCount: 12,
    strikeIntervalSec: 0.76,
    postCompleteHoldSec: 1.25,
  },
};

export function loadSceneRecipe(sceneId) {
  const jsonPath = path.join(PROMO_SCRIPT_DIR, 'choreographer', 'recipes', `${sceneId}.json`);
  const fileOverride = fs.existsSync(jsonPath)
    ? JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
    : {};
  return {
    ...DEFAULT_RECIPE,
    ...(BUILTIN_SCENE_TUNING[sceneId] ?? {}),
    ...fileOverride,
  };
}

/**
 * L2 Dedicated Adapter for the independent `woodfish@1` engine.
 * Performs 12 calm, meditative strikes with subtle organic pointer movement
 * and soft virtual fingertip ripples so all 12 real strikes complete smoothly
 * within ~11.5s without requiring jump-cuts.
 */
export async function runWoodfishAdapter({ driver, recipe, viewport }) {
  const cx = viewport.cssWidth * 0.5;
  const cy = viewport.cssHeight * 0.48;
  const strikeCount = recipe.strikeCount ?? 12;
  const intervalSec = recipe.strikeIntervalSec ?? 0.76;

  // Establish shot while gently gliding mallet near the upper crown dome.
  driver.markEvent('establish_start');
  const establishFrames = Math.max(12, Math.round((recipe.establishSec ?? 0.95) * driver.fps));
  await driver.recordFrames(establishFrames, async (i, total) => {
    const p = i / Math.max(1, total - 1);
    const ndcX = 0.18 - p * 0.14;
    const ndcY = 0.18 + Math.sin(p * Math.PI) * 0.05;
    await driver.page.evaluate(
      ([x, y, imm]) => window.__promo.woodfishMove(x, y, imm),
      [ndcX, ndcY, i === 0],
    );
  });
  driver.markEvent('establish_end');

  for (let s = 0; s < strikeCount; s++) {
    const angle = s * 1.15;
    const px = cx + Math.sin(angle) * 14;
    const py = cy + Math.cos(angle * 0.8) * 9;
    const ndcX = ((px / viewport.cssWidth) * 2 - 1) * 0.45;
    const ndcY = (1 - (py / viewport.cssHeight) * 2) * 0.35 + 0.18;

    const stepStartSec = driver.currentTimeSec();
    const approachFrames = s === 0 ? 12 : 7;
    const pressFrames = 6;
    const totalStrikeFrames = Math.max(
      approachFrames + pressFrames + 6,
      Math.round(intervalSec * driver.fps),
    );
    const settleFrames = totalStrikeFrames - approachFrames - pressFrames;

    await driver.recordFrames(approachFrames, async (i, total) => {
      const u = (i + 1) / total;
      await driver.setFingertip({
        x: px,
        y: py,
        visible: true,
        pressed: false,
      });
      await driver.page.evaluate(
        ([x, y]) => window.__promo.woodfishMove(x, y, false),
        [ndcX * u, ndcY],
      );
    });

    await driver.recordFrames(pressFrames, async (i) => {
      if (i === 0) {
        await driver.setFingertip({
          x: px,
          y: py,
          visible: true,
          pressed: true,
          ripple: true,
        });
        await driver.page.evaluate(() => window.__promo.woodfishStrike());
      }
    });

    await driver.recordFrames(settleFrames, async (i) => {
      if (i === 0) {
        await driver.setFingertip({ pressed: false });
      }
      if (i === 8 && s === strikeCount - 1) {
        await driver.setFingertip({ visible: false });
      }
    });

    driver.recordStepSpan({
      index: s + 1,
      kind: 'strike',
      label: `strike-${s + 1}`,
      startSec: stepStartSec,
      endSec: driver.currentTimeSec(),
      gestureMode: 'woodfish-adapter',
    });
  }

  await driver.setFingertip({ visible: false, pressed: false });
  driver.markEvent('post_complete_start');
  await driver.holdIdle(recipe.postCompleteHoldSec ?? 1.25);
  driver.markEvent('capture_end');
}

/**
 * Computes an automatic edit plan that fits any ritual's raw capture into the
 * target body budget [minBodySec, maxBodySec] (default 10.0s .. 14.0s).
 *
 * Strategy:
 * 1. If rawDurationSec is already within [minBodySec, maxBodySec]:
 *    Keep a single untouched 1.0x continuous take.
 * 2. If rawDurationSec > maxBodySec:
 *    Preserve the opening (establish + first action) at 1.0x and the ending
 *    (final action + quiet ending + post-complete hold) at 1.0x, and condense
 *    the middle repetitive steps via pitch-preserved speed-up (up to 1.75x) or
 *    highlight sub-segments if extraordinarily long (> 22s).
 * 3. If rawDurationSec < minBodySec:
 *    Keep 1.0x (or gentle >= 0.88x slow motion) plus a calm tail hold clone
 *    (`padTailSec`) so the body reaches `minBodySec`.
 */
export function buildBodyEditPlan(
  timeline,
  { minBodySec = 10.0, maxBodySec = 14.0 } = {},
) {
  const rawDur = Number(timeline.rawDurationSec || 0);
  if (rawDur <= 0.1) {
    throw new Error(`Invalid rawDurationSec (${rawDur}) for ${timeline.sceneId}`);
  }

  // Case 1: Naturally inside [minBodySec, maxBodySec]
  if (rawDur >= minBodySec && rawDur <= maxBodySec) {
    return finalizePlan(
      [{ rawStartSec: 0, rawEndSec: rawDur, speed: 1.0, label: 'full-natural' }],
      0,
      rawDur,
    );
  }

  // Case 3: Shorter than minBodySec -> gentle 0.90x pace + tail hold if still short
  if (rawDur < minBodySec) {
    const gentleSpeed = Math.max(0.88, rawDur / minBodySec);
    const stretched = rawDur / gentleSpeed;
    const padTailSec = stretched < minBodySec ? Number((minBodySec - stretched + 0.15).toFixed(3)) : 0;
    return finalizePlan(
      [{ rawStartSec: 0, rawEndSec: rawDur, speed: Number(gentleSpeed.toFixed(4)), label: 'gentle-expand' }],
      padTailSec,
      rawDur,
    );
  }

  // Case 2: Longer than maxBodySec -> condense middle repetitive actions
  const targetSec = Number((maxBodySec - 0.65).toFixed(2)); // ~13.35s target for safety margin
  const steps = Array.isArray(timeline.steps) ? timeline.steps : [];
  const quietEvt = (timeline.events ?? []).find((e) => e.name === 'quiet_ending_start');
  const postEvt = (timeline.events ?? []).find((e) => e.name === 'post_complete_start');

  let headEnd = Math.min(rawDur * 0.24, 3.2);
  if (steps.length >= 3 && steps[0].endSec > 1.2 && steps[0].endSec < rawDur * 0.38) {
    headEnd = steps[0].endSec;
  }

  let tailStart = Math.max(headEnd + 1.5, rawDur - 4.2);
  if (quietEvt && quietEvt.timeSec > headEnd + 1.5) {
    // Include the last action leading into quiet ending if reasonable
    const preQuietStep = [...steps].reverse().find((s) => s.endSec <= quietEvt.timeSec + 0.15);
    tailStart = preQuietStep ? Math.max(headEnd + 1.2, preQuietStep.startSec) : quietEvt.timeSec;
  } else if (steps.length >= 3) {
    const lastStep = steps[steps.length - 1];
    tailStart = Math.max(headEnd + 1.5, Math.min(lastStep.startSec, (postEvt?.timeSec ?? rawDur) - 2.2));
  }

  // Clamp head + tail natural duration so middle has room to condense
  let naturalKeep = headEnd + (rawDur - tailStart);
  if (naturalKeep > targetSec - 2.4) {
    const scale = (targetSec - 2.6) / Math.max(0.1, naturalKeep);
    headEnd = Number((headEnd * scale).toFixed(3));
    const tailLen = Number(((rawDur - tailStart) * scale).toFixed(3));
    tailStart = Number((rawDur - tailLen).toFixed(3));
    naturalKeep = headEnd + tailLen;
  }

  const midRawLen = Math.max(0.2, tailStart - headEnd);
  const midBudget = Math.max(1.8, targetSec - naturalKeep);
  const neededMidSpeed = midRawLen / midBudget;

  if (neededMidSpeed <= 1.85) {
    const segments = [];
    if (headEnd > 0.15) {
      segments.push({
        rawStartSec: 0,
        rawEndSec: Number(headEnd.toFixed(3)),
        speed: 1.0,
        label: 'opening-natural',
      });
    }
    segments.push({
      rawStartSec: Number(headEnd.toFixed(3)),
      rawEndSec: Number(tailStart.toFixed(3)),
      speed: Number(neededMidSpeed.toFixed(4)),
      label: 'middle-condensed',
    });
    if (rawDur - tailStart > 0.15) {
      segments.push({
        rawStartSec: Number(tailStart.toFixed(3)),
        rawEndSec: rawDur,
        speed: 1.0,
        label: 'finale-natural',
      });
    }
    return finalizePlan(segments, 0, rawDur);
  }

  // Very long ritual (> ~23s): sample representative middle window at 1.45x
  const sampleMidOutLen = midBudget;
  const sampleMidRawLen = Math.min(midRawLen, sampleMidOutLen * 1.45);
  const midCenter = headEnd + midRawLen * 0.5;
  const sampleStart = Number(Math.max(headEnd, midCenter - sampleMidRawLen * 0.5).toFixed(3));
  const sampleEnd = Number(Math.min(tailStart, sampleStart + sampleMidRawLen).toFixed(3));

  const segments = [
    { rawStartSec: 0, rawEndSec: Number(headEnd.toFixed(3)), speed: 1.0, label: 'opening-natural' },
    { rawStartSec: sampleStart, rawEndSec: sampleEnd, speed: 1.45, label: 'middle-highlight' },
    { rawStartSec: Number(tailStart.toFixed(3)), rawEndSec: rawDur, speed: 1.0, label: 'finale-natural' },
  ].filter((s) => s.rawEndSec - s.rawStartSec > 0.12);

  return finalizePlan(segments, 0, rawDur);
}

function finalizePlan(rawSegments, padTailSec, rawDurationSec) {
  let cursor = 0;
  const segments = rawSegments.map((seg) => {
    const rawLen = Math.max(0.05, seg.rawEndSec - seg.rawStartSec);
    const outLen = rawLen / seg.speed;
    const item = {
      ...seg,
      outStartSec: Number(cursor.toFixed(4)),
      outEndSec: Number((cursor + outLen).toFixed(4)),
      outDurationSec: Number(outLen.toFixed(4)),
    };
    cursor += outLen;
    return item;
  });

  const editedBodyDurationSec = Number((cursor + padTailSec).toFixed(3));

  function mapRawToEditedSec(rawSec) {
    const t = Math.max(0, Math.min(rawDurationSec, rawSec));
    for (const seg of segments) {
      if (t >= seg.rawStartSec && t <= seg.rawEndSec) {
        return Number((seg.outStartSec + (t - seg.rawStartSec) / seg.speed).toFixed(3));
      }
    }
    // If t fell inside an excised gap, snap to nearest segment boundary
    for (let i = 0; i < segments.length - 1; i++) {
      if (t > segments[i].rawEndSec && t < segments[i + 1].rawStartSec) {
        return segments[i].outEndSec;
      }
    }
    return editedBodyDurationSec;
  }

  return {
    rawDurationSec,
    editedBodyDurationSec,
    padTailSec,
    segments,
    mapRawToEditedSec,
  };
}

// General narrow-portrait (19.5:9 / 9:16) 3D subject frustum framing solver &
// frame-by-frame NDC subject bounds auditor for the promo capture harness.
//
// Root cause addressed:
// Around 50 procedural scenes in `packages/scenes/src/` size their PerspectiveCamera
// via a linear `portraitBoost(aspect, factor)` heuristic tuned for the App's ~0.8..1.04
// stage card. On a full-screen 19.5:9 stage (`aspect = 360/780 ≈ 0.4615`), horizontal
// field-of-view shrinks by >55%, causing off-center initial props (e.g. `furin-wind-chime`
// on its left preparation rack at x = -0.62..-1.08) or wide destination trajectories
// (e.g. `floating-lantern-loy-krathong` drifting to WATER x = +0.69..+1.18) to clip past
// NDC ±1.0, and scenes like `furin-wind-chime` reset `camera.position` every `update(dt)`.
//
// Instead of hardcoding per-frame nudges, this module:
// 1. Discovers foreground ritual subjects & all `interactionCues` actor trajectories;
// 2. Solves the exact perspective frustum offset `(panRight, panUp, pullback)` once
//    after scene warmup so the full ritual trajectory fits within safe NDC `[-0.80, +0.80]`,
//    leaving already-fitted frustum scenes (`lam-tsuen`, `tibetan-water-bowls`, etc.) untouched;
// 3. Applies the constant stage offset consistently before main-camera rendering while
//    yielding cleanly to `close-inspection` close-up orbits;
// 4. Audits actual foreground subject NDC bounds on every captured frame.

import * as THREE from 'three';

const IGNORED_ROOT_NAMES = new Set([
  'cozy-environment',
  'interaction-cue-presentations',
  'close-inspection-fill',
]);

const MAX_SUBJECT_PROP_HORIZONTAL_SPAN = 3.85;
const MAX_SUBJECT_PROP_CENTER_X = 2.05;
const MAX_SUBJECT_PROP_CENTER_Z = 2.6;
const MAX_PROP_MIN_EXTENT_X = -2.15;
const MAX_PROP_MAX_EXTENT_X = 2.15;

export type SubjectMeshEntry = {
  mesh: THREE.Mesh;
  isInteractiveActor: boolean;
  actorRoot: THREE.Object3D | null;
};

export type FrameNdcBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  actorMinX: number;
  actorMaxX: number;
  actorMinY: number;
  actorMaxY: number;
  minXObject: string;
  maxXObject: string;
  subjectMeshCount: number;
};

export type StageFramingCalibration = {
  active: boolean;
  reason: string;
  panRight: number;
  panUp: number;
  pullback: number;
  predictedBefore: { minX: number; maxX: number; minY: number; maxY: number };
  predictedAfter: { minX: number; maxX: number; minY: number; maxY: number };
};

function isVisibleHierarchy(obj: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = obj; cur; cur = cur.parent) {
    if (!cur.visible) return false;
    if (IGNORED_ROOT_NAMES.has(cur.name)) return false;
  }
  return true;
}

function hasRenderableMaterial(mesh: THREE.Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  if (!mats.length) return false;
  return mats.some((mat) => {
    if (!mat || !mat.visible) return false;
    if (mat.type === 'ShadowMaterial') return false;
    if (mat.transparent && typeof mat.opacity === 'number' && mat.opacity <= 0.05) {
      return false;
    }
    return true;
  });
}

function sampleMeshWorldPoints(mesh: THREE.Mesh, maxSamples = 56): THREE.Vector3[] {
  const pos = mesh.geometry?.getAttribute('position');
  if (!pos || pos.count === 0) return [];
  mesh.updateWorldMatrix(true, false);
  const mat = mesh.matrixWorld;
  const count = pos.count;
  const stride = Math.max(1, Math.floor(count / maxSamples));
  const pts: THREE.Vector3[] = [];

  let minXIdx = 0;
  let maxXIdx = 0;
  let minYIdx = 0;
  let maxYIdx = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const tmp = new THREE.Vector3();
  for (let i = 0; i < count; i += stride) {
    tmp.fromBufferAttribute(pos, i).applyMatrix4(mat);
    if (!Number.isFinite(tmp.x) || !Number.isFinite(tmp.y) || !Number.isFinite(tmp.z)) continue;
    pts.push(tmp.clone());
    if (tmp.x < minX) { minX = tmp.x; minXIdx = i; }
    if (tmp.x > maxX) { maxX = tmp.x; maxXIdx = i; }
    if (tmp.y < minY) { minY = tmp.y; minYIdx = i; }
    if (tmp.y > maxY) { maxY = tmp.y; maxYIdx = i; }
  }

  // Ensure exact extreme vertices along X/Y are included even if skipped by stride
  for (const idx of new Set([0, count - 1, minXIdx, maxXIdx, minYIdx, maxYIdx])) {
    if (idx >= 0 && idx < count) {
      tmp.fromBufferAttribute(pos, idx).applyMatrix4(mat);
      if (Number.isFinite(tmp.x)) pts.push(tmp.clone());
    }
  }
  return pts;
}

function computeSubtreeHorizontalSpan(root: THREE.Object3D): {
  spanX: number;
  spanZ: number;
  minX: number;
  maxX: number;
  empty: boolean;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  root.updateWorldMatrix(true, true);
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !isVisibleHierarchy(mesh) || !hasRenderableMaterial(mesh)) return;
    for (const p of sampleMeshWorldPoints(mesh, 24)) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
  });
  if (!Number.isFinite(minX)) {
    return { spanX: 0, spanZ: 0, minX: 0, maxX: 0, empty: true };
  }
  return {
    spanX: maxX - minX,
    spanZ: maxZ - minZ,
    minX,
    maxX,
    empty: false,
  };
}

function resolveMovableActorRoot(cueObject: THREE.Object3D): THREE.Object3D {
  let current = cueObject;
  while (current.parent && !(current.parent as THREE.Scene).isScene) {
    const parent = current.parent;
    if (IGNORED_ROOT_NAMES.has(parent.name)) break;
    const stats = computeSubtreeHorizontalSpan(parent);
    // Stop before wide scene-root containers that hold the entire waterfront/eave stage
    if (
      stats.empty ||
      Math.max(stats.spanX, stats.spanZ) > 2.6 ||
      stats.minX < -1.95 ||
      stats.maxX > 1.95
    ) {
      break;
    }
    current = parent;
  }
  return current;
}

function belongsTo(node: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = node; cur; cur = cur.parent) {
    if (cur === ancestor) return true;
  }
  return false;
}

export function discoverForegroundSubjects(scenes: Iterable<THREE.Scene>): {
  entries: SubjectMeshEntry[];
  cueDestinations: Array<{ actorRoot: THREE.Object3D; anchorWorld: THREE.Vector3; destWorld: THREE.Vector3 }>;
} {
  const actorRoots = new Set<THREE.Object3D>();
  const cueDestinations: Array<{
    actorRoot: THREE.Object3D;
    anchorWorld: THREE.Vector3;
    destWorld: THREE.Vector3;
  }> = [];

  for (const scene of scenes) {
    scene.updateMatrixWorld(true);
    scene.traverse((obj) => {
      if (!isVisibleHierarchy(obj)) return;
      // Woodfish meshes use explicit bindings without procedural interactionCues on Mallet
      if (obj.name === 'WoodfishBody' || obj.name === 'Mallet') {
        actorRoots.add(obj);
      }
      const cues = obj.userData?.interactionCues as
        | Array<{
            anchor?: [number, number, number];
            destination?: THREE.Object3D | (() => THREE.Vector3);
          }>
        | undefined;
      if (!cues || !cues.length) return;
      const root = resolveMovableActorRoot(obj);
      actorRoots.add(root);

      for (const cue of cues) {
        if (!cue.destination) continue;
        try {
          const anchor = cue.anchor ?? [0, 0, 0];
          const anchorWorld = obj.localToWorld(new THREE.Vector3(anchor[0], anchor[1], anchor[2]));
          const destWorld =
            typeof cue.destination === 'function'
              ? cue.destination().clone()
              : cue.destination.getWorldPosition(new THREE.Vector3());
          if (
            Number.isFinite(destWorld.x) &&
            Number.isFinite(destWorld.y) &&
            Number.isFinite(destWorld.z)
          ) {
            cueDestinations.push({ actorRoot: root, anchorWorld, destWorld });
          }
        } catch {
          // Ignore dynamic destination errors when a step isn't initialized yet.
        }
      }
    });
  }

  const entries: SubjectMeshEntry[] = [];
  const rootsList = [...actorRoots];

  for (const scene of scenes) {
    scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      if ((node as unknown as THREE.Sprite).isSprite) return;
      if (/halo|glow|shadow|contact/i.test(mesh.name)) return;
      if (!isVisibleHierarchy(mesh) || !hasRenderableMaterial(mesh)) return;

      const matchedRoot = rootsList.find((r) => belongsTo(mesh, r)) ?? null;
      if (matchedRoot) {
        entries.push({ mesh, isInteractiveActor: true, actorRoot: matchedRoot });
        return;
      }

      // Non-actor foreground mesh: include only bounded ritual props (exclude wide
      // architectural beams, rivers, or long pier planks spanning off-screen).
      const pts = sampleMeshWorldPoints(mesh, 28);
      if (!pts.length) return;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      const spanX = maxX - minX;
      const spanZ = maxZ - minZ;
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;

      // Exclude roof eave sub-parts positioned along an off-screen beam
      if (/^furin-eave-(?!hook)/.test(mesh.name)) return;

      if (
        Math.max(spanX, spanZ) <= MAX_SUBJECT_PROP_HORIZONTAL_SPAN &&
        Math.abs(cx) <= MAX_SUBJECT_PROP_CENTER_X &&
        Math.abs(cz) <= MAX_SUBJECT_PROP_CENTER_Z &&
        minX >= MAX_PROP_MIN_EXTENT_X &&
        maxX <= MAX_PROP_MAX_EXTENT_X
      ) {
        entries.push({ mesh, isInteractiveActor: false, actorRoot: null });
      }
    });
  }

  return { entries, cueDestinations };
}

function projectPointsNdc(points: THREE.Vector3[], camera: THREE.Camera) {
  camera.updateMatrixWorld(true);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const p = new THREE.Vector3();
  for (const worldPt of points) {
    p.copy(worldPt).project(camera);
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) continue;
    if (p.z < -1 || p.z > 1.05) continue;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX: Number.isFinite(minX) ? Number(minX.toFixed(4)) : 0,
    maxX: Number.isFinite(maxX) ? Number(maxX.toFixed(4)) : 0,
    minY: Number.isFinite(minY) ? Number(minY.toFixed(4)) : 0,
    maxY: Number.isFinite(maxY) ? Number(maxY.toFixed(4)) : 0,
  };
}

/**
 * Predicts the full 3D point cloud envelope of a ritual's subjects across its
 * initial pose and all cue destination poses, then computes the minimal constant
 * `(panRight, panUp, pullback)` needed to keep the entire trajectory inside
 * `[-safeMarginX, +safeMarginX]` NDC on narrow portrait screens.
 */
export function calibratePerspectiveStageFraming(
  scenes: Iterable<THREE.Scene>,
  camera: THREE.PerspectiveCamera,
  {
    triggerNdcThreshold = 0.88,
    safeMarginX = 0.76,
    safeMarginY = 0.78,
    actorPadMeters = 0.09,
    maxAbsPanRight = 0.24,
  } = {},
): StageFramingCalibration {
  const { entries, cueDestinations } = discoverForegroundSubjects(scenes);
  if (!entries.length) {
    return {
      active: false,
      reason: 'no-subject-meshes',
      panRight: 0,
      panUp: 0,
      pullback: 0,
      predictedBefore: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
      predictedAfter: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
    };
  }

  const detectPoints: THREE.Vector3[] = [];
  const pointsByActor = new Map<THREE.Object3D, THREE.Vector3[]>();

  for (const entry of entries) {
    const pts = sampleMeshWorldPoints(entry.mesh, 48);
    for (const pt of pts) {
      detectPoints.push(pt);
    }
    if (entry.isInteractiveActor && entry.actorRoot) {
      let arr = pointsByActor.get(entry.actorRoot);
      if (!arr) {
        arr = [];
        pointsByActor.set(entry.actorRoot, arr);
      }
      arr.push(...pts);
    }
  }

  const translatedActorClouds: Array<{ pts: THREE.Vector3[]; actorSpanY: number }> = [];
  // Translate interactive actor point clouds to all their registered cue destinations
  for (const dest of cueDestinations) {
    const actorPts = pointsByActor.get(dest.actorRoot);
    if (!actorPts || !actorPts.length) continue;
    let minActorY = Infinity;
    let maxActorY = -Infinity;
    for (const pt of actorPts) {
      if (pt.y < minActorY) minActorY = pt.y;
      if (pt.y > maxActorY) maxActorY = pt.y;
    }
    const actorSpanY = Number.isFinite(minActorY) ? Math.max(0, maxActorY - minActorY) : 0.25;

    const rootWorld = dest.actorRoot.getWorldPosition(new THREE.Vector3());
    const deltaRoot = dest.destWorld.clone().sub(rootWorld);
    const deltaAnchor = dest.destWorld.clone().sub(dest.anchorWorld);

    for (const delta of [deltaRoot, deltaAnchor]) {
      if (delta.length() > 6.5) continue;
      const movedCloud: THREE.Vector3[] = [];
      for (const pt of actorPts) {
        const moved = pt.clone().add(delta);
        detectPoints.push(moved);
        movedCloud.push(moved);
      }
      translatedActorClouds.push({ pts: movedCloud, actorSpanY });
    }
  }

  const predictedBefore = projectPointsNdc(detectPoints, camera);
  const exceedsSafeZone =
    predictedBefore.minX < -triggerNdcThreshold ||
    predictedBefore.maxX > triggerNdcThreshold ||
    predictedBefore.minY < -triggerNdcThreshold ||
    predictedBefore.maxY > triggerNdcThreshold;

  if (!exceedsSafeZone) {
    return {
      active: false,
      reason: 'already-within-safe-frustum',
      panRight: 0,
      panUp: 0,
      pullback: 0,
      predictedBefore,
      predictedAfter: predictedBefore,
    };
  }

  // Build full motion-padded envelope for camera offset solving:
  // - `actorPadMeters` around initial interactive actors (folding / wing spread)
  // - pendulum/drift pad around cue destinations proportional to actor vertical height
  //   (tall hanging actors like `furin-wind-chime` swing wider horizontally than low flat boats)
  const envelopePoints: THREE.Vector3[] = [...detectPoints];
  if (actorPadMeters > 0) {
    for (const pts of pointsByActor.values()) {
      for (const pt of pts) {
        envelopePoints.push(
          new THREE.Vector3(pt.x - actorPadMeters, pt.y, pt.z),
          new THREE.Vector3(pt.x + actorPadMeters, pt.y, pt.z),
          new THREE.Vector3(pt.x, pt.y + actorPadMeters, pt.z),
        );
      }
    }
  }
  for (const { pts, actorSpanY } of translatedActorClouds) {
    const destSwingPadX = THREE.MathUtils.clamp(actorSpanY * 0.42, 0.10, 0.34);
    for (const pt of pts) {
      envelopePoints.push(
        new THREE.Vector3(pt.x - destSwingPadX, pt.y, pt.z),
        new THREE.Vector3(pt.x + destSwingPadX, pt.y, pt.z),
        new THREE.Vector3(pt.x, pt.y + destSwingPadX * 0.45, pt.z),
        new THREE.Vector3(pt.x, pt.y - destSwingPadX * 0.3, pt.z),
      );
    }
  }

  camera.updateMatrixWorld(true);
  const camPos = camera.getWorldPosition(new THREE.Vector3());
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const back = new THREE.Vector3();
  camera.matrixWorld.extractBasis(right, up, back);
  const forward = back.clone().negate().normalize();
  right.normalize();
  up.normalize();

  // Compute centroid depth D0 of the envelope along camera forward ray
  let sumDepth = 0;
  let validDepthCount = 0;
  for (const pt of envelopePoints) {
    const d = pt.clone().sub(camPos).dot(forward);
    if (d > 0.2) {
      sumDepth += d;
      validDepthCount++;
    }
  }
  const nominalDepth = validDepthCount > 0 ? sumDepth / validDepthCount : 4.0;
  const focus0 = camPos.clone().addScaledVector(forward, nominalDepth);

  // Express points in camera-aligned coordinates centered at focus0
  const localCoords = envelopePoints.map((pt) => {
    const rel = pt.clone().sub(focus0);
    return {
      x: rel.dot(right),
      y: rel.dot(up),
      // Positive zTowardsCam means closer to the camera than focus0
      zTowardsCam: -rel.dot(forward),
    };
  });

  let minLocalX = Infinity;
  let maxLocalX = -Infinity;
  let minLocalY = Infinity;
  let maxLocalY = -Infinity;
  for (const c of localCoords) {
    if (c.x < minLocalX) minLocalX = c.x;
    if (c.x > maxLocalX) maxLocalX = c.x;
    if (c.y < minLocalY) minLocalY = c.y;
    if (c.y > maxLocalY) maxLocalY = c.y;
  }

  // Clamp horizontal pan so temporary side preparation racks don't pull centered hero rituals far off-axis
  const panRight = THREE.MathUtils.clamp(
    (minLocalX + maxLocalX) * 0.5,
    -maxAbsPanRight,
    maxAbsPanRight,
  );
  const panUp = THREE.MathUtils.clamp((minLocalY + maxLocalY) * 0.35, -0.35, 0.40);

  const effFovRad = THREE.MathUtils.degToRad(camera.getEffectiveFOV());
  const tauY = Math.tan(effFovRad * 0.5);
  const tauX = tauY * Math.max(0.2, camera.aspect);

  let requiredDepth = nominalDepth;
  for (const c of localCoords) {
    const dx = Math.abs(c.x - panRight);
    const dy = Math.abs(c.y - panUp);
    const needX = c.zTowardsCam + dx / Math.max(1e-4, safeMarginX * tauX);
    const needY = c.zTowardsCam + dy / Math.max(1e-4, safeMarginY * tauY);
    requiredDepth = Math.max(requiredDepth, needX, needY);
  }

  const pullback = Math.max(0, requiredDepth - nominalDepth);

  // Verify post-calibration predicted NDC bounds on a temporary clone
  const testCam = camera.clone();
  testCam.position
    .copy(camera.position)
    .addScaledVector(right, panRight)
    .addScaledVector(up, panUp)
    .addScaledVector(forward, -pullback);
  testCam.updateMatrixWorld(true);
  testCam.updateProjectionMatrix();
  const predictedAfter = projectPointsNdc(envelopePoints, testCam);

  return {
    active: true,
    reason: 'narrow-aspect-trajectory-fit',
    panRight: Number(panRight.toFixed(4)),
    panUp: Number(panUp.toFixed(4)),
    pullback: Number(pullback.toFixed(4)),
    predictedBefore,
    predictedAfter,
  };
}

export type OrthoFramingCalibration = {
  active: boolean;
  left: number;
  right: number;
  top: number;
  bottom: number;
  predictedBefore: { minX: number; maxX: number; minY: number; maxY: number };
  predictedAfter: { minX: number; maxX: number; minY: number; maxY: number };
};

/**
 * Calibrates narrow-portrait OrthographicCamera bounds (e.g. `woodfish@1`) so all
 * foreground ritual subjects (cushion, body, and mallet swing arc) fit horizontally
 * within `[-safeMarginX, +safeMarginX]` while clamping `camera.bottom >= minOrthoBottom`
 * so tall portrait screens never expose the foreground cutoff of the courtyard floor.
 */
export function calibrateOrthographicStageFraming(
  scenes: Iterable<THREE.Scene>,
  camera: THREE.OrthographicCamera,
  {
    safeMarginX = 0.86,
    malletSwingPadRight = 0.14,
    minOrthoBottom = -2.98,
  } = {},
): OrthoFramingCalibration {
  const { entries } = discoverForegroundSubjects(scenes);
  const rawWidth = camera.right - camera.left;
  const rawHeight = camera.top - camera.bottom;
  if (!entries.length || rawWidth <= 0 || rawHeight <= 0) {
    return {
      active: false,
      left: camera.left,
      right: camera.right,
      top: camera.top,
      bottom: camera.bottom,
      predictedBefore: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
      predictedAfter: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
    };
  }

  const aspect = rawWidth / rawHeight;
  const allPts: THREE.Vector3[] = [];
  for (const entry of entries) {
    const pts = sampleMeshWorldPoints(entry.mesh, 48);
    allPts.push(...pts);
    if (entry.mesh.name === 'Mallet') {
      for (const pt of pts) {
        allPts.push(new THREE.Vector3(pt.x + malletSwingPadRight, pt.y + 0.12, pt.z));
      }
    }
  }

  const predictedBefore = projectPointsNdc(allPts, camera);

  camera.updateMatrixWorld(true);
  const invCam = camera.matrixWorldInverse;
  let minCamX = Infinity;
  let maxCamX = -Infinity;
  let minCamY = Infinity;
  let maxCamY = -Infinity;
  const tmp = new THREE.Vector3();
  for (const worldPt of allPts) {
    tmp.copy(worldPt).applyMatrix4(invCam);
    if (tmp.x < minCamX) minCamX = tmp.x;
    if (tmp.x > maxCamX) maxCamX = tmp.x;
    if (tmp.y < minCamY) minCamY = tmp.y;
    if (tmp.y > maxCamY) maxCamY = tmp.y;
  }

  const centerX = (minCamX + maxCamX) * 0.5;
  const spanHalfX = (maxCamX - minCamX) * 0.5;
  const halfW = Math.max(1.65, spanHalfX / safeMarginX);
  const halfH = halfW / aspect;

  // Keep bottom >= minOrthoBottom so courtyard meadow floor never runs out at bottom of 19.5:9
  const baseCenterY = (minCamY + maxCamY) * 0.5 + 0.35;
  const centerY = Math.max(baseCenterY, minOrthoBottom + halfH);

  const left = Number((centerX - halfW).toFixed(4));
  const right = Number((centerX + halfW).toFixed(4));
  const bottom = Number((centerY - halfH).toFixed(4));
  const top = Number((centerY + halfH).toFixed(4));

  camera.left = left;
  camera.right = right;
  camera.top = top;
  camera.bottom = bottom;
  camera.updateProjectionMatrix();

  const predictedAfter = projectPointsNdc(allPts, camera);
  return {
    active: true,
    left,
    right,
    top,
    bottom,
    predictedBefore,
    predictedAfter,
  };
}

/**
 * Measures live NDC bounds of all currently visible foreground ritual subjects
 * on the active rendered frame so clipping can be audited across 100% of frames.
 */
export function measureLiveSubjectNdcBounds(
  scenes: Iterable<THREE.Scene>,
  camera: THREE.Camera,
): FrameNdcBounds | null {
  const { entries } = discoverForegroundSubjects(scenes);
  if (!entries.length) return null;

  camera.updateMatrixWorld(true);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let actorMinX = Infinity;
  let actorMaxX = -Infinity;
  let actorMinY = Infinity;
  let actorMaxY = -Infinity;
  let minXObject = '';
  let maxXObject = '';

  const p = new THREE.Vector3();
  for (const entry of entries) {
    const label = entry.mesh.name || entry.actorRoot?.name || 'unnamed-mesh';
    const pts = sampleMeshWorldPoints(entry.mesh, 36);
    for (const worldPt of pts) {
      p.copy(worldPt).project(camera);
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) continue;
      if (p.z < -1 || p.z > 1.05) continue;

      if (p.x < minX) {
        minX = p.x;
        minXObject = label;
      }
      if (p.x > maxX) {
        maxX = p.x;
        maxXObject = label;
      }
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;

      if (entry.isInteractiveActor) {
        if (p.x < actorMinX) actorMinX = p.x;
        if (p.x > actorMaxX) actorMaxX = p.x;
        if (p.y < actorMinY) actorMinY = p.y;
        if (p.y > actorMaxY) actorMaxY = p.y;
      }
    }
  }

  if (!Number.isFinite(minX)) return null;

  return {
    minX: Number(minX.toFixed(4)),
    maxX: Number(maxX.toFixed(4)),
    minY: Number(minY.toFixed(4)),
    maxY: Number(maxY.toFixed(4)),
    actorMinX: Number((Number.isFinite(actorMinX) ? actorMinX : minX).toFixed(4)),
    actorMaxX: Number((Number.isFinite(actorMaxX) ? actorMaxX : maxX).toFixed(4)),
    actorMinY: Number((Number.isFinite(actorMinY) ? actorMinY : minY).toFixed(4)),
    actorMaxY: Number((Number.isFinite(actorMaxY) ? actorMaxY : maxY).toFixed(4)),
    minXObject,
    maxXObject,
    subjectMeshCount: entries.length,
  };
}

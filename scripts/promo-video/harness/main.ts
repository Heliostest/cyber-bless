// Pure 3D Stage Promo Capture Harness.
// Mounts the official scene engine without App chrome or in-scene Chinese frosted-glass
// cue placards, renders a soft deterministic virtual fingertip, steps frames at an exact
// virtual 60 fps clock after full warmup, and captures sample-accurate natural SFX.

import * as THREE from 'three';
import '@src/packages/app/src/style.css';
import { builtInScenes } from '@src/packages/core/src/daily-scenes';
import { sceneStepCount } from '@src/packages/core/src/scene-steps';
import { sceneEngines, type WoodfishController } from '@src/packages/app/src/scene-engines';
import { sceneStage } from '@src/packages/app/src/scene-placement';
import { createSoftSoundPlayer } from '@wbr/shared';
import { installPromoAudioTap } from './audio-tap';

// 1. Ensure WebGL drawing buffers remain intact across screenshot reads & monitor shader compilation.
const glDiagnostics = {
  renderer: 'unknown',
  vendor: 'unknown',
  shaderErrors: [] as string[],
};

const origGetContext = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (
  contextId: string,
  options?: unknown,
): RenderingContext | null {
  const isWebGL = /^webgl/i.test(contextId);
  const patchedOpts = isWebGL
    ? { ...(typeof options === 'object' && options ? options : {}), preserveDrawingBuffer: true }
    : options;
  const gl = origGetContext.call(this, contextId as never, patchedOpts as never) as
    | WebGL2RenderingContext
    | WebGLRenderingContext
    | null;
  if (gl && isWebGL && !(gl as unknown as { __promoPatched?: boolean }).__promoPatched) {
    (gl as unknown as { __promoPatched?: boolean }).__promoPatched = true;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      glDiagnostics.renderer = String(
        gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      );
      glDiagnostics.vendor = String(
        gl.getParameter(dbg ? dbg.UNMASKED_VENDOR_WEBGL : gl.VENDOR),
      );
    } catch {
      // Optional diagnostic extension.
    }
    const origLink = gl.linkProgram.bind(gl);
    gl.linkProgram = (program: WebGLProgram) => {
      origLink(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        glDiagnostics.shaderErrors.push(gl.getProgramInfoLog(program) || 'Unknown shader link error');
      }
    };
  }
  return gl;
};

// 2. Intercept Three.js Scene & Camera registration + hide 3D frosted-glass cue placards (Rule B).
const params = new URLSearchParams(location.search);
const hideControls = params.get('hideControls') !== '0';
const hideCues = params.get('hideCues') !== '0';
const showFingertip = params.get('fingertip') !== '0';

const trackedScenes = new Set<THREE.Scene>();
const trackedCameras = new Set<THREE.PerspectiveCamera>();

const origAdd = THREE.Object3D.prototype.add;
THREE.Object3D.prototype.add = function (...objects: THREE.Object3D[]) {
  if ((this as THREE.Scene).isScene) {
    trackedScenes.add(this as THREE.Scene);
  }
  for (const obj of objects) {
    if ((obj as THREE.Scene)?.isScene) {
      trackedScenes.add(obj as THREE.Scene);
    }
    if (hideCues && obj && obj.name === 'interaction-cue-presentations') {
      obj.visible = false;
      Object.defineProperty(obj, 'visible', {
        get: () => false,
        set: () => {},
        configurable: true,
      });
    }
  }
  return origAdd.apply(this, objects);
};

const origUpdateProj = THREE.PerspectiveCamera.prototype.updateProjectionMatrix;
THREE.PerspectiveCamera.prototype.updateProjectionMatrix = function () {
  trackedCameras.add(this);
  if (
    runtimeState.sceneId === 'floating-lantern-loy-krathong' &&
    this.fov >= 27 &&
    this.fov <= 29 &&
    this.aspect > 0 &&
    this.aspect < 0.52
  ) {
    this.fov = 34.5;
    queueMicrotask(() => {
      this.lookAt(-0.02, 0.4, 0.08);
      this.updateMatrixWorld(true);
    });
  }
  return origUpdateProj.call(this);
};

const origOrthoUpdateProj = THREE.OrthographicCamera.prototype.updateProjectionMatrix;
THREE.OrthographicCamera.prototype.updateProjectionMatrix = function () {
  if (
    runtimeState.sceneId === 'woodfish' &&
    this.top - this.bottom > 6.8 &&
    this.right - this.left > 3.0
  ) {
    const hw = (this.right - this.left) * 0.5 * 0.8;
    const hh = (this.top - this.bottom) * 0.5 * 0.8;
    const shiftY = 0.48;
    this.left = -hw;
    this.right = hw;
    this.top = hh + shiftY;
    this.bottom = -hh + shiftY;
  }
  return origOrthoUpdateProj.call(this);
};

// 3. Two-phase Virtual Clock + WebAudio Tap.
const realPerfNow = performance.now.bind(performance);
const realDateNow = Date.now.bind(Date);
const realRAF = window.requestAnimationFrame.bind(window);
const realCAF = window.cancelAnimationFrame.bind(window);
const realSetTimeout = window.setTimeout.bind(window);
const realClearTimeout = window.clearTimeout.bind(window);
const realSetInterval = window.setInterval.bind(window);
const realClearInterval = window.clearInterval.bind(window);

let capturing = false;
let virtualNowMs = 0;
let captureStartPerfMs = 0;
let nextRafId = 1;
let rafQueue = new Map<number, FrameRequestCallback>();
let nextTimerId = 1_000_000;
type VirtualTimer = {
  id: number;
  dueMs: number;
  intervalMs: number | null;
  fn: () => void;
};
const virtualTimers = new Map<number, VirtualTimer>();

const audioTap = installPromoAudioTap(
  () => (capturing ? (virtualNowMs - captureStartPerfMs) / 1000 : 0),
  () => capturing,
);

function enterDeterministicClock() {
  if (capturing) return;
  captureStartPerfMs = realPerfNow();
  virtualNowMs = captureStartPerfMs;
  capturing = true;

  performance.now = () => virtualNowMs;
  const baseEpoch = realDateNow();
  Date.now = () => baseEpoch + Math.round(virtualNowMs - captureStartPerfMs);

  window.requestAnimationFrame = (cb: FrameRequestCallback): number => {
    const id = nextRafId++;
    rafQueue.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id: number): void => {
    rafQueue.delete(id);
    realCAF(id);
  };

  window.setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]): number => {
    const delay = Math.max(0, Number(timeout) || 0);
    const id = nextTimerId++;
    const fn =
      typeof handler === 'function'
        ? () => (handler as (...a: unknown[]) => void)(...args)
        : () => {};
    virtualTimers.set(id, { id, dueMs: virtualNowMs + delay, intervalMs: null, fn });
    return id;
  }) as typeof window.setTimeout;

  window.clearTimeout = ((id?: number) => {
    if (typeof id === 'number') {
      virtualTimers.delete(id);
      realClearTimeout(id);
    }
  }) as typeof window.clearTimeout;

  window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]): number => {
    const delay = Math.max(4, Number(timeout) || 16);
    const id = nextTimerId++;
    const fn =
      typeof handler === 'function'
        ? () => (handler as (...a: unknown[]) => void)(...args)
        : () => {};
    virtualTimers.set(id, { id, dueMs: virtualNowMs + delay, intervalMs: delay, fn });
    return id;
  }) as typeof window.setInterval;

  window.clearInterval = ((id?: number) => {
    if (typeof id === 'number') {
      virtualTimers.delete(id);
      realClearInterval(id);
    }
  }) as typeof window.clearInterval;
}

// 4. Deterministic Soft Virtual Fingertip Overlay.
type Ripple = { x: number; y: number; age: number; duration: number; el: HTMLDivElement };
const fingertipState = {
  x: 180,
  y: 390,
  visible: false,
  pressed: false,
  opacity: 0,
  scale: 1,
  ripples: [] as Ripple[],
};

function spawnRipple(x: number, y: number, duration = 0.44) {
  if (!showFingertip) return;
  const layer = document.getElementById('promo-fingertip-layer');
  if (!layer) return;
  const el = document.createElement('div');
  el.className = 'promo-fingertip-ripple';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  fingertipState.ripples.push({ x, y, age: 0, duration, el });
}

function updateFingertipVisual(dtSec: number) {
  const tip = document.getElementById('promo-fingertip');
  const layer = document.getElementById('promo-fingertip-layer');
  if (!tip || !layer) return;
  if (!showFingertip) {
    layer.style.display = 'none';
    return;
  }

  const targetOpacity = fingertipState.visible ? (fingertipState.pressed ? 0.96 : 0.76) : 0;
  const fadeRate = fingertipState.visible ? 14 : 9;
  fingertipState.opacity += (targetOpacity - fingertipState.opacity) * Math.min(1, dtSec * fadeRate);
  if (Math.abs(targetOpacity - fingertipState.opacity) < 0.004) {
    fingertipState.opacity = targetOpacity;
  }

  const targetScale = fingertipState.pressed ? 0.84 : 1.0;
  fingertipState.scale += (targetScale - fingertipState.scale) * Math.min(1, dtSec * 18);

  tip.style.left = `${fingertipState.x}px`;
  tip.style.top = `${fingertipState.y}px`;
  tip.style.opacity = fingertipState.opacity.toFixed(3);
  tip.style.transform = `translate(-50%, -50%) scale(${fingertipState.scale.toFixed(3)})`;
  tip.dataset.pressed = String(fingertipState.pressed);

  for (let i = fingertipState.ripples.length - 1; i >= 0; i--) {
    const r = fingertipState.ripples[i]!;
    r.age += dtSec;
    const p = Math.min(1, r.age / r.duration);
    if (p >= 1) {
      r.el.remove();
      fingertipState.ripples.splice(i, 1);
      continue;
    }
    const eased = 1 - Math.pow(1 - p, 2.4);
    const scale = 0.65 + eased * 1.55;
    const alpha = (1 - p) * 0.56;
    r.el.style.opacity = alpha.toFixed(3);
    r.el.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
  }
}

// 5. Mount Official Pure 3D Stage & Expose Choreographer Inspection API.
type CueSnapshot = {
  kind: 'tap' | 'drag' | 'rotate';
  label: string;
  compact: boolean;
  priority: number;
  source: { x: number; y: number };
  target: { x: number; y: number } | null;
  direction: [number, number] | null;
  objectName: string;
};

const runtimeState = {
  sceneId: '',
  engineId: '',
  stage: 'day' as 'day' | 'night',
  totalSteps: 3,
  progress: 0,
  completed: false,
  ready: false,
  error: null as string | null,
  checkpoints: [] as { progress: number; timeSec: number }[],
  controller: null as unknown,
};

function projectToScreen(
  worldPos: THREE.Vector3,
  camera: THREE.Camera,
  canvas: HTMLCanvasElement,
): { x: number; y: number } | null {
  const projected = worldPos.clone().project(camera);
  if (
    !Number.isFinite(projected.x) ||
    !Number.isFinite(projected.y) ||
    !Number.isFinite(projected.z) ||
    Math.abs(projected.x) > 1.05 ||
    Math.abs(projected.y) > 1.05 ||
    Math.abs(projected.z) > 1.05
  ) {
    return null;
  }
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return {
    x: rect.left + ((projected.x + 1) * rect.width) / 2,
    y: rect.top + ((1 - projected.y) * rect.height) / 2,
  };
}

function isObjectVisible(obj: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = obj; cur; cur = cur.parent) {
    if (!cur.visible) return false;
  }
  return true;
}

function inspectLiveCues(): CueSnapshot[] {
  const canvas = document.querySelector<HTMLCanvasElement>('#stage canvas');
  if (!canvas) return [];
  const mainCam = [...trackedCameras].filter((c) => c.fov >= 20 && c.fov <= 65).at(-1);
  if (!mainCam) return [];

  mainCam.updateMatrixWorld(true);
  const cues: CueSnapshot[] = [];

  for (const scene of trackedScenes) {
    scene.updateMatrixWorld(true);
    scene.traverse((object) => {
      const list = (object.userData?.interactionCues ?? []) as Array<{
        kind: 'tap' | 'drag' | 'rotate';
        label: string;
        enabled(): boolean;
        anchor?: [number, number, number];
        destination?: THREE.Object3D | (() => THREE.Vector3);
        direction?: [number, number];
        priority?: number;
        compact?: boolean;
      }>;
      if (!list.length || !isObjectVisible(object)) return;
      for (const cue of list) {
        let enabled = false;
        try {
          enabled = Boolean(cue.enabled());
        } catch {
          enabled = false;
        }
        if (!enabled) continue;
        const anchor = cue.anchor ?? [0, 0, 0];
        const worldFrom = object.localToWorld(new THREE.Vector3(anchor[0], anchor[1], anchor[2]));
        const screenFrom = projectToScreen(worldFrom, mainCam, canvas);
        if (!screenFrom) continue;

        let screenTo: { x: number; y: number } | null = null;
        if (cue.destination) {
          const destWorld =
            typeof cue.destination === 'function'
              ? cue.destination()
              : isObjectVisible(cue.destination)
                ? cue.destination.getWorldPosition(new THREE.Vector3())
                : null;
          if (destWorld) {
            screenTo = projectToScreen(destWorld, mainCam, canvas);
          }
        }

        cues.push({
          kind: cue.kind,
          label: cue.label ?? '',
          compact: Boolean(cue.compact),
          priority: cue.priority ?? 0,
          source: screenFrom,
          target: screenTo,
          direction: cue.direction ? [cue.direction[0], cue.direction[1]] : null,
          objectName: object.name || '',
        });
      }
    });
  }

  cues.sort((a, b) => b.priority - a.priority || Number(a.compact) - Number(b.compact));
  return cues;
}

function getStageState() {
  const overlay = document.querySelector<HTMLElement>('#stage .scene-overlay-host');
  const actionBtn = overlay?.querySelector<HTMLButtonElement>('button.scene-bow-tap');
  const hintEl = overlay?.querySelector<HTMLElement>('.scene-hint');
  const craftChoices = [...(overlay?.querySelectorAll<HTMLButtonElement>('.scene-craft-choices button') ?? [])];
  const closeInspectionPhase = overlay?.getAttribute('data-close-inspection') ?? null;
  const quietEnding = overlay?.dataset.quietEnding === 'true';
  const finishBtn = overlay?.querySelector<HTMLButtonElement>(
    '.scene-continuous-finish, .scene-sansi-finish, .scene-woodfish-finish, .scene-yut-finish',
  );

  return {
    sceneId: runtimeState.sceneId,
    engineId: runtimeState.engineId,
    stage: runtimeState.stage,
    totalSteps: runtimeState.totalSteps,
    progress: runtimeState.progress,
    completed: runtimeState.completed,
    captureTimeSec: capturing ? (virtualNowMs - captureStartPerfMs) / 1000 : 0,
    closeInspectionPhase,
    quietEnding,
    hintText: hintEl?.textContent?.trim() ?? '',
    hintReady: hintEl?.dataset.ready === 'true' || hintEl?.dataset.dropReady === 'true',
    actionButton: actionBtn
      ? {
          text: actionBtn.textContent?.trim() ?? '',
          hidden: actionBtn.hidden,
          disabled: actionBtn.disabled || actionBtn.getAttribute('aria-disabled') === 'true',
        }
      : null,
    hasFinishButton: Boolean(finishBtn && !finishBtn.hidden && !finishBtn.disabled),
    choiceCount: craftChoices.length,
    cues: inspectLiveCues(),
    soundTriggers: audioTap.getSoundTriggerCount(),
  };
}

async function mountPromoStage() {
  if (THREE.REVISION !== '187') {
    throw new Error(`Expected THREE.REVISION 187, got ${THREE.REVISION}`);
  }

  const id = params.get('scene') ?? 'crane';
  const entry = builtInScenes.find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Unknown scene id: ${id}`);
  }

  const stageKind = sceneStage(entry.id);
  runtimeState.sceneId = entry.id;
  runtimeState.engineId = entry.engine;
  runtimeState.stage = stageKind;
  runtimeState.totalSteps = sceneStepCount(entry);

  const host = document.querySelector<HTMLDivElement>('#stage');
  if (!host) throw new Error('Missing #stage container');
  host.dataset.scene = entry.id;
  host.dataset.stage = stageKind;

  document.head.insertAdjacentHTML(
    'beforeend',
    `<style>
:root, html, body, * { scrollbar-gutter: auto !important; user-select: none !important; }
html, body {
  margin: 0;
  padding: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: ${stageKind === 'night' ? '#0e283b' : '#bfe6f7'};
}
#stage.library-scene-stage {
  --tray: 0px !important;
  --wish-box: 0px !important;
  --canvas-h: 100% !important;
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  border: 0 !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  margin: 0 !important;
}
#stage > canvas, #stage .scene-canvas {
  display: block !important;
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  opacity: 1 !important;
}
${
  hideControls
    ? `
#stage .scene-overlay-host {
  position: absolute !important;
  inset: 0 !important;
  pointer-events: none !important;
}
#stage .scene-overlay-host > :not(.scene-hit-layer) {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
#stage .scene-hit-layer {
  position: absolute !important;
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  opacity: 0 !important;
  background: transparent !important;
  border: 0 !important;
  pointer-events: auto !important;
}
`
    : ''
}
${
  hideCues
    ? `
#stage .scene-object-cues,
#stage .scene-cue-guides,
#stage .scene-idle-gesture {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
`
    : ''
}
#promo-fingertip-layer {
  position: fixed;
  inset: 0;
  z-index: 9999;
  pointer-events: none;
  overflow: hidden;
}
#promo-fingertip {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  opacity: 0;
  transform: translate(-50%, -50%) scale(1);
  background: radial-gradient(
    circle at 38% 36%,
    rgba(255, 254, 250, 0.92) 0%,
    rgba(255, 249, 236, 0.72) 52%,
    rgba(255, 242, 218, 0.24) 82%,
    rgba(255, 242, 218, 0) 100%
  );
  border: 1.5px solid rgba(255, 255, 255, 0.88);
  box-shadow:
    0 4px 16px rgba(72, 56, 38, 0.16),
    0 0 0 5px rgba(255, 251, 242, 0.22);
}
#promo-fingertip[data-pressed="true"] {
  background: radial-gradient(
    circle at 40% 38%,
    rgba(255, 255, 255, 0.97) 0%,
    rgba(255, 246, 226, 0.84) 58%,
    rgba(255, 236, 200, 0.32) 86%,
    rgba(255, 236, 200, 0) 100%
  );
  box-shadow:
    0 2px 10px rgba(72, 56, 38, 0.2),
    0 0 0 7px rgba(255, 248, 232, 0.32);
}
.promo-fingertip-ripple {
  position: absolute;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1.6px solid rgba(255, 252, 244, 0.82);
  background: radial-gradient(circle, rgba(255, 250, 238, 0.24) 0%, rgba(255, 250, 238, 0) 72%);
  transform: translate(-50%, -50%) scale(0.65);
  opacity: 0;
  pointer-events: none;
}
</style>`,
  );

  host.addEventListener('scene:complete', () => {
    runtimeState.completed = true;
  });

  const mountOptions = {
    active: true,
    reducedMotion: false,
    signal: new AbortController().signal,
    ready: () => {
      runtimeState.ready = true;
      (window as unknown as { __ready?: boolean }).__ready = true;
    },
    failed: (err?: unknown) => {
      const msg = err instanceof Error ? err.message : String(err ?? 'Scene failed');
      runtimeState.error = msg;
      (window as unknown as { __error?: string }).__error = msg;
    },
  };

  const engine = await sceneEngines.load(entry.engine as Parameters<typeof sceneEngines.load>[0]);

  if (entry.engine === 'woodfish@1') {
    const { woodfishContent } = await import('@src/packages/app/src/content');
    const content = woodfishContent({});
    let woodfishAudioCtx: AudioContext | null = null;
    const ensureAudio = () => (woodfishAudioCtx ??= audioTap.createContext());
    const softSounds = createSoftSoundPlayer({
      enabled: () => true,
      context: () => ensureAudio(),
    });

    runtimeState.controller = (engine as any).create(
      host,
      {
        sceneId: entry.id,
        content: {
          prepareUpdate: async () => {},
          load: async (initialize: any, settings: any) => {
            const lease = await content.load(initialize, settings);
            return { ...lease, confirm: async () => {} };
          },
        },
        decodeSound: (bytes: ArrayBuffer) => audioTap.decodeAudioData(bytes),
        onInstruction: () => {},
        impact: (sound?: AudioBuffer) => {
          const ctx = ensureAudio();
          if (sound) {
            const src = ctx.createBufferSource();
            src.buffer = sound;
            src.connect(ctx.destination);
            src.start();
          } else {
            softSounds.play('woodfish');
          }
        },
      },
      mountOptions,
    );
  } else {
    runtimeState.controller = (engine as any).create(
      host,
      {
        sceneId: entry.id,
        progress: 0,
        deferWishWriting: true,
        isSoundEnabled: () => true,
        stage: stageKind,
        checkpoint: (n: number) => {
          runtimeState.progress = Math.max(runtimeState.progress, n);
          const timeSec = capturing ? (virtualNowMs - captureStartPerfMs) / 1000 : 0;
          runtimeState.checkpoints.push({ progress: n, timeSec });
          if (runtimeState.progress >= runtimeState.totalSteps) {
            runtimeState.completed = true;
          }
        },
      },
      mountOptions,
    );
  }
}

// Expose window.__promo API to Playwright choreographer.
(window as unknown as { __promo: unknown }).__promo = {
  getDiagnostics: () => ({
    threeRevision: THREE.REVISION,
    ready: runtimeState.ready,
    error: runtimeState.error,
    ...glDiagnostics,
  }),
  getState: () => getStageState(),
  getCheckpoints: () => [...runtimeState.checkpoints],
  beginCapture: () => {
    enterDeterministicClock();
    return { startedAtMs: captureStartPerfMs };
  },
  setFingertip: (opts: {
    x?: number;
    y?: number;
    visible?: boolean;
    pressed?: boolean;
    ripple?: boolean;
  }) => {
    if (typeof opts.x === 'number') fingertipState.x = opts.x;
    if (typeof opts.y === 'number') fingertipState.y = opts.y;
    if (typeof opts.visible === 'boolean') fingertipState.visible = opts.visible;
    if (typeof opts.pressed === 'boolean') fingertipState.pressed = opts.pressed;
    if (opts.ripple) spawnRipple(fingertipState.x, fingertipState.y);
  },
  stepFrame: async (dtMs = 1000 / 60) => {
    if (!capturing) enterDeterministicClock();
    virtualNowMs += dtMs;

    // 1. Fire any expired virtual timers in chronological order.
    const due = [...virtualTimers.values()]
      .filter((t) => t.dueMs <= virtualNowMs + 1e-6)
      .sort((a, b) => a.dueMs - b.dueMs);
    for (const timer of due) {
      if (!virtualTimers.has(timer.id)) continue;
      if (timer.intervalMs !== null) {
        timer.dueMs += timer.intervalMs;
      } else {
        virtualTimers.delete(timer.id);
      }
      try {
        timer.fn();
      } catch (err) {
        runtimeState.error ??= err instanceof Error ? err.message : String(err);
      }
    }

    // 2. Drain one frame's worth of requestAnimationFrame callbacks.
    const pendingRaf = [...rafQueue.entries()];
    rafQueue.clear();
    for (const [, cb] of pendingRaf) {
      try {
        cb(virtualNowMs);
      } catch (err) {
        runtimeState.error ??= err instanceof Error ? err.message : String(err);
      }
    }

    // 3. Advance virtual fingertip overlay cleanly by dt.
    updateFingertipVisual(dtMs / 1000);

    // 4. Flush microtasks.
    await Promise.resolve();
    return (virtualNowMs - captureStartPerfMs) / 1000;
  },
  woodfishMove: (ndcX: number, ndcY: number, immediate = false) => {
    const ctrl = runtimeState.controller as WoodfishController | null;
    ctrl?.movePointer?.(ndcX, ndcY, immediate);
  },
  woodfishStrike: () => {
    const ctrl = runtimeState.controller as WoodfishController | null;
    if (!ctrl?.strike) return false;
    ctrl.strike();
    runtimeState.progress += 1;
    const timeSec = capturing ? (virtualNowMs - captureStartPerfMs) / 1000 : 0;
    runtimeState.checkpoints.push({ progress: runtimeState.progress, timeSec });
    if (runtimeState.progress >= runtimeState.totalSteps) {
      runtimeState.completed = true;
    }
    return true;
  },
  triggerAssistiveAction: () => {
    const btn = document.querySelector<HTMLButtonElement>('#stage button.scene-bow-tap');
    if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') return false;
    btn.click();
    return true;
  },
  renderCapturedAudioWav: async () => {
    const durationSec = capturing ? (virtualNowMs - captureStartPerfMs) / 1000 : 0.5;
    return audioTap.renderWavBase64(durationSec);
  },
};

mountPromoStage().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  runtimeState.error = msg;
  (window as unknown as { __error?: string }).__error = msg;
});

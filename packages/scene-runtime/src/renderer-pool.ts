import * as THREE from 'three';

const MAX_POOLED_RENDERERS = 2;

interface PooledStageEntry {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  rawDispose: () => void;
  rawForceContextLoss: () => void;
  contextLost: boolean;
  leased: boolean;
}

const idlePool: PooledStageEntry[] = [];
const poolableCanvases = new WeakSet<HTMLCanvasElement>();
const entryByCanvas = new WeakMap<HTMLCanvasElement, PooledStageEntry>();

function isRealWebGLRenderer(renderer: THREE.WebGLRenderer): boolean {
  return (
    typeof renderer.getContext === 'function' &&
    Boolean((renderer as unknown as { capabilities?: unknown }).capabilities)
  );
}

function resetCanvasDomState(canvas: HTMLCanvasElement): void {
  canvas.className = 'scene-canvas';
  canvas.removeAttribute('style');
  for (const key of Object.keys(canvas.dataset)) {
    delete canvas.dataset[key];
  }
}

function resetRendererState(
  renderer: THREE.WebGLRenderer,
  {
    pixelRatioCap = 2,
    exposure = 1.0,
    shadowEnabled = false,
  }: { pixelRatioCap?: number; exposure?: number; shadowEnabled?: boolean } = {},
): void {
  renderer.autoClear = true;
  renderer.autoClearColor = true;
  renderer.autoClearDepth = true;
  renderer.autoClearStencil = true;
  renderer.shadowMap.enabled = shadowEnabled;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  if (renderer.debug) {
    renderer.debug.onShaderError = null;
  }
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  renderer.setPixelRatio(Math.min(dpr, pixelRatioCap));
  renderer.setClearColor(0x000000, 0);
  if (typeof renderer.setRenderTarget === 'function') {
    renderer.setRenderTarget(null);
  }
  if (typeof renderer.setScissorTest === 'function') {
    renderer.setScissorTest(false);
  }
  if (typeof renderer.clear === 'function') {
    renderer.clear();
  }
}

function releasePooledEntry(entry: PooledStageEntry): void {
  if (!entry.leased) return;
  entry.leased = false;

  const { canvas, renderer, rawDispose, rawForceContextLoss } = entry;
  // Drop strong references to last-rendered scene meshes/geometries while keeping compiled WebGLPrograms warm.
  renderer.renderLists?.dispose?.();
  if (renderer.debug) {
    renderer.debug.onShaderError = null;
  }
  let glLost = entry.contextLost;
  try {
    const gl = typeof renderer.getContext === 'function' ? renderer.getContext() : null;
    if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) {
      glLost = true;
    }
  } catch {
    glLost = true;
  }

  canvas.remove();
  resetCanvasDomState(canvas);

  if (glLost || idlePool.length >= MAX_POOLED_RENDERERS) {
    entryByCanvas.delete(canvas);
    poolableCanvases.delete(canvas);
    try {
      rawDispose();
      rawForceContextLoss();
    } catch {
      /* context already gone */
    }
    return;
  }

  try {
    renderer.setRenderTarget?.(null);
    renderer.setClearColor(0x000000, 0);
    renderer.clear?.();
  } catch {
    /* ignore clear errors on teardown */
  }
  idlePool.push(entry);
}

function attachPoolLeaseHooks(entry: PooledStageEntry): void {
  const { renderer } = entry;
  renderer.dispose = () => {
    releasePooledEntry(entry);
  };
  renderer.forceContextLoss = () => {
    releasePooledEntry(entry);
  };
}

/**
 * Acquires a `<canvas>` element backed by a warm pooled `WebGLRenderer` when available,
 * avoiding WebGL context recreation and full GPU shader program recompilation across scene switches.
 * Falls back cleanly to a plain `<canvas>` in non-WebGL / jsdom test environments.
 */
export function acquirePooledStageCanvas(): HTMLCanvasElement {
  while (idlePool.length > 0) {
    const entry = idlePool.pop()!;
    if (entry.contextLost) {
      entryByCanvas.delete(entry.canvas);
      continue;
    }
    try {
      const gl = entry.renderer.getContext();
      if (gl && typeof gl.isContextLost === 'function' && gl.isContextLost()) {
        entry.contextLost = true;
        entryByCanvas.delete(entry.canvas);
        continue;
      }
    } catch {
      entryByCanvas.delete(entry.canvas);
      continue;
    }
    entry.leased = true;
    resetCanvasDomState(entry.canvas);
    return entry.canvas;
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'scene-canvas';
  poolableCanvases.add(canvas);
  return canvas;
}

/**
 * Releases a `<canvas>` acquired from `acquirePooledStageCanvas()` back to the warm pool
 * when a staged mount is cancelled before `acquireWarmWebGLRenderer()` / `renderer.dispose()` runs.
 */
export function releasePooledStageCanvas(canvas: HTMLCanvasElement): void {
  const existing = entryByCanvas.get(canvas);
  if (existing) {
    releasePooledEntry(existing);
    return;
  }
  canvas.remove();
  resetCanvasDomState(canvas);
}

/**
 * Binds or reuses a warm `THREE.WebGLRenderer` for `canvas`.
 * - If `canvas` was NOT created via `acquirePooledStageCanvas()` OR `THREE.WebGLRenderer` is
 *   a unit-test mock (no `.capabilities` / `.getContext`), constructs a standard unpooled
 *   `THREE.WebGLRenderer` so existing `dispose` / `forceContextLoss` test spies behave identically.
 */
export function acquireWarmWebGLRenderer(
  canvas?: HTMLCanvasElement,
  {
    pixelRatioCap = 2,
    exposure = 1.0,
    shadowEnabled = false,
    powerPreference,
  }: {
    pixelRatioCap?: number;
    exposure?: number;
    shadowEnabled?: boolean;
    powerPreference?: WebGLPowerPreference;
  } = {},
): THREE.WebGLRenderer {
  if (!canvas) {
    const pooledCanvas = acquirePooledStageCanvas();
    return acquireWarmWebGLRenderer(pooledCanvas, {
      pixelRatioCap,
      exposure,
      shadowEnabled,
      powerPreference,
    });
  }

  const existing = entryByCanvas.get(canvas);
  if (existing) {
    existing.leased = true;
    resetRendererState(existing.renderer, { pixelRatioCap, exposure, shadowEnabled });
    attachPoolLeaseHooks(existing);
    return existing.renderer;
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    ...(powerPreference ? { powerPreference } : {}),
  });

  if (!poolableCanvases.has(canvas) || !isRealWebGLRenderer(renderer)) {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    renderer.setPixelRatio(Math.min(dpr, pixelRatioCap));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (shadowEnabled && renderer.shadowMap) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    return renderer;
  }

  const entry: PooledStageEntry = {
    canvas,
    renderer,
    rawDispose: renderer.dispose.bind(renderer),
    rawForceContextLoss: renderer.forceContextLoss.bind(renderer),
    contextLost: false,
    leased: true,
  };
  canvas.addEventListener('webglcontextlost', () => {
    entry.contextLost = true;
    const idx = idlePool.indexOf(entry);
    if (idx >= 0) idlePool.splice(idx, 1);
    entryByCanvas.delete(canvas);
  });

  entryByCanvas.set(canvas, entry);
  resetRendererState(renderer, { pixelRatioCap, exposure, shadowEnabled });
  attachPoolLeaseHooks(entry);
  return renderer;
}

import * as Gestures from "@wbr/gestures";
import * as Shared from "@wbr/shared";
import { loadScene, localizeSceneOverlay, type SceneContext } from "@wbr/scenes";
import {
  acquirePooledStageCanvas,
  getStageWarmup,
  releasePooledStageCanvas,
  type SceneController,
  type SceneEngine,
} from "@wbr/scene-runtime";
export type ProceduralContext = {
  progress: number;
  checkpoint(progress: number): void;
  sceneId: string;
  /** App feedback, read live so 音效/震动 toggles apply mid-scene. */
  prepareFeedback?(): void;
  haptic?: SceneContext["haptic"];
  isSoundEnabled?(): boolean;
  /** Keeps a line from the scene's wish box as a new 心愿. */
  saveWish?(text: string): void;
  /** The App offers its optional wish record after the scene is complete. */
  deferWishWriting?: boolean;
  returning?: boolean;
  initialVariant?: string;
  onVariantChange?(variant: string): void;
  /** The stage the App paints behind the canvas, so the scene lights for it. */
  stage?: "day" | "night";
};

function canStageAsyncMount(host: HTMLElement): boolean {
  if (typeof WebGL2RenderingContext === "undefined") return false;
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent ?? "")) return false;
  if (host.closest?.('[data-scene-presentation="object"]')) return false;
  return typeof requestAnimationFrame === "function";
}

function afterNextPaint(): Promise<void> {
  if (typeof document !== "undefined" && document.hidden) {
    return new Promise(resolve => setTimeout(resolve, 16));
  }
  return new Promise(resolve => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const fallback = setTimeout(done, 80);
    requestAnimationFrame(() => {
      setTimeout(() => {
        clearTimeout(fallback);
        done();
      }, 0);
    });
  });
}

function nextAnimationFrame(): Promise<void> {
  if (typeof document !== "undefined" && document.hidden) {
    return new Promise(resolve => setTimeout(resolve, 16));
  }
  return new Promise(resolve => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const fallback = setTimeout(done, 80);
    requestAnimationFrame(() => {
      clearTimeout(fallback);
      done();
    });
  });
}

/** Adapts two independent interaction implementations to the shared lifecycle. */
export async function proceduralEngine(
  id: string,
): Promise<SceneEngine<ProceduralContext, SceneController>> {
  const module = await loadScene(id);
  return {
    create(host, context, options) {
      const canvas = acquirePooledStageCanvas(),
        overlay = document.createElement("div");
      canvas.className = "scene-canvas";
      overlay.className = "scene-overlay-host";
      host.replaceChildren(canvas, overlay);
      let active = options.active,
        reduced = options.reducedMotion,
        disposed = false,
        readyDone = false,
        frame = 0;
      let instance: ReturnType<typeof module.create> | null = null;
      let stopLocale: (() => void) | null = null;

      const buildSceneContext = (): SceneContext => ({
        canvas,
        overlay,
        gestures: context.deferWishWriting ? {
          ...Gestures,
          createWishWrite: () => ({
            mount(target) { target.hidden = true; },
            update() {},
            setEnabled() {},
            dispose() {},
          }),
        } : Gestures,
        shared: Shared,
        initialProgress: context.progress,
        onProgress: context.checkpoint,
        sceneId: context.sceneId,
        isActive: () => active && !disposed,
        isReducedMotion: () => reduced,
        prepareFeedback: context.prepareFeedback,
        haptic: context.haptic,
        isSoundEnabled: context.isSoundEnabled,
        saveWish: context.saveWish,
        deferWishWriting: context.deferWishWriting,
        returning: context.returning,
        initialVariant: context.initialVariant,
        onVariantChange: context.onVariantChange,
        stage: context.stage,
      });

      const lost = (event: Event) => {
        event.preventDefault();
        options.failed(Error("Graphics context lost"));
      };
      canvas.addEventListener("webglcontextlost", lost);

      const dispose = () => {
        if (disposed) return;
        disposed = true;
        cancelAnimationFrame(frame);
        frame = 0;
        canvas.removeEventListener("webglcontextlost", lost);
        stopLocale?.();
        stopLocale = null;
        if (instance) {
          instance.dispose();
          instance = null;
        } else {
          releasePooledStageCanvas(canvas);
        }
        host.replaceChildren();
      };

      let last = performance.now();
      function tick(now: number) {
        frame = 0;
        if (disposed || !active || !instance || !readyDone) return;
        try {
          instance.update(Math.min((now - last) / 1000, 0.05));
          last = now;
        } catch (error) {
          options.failed(error);
          return;
        }
        frame = requestAnimationFrame(tick);
      }

      function setActive(value: boolean) {
        if (disposed) return;
        const wasActive = active;
        active = value;
        overlay.inert = !value || !readyDone;
        cancelAnimationFrame(frame);
        frame = 0;
        if (!instance || !readyDone) return;
        // RAF stops while inactive; give the scene one zero-time update so
        // its pending pointer ownership is cleared before a later resume.
        if (wasActive && !value) {
          try { instance.update(0); }
          catch (error) { options.failed(error); }
        }
        if (value && !disposed) {
          last = performance.now();
          frame = requestAnimationFrame(tick);
        }
      }

      if (!canStageAsyncMount(host)) {
        try {
          instance = module.create(buildSceneContext());
          stopLocale = localizeSceneOverlay(overlay);
          instance.start();
          instance.update(0);
          readyDone = true;
          setActive(active);
          options.ready();
        } catch (error) {
          dispose();
          throw error;
        }
      } else {
        overlay.inert = true;
        void (async () => {
          try {
            // Frame 1: let the browser paint the route shell and stage curtain immediately (<16ms).
            await afterNextPaint();
            if (disposed || options.signal.aborted) return;

            // Frame 2: construct scene meshes and start overlay controls behind the curtain.
            instance = module.create(buildSceneContext());
            stopLocale = localizeSceneOverlay(overlay);
            instance.start();
            if (disposed || options.signal.aborted) return;

            // Frame 3: let the curtain paint a fresh animation frame, then run parallel background GPU shader warmup.
            await afterNextPaint();
            if (disposed || options.signal.aborted) return;
            await getStageWarmup(canvas)?.();
            if (disposed || options.signal.aborted) return;

            // Frame 4: render the complete precompiled first frame and unveil smoothly.
            await nextAnimationFrame();
            if (disposed || options.signal.aborted || !instance) return;
            instance.update(0);
            readyDone = true;
            setActive(active);
            options.ready();
          } catch (error) {
            if (!disposed) {
              dispose();
              options.failed(error);
            }
          }
        })();
      }

      return {
        dispose,
        setActive,
        tapPreview() {
          if (disposed || !readyDone || !active || !instance || !host.closest('[data-scene-presentation="object"]')) return false;
          return instance.tapPreview?.() ?? false;
        },
        setReducedMotion(value) {
          reduced = value;
        },
      };
    },
  };
}

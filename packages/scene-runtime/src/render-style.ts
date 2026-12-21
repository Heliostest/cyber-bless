import * as THREE from "three";
import {
  createRenderStyle as createBaseRenderStyle,
  type WebGLRenderStyleOptions,
  type WebGLRenderStyle,
} from "three-render-styles/webgl";
import { wbrRenderStyleHooks } from "./wbr-render-style-hooks";
import { getEnvironmentProfile } from "./environment-profiles";
import { createRitualPipeline } from "./ritual-pipeline";
import { ritualFocus } from "./ritual-focus";

/** Shared material styling, color treatment and restrained contours with cyber-bless domain hooks. */
export function createRenderStyle(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: WebGLRenderStyleOptions = {},
): WebGLRenderStyle {
  const base = createBaseRenderStyle(renderer, scene, camera, {
    ...options,
    hooks: options.hooks ?? wbrRenderStyleHooks,
  });
  const id = options.sceneId ?? "";
  if (!id || options.hooks || !getEnvironmentProfile(id)) return base;

  const size = renderer.getSize(new THREE.Vector2());
  let pipeline: ReturnType<typeof createRitualPipeline> | undefined;
  let komorebi = false;
  let fallback = false;

  function release() {
    pipeline?.dispose();
    pipeline = undefined;
    fallback = false;
    if (renderer.domElement?.dataset) {
      delete renderer.domElement.dataset.ritualLook;
      delete renderer.domElement.dataset.cutaway;
    }
  }

  function prepare() {
    if (fallback || !komorebi || base.getStyle() !== "toon-soft") return;
    if (pipeline && pipeline.night !== !!scene.userData.environmentNight) release();
    if (!pipeline) {
      pipeline = createRitualPipeline(renderer, scene, camera, id);
      pipeline.resize(size.x, size.y);
      if (renderer.domElement?.dataset) {
        renderer.domElement.dataset.ritualLook = ritualFocus.has(id) ? "vivid-focus" : "vivid";
        if (pipeline.cutaway) renderer.domElement.dataset.cutaway = pipeline.cutaway;
      }
    }
    return pipeline;
  }

  return {
    ...base,
    setStyle(style) {
      if (base.getStyle() !== style) release();
      base.setStyle(style);
    },
    setEnvironmentTone(tone) {
      if (komorebi !== (tone === "komorebi")) release();
      komorebi = tone === "komorebi";
      base.setEnvironmentTone(tone);
    },
    resize(width, height) {
      size.set(width, height);
      base.resize(width, height);
      pipeline?.resize(width, height);
    },
    async warmupAsync() {
      try {
        await (prepare() ?? base).warmupAsync();
      } catch {
        // Retry with the fully mounted scene on the first draw.
      }
    },
    render() {
      try {
        const current = prepare();
        if (current) return current.render();
      } catch (error) {
        release();
        fallback = true;
        console.warn("Ritual rendering unavailable, using shared renderer", id, error);
      }
      base.render();
    },
    dispose() {
      release();
      base.dispose();
    },
  };
}

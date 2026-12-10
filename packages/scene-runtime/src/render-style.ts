import type * as THREE from "three";
import {
  createRenderStyle as createBaseRenderStyle,
  type WebGLRenderStyleOptions,
} from "three-render-styles/webgl";
import { wbrRenderStyleHooks } from "./wbr-render-style-hooks";

/** Shared material styling, color treatment and restrained contours with cyber-bless domain hooks. */
export function createRenderStyle(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: WebGLRenderStyleOptions = {},
) {
  return createBaseRenderStyle(renderer, scene, camera, {
    ...options,
    hooks: options.hooks ?? wbrRenderStyleHooks,
  });
}

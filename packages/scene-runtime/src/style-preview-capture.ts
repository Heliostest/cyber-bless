import type * as THREE from "three";
import type { VisualStyleId } from "three-render-styles/core";
import {
  createStylePreviewCapture as createBaseStylePreviewCapture,
  type StylePreviewCapture,
  type StylePreviewCaptureOptions,
} from "three-render-styles/webgl";
import { createRenderStyle } from "./render-style";
import { wbrRenderStyleHooks } from "./wbr-render-style-hooks";

export type { StylePreviewCapture };

export function createStylePreviewCapture(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  main: { getStyle(): VisualStyleId; render(): void },
  prepare: (style: VisualStyleId) => void = () => {},
  options: StylePreviewCaptureOptions = {},
): StylePreviewCapture {
  return createBaseStylePreviewCapture(renderer, scene, camera, main, prepare, {
    ...options,
    hooks: options.hooks ?? wbrRenderStyleHooks,
    createStyle: options.createStyle ?? createRenderStyle,
  });
}

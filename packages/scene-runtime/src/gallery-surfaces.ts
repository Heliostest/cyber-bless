import type * as THREE from "three";
import {
  createGallerySurfaces as createBaseGallerySurfaces,
  gallerySubjects as baseGallerySubjects,
  isGallerySurfaceStyle,
  type GallerySurfaceStyle,
  type RenderStyleHooks,
} from "three-render-styles/webgl";
import { wbrRenderStyleHooks } from "./wbr-render-style-hooks";

export { isGallerySurfaceStyle, type GallerySurfaceStyle };

/** The normal/depth prepass respects the authored contour selection independently of surface styling. */
export function gallerySubjects(
  scene: THREE.Scene,
  hooks: RenderStyleHooks = wbrRenderStyleHooks,
): THREE.Mesh[] {
  return baseGallerySubjects(scene, hooks);
}

export function createGallerySurfaces(
  style: GallerySurfaceStyle,
  hooks: RenderStyleHooks = wbrRenderStyleHooks,
) {
  return createBaseGallerySurfaces(style, hooks);
}

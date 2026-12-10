import {
  createToonSurfaces as createBaseToonSurfaces,
  type NonOriginalVisualStyleId,
  type RenderStyleHooks,
} from "three-render-styles/webgl";
import { wbrRenderStyleHooks } from "./wbr-render-style-hooks";

export function createToonSurfaces(
  style: NonOriginalVisualStyleId,
  sceneId = "",
  hooks: RenderStyleHooks = wbrRenderStyleHooks,
) {
  return createBaseToonSurfaces(style, sceneId, hooks);
}

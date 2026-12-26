import type * as THREE from 'three';
import {
  createDebugRenderStyle as realCreateDebugRenderStyle,
  getStageWarmup,
} from '@src/packages/scene-runtime/src/debug-render-style';

export { getStageWarmup };

type PromoHooks = {
  __promoBeforeStyleRender?: (
    camera: THREE.Camera,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
  ) => void;
  __promoAfterStyleRender?: (
    camera: THREE.Camera,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
  ) => void;
};

export function createDebugRenderStyle(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: { id: string; label: string; invalidate?: () => void },
) {
  const instance = realCreateDebugRenderStyle(renderer, scene, camera, options);
  const origRender = instance.render.bind(instance);

  return {
    ...instance,
    render() {
      const hooks = window as unknown as PromoHooks;
      hooks.__promoBeforeStyleRender?.(camera, scene, renderer);
      const result = origRender();
      hooks.__promoAfterStyleRender?.(camera, scene, renderer);
      return result;
    },
  };
}

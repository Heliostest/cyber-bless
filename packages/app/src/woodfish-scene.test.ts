// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import {
  BODY_WOOD_CALIBRATION,
  createWoodfishScene,
  MALLET_HEAD_CALIBRATION,
  MALLET_WOOD_CALIBRATION,
} from "./woodfish-scene";

const captured = vi.hoisted(() => ({
  scene: null as THREE.Scene | null,
  camera: null as THREE.OrthographicCamera | null,
}));

vi.mock("three", async (original) => {
  const actual = await original<typeof import("three")>();
  class WebGLRenderer {
    domElement = document.createElement("canvas");
    shadowMap = { enabled: false, type: 0 };
    outputColorSpace = "";
    toneMapping = 0;
    toneMappingExposure = 1;
    debug = { onShaderError: null as unknown };
    capabilities = { getMaxAnisotropy: () => 4 };
    setClearColor() {}
    setPixelRatio() {}
    setSize() {}
    compile() {}
    render() {}
    dispose() {}
    forceContextLoss() {}
  }
  return { ...actual, WebGLRenderer };
});

vi.mock("@wbr/scene-runtime/debug-render-style", () => ({
  createDebugRenderStyle(
    _renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.OrthographicCamera,
  ) {
    captured.scene = scene;
    captured.camera = camera;
    return {
      setStyle() {},
      resize() {},
      render() {},
      dispose() {},
    };
  },
}));

afterEach(() => {
  captured.scene = null;
  captured.camera = null;
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mountScene(width = 346, height = 332) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  // Minimal 2D canvas stub for contact-shadow radial gradient in jsdom.
  const stubGradient = { addColorStop() {} };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () =>
      ({
        createRadialGradient: () => stubGradient,
        fillStyle: "",
        fillRect() {},
      }) as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockImplementation(
    () => ({ left: 0, top: 0, width, height, right: width, bottom: height }) as DOMRect,
  );
  const host = document.createElement("div");
  document.body.appendChild(host);
  const controller = createWoodfishScene(host, {
    content: {
      load: () => new Promise(() => {}),
      prepareUpdate: async () => {},
    } as never,
    decodeSound: async () => undefined as never,
    onInstruction() {},
    impact() {},
    ready() {},
    failed() {},
    active: true,
    reducedMotion: false,
    signal: new AbortController().signal,
  });
  return { controller, scene: captured.scene!, camera: captured.camera! };
}

describe("woodfish scene stagecraft & mobile budget", () => {
  it("keeps strictly one shadow-casting directional light (key only) and orders rim before fill", () => {
    const { controller, scene } = mountScene();
    const dirLights: THREE.DirectionalLight[] = [];
    scene.traverse((obj) => {
      if (obj instanceof THREE.DirectionalLight) dirLights.push(obj);
    });
    expect(dirLights).toHaveLength(3);
    expect(dirLights.filter((l) => l.castShadow)).toHaveLength(1);
    expect(dirLights[0]!.castShadow).toBe(true);
    expect(dirLights[1]!.castShadow).toBe(false);
    expect(dirLights[2]!.castShadow).toBe(false);
    // Directional light #1 sits behind the subject as the sculptural rim light for cozy-environment.
    expect(dirLights[1]!.position.z).toBeLessThan(0);
    controller.dispose();
  });

  it("builds the coral-peach brocade ring cushion with champagne-gold piping & butter-birch rim, hidden in bottom view", () => {
    const { controller, scene } = mountScene();
    const cushion = scene.getObjectByName("woodfish-base-cushion")!;
    expect(cushion).toBeDefined();
    expect(cushion.position.y).toBeCloseTo(-0.945, 5);
    for (const part of [
      "woodfish-coaster-rim",
      "woodfish-base-cushion-body",
      "woodfish-base-cushion-piping",
      "woodfish-base-cushion-lower-piping",
      "woodfish-base-cushion-inner-piping",
    ]) {
      expect(cushion.getObjectByName(part), part).toBeDefined();
    }
    const coaster = cushion.getObjectByName("woodfish-coaster-rim") as THREE.Mesh;
    const coasterMat = coaster.material as THREE.MeshPhysicalMaterial;
    expect(coasterMat.color.getHex()).toBe(0xdcb98e);
    expect(coasterMat.roughness).toBeGreaterThanOrEqual(0.6);
    expect(coasterMat.clearcoat).toBeLessThanOrEqual(0.1);

    const body = cushion.getObjectByName("woodfish-base-cushion-body") as THREE.Mesh;
    const bodyMat = body.material as THREE.MeshPhysicalMaterial;
    expect(bodyMat.color.getHex()).toBe(0xee8f88);
    expect(bodyMat.roughness).toBeGreaterThanOrEqual(0.7);
    expect(bodyMat.sheen).toBeGreaterThan(0.4);
    const colors = body.geometry.getAttribute("color") as THREE.BufferAttribute;
    let minChannel = Infinity;
    for (let i = 0; i < colors.count * 3; i++) {
      minChannel = Math.min(minChannel, colors.array[i]!);
    }
    expect(minChannel).toBeGreaterThanOrEqual(0.8 - 1e-5);

    const piping = cushion.getObjectByName("woodfish-base-cushion-piping") as THREE.Mesh;
    const pipingMat = piping.material as THREE.MeshPhysicalMaterial;
    expect(pipingMat.color.getHex()).toBe(0xf4da98);
    expect(pipingMat.metalness).toBeLessThanOrEqual(0.25);
    expect(pipingMat.sheen).toBeGreaterThan(0.3);

    expect(cushion.visible).toBe(true);
    controller.inspect("bottom");
    expect(cushion.visible).toBe(false);
    controller.inspect("front");
    expect(cushion.visible).toBe(true);
    controller.dispose();
  });

  it("calibrates creamy honey-apricot matte wood grain and pastel cel lighting", () => {
    expect(BODY_WOOD_CALIBRATION.base).toEqual([0.84, 0.64, 0.45]);
    expect(BODY_WOOD_CALIBRATION.grainContrast).toBeLessThanOrEqual(0.6);
    expect(MALLET_WOOD_CALIBRATION.base).toEqual([0.86, 0.68, 0.50]);
    expect(MALLET_WOOD_CALIBRATION.grainContrast).toBeLessThanOrEqual(0.5);
    expect(MALLET_HEAD_CALIBRATION.base).toEqual([0.64, 0.44, 0.32]);
    expect(MALLET_HEAD_CALIBRATION.grainContrast).toBeLessThanOrEqual(0.4);

    const { controller, scene } = mountScene();
    const hemis: THREE.HemisphereLight[] = [];
    const dirs: THREE.DirectionalLight[] = [];
    scene.traverse((obj) => {
      if (obj instanceof THREE.HemisphereLight) hemis.push(obj);
      if (obj instanceof THREE.DirectionalLight) dirs.push(obj);
    });
    expect(hemis).toHaveLength(1);
    expect(hemis[0]!.color.getHex()).toBe(0xfff6ee);
    expect(hemis[0]!.groundColor.getHex()).toBe(0xf0d9df);
    expect(hemis[0]!.intensity).toBeCloseTo(0.98, 2);
    expect(dirs[0]!.intensity).toBeCloseTo(1.45, 2);
    expect(dirs[1]!.color.getHex()).toBe(0xffe3ee);
    expect(dirs[1]!.intensity).toBeCloseTo(0.62, 2);
    expect(dirs[2]!.color.getHex()).toBe(0xe8eeff);
    expect(dirs[2]!.intensity).toBeCloseTo(0.58, 2);
    controller.dispose();
  });

  it("tightens orthographic framing while preserving full mallet clearance on 320px/346px mobile stages", () => {
    for (const [w, h] of [
      [320, 480],
      [346, 332],
      [1280, 600],
    ] as const) {
      const { controller, camera } = mountScene(w, h);
      const halfWidth = (camera.right - camera.left) / 2;
      const halfHeight = (camera.top - camera.bottom) / 2;
      expect(halfWidth).toBeGreaterThanOrEqual(1.93);
      expect(halfHeight).toBeGreaterThanOrEqual(1.37);
      if (w === 346 && h === 332) {
        // ~12% tighter than the previous 2.20 half-width.
        expect(halfWidth).toBeCloseTo(1.94, 3);
      }
      controller.dispose();
    }
  });
});

import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createRenderStyle } from "./render-style";
import { createDebugRenderStyle, getStageWarmup } from "./debug-render-style";

describe("async parallel shader warmup", () => {
  it.each([
    ["daruma-eye-painting", 6],
    ["yeondeunghoe", 4],
  ] as const)("warms the required passes for %s in parallel and restores scene state synchronously", async (sceneId, passCount) => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    const heroMat = new THREE.MeshStandardMaterial({ color: 0xe68a6a });
    const heroMesh = new THREE.Mesh(new THREE.BoxGeometry(), heroMat);
    heroMesh.castShadow = true;
    heroMesh.customDepthMaterial = new THREE.MeshDepthMaterial();
    scene.add(heroMesh);

    const pendingResolvers: (() => void)[] = [];
    const compiledSnapshots: {
      materials: (THREE.Material | THREE.Material[])[];
      toneMapping: THREE.ToneMapping;
      target: THREE.WebGLRenderTarget | null;
    }[] = [];

    let currentTarget: THREE.WebGLRenderTarget | null = null;
    const renderer = {
      capabilities: { isWebGL2: true, maxSamples: 4, precision: "highp", floatFragmentTextures: true },
      getContext: () => ({ getContextAttributes: () => ({ alpha: true }) }),
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(720, 652),
      getSize: (v: THREE.Vector2) => v.set(360, 326),
      getPixelRatio: () => 2,
      getRenderTarget: () => currentTarget,
      getActiveCubeFace: () => 0,
      getActiveMipmapLevel: () => 0,
      setRenderTarget: vi.fn((t: THREE.WebGLRenderTarget | null) => {
        currentTarget = t;
      }),
      getClearColor: (v: THREE.Color) => v.set(0x000000),
      getClearAlpha: () => 0,
      setClearColor: vi.fn(),
      autoClear: true,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1,
      debug: { onShaderError: undefined },
      shadowMap: { enabled: true, autoUpdate: true, type: THREE.PCFShadowMap },
      render: vi.fn(),
      compileAsync: vi.fn((targetObj: THREE.Object3D) => {
        const mats: (THREE.Material | THREE.Material[])[] = [];
        targetObj.traverse(obj => {
          if (obj instanceof THREE.Mesh && obj.visible) mats.push(obj.material);
        });
        compiledSnapshots.push({
          materials: mats,
          toneMapping: renderer.toneMapping,
          target: currentTarget,
        });
        return new Promise<THREE.Object3D>(resolve => {
          pendingResolvers.push(() => resolve(targetObj));
        });
      }),
    } as unknown as THREE.WebGLRenderer;

    heroMesh.userData.ritualFocusShell = true;
    const style = createRenderStyle(renderer, scene, camera, { sceneId });
    style.setStyle("toon-soft");
    style.setEnvironmentTone("komorebi");

    let resolved = false;
    const warmupPromise = style.warmupAsync().then(() => {
      resolved = true;
    });

    // State must already be restored synchronously before background GPU compilation finishes.
    expect(heroMesh.material).toBe(heroMat);
    expect(heroMesh.visible).toBe(true);
    expect(renderer.toneMapping).toBe(THREE.ACESFilmicToneMapping);
    expect(currentTarget).toBeNull();
    expect(resolved).toBe(false);
    // Main, normals, shadows, final grade. Only busy backdrops add two focus passes.
    expect(compiledSnapshots.length).toBe(passCount);
    expect(heroMesh.children).toHaveLength(0);
    expect(compiledSnapshots[0]!.materials).toHaveLength(passCount === 6 ? 2 : 1);
    // First snapshot compiled adapted toon-soft material with NoToneMapping into offscreen inputBuffer.
    expect(compiledSnapshots[0]!.toneMapping).toBe(THREE.NoToneMapping);
    expect(compiledSnapshots[0]!.target).not.toBeNull();
    expect(compiledSnapshots[0]!.materials[0]).not.toBe(heroMat);

    pendingResolvers.forEach(fn => fn());
    await warmupPromise;
    expect(resolved).toBe(true);
    style.dispose();
  });

  it("registers and cleans up canvas warmup lookup on createDebugRenderStyle", () => {
    const canvas = { dataset: {} } as unknown as HTMLCanvasElement;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    const renderer = {
      domElement: canvas,
      getSize: (v: THREE.Vector2) => v.set(320, 320),
      getPixelRatio: () => 1,
      getRenderTarget: () => null,
      setRenderTarget: vi.fn(),
      getClearColor: (v: THREE.Color) => v.set(0),
      getClearAlpha: () => 0,
      setClearColor: vi.fn(),
      autoClear: true,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1,
      debug: { onShaderError: undefined },
      shadowMap: { enabled: false, autoUpdate: true, type: THREE.PCFShadowMap },
      render: vi.fn(),
    } as unknown as THREE.WebGLRenderer;

    expect(getStageWarmup(canvas)).toBeUndefined();
    const debugStyle = createDebugRenderStyle(renderer, scene, camera, { id: "unknown-test-scene", label: "Test" });
    expect(getStageWarmup(canvas)).toBeTypeOf("function");
    debugStyle.dispose();
    expect(getStageWarmup(canvas)).toBeUndefined();
  });
});

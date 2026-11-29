import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  applyFrustumIndexCull,
  computeExpandedCameraFrustum,
  filterGeometryIndicesToFrustum,
  isCameraFramed,
  isSphereInCameraView,
} from './camera-cull';
import { createCozyEnvironment } from './cozy-environment';

describe('camera-frustum environment & model culling', () => {
  it('treats unpositioned origin cameras as unframed and positioned perspective/orthographic cameras as framed', () => {
    const unframed = new THREE.PerspectiveCamera(28, 0.9, 0.1, 100);
    expect(isCameraFramed(unframed)).toBe(false);
    expect(computeExpandedCameraFrustum(unframed)).toBeNull();

    unframed.position.set(0, 1.4, 6.2);
    unframed.lookAt(0, 1.1, 0);
    expect(isCameraFramed(unframed)).toBe(true);
    expect(computeExpandedCameraFrustum(unframed)).toBeInstanceOf(THREE.Frustum);

    const ortho = new THREE.OrthographicCamera(-1.94, 1.94, 1.38, -1.38, 0.1, 40);
    ortho.position.set(0.85, 2.15, 6.5);
    ortho.lookAt(0.04, -0.04, 0);
    expect(isCameraFramed(ortho)).toBe(true);
    expect(computeExpandedCameraFrustum(ortho)).toBeInstanceOf(THREE.Frustum);
  });

  it('culls far off-axis spheres under 28deg telephoto framing while keeping foreground & shadow-casting spheres', () => {
    const camera = new THREE.PerspectiveCamera(28, 0.9, 0.1, 100);
    camera.position.set(0, 1.4, 6.2);
    camera.lookAt(0, 1.1, 0);
    const frustum = computeExpandedCameraFrustum(camera)!;

    // Central stage and distant center ridge stay visible.
    expect(isSphereInCameraView(frustum, 0, 0.5, 0, 0.8)).toBe(true);
    expect(isSphereInCameraView(frustum, 0, 1.8, -20, 1.5)).toBe(true);

    // Far flank trees / grass outside the narrow 28deg cone are culled.
    expect(isSphereInCameraView(frustum, -10.5, 0.5, -6.5, 1.2)).toBe(false);
    expect(isSphereInCameraView(frustum, 10.5, 0.5, -6.5, 1.2)).toBe(false);
    // Behind the camera (+Z > 7) is culled.
    expect(isSphereInCameraView(frustum, 0, 0.5, 9.0, 0.8)).toBe(false);

    // Upper-left sun shadow caster projecting onto [-2.85, 2.85] stage is preserved even if slightly off-frame.
    expect(
      isSphereInCameraView(frustum, -2.2, 3.8, 1.9, 0.9, { castsStageShadow: true, groundY: 0 }),
    ).toBe(true);
  });

  it('filters out-of-frustum triangles losslessly and restores full triangles when frustum widens', () => {
    const geo = new THREE.PlaneGeometry(80, 10, 40, 2);
    geo.translate(0, 1, -25);
    const fullCount = geo.getIndex()!.count;

    const narrowCam = new THREE.PerspectiveCamera(28, 0.9, 0.1, 100);
    narrowCam.position.set(0, 1.4, 6.2);
    narrowCam.lookAt(0, 1.1, 0);
    const narrowFrustum = computeExpandedCameraFrustum(narrowCam)!;

    applyFrustumIndexCull(geo, narrowFrustum, 0, 0, 0);
    const culledCount = geo.getIndex()!.count;
    expect(culledCount).toBeGreaterThan(0);
    expect(culledCount).toBeLessThan(fullCount * 0.55);

    // Removing frustum restores 100% of original triangles.
    applyFrustumIndexCull(geo, null, 0, 0, 0);
    expect(geo.getIndex()!.count).toBe(fullCount);

    // Direct typed-array call keeps triangles straddling the view intact.
    const straddlePos = new Float32Array([-30, 0, -10, 30, 0, -10, 0, 8, -10]);
    const straddleIdx = new Uint16Array([0, 1, 2]);
    expect(filterGeometryIndicesToFrustum(straddlePos, straddleIdx, narrowFrustum).length).toBe(3);

    geo.dispose();
  });

  it('defers viewport scenery in lazyViewportBuild until camera is framed, skips hidden original meadow, and culls off-screen assets', async () => {
    const scene = new THREE.Scene();
    // Simulate real procedural scene order: camera starts at (0,0,0) during create(), then frames in start() before prepare().
    const camera = new THREE.PerspectiveCamera(28, 0.9, 0.1, 100);
    const loadTree = vi.fn(async () => {
      const root = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial({ alphaTest: 0.5 }));
      mesh.position.y = 1;
      root.add(mesh);
      return root;
    });

    const fullScene = new THREE.Scene();
    const fullWorld = createCozyEnvironment(fullScene, {
      id: 'tanzaku-tanabata',
      loadTree,
      loadSky: async () => new THREE.DataTexture(),
    })!;
    await fullWorld.ready;
    let fullGrassCount = 0;
    fullScene.getObjectByName('komorebi-meadow')!.traverse(obj => {
      if (obj instanceof THREE.InstancedMesh) fullGrassCount += obj.count;
    });

    loadTree.mockClear();
    const culledWorld = createCozyEnvironment(scene, {
      id: 'tanzaku-tanabata',
      camera,
      lazyViewportBuild: true,
      loadTree,
      loadSky: async () => new THREE.DataTexture(),
    })!;

    // Frame camera before first prepare(), matching proceduralEngine start() -> resize() -> update(0).
    camera.position.set(0.04, 1.68, 6.25);
    camera.lookAt(0.04, 1.18, 0);
    const renderer = { shadowMap: { enabled: false, type: THREE.PCFShadowMap } } as THREE.WebGLRenderer;
    culledWorld.prepare(renderer, 'toon-soft', { advanceMotion: false });
    await culledWorld.ready;

    // Hidden original meadow is NOT built eagerly in lazyViewportBuild mode.
    expect(scene.getObjectByName('windswept-meadow')).toBeUndefined();
    expect(scene.getObjectByName('komorebi-meadow')).toBeDefined();

    let culledGrassCount = 0;
    scene.getObjectByName('komorebi-meadow')!.traverse(obj => {
      if (obj instanceof THREE.InstancedMesh) culledGrassCount += obj.count;
    });
    expect(culledGrassCount).toBeGreaterThan(0);
    expect(culledGrassCount).toBeLessThan(fullGrassCount * 0.50);

    // Off-axis trees outside the 28deg telephoto cone are culled from the baseline InstancedMesh.
    let culledTreeInstances = 0;
    scene.getObjectByName('recommended-environment-trees')!.traverse(obj => {
      if (obj instanceof THREE.InstancedMesh) culledTreeInstances += obj.count;
    });
    expect(culledTreeInstances).toBeLessThan(fullWorld.treeCount);

    // Distant ridge index buffer is cropped to the telephoto horizon span.
    const fullRidge = fullScene.getObjectByName('distant-ridge-far') as THREE.Mesh;
    const culledRidge = scene.getObjectByName('distant-ridge-far') as THREE.Mesh;
    expect(culledRidge.geometry.getIndex()!.count).toBeLessThan(fullRidge.geometry.getIndex()!.count * 0.55);

    // Switching to original grass in debug console lazily builds windswept-meadow on demand.
    culledWorld.setGrassMethod('original');
    expect(scene.getObjectByName('windswept-meadow')?.visible).toBe(true);

    fullWorld.dispose();
    culledWorld.dispose();
  });
});

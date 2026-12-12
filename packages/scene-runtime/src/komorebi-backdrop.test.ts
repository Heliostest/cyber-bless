import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createKomorebiBackdrop, KOMOREBI_BACKDROP_PIGMENTS, type BackdropRole } from './komorebi-backdrop';
import { createCozyEnvironment as createEnvironment } from './cozy-environment';

const createCozyEnvironment: typeof createEnvironment = (scene, options) =>
  createEnvironment(scene, {
    ...options,
    loadTree:
      options.loadTree ??
      (async () => {
        const root = new THREE.Group();
        root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial()));
        return root;
      }),
  });

describe('Komorebi daylight backdrop calibration', () => {
  const compilePhongShader = (material: THREE.MeshPhongMaterial) => {
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>',
      fragmentShader:
        '#include <color_fragment>\n#include <normal_fragment_begin>\n#include <lights_phong_fragment>\n#include <lights_fragment_end>\nvec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;\n#include <opaque_fragment>',
    };
    material.onBeforeCompile(shader as never, {} as never);
    return shader;
  };

  it('calibrates tagged backdrop roles with flower bounce lift, distance solar atmosphere, vertexColors preservation, stonePath guard, and clean disposal', () => {
    const root = new THREE.Group();
    const roles: BackdropRole[] = ['sand', 'stone', 'foliage', 'flower', 'bloom', 'blossomHeart', 'hill', 'distantHill', 'farRidge'];
    const flowerRoles = new Set<BackdropRole>(['flower', 'bloom', 'blossomHeart']);
    const atmosphereRoles = new Set<BackdropRole>(['stone', 'foliage', 'hill', 'distantHill', 'farRidge']);
    expect(KOMOREBI_BACKDROP_PIGMENTS.sand).toBe(0xe6d7be);
    expect(KOMOREBI_BACKDROP_PIGMENTS.farRidge).toBe(0xc2dde8);
    // High-key macaron pigments lift foliage/hills out of dark moss while stepping airily toward sand & farRidge.
    const lumaHex = (hex: number) =>
      (0.2126 * ((hex >> 16) & 0xff) + 0.7152 * ((hex >> 8) & 0xff) + 0.0722 * (hex & 0xff)) / 255;
    expect(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.foliage)).toBeGreaterThan(0.55);
    expect(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.foliage)).toBeLessThan(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.sand));
    expect(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.stone)).toBeLessThan(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.sand));
    expect(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.hill)).toBeGreaterThan(0.60);
    expect(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.hill)).toBeLessThan(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.distantHill));
    expect(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.distantHill)).toBeLessThan(lumaHex(KOMOREBI_BACKDROP_PIGMENTS.farRidge));
    const detailMap = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const tagged = roles.map(role => {
      const ridgeRole = role === 'hill' || role === 'distantHill' || role === 'farRidge';
      const material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: ridgeRole });
      material.userData.backdropRole = role;
      if (role === 'sand') material.userData.komorebiDetailMap = detailMap;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material);
      root.add(mesh);
      return { role, material, mesh, ridgeRole };
    });

    const untaggedMat = new THREE.MeshStandardMaterial({ color: 0xaa8866 });
    const untagged = new THREE.Mesh(new THREE.BoxGeometry(), untaggedMat);
    root.add(untagged);

    // Materials that already own Komorebi pigments are never double-wrapped.
    const pigmentOwnedMat = new THREE.MeshStandardMaterial({ color: 0xe2c3a2 });
    pigmentOwnedMat.userData.backdropRole = 'flower';
    pigmentOwnedMat.userData.komorebiPigment = true;
    const pigmentOwned = new THREE.Mesh(new THREE.BoxGeometry(), pigmentOwnedMat);
    root.add(pigmentOwned);

    // Even if a material carries backdropRole, a userData.stonePath mesh must never be remapped.
    const stonePathMat = new THREE.MeshStandardMaterial({ color: 0xcccccc });
    stonePathMat.userData.backdropRole = 'stone';
    const stonePath = new THREE.Mesh(new THREE.BoxGeometry(), stonePathMat);
    stonePath.name = 'courtyard-stone-path';
    stonePath.userData.stonePath = true;
    root.add(stonePath);

    const backdrop = createKomorebiBackdrop(root);
    expect(backdrop.enabled).toBe(false);

    backdrop.setEnabled(true);
    expect(backdrop.enabled).toBe(true);
    const expected = new THREE.Color();
    const swappedSurfaces: THREE.Material[] = [];
    const atmosphereStrengths = new Map<BackdropRole, number>();
    for (const { role, material, mesh, ridgeRole } of tagged) {
      expect(mesh.material).not.toBe(material);
      expect(mesh.material).toBeInstanceOf(THREE.MeshPhongMaterial);
      const surface = mesh.material as THREE.MeshPhongMaterial;
      expect(surface.name).toBe(`Komorebi backdrop ${role}`);
      expect(surface.userData.komorebiSurface).toBe(true);
      expect(surface.userData.komorebiPigment).toBe(true);
      expect(surface.vertexColors).toBe(ridgeRole);
      expected.setHex(KOMOREBI_BACKDROP_PIGMENTS[role], THREE.LinearSRGBColorSpace);
      expect(surface.color.equals(expected)).toBe(true);
      if (role === 'sand') expect(surface.map).toBe(detailMap);

      const compiled = compilePhongShader(surface);
      expect(compiled.fragmentShader).toContain('iblIrradiance = vec3( 0.0 );\n#include <lights_fragment_end>');
      if (flowerRoles.has(role)) {
        expect(surface.customProgramCacheKey()).toBe('komorebi-backdrop-flower-v1');
        expect(compiled.vertexShader).toContain(
          'objectNormal = normalize(vec3(objectNormal.x * 0.55, abs(objectNormal.y) * 0.5 + 0.55, objectNormal.z * 0.55));',
        );
        expect(compiled.fragmentShader).toContain(
          'vec3 outgoingLight=mix(vec3(.74,.70,.78),vec3(1.0),clamp(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,0.0,1.0))*kmPigment',
        );
      } else if (atmosphereRoles.has(role)) {
        expect(surface.customProgramCacheKey()).toBe('komorebi-backdrop-atmosphere-v1');
        expect(compiled.vertexShader).toContain('vKmWorldPos');
        expect(compiled.vertexShader).not.toContain('abs(objectNormal.y)');
        expect(compiled.fragmentShader).not.toContain('mix(vec3(.74,.70,.78)');
        expect(compiled.fragmentShader).toContain(
          'vec3 outgoingLight=mix(vec3(0.405,0.43,0.52),vec3(1.0),clamp(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,0.0,1.0))*kmPigment',
        );
        expect(compiled.fragmentShader).toContain('kmPigment*=vColor.rgb');
        expect(compiled.fragmentShader).toContain('uKmSunDir');
        expect(compiled.fragmentShader).toContain('uKmWarmMist');
        expect(compiled.uniforms.uKmSunDir?.value).toBeInstanceOf(THREE.Vector3);
        const range = compiled.uniforms.uKmAtmosRange?.value as THREE.Vector2;
        expect(range).toBeInstanceOf(THREE.Vector2);
        expect(range.x).toBeGreaterThanOrEqual(10);
        expect(range.y).toBeGreaterThan(range.x);
        const strength = compiled.uniforms.uKmAtmosStrength?.value as number;
        expect(strength).toBeGreaterThan(0);
        expect(strength).toBeLessThan(0.15);
        atmosphereStrengths.set(role, strength);
      } else {
        expect(surface.customProgramCacheKey()).toBe('komorebi-source-diffuse-v2');
        expect(compiled.vertexShader).not.toContain('abs(objectNormal.y)');
        expect(compiled.fragmentShader).not.toContain('mix(vec3(.74,.70,.78)');
        expect(compiled.fragmentShader).not.toContain('uKmWarmMist');
        expect(compiled.fragmentShader).toContain(
          'vec3 outgoingLight=mix(vec3(0.405,0.43,0.52),vec3(1.0),clamp(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,0.0,1.0))*kmPigment',
        );
      }
      swappedSurfaces.push(surface);
    }
    // Atmospheric aerial mist deepens monotonically across near -> mid -> far mountain layers.
    expect(atmosphereStrengths.get('hill')!).toBeGreaterThan(atmosphereStrengths.get('stone')!);
    expect(atmosphereStrengths.get('distantHill')!).toBeGreaterThan(atmosphereStrengths.get('hill')!);
    expect(atmosphereStrengths.get('farRidge')!).toBeGreaterThan(atmosphereStrengths.get('distantHill')!);
    expect(untagged.material).toBe(untaggedMat);
    expect(pigmentOwned.material).toBe(pigmentOwnedMat);
    expect(stonePath.material).toBe(stonePathMat);

    // Disabling restores the original PBR materials.
    backdrop.setEnabled(false);
    expect(backdrop.enabled).toBe(false);
    for (const { material, mesh } of tagged) expect(mesh.material).toBe(material);

    // Re-enabling reuses cached surfaces without recreating them.
    backdrop.setEnabled(true);
    tagged.forEach(({ mesh }, i) => expect(mesh.material).toBe(swappedSurfaces[i]));

    const disposals = swappedSurfaces.map(surface => vi.spyOn(surface, 'dispose'));
    backdrop.dispose();
    backdrop.dispose();
    for (const { material, mesh } of tagged) expect(mesh.material).toBe(material);
    disposals.forEach(spy => expect(spy).toHaveBeenCalledOnce());

    tagged.forEach(({ mesh, material }) => { mesh.geometry.dispose(); material.dispose(); });
    untagged.geometry.dispose(); untaggedMat.dispose();
    pigmentOwned.geometry.dispose(); pigmentOwnedMat.dispose();
    stonePath.geometry.dispose(); stonePathMat.dispose();
    detailMap.dispose();
  });

  it('calibrates daylight courtyard backdrops and clouds while leaving the shipped stone path untouched', async () => {
    const scene = new THREE.Scene();
    const world = createCozyEnvironment(scene, { id: 'shinto-torii', loadSky: async () => new THREE.DataTexture() })!;
    const renderer = { shadowMap: { enabled: false, type: THREE.PCFShadowMap } } as THREE.WebGLRenderer;
    try {
      await world.ready;
      world.prepare(renderer, 'toon-soft', { advanceMotion: false });

      const road = scene.getObjectByName('courtyard-stone-path') as THREE.Mesh | undefined;
      expect(road).toBeInstanceOf(THREE.Mesh);
      expect(road!.userData.stonePath).toBe(true);
      expect(road!.castShadow).toBe(false);
      expect((road!.material as THREE.Material).name).toBe('Courtyard stylized stone path (Komorebi)');
      expect((road!.material as THREE.Material).userData.backdropRole).toBeUndefined();
      expect((road!.material as THREE.MeshPhongMaterial).customProgramCacheKey()).toBe('komorebi-source-diffuse-v2');

      // Daylight clouds use display-referred Komorebi daylight shade.
      const cloud = scene.getObjectByName('toon-cloud-layer-0') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
      expect(cloud.material.uniforms.uShadeAmount.value).toBeGreaterThan(0);

      // KayKit stylized-trees fallback is retired; default trees come from Simple Tree.
      expect(scene.getObjectByName('trees-round-leaves')).toBeUndefined();
      expect(scene.getObjectByName('recommended-environment-trees')).toBeDefined();

      // Kenney planting props use Komorebi backdrop surfaces in daylight Komorebi tone,
      // with sky-bounce + softened normals applied strictly to flower petals and centres.
      const planting = scene.getObjectByName('daylight-planting')!;
      const propMaterials: THREE.MeshPhongMaterial[] = [];
      const flowerMaterials: THREE.MeshPhongMaterial[] = [];
      const nonFlowerMaterials: THREE.MeshPhongMaterial[] = [];
      planting.traverse(object => {
        if (object instanceof THREE.Mesh && object.name.startsWith('nature-')) {
          const mat = object.material as THREE.MeshPhongMaterial;
          propMaterials.push(mat);
          if (/^Komorebi backdrop (flower|bloom|blossomHeart)$/.test(mat.name)) flowerMaterials.push(mat);
          else nonFlowerMaterials.push(mat);
        }
      });
      expect(propMaterials.length).toBeGreaterThan(0);
      expect(flowerMaterials.map(mat => mat.name)).toEqual(
        expect.arrayContaining(['Komorebi backdrop flower', 'Komorebi backdrop bloom', 'Komorebi backdrop blossomHeart']),
      );
      expect(nonFlowerMaterials.map(mat => mat.name)).toEqual(
        expect.arrayContaining(['Komorebi backdrop foliage', 'Komorebi backdrop stone']),
      );
      propMaterials.forEach(mat => {
        expect(mat).toBeInstanceOf(THREE.MeshPhongMaterial);
        expect(mat.name).toMatch(/^Komorebi backdrop /);
      });
      flowerMaterials.forEach(mat => expect(mat.customProgramCacheKey()).toBe('komorebi-backdrop-flower-v1'));
      nonFlowerMaterials.forEach(mat => expect(mat.customProgramCacheKey()).toBe('komorebi-backdrop-atmosphere-v1'));

      // Leaving Komorebi restores PBR backdrop props and disables cloud shade without altering stone-path vertex colors.
      const roadColors = Array.from(road!.geometry.attributes.color!.array);
      world.setTone('tiny-delivery');
      expect(cloud.material.uniforms.uShadeAmount.value).toBe(0);
      planting.traverse(object => {
        if (object instanceof THREE.Mesh && object.name.startsWith('nature-')) {
          expect(object.material).toBeInstanceOf(THREE.MeshStandardMaterial);
        }
      });
      expect(Array.from(road!.geometry.attributes.color!.array)).toEqual(roadColors);

      world.setTone('komorebi');
      expect(cloud.material.uniforms.uShadeAmount.value).toBeGreaterThan(0);
      expect((road!.material as THREE.Material).name).toBe('Courtyard stylized stone path (Komorebi)');
      expect(Array.from(road!.geometry.attributes.color!.array)).toEqual(roadColors);
    } finally {
      world.dispose();
    }
  });

  it('keeps backdrop calibration, daylight canopy hue, and cloud daylight shade off at night', async () => {
    const scene = new THREE.Scene();
    const world = createCozyEnvironment(scene, { id: 'diya-oil-lamp', loadSky: async () => new THREE.DataTexture() })!;
    try {
      await world.ready;
      const road = scene.getObjectByName('courtyard-stone-path') as THREE.Mesh;
      expect(road.userData.stonePath).toBe(true);
      const cloud = scene.getObjectByName('toon-cloud-layer-0') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
      expect(cloud.material.uniforms.uShadeAmount.value).toBe(0);
      expect(scene.getObjectByName('trees-round-leaves')).toBeUndefined();
      // Night backdrop props remain PBR MeshStandardMaterial.
      const root = scene.getObjectByName('cozy-environment')!;
      let backdropProps = 0;
      root.traverse(object => {
        if (object instanceof THREE.Mesh && !Array.isArray(object.material) && object.material.userData.backdropRole) {
          expect(object.material).toBeInstanceOf(THREE.MeshStandardMaterial);
          backdropProps++;
        }
      });
      expect(backdropProps).toBeGreaterThan(0);
    } finally {
      world.dispose();
    }
  });

  it('calibrates daylight garden sand pads and spring rocks without flower bounce lift, and restores PBR outside Komorebi', async () => {
    const scene = new THREE.Scene();
    const world = createCozyEnvironment(scene, { id: 'celtic-folk-spring', loadSky: async () => new THREE.DataTexture() })!;
    try {
      await world.ready;
      const pad = scene.getObjectByName('garden-path') as THREE.Mesh;
      expect(pad.material).toBeInstanceOf(THREE.MeshPhongMaterial);
      const padSurface = pad.material as THREE.MeshPhongMaterial;
      expect(padSurface.name).toBe('Komorebi backdrop sand');
      expect(padSurface.userData.komorebiSurface).toBe(true);
      expect(padSurface.customProgramCacheKey()).toBe('komorebi-source-diffuse-v2');
      const expectedSand = new THREE.Color().setHex(0xe6d7be, THREE.LinearSRGBColorSpace);
      expect(padSurface.color.equals(expectedSand)).toBe(true);

      // Spring-ring rocks and planting stones use distance-gated aerial atmosphere without flower bounce lift.
      const root = scene.getObjectByName('cozy-environment')!;
      const stoneSurfaces: THREE.MeshPhongMaterial[] = [];
      root.traverse(object => {
        if (object instanceof THREE.Mesh && !Array.isArray(object.material) && object.material.name === 'Komorebi backdrop stone') {
          stoneSurfaces.push(object.material as THREE.MeshPhongMaterial);
        }
      });
      expect(stoneSurfaces.length).toBeGreaterThanOrEqual(14);
      stoneSurfaces.forEach(mat => expect(mat.customProgramCacheKey()).toBe('komorebi-backdrop-atmosphere-v1'));

      world.setTone('original');
      expect(pad.material).toBeInstanceOf(THREE.MeshStandardMaterial);
      world.setTone('komorebi');
      expect((pad.material as THREE.Material).name).toBe('Komorebi backdrop sand');
    } finally {
      world.dispose();
    }
  });
});

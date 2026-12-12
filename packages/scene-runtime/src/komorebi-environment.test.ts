import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { createCozyEnvironment as createEnvironment } from './cozy-environment';
const createCozyEnvironment: typeof createEnvironment = (scene,options)=>createEnvironment(scene,{...options,loadTree:options.loadTree??(async()=>{const root=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshStandardMaterial());mesh.position.y=1;root.add(mesh);return root;})});
import { createDebugEnvironmentTone } from './debug-environment-tone';
import { resolveTreeModelSet } from './tree-models';
import { createEnvironmentTone } from './environment-tone';
import { createKomorebiSurface } from './komorebi-surface';
import { createKomorebiMeadow, decorateMeadowGround, meadowCalm } from './komorebi-meadow';
import { createToonSurfaces } from './toon-surfaces';
import * as sceneMotion from './scene-motion';

it('offers Komorebi trees through the existing bundled model resolver', () => {
  expect(resolveTreeModelSet('komorebi')).toEqual({ round: 'komorebi/round.glb', cluster: 'komorebi/cluster.glb' });
});

it.each(['toon-ink','toon-outline','moebius'] as const)('preserves the source pigment and wind material in %s', style=>{
  const scene=new THREE.Scene(),geometry=new THREE.PlaneGeometry(),material=createKomorebiSurface();
  material.vertexColors=true; material.userData.komorebiGrass=true;
  const phongShader = {
    uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.phong.uniforms),
    vertexShader: THREE.ShaderLib.phong.vertexShader,
    fragmentShader: THREE.ShaderLib.phong.fragmentShader,
  };
  material.onBeforeCompile(phongShader as never, {} as never);
  expect(phongShader.fragmentShader).toContain('iblIrradiance = vec3( 0.0 );\n#include <lights_fragment_end>');
  const mesh=new THREE.Mesh(geometry,material);scene.add(mesh);
  const surfaces=createToonSurfaces(style),frame=surfaces.apply(scene);
  expect(mesh.material).toBe(material);
  frame.restore();surfaces.dispose();geometry.dispose();material.dispose();
});

it('retains Komorebi tone across scenes and resets only its owning app', () => {
  const registry = createDebugEnvironmentTone(), a = {}, b = {}, apply = vi.fn();
  const release = registry.enable(a);
  registry.register('one', 'one', apply, a);
  registry.select('komorebi', a);
  expect(apply).toHaveBeenLastCalledWith('komorebi');
  const next = vi.fn(); registry.register('two', 'two', next, a);
  expect(next).toHaveBeenLastCalledWith('komorebi');
  const other = vi.fn(); registry.register('one', 'one', other, b);
  expect(other).toHaveBeenLastCalledWith('komorebi');
  release(); expect(next).toHaveBeenLastCalledWith('komorebi');
});

it('keeps Komorebi baked leaf pigments through palette changes and late refreshes', () => {
  const root = new THREE.Group(), material = new THREE.MeshStandardMaterial({ vertexColors: true });
  material.userData.komorebiPigment = true;
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('color',new THREE.Float32BufferAttribute([.07,.36,.23,.22,.6,.39],3));
  const mesh = new THREE.Mesh(geometry,material); mesh.userData.treeRole='leaves'; root.add(mesh);
  const original = Array.from(geometry.attributes.color.array), tone=createEnvironmentTone(root);
  tone.setTone('tiny-delivery'); expect(Array.from(geometry.attributes.color.array)).not.toEqual(original);
  tone.setTone('komorebi'); tone.refresh(); expect(Array.from(geometry.attributes.color.array)).toEqual(original);
  tone.setTone('original'); expect(Array.from(geometry.attributes.color.array)).toEqual(original);
  geometry.dispose(); material.dispose();
});

it('keeps grass colors independent of control order and capture palette restoration', async () => {
  const scene = new THREE.Scene();
  const world = createCozyEnvironment(scene, { id:'woodfish',loadSky:async()=>new THREE.DataTexture() })!;
  await world.ready; world.setGrassMethod('komorebi');world.setTone('tiny-delivery');
  const mesh = scene.getObjectByName('komorebi-grass-0') as THREE.InstancedMesh;
  const colors = Array.from(mesh.geometry.attributes.color.array), tint = mesh.instanceColor!.array.slice();
  world.setTone('original'); world.setTone('tiny-delivery');
  expect(Array.from(mesh.geometry.attributes.color.array)).toEqual(colors);
  expect(mesh.instanceColor!.array).toEqual(tint);
  world.setTone('komorebi');
  const restore = world.captureDefaultTone(); restore?.();
  world.setTone('tiny-delivery');
  expect(Array.from(mesh.geometry.attributes.color.array)).toEqual(colors);
  world.dispose();
});

it('uses source daylight levels and restores ground material and sky direction for comparisons and disposal', async()=>{
  const scene=new THREE.Scene(),sky=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight(),ambient=new THREE.AmbientLight();
  sky.position.set(.3,1,.2); const direction=sky.position.clone();scene.add(sky,sun,ambient);
  const world=createCozyEnvironment(scene,{id:'woodfish',loadSky:async()=>new THREE.DataTexture()})!;await world.ready;
  const renderer={shadowMap:{enabled:false,type:THREE.PCFShadowMap}} as THREE.WebGLRenderer;
  const prepare=()=>world.prepare(renderer,'toon-soft',{advanceMotion:false});prepare();
  const ground=scene.getObjectByName('meadow-ground') as THREE.Mesh,original=ground.material as THREE.MeshPhongMaterial;
  world.setGrassMethod('komorebi');world.setTone('komorebi');prepare();
  expect(ground.material).toBeInstanceOf(THREE.MeshPhongMaterial);
  expect(original.name).toBe('Komorebi meadow ground');
  expect(original.customProgramCacheKey()).toBe('komorebi-meadow-ground-v1');
  const strokes = original.userData.komorebiGroundStrokes as THREE.Texture;
  expect(strokes).toBeInstanceOf(THREE.DataTexture);
  expect(strokes.name).toBe('komorebi-ground-strokes');
  const strokesDispose = vi.spyOn(strokes, 'dispose');
  expect(sky.intensity).toBeCloseTo(0.44 * Math.PI);expect(sun.intensity).toBeCloseTo(0.96 * Math.PI);expect(ambient.intensity).toBeCloseTo(0.18);
  expect(sky.position.toArray()).toEqual([.2,1,.3]);
  world.setGrassMethod('original');expect(ground.material).not.toBe(original);
  expect((ground.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0xffffff);
  const restore=world.captureDefaultGrass();expect(ground.material).toBe(original);restore?.();expect(ground.material).not.toBe(original);
  world.setTone('tiny-delivery');prepare();expect(sky.position).toEqual(direction);
  world.setTone('komorebi');prepare();world.dispose();expect(sky.position).toEqual(direction);
  expect(strokesDispose).toHaveBeenCalledOnce();
});

it('switches grass in place, keeps the workbench clear and restores captures', async () => {
  const scene = new THREE.Scene(), subject = new THREE.Group(); scene.add(subject);
  const world = createCozyEnvironment(scene, { id: 'woodfish', loadSky: async () => new THREE.DataTexture() })!;
  await world.ready;
  const root = scene.getObjectByName('cozy-environment'), original = scene.getObjectByName('windswept-meadow')!;
  world.setGrassMethod('komorebi');
  const grass = scene.getObjectByName('komorebi-meadow')!;
  expect((scene.getObjectByName('komorebi-grass-0') as THREE.Mesh).material).toBeInstanceOf(THREE.MeshPhongMaterial);
  expect(grass.visible).toBe(true); expect(original.visible).toBe(false);
  expect(scene.getObjectByName('cozy-environment')).toBe(root); expect(subject.parent).toBe(scene);
  const matrix = new THREE.Matrix4(), p = new THREE.Vector3();
  grass.traverse(object => {
    if (!(object instanceof THREE.InstancedMesh)) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix); p.setFromMatrixPosition(matrix);
      expect(Math.abs(p.x) < 2.45 && p.z > -2.45 && p.z < 3.45).toBe(false);
    }
  });
  world.setGrassMethod('original');expect(original.visible).toBe(true);expect(grass.visible).toBe(false);
  const restore = world.captureDefaultGrass();
  expect(original.visible).toBe(false); expect(grass.visible).toBe(true);
  restore?.(); expect(original.visible).toBe(true);expect(grass.visible).toBe(false);
  world.setGrassMethod('komorebi'); expect(grass.visible).toBe(true);
  world.dispose(); expect(grass.parent).toBeNull();
});

it('grows dense near-field Komorebi grass up to courtyard paths, garden curbs, and veranda decks without piercing built surfaces', () => {
  const matrix = new THREE.Matrix4(), p = new THREE.Vector3();

  const courtyard = createKomorebiMeadow({ kind: 'courtyard', floor: 0, id: 'shinto-torii' });
  let courtyardNearFlanks = 0;
  courtyard.root.traverse(object => {
    if (!(object instanceof THREE.InstancedMesh)) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix); p.setFromMatrixPosition(matrix);
      expect(Math.abs(p.x) < 1.72 && p.z > -1.34 && p.z < 1.48).toBe(false);
      if (Math.abs(p.x) < 2.6 && p.z > -2.6 && p.z < 3.0) courtyardNearFlanks++;
    }
  });
  expect(courtyardNearFlanks).toBeGreaterThan(25);
  courtyard.dispose();

  const garden = createKomorebiMeadow({ kind: 'garden', floor: 0, id: 'tanzaku-tanabata' });
  let gardenCurbSideTufts = 0;
  garden.root.traverse(object => {
    if (!(object instanceof THREE.InstancedMesh)) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix); p.setFromMatrixPosition(matrix);
      if (Math.hypot(p.x / 3.35, p.z / 2.68) < 1) gardenCurbSideTufts++;
    }
  });
  expect(gardenCurbSideTufts).toBeGreaterThan(18);
  garden.dispose();

  const veranda = createKomorebiMeadow({ kind: 'veranda', floor: 0, id: 'furin-wind-chime' });
  let verandaEdgeTufts = 0;
  veranda.root.traverse(object => {
    if (!(object instanceof THREE.InstancedMesh)) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix); p.setFromMatrixPosition(matrix);
      expect(Math.abs(p.x) < 6.16 && p.z > -2.60).toBe(false);
      if (Math.abs(p.x) < 5.0 && p.z <= -2.60 && p.z > -2.95) verandaEdgeTufts++;
    }
  });
  expect(verandaEdgeTufts).toBeGreaterThan(8);
  veranda.dispose();
});

it('keeps grass outside the tangram mat while retaining the adjacent garden', () => {
  const garden = createKomorebiMeadow({ kind: 'garden', floor: -.04, id: 'chinese-tangram' });
  const matrix = new THREE.Matrix4(), p = new THREE.Vector3();
  let aroundMat = 0;
  garden.root.traverse(object => {
    if (!(object instanceof THREE.InstancedMesh)) return;
    for (let i = 0; i < object.count; i++) {
      object.getMatrixAt(i, matrix);
      p.setFromMatrixPosition(matrix);
      if (Math.abs(p.x) < 3.6 && Math.abs(p.z - .52) < 3) {
        expect(Math.abs(p.x) < 2.92 && Math.abs(p.z - .52) < 2.42).toBe(false);
        aroundMat++;
      }
    }
  });
  expect(aroundMat).toBeGreaterThan(10);
  garden.dispose();
});

it('calms Komorebi meadow tufts near the workbench and owns disposable ground strokes', () => {
  expect(meadowCalm(0, 0)).toBe(1);
  expect(meadowCalm(2.4, 0)).toBe(1);
  expect(meadowCalm(6, -10)).toBe(0);

  const meadow = createKomorebiMeadow({ kind: 'garden', floor: 0, id: 'woodfish' });
  const strokeDispose = vi.spyOn(meadow.groundStrokes, 'dispose');
  expect(meadow.groundStrokes.name).toBe('komorebi-ground-strokes');
  expect(meadow.groundStrokes.colorSpace).toBe(THREE.NoColorSpace);
  expect(meadow.groundStrokes.wrapS).toBe(THREE.RepeatWrapping);

  const batch = meadow.root.getObjectByName('komorebi-grass-0') as THREE.InstancedMesh;
  expect(batch.geometry.getAttribute('kmCalm')).toBeInstanceOf(THREE.InstancedBufferAttribute);
  const ribbonMat = batch.material as THREE.MeshPhongMaterial;
  expect(ribbonMat.customProgramCacheKey()).toBe('komorebi-meadow-v2');
  const grassShader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <color_fragment>\n#include <normal_fragment_begin>\n#include <lights_phong_fragment>\nvec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;\n#include <opaque_fragment>',
  };
  ribbonMat.onBeforeCompile(grassShader as never, {} as never);
  expect(grassShader.vertexShader).toContain('* .045 * kmTip * (1.0 - .55 * kmCalm);');
  expect(grassShader.uniforms.kmGrassTime?.value).toBe(0);
  meadow.update(1.25);
  expect(grassShader.uniforms.kmGrassTime?.value).toBe(1.25);
  meadow.update(0);
  expect(grassShader.uniforms.kmGrassTime?.value).toBe(0);

  const surface = decorateMeadowGround(createKomorebiSurface(), meadow.groundStrokes);
  expect(surface.customProgramCacheKey()).toBe('komorebi-meadow-ground-v1');
  expect(surface.userData.komorebiGroundStrokes).toBe(meadow.groundStrokes);
  const shader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: '#include <begin_vertex>',
    fragmentShader: '#include <color_fragment>\n#include <normal_fragment_begin>\n#include <lights_phong_fragment>\nvec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;\n#include <opaque_fragment>',
  };
  surface.onBeforeCompile(shader as never, {} as never);
  expect(shader.uniforms.kmGroundStrokes?.value).toBe(meadow.groundStrokes);
  expect(shader.fragmentShader).toContain('kmGroundStrokes');

  surface.dispose();
  meadow.dispose();
  meadow.dispose();
  expect(strokeDispose).toHaveBeenCalledOnce();
});

it('keeps Komorebi grass static under reduced motion while advancing wind normally when active', async () => {
  const motion = vi.spyOn(sceneMotion, 'readSceneMotion').mockReturnValue({ active: true, reducedMotion: false });
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
  const scene = new THREE.Scene();
  const world = createCozyEnvironment(scene, { id: 'woodfish', loadSky: async () => new THREE.DataTexture() })!;
  const renderer = { shadowMap: { enabled: false, type: THREE.PCFShadowMap } } as THREE.WebGLRenderer;
  try {
    await world.ready;
    const grass = scene.getObjectByName('komorebi-grass-0') as THREE.InstancedMesh;
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: '#include <begin_vertex>',
      fragmentShader: '#include <color_fragment>\n#include <normal_fragment_begin>\n#include <lights_phong_fragment>\nvec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;\n#include <opaque_fragment>',
    };
    (grass.material as THREE.MeshPhongMaterial).onBeforeCompile(shader as never, {} as never);
    world.prepare(renderer);
    clock.mockReturnValue(1030);
    world.prepare(renderer);
    expect(shader.uniforms.kmGrassTime?.value).toBeCloseTo(0.03);

    motion.mockReturnValue({ active: true, reducedMotion: true });
    clock.mockReturnValue(1060);
    world.prepare(renderer);
    expect(shader.uniforms.kmGrassTime?.value).toBe(0);
    expect(shader.uniforms.uGoboWindTime?.value).toBe(0);
  } finally {
    world.dispose();
    motion.mockRestore();
    clock.mockRestore();
  }
});

it('lifts Komorebi meadow framing pigments into pistachio milk-green while preserving delivery brightness and standalone cache keys', () => {
  const standalone = createKomorebiSurface();
  expect(standalone.customProgramCacheKey()).toBe('komorebi-source-diffuse-v2');
  standalone.dispose();

  const meadow = createKomorebiMeadow({ kind: 'garden', floor: 0, id: 'blang-tea' });
  try {
    const img = meadow.groundMap.image as { data: Uint8Array; width: number; height: number };
    const sampleColor = new THREE.Color();
    const meanDecodedGroundLuma = () => {
      let sum = 0;
      for (let i = 0; i < img.data.length; i += 4) {
        sampleColor.setRGB(img.data[i]! / 255, img.data[i + 1]! / 255, img.data[i + 2]! / 255, THREE.SRGBColorSpace);
        sum += 0.2126 * sampleColor.r + 0.7152 * sampleColor.g + 0.0722 * sampleColor.b;
      }
      return sum / (img.width * img.height);
    };
    const grass = meadow.root.getObjectByName('komorebi-grass-0') as THREE.InstancedMesh;
    const meanInstanceLuma = () => {
      let sum = 0;
      for (let i = 0; i < grass.count; i++) {
        grass.getColorAt(i, sampleColor);
        sum += 0.2126 * sampleColor.r + 0.7152 * sampleColor.g + 0.0722 * sampleColor.b;
      }
      return sum / grass.count;
    };
    meadow.setTone('komorebi');
    const komorebiGroundLuma = meanDecodedGroundLuma();
    const komorebiBladeLuma = meanInstanceLuma();
    meadow.setTone('tiny-delivery');
    const deliveryBladeLuma = meanInstanceLuma();
    // Komorebi ground & grass blades lift into bright pistachio milk-green (linear luma ~0.44-0.56).
    expect(komorebiGroundLuma).toBeGreaterThan(0.44);
    expect(komorebiGroundLuma).toBeLessThan(0.56);
    expect(komorebiBladeLuma).toBeGreaterThan(deliveryBladeLuma * 0.90);
    expect(komorebiBladeLuma).toBeLessThanOrEqual(deliveryBladeLuma * 1.02);
  } finally {
    meadow.dispose();
  }
});

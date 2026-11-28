import { describe, it, expect, vi } from "vitest";
import * as THREE from "three";
import { createToonSurfaces } from "./toon-surfaces";
import { calibrateIconPigment } from './icon-style';
import { createBotanicalMaterial } from './botanical-surfaces';
import { createCraftMaterial } from './craft-surfaces';
import { createRitualMaterial } from './ritual-optics';
import { getDramaticStudioEnv } from './dramatic-studio-env';

describe("official toon material adaptation", () => {
  it('calibrates only untextured subject pigment and keeps animated source colors live', () => {
    const scene = new THREE.Scene(), source = new THREE.MeshStandardMaterial({color:0xb78b59}), subject = new THREE.Mesh(new THREE.BoxGeometry(),source);
    const environment=new THREE.Group(); environment.name='cozy-environment'; const tree=new THREE.Mesh(new THREE.BoxGeometry(),source); environment.add(tree);
    const map=new THREE.Texture(), printedSource=new THREE.MeshStandardMaterial({color:0xb78b59,map}), printed=new THREE.Mesh(new THREE.BoxGeometry(),printedSource);
    const vertexSource=new THREE.MeshStandardMaterial({color:0xb78b59,vertexColors:true}), vertex=new THREE.Mesh(new THREE.BoxGeometry(),vertexSource); scene.add(subject,environment,printed,vertex);
    const surfaces=createToonSurfaces('toon-soft','woodfish'), expected=new THREE.Color(); calibrateIconPigment(expected,source.color,'woodfish');
    let frame=surfaces.apply(scene); expect((subject.material as THREE.MeshStandardMaterial).color.equals(expected)).toBe(true);
    expect((tree.material as THREE.MeshStandardMaterial).color.equals(source.color)).toBe(true); expect((printed.material as THREE.MeshStandardMaterial).color.equals(printedSource.color)).toBe(true); expect((vertex.material as THREE.MeshStandardMaterial).color.equals(vertexSource.color)).toBe(true); frame.restore();
    source.color.set(0x4a8862); frame=surfaces.apply(scene); calibrateIconPigment(expected,source.color,'woodfish'); expect((subject.material as THREE.MeshStandardMaterial).color.equals(expected)).toBe(true); frame.restore(); surfaces.dispose();
  });
  it('retains live normal/roughness maps, finish and normal strength in soft rendering', () => {
    const source = new THREE.MeshStandardMaterial({ roughness: .8 }), scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.BoxGeometry(), source); scene.add(mesh);
    const surfaces = createToonSurfaces('toon-soft'); surfaces.apply(scene).restore();
    const normal = new THREE.Texture(), roughness = new THREE.Texture(); source.normalMap = normal; source.roughnessMap = roughness; source.normalScale.set(.3,.4); source.roughness = .63;
    const frame = surfaces.apply(scene), styled = mesh.material as THREE.MeshStandardMaterial;
    expect(styled).toBeInstanceOf(THREE.MeshStandardMaterial); expect(styled.normalMap).toBe(normal); expect(styled.roughnessMap).toBe(roughness);
    expect(styled.normalScale.toArray()).toEqual([.3,.4]); expect(styled.roughness).toBe(.63);
    frame.restore(); surfaces.dispose(); expect(mesh.material).toBe(source);
  });
  it('retains transparent glass depth/optics and follows live physical parameters', () => {
    const source = new THREE.MeshPhysicalMaterial({ transparent:true, transmission:.76, thickness:.035, depthWrite:false, clearcoat:.4 }); source.userData.ritualOptics={kind:'glass'};
    const scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.SphereGeometry(), source); scene.add(mesh); const surfaces = createToonSurfaces('toon-soft');
    let frame = surfaces.apply(scene); expect(mesh.material).not.toBe(source); expect((mesh.material as THREE.Material).customProgramCacheKey()).toContain('icon-glass-rim'); expect(frame.outlined).not.toContain(mesh); frame.restore();
    source.transmission=.85; source.clearcoat=.6; source.attenuationDistance=1.7;
    source.iridescence=.35; source.iridescenceThicknessMinimum=140; source.iridescenceThicknessMaximum=480;
    frame=surfaces.apply(scene); const styled=mesh.material as THREE.MeshPhysicalMaterial;
    expect(styled.transmission).toBe(.85); expect(styled.clearcoat).toBe(.6); expect(styled.attenuationDistance).toBe(1.7); expect(styled.transparent).toBe(true); expect(styled.depthWrite).toBe(false);
    expect(styled.iridescence).toBe(.35); expect(styled.iridescenceThicknessMinimum).toBe(140); expect(styled.iridescenceThicknessMaximum).toBe(480);
    frame.restore(); surfaces.dispose(); expect(source.transmission).toBe(.85);
  });
  it('detects in-place material-array changes and releases partially built replacements on failure', () => {
    const first = new THREE.MeshStandardMaterial({metalness:.6}), second = new THREE.MeshPhysicalMaterial();
    const sources = [first], scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.BoxGeometry(), sources); scene.add(mesh);
    const surfaces = createToonSurfaces('toon-soft'), frame = surfaces.apply(scene), firstClone = (mesh.material as THREE.Material[])[0], released=vi.fn(); firstClone.addEventListener('dispose',released); frame.restore();
    sources[0]=second; surfaces.apply(scene).restore(); expect(released).toHaveBeenCalledTimes(1);
    surfaces.dispose();
    const adapter=createToonSurfaces('toon-soft'), fail = new THREE.MeshPhysicalMaterial(); vi.spyOn(fail,'clone').mockImplementation(()=>{throw Error('clone failure')});
    const clone=first.clone(), cleanup=vi.fn(); clone.addEventListener('dispose',cleanup); vi.spyOn(first,'clone').mockReturnValue(clone);
    mesh.material=[first,fail]; expect(()=>adapter.apply(scene)).toThrow('clone failure'); expect(cleanup).toHaveBeenCalledTimes(1); expect(mesh.material).toEqual([first,fail]); adapter.dispose();
  });
  it("updates outline shade counts while retaining the cached material, texture identity and authored map", () => {
    const map = new THREE.Texture(), source = new THREE.MeshStandardMaterial({ map, roughness: .8 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(), source), scene = new THREE.Scene(); scene.add(mesh);
    const surfaces = createToonSurfaces("toon-outline"), first = surfaces.apply(scene);
    const painted = mesh.material as THREE.MeshToonMaterial, gradient = painted.gradientMap!;
    first.restore();
    surfaces.setColorLevels(6);
    const next = surfaces.apply(scene);
    expect(mesh.material).toBe(painted); expect(painted.gradientMap).toBe(gradient);
    expect(gradient.image.width).toBe(6); expect(new Set(gradient.image.data).size).toBe(6);
    expect(painted.map).toBe(map);
    next.restore(); surfaces.setColorLevels(3);
    expect([...gradient.image.data]).toEqual([55, 145, 245]);
    expect(mesh.material).toBe(source); surfaces.dispose(); source.dispose(); map.dispose(); mesh.geometry.dispose();
  });
  it("uses three crisp shade bands in cartoon outlines while retaining the authored map", () => {
    const map = new THREE.Texture();
    const original = new THREE.MeshStandardMaterial({ color: 0xbd5e4d, roughness: .8, map });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(), original);
    const scene = new THREE.Scene(); scene.add(mesh);
    const surfaces = createToonSurfaces("toon-outline"), frame = surfaces.apply(scene);
    const painted = mesh.material as THREE.MeshToonMaterial;
    expect(painted.isMeshToonMaterial).toBe(true);
    expect(painted.gradientMap!.image.width).toBe(3);
    expect(painted.gradientMap!.magFilter).toBe(THREE.NearestFilter);
    expect(painted.map).toBe(map);
    frame.restore(); surfaces.dispose();
    expect(mesh.material).toBe(original);
  });
  it("keeps painted markings and a continuous matte volume in gouache, with source colors animated intact", () => {
    const map = new THREE.Texture();
    const original = new THREE.MeshStandardMaterial({ color: 0xbd5e4d, map, roughness: 0.8 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(), original);
    const scene = new THREE.Scene(); scene.add(mesh);
    const surfaces = createToonSurfaces("gouache");
    const frame = surfaces.apply(scene);
    const painted = mesh.material as THREE.MeshStandardMaterial;
    expect(painted.isMeshStandardMaterial).toBe(true);
    expect(painted.map).toBe(map);
    expect(painted.roughness).toBeGreaterThan(0.9);
    frame.restore();
    original.color.set(0x416c9b);
    const next = surfaces.apply(scene);
    expect(painted.color.getHex()).toBe(0x416c9b);
    next.restore(); surfaces.dispose();
    expect(mesh.material).toBe(original);
    expect(original.map).toBe(map);
  });
  it.each([true, false])("preserves a glossy nonmetal glaze at the finish boundary (hint: %s)", (hinted) => {
    const original = new THREE.MeshStandardMaterial({ color: 0x416c9b, roughness: hinted ? 0.32 : 0.4, metalness: 0 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), original);
    if (hinted) mesh.userData.toonSurface = { roughness: 0.4 };
    const scene = new THREE.Scene(); scene.add(mesh);
    const surfaces = createToonSurfaces("toon-soft"), frame = surfaces.apply(scene);
    const finish = mesh.material as THREE.MeshStandardMaterial;
    expect(finish.isMeshStandardMaterial).toBe(true);
    expect(finish.roughness).toBe(0.4);
    expect(finish.metalness).toBe(0);
    frame.restore(); surfaces.dispose();
    expect(mesh.material).toBe(original);
    expect(original.roughness).toBe(hinted ? 0.32 : 0.4);
  });
  it.each(["toon-soft", "gouache", "moebius", "toon-outline"] as const)("keeps clearcoat and authored metal finishes in %s instead of flattening them", style => {
    const original = new THREE.MeshPhysicalMaterial({ color: 0x739daf, roughness: 0.24, metalness: 0.46, clearcoat: 0.8, clearcoatRoughness: 0.13 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(), original);
    const scene = new THREE.Scene(); scene.add(mesh);
    const surfaces = createToonSurfaces(style), frame = surfaces.apply(scene);
    const finish = mesh.material as THREE.MeshPhysicalMaterial;
    expect(finish.isMeshPhysicalMaterial).toBe(true);
    expect(finish.clearcoat).toBe(0.8);
    expect(finish.clearcoatRoughness).toBe(0.13);
    expect(finish.roughness).toBe(0.24);
    expect(finish.metalness).toBe(0.46);
    expect(finish).not.toBe(original);
    frame.restore(); surfaces.dispose();
    expect(mesh.material).toBe(original);
  });
  it("uses continuous soft volume on the subject while leaving the backdrop smooth", () => {
    const scene = new THREE.Scene();
    const subject = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.8 }));
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial({ roughness: 1 }));
    backdrop.userData.toonSurface = { outline: false, shading: "smooth" };
    scene.add(subject, backdrop);
    const surfaces = createToonSurfaces("toon-soft"), frame = surfaces.apply(scene);
    expect(subject.material).toBeInstanceOf(THREE.MeshStandardMaterial);
    expect((backdrop.material as THREE.MeshStandardMaterial).isMeshStandardMaterial).toBe(true);
    expect(frame.outlined).toEqual([subject]);
    frame.restore(); surfaces.dispose();
  });
  it("keeps an explicit metal finish on a painted charm while preserving its source material", () => {
    const original = new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.35 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), original);
    mesh.userData.toonSurface = { metalness: 0.55, roughness: 0.35 };
    const scene = new THREE.Scene(); scene.add(mesh);
    const surfaces = createToonSurfaces("toon-soft"), frame = surfaces.apply(scene);
    expect((mesh.material as THREE.MeshStandardMaterial).metalness).toBe(0.55);
    expect((mesh.material as THREE.MeshStandardMaterial).roughness).toBe(0.35);
    frame.restore(); surfaces.dispose();
    expect(mesh.material).toBe(original);
  });
  it("uses simplified painted surfaces only while drawing, without damaging PBR textures", () => {
    const color = new THREE.Texture(), normal = new THREE.Texture(), ao = new THREE.Texture();
    const original = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, aoMap: ao });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), original);
    mesh.userData.toonSurface = { color: 0xb98655, simplifyMap: true, aoIntensity: 0.3 };
    const scene = new THREE.Scene(); scene.add(mesh);
    const surfaces = createToonSurfaces("toon-soft");
    const frame = surfaces.apply(scene);
    const toon = mesh.material as THREE.MeshStandardMaterial;
    expect(toon.isMeshStandardMaterial).toBe(true);
    expect(toon.color.getHex()).toBe(0xb98655);
    expect(toon.map).toBeNull();
    expect(toon.normalMap).toBe(normal);
    expect(toon.aoMap).toBe(ao);
    expect(toon.aoMapIntensity).toBe(0.3);
    frame.restore();
    expect(mesh.material).toBe(original);
    expect(original.map).toBe(color);
    expect(original.normalMap).toBe(normal);
    const disposeToon = vi.fn(), disposeOriginal = vi.fn(), disposeMap = vi.fn();
    toon.addEventListener("dispose", disposeToon);
    original.addEventListener("dispose", disposeOriginal);
    color.addEventListener("dispose", disposeMap);
    surfaces.dispose();
    expect(disposeToon).toHaveBeenCalledOnce();
    expect(disposeOriginal).not.toHaveBeenCalled();
    expect(disposeMap).not.toHaveBeenCalled();
  });

  it("leaves water, contact shadows and particles alone, and handles models added after initialization", () => {
    const scene = new THREE.Scene();
    const water = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.8 }));
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.ShadowMaterial());
    const materials = [water.material, shadow.material];
    scene.add(water, shadow);
    const surfaces = createToonSurfaces("toon-ink");
    surfaces.apply(scene).restore();
    const model = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: 0xaabbcc }));
    scene.add(model);
    const frame = surfaces.apply(scene);
    expect(frame.outlined).toEqual([model]);
    expect([water.material, shadow.material]).toEqual(materials);
    const toon = model.material;
    frame.restore();
    const disposed = vi.fn(); toon.addEventListener("dispose", disposed);
    scene.remove(model);
    surfaces.apply(scene).restore();
    expect(disposed).toHaveBeenCalledOnce();
    surfaces.dispose();
  });

  it("keeps a surface's depth offset, so ink lines drawn on it stay visible", () => {
    const paper = new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
    const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(), paper));
    const surfaces = createToonSurfaces("toon-ink");
    const frame = surfaces.apply(scene);
    const toon = frame.outlined[0].material as THREE.MeshToonMaterial;
    expect([toon.polygonOffset, toon.polygonOffsetFactor, toon.polygonOffsetUnits]).toEqual([true, 1, 2]);
    frame.restore();
    surfaces.dispose();
  });

  it("keeps backdrops cel-shaded but unselected for ink, and follows animated glow", () => {
    const scene = new THREE.Scene();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial({ color: 0xe6d6bd }));
    ground.userData.toonSurface = { outline: false };
    const glowMaterial = new THREE.MeshStandardMaterial({ color: 0xf2a3b3, emissive: 0xffa060, emissiveIntensity: 0.35 });
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(), glowMaterial);
    scene.add(ground, lantern);
    const surfaces = createToonSurfaces("toon-ink");
    let frame = surfaces.apply(scene);
    expect((ground.material as THREE.Material).type).toBe("MeshToonMaterial");
    expect(frame.outlined).toEqual([lantern]);
    frame.restore();
    glowMaterial.emissiveIntensity = 0.9;
    glowMaterial.opacity = 0.5;
    frame = surfaces.apply(scene);
    const toon = lantern.material as unknown as THREE.MeshToonMaterial;
    expect(toon.emissiveIntensity).toBe(0.9);
    expect(toon.opacity).toBe(0.5);
    expect(toon.emissive.getHex()).toBe(0xffa060);
    frame.restore();
    expect(lantern.material).toBe(glowMaterial);
    surfaces.dispose();
  });

  it("gives bamboo a subtle waxy sheen distinct from dry wood while respecting explicit roughness hints", () => {
    const scene = new THREE.Scene();
    const wood = new THREE.MeshStandardMaterial({ color: 0xb9936c, roughness: .91, envMapIntensity: 1 });
    wood.userData.craftSurface = { kind: 'wood', scale: 1, strength: .4, axis: 'x' };
    const bamboo = new THREE.MeshStandardMaterial({ color: 0x9cc66e, roughness: .9, envMapIntensity: 1 });
    bamboo.userData.craftSurface = { kind: 'bamboo', scale: 1, strength: .38, axis: 'y' };
    const hintedBamboo = new THREE.MeshStandardMaterial({ color: 0x9cc66e, roughness: .9, envMapIntensity: 1 });
    hintedBamboo.userData.craftSurface = { kind: 'bamboo', scale: 1, strength: .38, axis: 'y' };
    const woodMesh = new THREE.Mesh(new THREE.BoxGeometry(), wood);
    const bambooMesh = new THREE.Mesh(new THREE.BoxGeometry(), bamboo);
    const hintedMesh = new THREE.Mesh(new THREE.BoxGeometry(), hintedBamboo);
    hintedMesh.userData.toonSurface = { roughness: .82 };
    scene.add(woodMesh, bambooMesh, hintedMesh);
    const surfaces = createToonSurfaces("toon-soft"), frame = surfaces.apply(scene);
    const styledWood = woodMesh.material as THREE.MeshStandardMaterial;
    const styledBamboo = bambooMesh.material as THREE.MeshStandardMaterial;
    const styledHinted = hintedMesh.material as THREE.MeshStandardMaterial;
    expect(styledWood.roughness).toBe(.78);
    expect(styledWood.envMapIntensity).toBe(.45);
    expect(styledBamboo.roughness).toBeLessThan(styledWood.roughness);
    expect(styledBamboo.roughness).toBeCloseTo(.50, 5);
    expect(styledBamboo.envMapIntensity).toBeGreaterThan(styledWood.envMapIntensity);
    expect(styledBamboo.envMapIntensity).toBeCloseTo(.52, 5);
    expect(styledWood.envMap).toBeNull();
    expect(styledBamboo.envMap).toBeNull();
    expect(styledHinted.roughness).toBe(.82);
    frame.restore(); surfaces.dispose();
    [wood, bamboo, hintedBamboo].forEach(m => m.dispose());
  });

  it("gives straw a soft dry-cane sheen between waxy bamboo and dry wood while respecting explicit roughness hints", () => {
    const scene = new THREE.Scene();
    const straw = new THREE.MeshStandardMaterial({ color: 0xdabb78, roughness: .88, envMapIntensity: 1 });
    straw.userData.craftSurface = { kind: 'straw', scale: 1, strength: .3, axis: 'y', pattern: 'stalk' };
    const hintedStraw = new THREE.MeshStandardMaterial({ color: 0xdabb78, roughness: .88, envMapIntensity: 1 });
    hintedStraw.userData.craftSurface = { kind: 'straw', scale: 1, strength: .3, axis: 'y', pattern: 'woven' };
    const strawMesh = new THREE.Mesh(new THREE.BoxGeometry(), straw);
    const hintedMesh = new THREE.Mesh(new THREE.BoxGeometry(), hintedStraw);
    hintedMesh.userData.toonSurface = { roughness: .86 };
    scene.add(strawMesh, hintedMesh);
    const surfaces = createToonSurfaces("toon-soft"), frame = surfaces.apply(scene);
    const styledStraw = strawMesh.material as THREE.MeshStandardMaterial;
    const styledHinted = hintedMesh.material as THREE.MeshStandardMaterial;
    expect(styledStraw.roughness).toBeCloseTo(.72, 5);
    expect(styledStraw.roughness).toBeGreaterThan(.50);
    expect(styledStraw.roughness).toBeLessThan(.78);
    expect(styledStraw.envMapIntensity).toBeCloseTo(.45, 5);
    expect(styledHinted.roughness).toBe(.86);
    frame.restore(); surfaces.dispose();
    [straw, hintedStraw].forEach(m => m.dispose());
  });

  it("preserves botanical surface hooks and syncs roughness across toon clones", () => {
    const scene = new THREE.Scene();
    const petal = createBotanicalMaterial({ color: 0xffe4e4, roughness: .86 }, { kind: 'petal', strength: .45 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), petal);
    scene.add(mesh);
    const surfaces = createToonSurfaces("toon-soft");
    let frame = surfaces.apply(scene);
    const styled = mesh.material as THREE.MeshStandardMaterial;
    expect(styled).not.toBe(petal);
    expect(styled.userData.botanicalSurface).toMatchObject({ kind: 'petal', strength: .45 });
    expect(styled.customProgramCacheKey()).toContain('wbr-botanical-v1:petal');
    expect(styled.roughness).toBeCloseTo(.86, 5);
    frame.restore();
    petal.roughness = .74;
    frame = surfaces.apply(scene);
    expect(mesh.material).toBe(styled);
    expect(styled.roughness).toBeCloseTo(.74, 5);
    frame.restore();
    surfaces.dispose();
    petal.dispose();
    mesh.geometry.dispose();
  });

  it("preserves lacquer, ceramic, metal, and terracotta gentle envMapIntensity caps without studio envMap and invalidates cache when craftSurface kind changes", () => {
    const scene = new THREE.Scene();
    const lacquer = createCraftMaterial({ color: 0x801a16, envMapIntensity: 1 }, { kind: 'lacquer' });
    const ceramic = createCraftMaterial({ color: 0xc2d4c2, roughness: 0.44, envMapIntensity: 1 }, { kind: 'ceramic' });
    const metal = createCraftMaterial({ color: 0xd4ad5a, roughness: 0.36, envMapIntensity: 1 }, { kind: 'metal' });
    const terracotta = createCraftMaterial({ color: 0xbc6c48, envMapIntensity: 1 }, { kind: 'terracotta' });

    const lacquerMesh = new THREE.Mesh(new THREE.BoxGeometry(), lacquer);
    const ceramicMesh = new THREE.Mesh(new THREE.BoxGeometry(), ceramic);
    const metalMesh = new THREE.Mesh(new THREE.BoxGeometry(), metal);
    const terracottaMesh = new THREE.Mesh(new THREE.BoxGeometry(), terracotta);
    scene.add(lacquerMesh, ceramicMesh, metalMesh, terracottaMesh);

    const surfaces = createToonSurfaces("toon-soft");
    let frame = surfaces.apply(scene);

    const styledLacquer = lacquerMesh.material as THREE.MeshPhysicalMaterial;
    const styledCeramic = ceramicMesh.material as THREE.MeshPhysicalMaterial;
    const styledMetal = metalMesh.material as THREE.MeshStandardMaterial;
    const styledTerra = terracottaMesh.material as THREE.MeshStandardMaterial;

    expect(styledLacquer).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(styledLacquer.clearcoat).toBeCloseTo(0.36, 5);
    expect(styledLacquer.clearcoatRoughness).toBeCloseTo(0.24, 5);
    expect(styledLacquer.roughness).toBeCloseTo(0.42, 5);
    expect(styledLacquer.envMapIntensity).toBeCloseTo(0.52, 5);
    expect(styledLacquer.envMap).toBeNull();

    expect(styledCeramic).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(styledCeramic.clearcoat).toBeCloseTo(0.30, 5);
    expect(styledCeramic.clearcoatRoughness).toBeCloseTo(0.22, 5);
    expect(styledCeramic.roughness).toBeCloseTo(0.44, 5);
    expect(styledCeramic.envMapIntensity).toBeCloseTo(0.52, 5);
    expect(styledCeramic.envMap).toBeNull();

    expect(styledMetal.roughness).toBeCloseTo(0.36, 5);
    expect(styledMetal.envMapIntensity).toBeCloseTo(0.52, 5);
    expect(styledMetal.envMap).toBeNull();

    expect(styledTerra.roughness).toBeCloseTo(0.78, 5);
    expect(styledTerra.envMapIntensity).toBeCloseTo(0.46, 5);
    expect(styledTerra.envMap).toBeNull();

    frame.restore();
    expect([lacquer.envMap, ceramic.envMap, metal.envMap, terracotta.envMap]).toEqual([null, null, null, null]);

    // Switching craftSurface.kind on a material invalidates the cached clone cleanly.
    const disposedPrev = vi.fn();
    styledTerra.addEventListener('dispose', disposedPrev);
    terracotta.userData.craftSurface = { kind: 'ceramic', scale: 1, strength: 0.65, axis: 'x' };
    frame = surfaces.apply(scene);
    expect(disposedPrev).toHaveBeenCalledTimes(1);
    expect(terracottaMesh.material).not.toBe(styledTerra);
    expect((terracottaMesh.material as THREE.MeshStandardMaterial).envMapIntensity).toBeCloseTo(0.52, 5);
    expect((terracottaMesh.material as THREE.MeshStandardMaterial).envMap).toBeNull();

    frame.restore();
    surfaces.dispose();
    [lacquer, ceramic, metal, terracotta].forEach(m => m.dispose());
    [lacquerMesh, ceramicMesh, metalMesh, terracottaMesh].forEach(m => m.geometry.dispose());
  });

  it("applies 2.5-band creamy cel shading with live uCelNight, restricts gentle studio env to transmissive glass, and 100% exempts paper", () => {
    const scene = new THREE.Scene();
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x2c9898, roughness: 0.14, transmission: 0.76, clearcoat: 0.8 });
    glass.userData.ritualOptics = { kind: 'glass' };
    const opaquePhysical = new THREE.MeshPhysicalMaterial({ color: 0xd9a0a8, roughness: 0.35, clearcoat: 0.4 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc99c45, metalness: 0.3, roughness: 0.55 });
    const gloss = new THREE.MeshStandardMaterial({ color: 0x993322, metalness: 0, roughness: 0.42 });
    const paper = createRitualMaterial({ color: 0xf7f1e3, roughness: 0.35 }, { kind: 'paper', paper: { layout: 'sheet' } });
    const plainPaper = createRitualMaterial({ color: 0xf7f1e3, roughness: 0.85 }, { kind: 'paper' });
    const wood = createCraftMaterial({ color: 0xb9936c }, { kind: 'wood' });
    const straw = createCraftMaterial({ color: 0xdabb78 }, { kind: 'straw' });
    const customEnv = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    const authoredEnv = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, envMap: customEnv, envMapIntensity: 0.7 });

    const envGroup = new THREE.Group();
    envGroup.name = 'cozy-environment';
    const envMetal = createCraftMaterial({ color: 0xd4ad5a, roughness: 0.25 }, { kind: 'metal' });
    const envMesh = new THREE.Mesh(new THREE.BoxGeometry(), envMetal);
    envGroup.add(envMesh);

    const glassMesh = new THREE.Mesh(new THREE.SphereGeometry(), glass);
    const opaquePhysicalMesh = new THREE.Mesh(new THREE.SphereGeometry(), opaquePhysical);
    const brassMesh = new THREE.Mesh(new THREE.BoxGeometry(), brass);
    const glossMesh = new THREE.Mesh(new THREE.BoxGeometry(), gloss);
    const paperMesh = new THREE.Mesh(new THREE.PlaneGeometry(), paper);
    const plainPaperMesh = new THREE.Mesh(new THREE.PlaneGeometry(), plainPaper);
    const woodMesh = new THREE.Mesh(new THREE.BoxGeometry(), wood);
    const strawMesh = new THREE.Mesh(new THREE.BoxGeometry(), straw);
    const authoredMesh = new THREE.Mesh(new THREE.SphereGeometry(), authoredEnv);
    scene.add(glassMesh, opaquePhysicalMesh, brassMesh, glossMesh, paperMesh, plainPaperMesh, woodMesh, strawMesh, authoredMesh, envGroup);

    const dayEnv = getDramaticStudioEnv(false);
    const nightEnv = getDramaticStudioEnv(true);
    const envDisposeSpy = vi.fn();
    dayEnv.addEventListener('dispose', envDisposeSpy);
    nightEnv.addEventListener('dispose', envDisposeSpy);

    const surfaces = createToonSurfaces("toon-soft");
    let frame = surfaces.apply(scene);

    const styledGlass = glassMesh.material as THREE.MeshPhysicalMaterial;
    const styledOpaquePhys = opaquePhysicalMesh.material as THREE.MeshPhysicalMaterial;
    const styledBrass = brassMesh.material as THREE.MeshStandardMaterial;
    const styledGloss = glossMesh.material as THREE.MeshStandardMaterial;
    const styledPaper = paperMesh.material as THREE.MeshStandardMaterial;
    const styledPlainPaper = plainPaperMesh.material as THREE.MeshStandardMaterial;
    const styledWood = woodMesh.material as THREE.MeshStandardMaterial;
    const styledStraw = strawMesh.material as THREE.MeshStandardMaterial;
    const styledAuthored = authoredMesh.material as THREE.MeshPhysicalMaterial;
    const styledEnvMetal = envMesh.material as THREE.MeshStandardMaterial;

    // Only transmissive glass receives the softened shared studio env with capped <= 0.48 intensity.
    expect(styledGlass.envMap).toBe(dayEnv);
    expect(styledGlass.envMapIntensity).toBeLessThanOrEqual(0.48);
    expect(styledGlass.envMapIntensity).toBeCloseTo(0.46, 5);
    expect(styledGlass.customProgramCacheKey()).toContain('icon-glass-rim');
    expect(styledGlass.customProgramCacheKey()).toContain('studio-ibl-decouple-v1');
    expect(styledGlass.customProgramCacheKey()).not.toContain('wbr-creamy-cel');

    // Ordinary opaque props (including brass, gloss, wood, straw, opaque physical) never receive studio envMap.
    expect(styledOpaquePhys.envMap).toBeNull();
    expect(styledOpaquePhys.envMapIntensity).toBeLessThanOrEqual(0.55);
    expect(styledBrass.envMap).toBeNull();
    expect(styledBrass.envMapIntensity).toBeLessThanOrEqual(0.55);
    expect(styledGloss.envMap).toBeNull();
    expect(styledGloss.envMapIntensity).toBeLessThanOrEqual(0.55);
    expect(styledWood.envMap).toBeNull();
    expect(styledWood.envMapIntensity).toBeCloseTo(0.45, 5);
    expect(styledStraw.envMap).toBeNull();
    expect(styledStraw.envMapIntensity).toBeCloseTo(0.45, 5);
    expect(styledEnvMetal.envMap).toBeNull();
    expect(styledEnvMetal.customProgramCacheKey()).not.toContain('studio-ibl-decouple');
    expect(styledAuthored.envMap).toBe(customEnv);
    expect(styledAuthored.envMapIntensity).toBeCloseTo(0.7, 5);
    expect(styledAuthored.customProgramCacheKey()).not.toContain('studio-ibl-decouple');

    // Compile transmissive glass: clean jelly rim + stepped milky catchlight (no dark 0.32 rim) + calm IBL decouple.
    const glassShader = {
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
      uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.physical.uniforms),
    };
    styledGlass.onBeforeCompile(glassShader, {} as THREE.WebGLRenderer);
    expect(glassShader.fragmentShader).toContain('/* WBR_JELLY_GLASS_V1 */');
    expect(glassShader.fragmentShader).not.toContain('vec3(0.32)');
    expect(glassShader.fragmentShader).toContain('iblIrradiance *= 0.16;\n#include <lights_fragment_end>');
    expect(glassShader.fragmentShader.split('\n').filter(line => /\S.*#/.test(line))).toEqual([]);
    expect(glassShader.uniforms.uCelNight?.value).toBe(0);

    // Compile opaque hero & environment surfaces: 2.5-band creamy cel with fwidth, pastel shadow lift, milky catchlight, and uCelNight.
    const compileStandard = (mat: THREE.Material) => {
      const s = {
        vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader,
        uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms),
      };
      mat.onBeforeCompile(s, {} as THREE.WebGLRenderer);
      return s;
    };
    const woodShader = compileStandard(styledWood);
    const envShader = compileStandard(styledEnvMetal);
    expect(styledWood.customProgramCacheKey()).toContain('wbr-creamy-cel-v1:hero');
    expect(styledEnvMetal.customProgramCacheKey()).toContain('wbr-creamy-cel-v1:env');
    expect(woodShader.fragmentShader).toContain('/* WBR_CREAMY_CEL_V1 */');
    expect(woodShader.fragmentShader).toContain('fwidth(celHalf)');
    expect(woodShader.fragmentShader).toContain('vec3(1.03, 0.94, 1.04)');
    expect(woodShader.fragmentShader).toContain('vec3(1.02, 0.98, 0.91)');
    expect(woodShader.fragmentShader).toContain('pow(1.0 - celNdotV, 4.0) * 0.07');
    expect(woodShader.fragmentShader.split('\n').filter(line => /\S.*#/.test(line))).toEqual([]);
    expect(woodShader.uniforms.uCelNight?.value).toBe(0);
    expect(envShader.fragmentShader).toContain('/* WBR_CREAMY_CEL_V1 */');
    expect(envShader.fragmentShader).toContain('mix(0.78, 0.62, uCelNight)');
    expect(envShader.fragmentShader.split('\n').filter(line => /\S.*#/.test(line))).toEqual([]);

    // Paper (both sheet layout and plain paper) is 100% exempt from cel bands and studio envMap.
    for (const styledP of [styledPaper, styledPlainPaper]) {
      expect(styledP.envMap).toBeNull();
      expect(styledP.envMapIntensity).toBeLessThanOrEqual(0.55);
      expect(styledP.customProgramCacheKey()).not.toContain('studio-ibl-decouple');
      expect(styledP.customProgramCacheKey()).not.toContain('wbr-creamy-cel');
      const paperShader = compileStandard(styledP);
      expect(paperShader.fragmentShader).not.toContain('WBR_CREAMY_CEL_V1');
      expect(paperShader.fragmentShader).not.toContain('uCelNight');
      expect(paperShader.fragmentShader.split('\n').filter(line => /\S.*#/.test(line))).toEqual([]);
    }

    frame.restore();

    // Toggling scene.userData.environmentNight updates uCelNight and glass studio envMap live without rebuilding clones.
    scene.userData.environmentNight = true;
    frame = surfaces.apply(scene);
    expect(glassMesh.material).toBe(styledGlass);
    expect(woodMesh.material).toBe(styledWood);
    expect(styledGlass.envMap).toBe(nightEnv);
    expect(styledBrass.envMap).toBeNull();
    expect(styledPaper.envMap).toBeNull();
    expect(woodShader.uniforms.uCelNight?.value).toBe(1);
    expect(glassShader.uniforms.uCelNight?.value).toBe(1);

    // Restore leaves all source.envMap untouched (null / customEnv) and dispose preserves singletons.
    frame.restore();
    expect([glass.envMap, opaquePhysical.envMap, brass.envMap, gloss.envMap, paper.envMap, plainPaper.envMap, wood.envMap, straw.envMap, envMetal.envMap]).toEqual([
      null, null, null, null, null, null, null, null, null,
    ]);
    expect(authoredEnv.envMap).toBe(customEnv);

    surfaces.dispose();
    expect(envDisposeSpy).not.toHaveBeenCalled();

    [glass, opaquePhysical, brass, gloss, paper, plainPaper, wood, straw, authoredEnv, envMetal].forEach(m => m.dispose());
    customEnv.dispose();
    [glassMesh, opaquePhysicalMesh, brassMesh, glossMesh, paperMesh, plainPaperMesh, woodMesh, strawMesh, authoredMesh, envMesh].forEach(m => m.geometry.dispose());
  });
});

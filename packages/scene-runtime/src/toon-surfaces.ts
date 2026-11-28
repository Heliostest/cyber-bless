import * as THREE from "three";
import type { RenderStyleId } from "@wbr/content";
import { copyRitualOptics } from './ritual-optics';
import { copyCraftSurface, hasCraftFinish } from './craft-surfaces';
import { copyBotanicalSurface } from './botanical-surfaces';
import { softenTreeFoliage } from './tree-foliage';
import { calibrateIconPigment, isSceneEnvironment } from './icon-style';
import { copyKomorebiTreeWind } from './komorebi-tree-wind';
import { getDramaticStudioEnv } from './dramatic-studio-env';

/**
 * Optional art direction on mesh.userData.toonSurface. Source textures stay untouched.
 * `outline: false` keeps a surface cel-shaded but out of the ink selection, so large
 * backdrops (ground, walls) do not merge every silhouette into one outlined shape.
 */
type ToonSurface = { color?: THREE.ColorRepresentation; simplifyMap?: boolean; aoIntensity?: number; outline?: boolean; metalness?: number; roughness?: number; shading?: "smooth" };
type Lit = THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | THREE.MeshLambertMaterial;
type Painted = THREE.MeshToonMaterial | THREE.MeshStandardMaterial;
type Adapted = [source: Lit, toon: Painted, fixedColor: THREE.Color | undefined, usesStudioEnv: boolean];
type Entry = { original: THREE.Material | THREE.Material[]; members: THREE.Material[]; signature: string; styled: THREE.Material | THREE.Material[]; owned: Painted[]; adapted: Adapted[] };

function isTransmissiveGlass(source: THREE.Material): source is THREE.MeshPhysicalMaterial {
  return source instanceof THREE.MeshPhysicalMaterial &&
    (source.transmission > 0 || source.userData.ritualOptics?.kind === 'glass');
}

function buildCreamyCelChunk(inSoftBackdrop: boolean) {
  const fwScale = inSoftBackdrop ? '2.15' : '1.75';
  const fwMin = inSoftBackdrop ? '0.046' : '0.034';
  const dayFloor = inSoftBackdrop ? '0.78' : '0.72';
  const nightFloor = inSoftBackdrop ? '0.62' : '0.58';
  const dayMid = inSoftBackdrop ? '0.92' : '0.89';
  const nightMid = inSoftBackdrop ? '0.82' : '0.80';
  const dayLit = inSoftBackdrop ? '1.01' : '1.02';
  const nightLit = inSoftBackdrop ? '0.98' : '1.00';
  const flameBoostScale = inSoftBackdrop ? '0.06' : '0.12';
  const dayTintMix = inSoftBackdrop ? '0.11' : '0.16';
  const nightTintMix = inSoftBackdrop ? '0.15' : '0.20';
  const specWeight = inSoftBackdrop ? '0.35' : '1.0';
  const rimWeight = inSoftBackdrop ? '0.035' : '0.07';
  return `{
  vec3 celLumaW = vec3(0.2126, 0.7152, 0.0722);
  vec3 celDiff = max(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(0.0));
  vec3 celSpec = max(outgoingLight - totalEmissiveRadiance - celDiff, vec3(0.0));
  float celPigmentLuma = max(dot(diffuseColor.rgb, celLumaW), 0.03);
  float celDielectric = max(1.0 - metalnessFactor, 0.08);
  vec3 celEffDiff = metalnessFactor > 0.95 ? max(celSpec * 0.85, diffuseColor.rgb * 0.15) : celDiff / celDielectric;
  float celRawLight = dot(celEffDiff, celLumaW) / celPigmentLuma;
  // Soft Half-Lambert remapping + cushioned 2.5-band creamy cel step (plump rounded band joins without crawling facets).
  float celHalf = clamp(celRawLight * mix(0.58, 1.15, uCelNight) + mix(0.14, 0.12, uCelNight), 0.0, 1.0);
  float celFw = clamp(fwidth(celHalf) * ${fwScale}, ${fwMin}, 0.14);
  float celMid = smoothstep(0.43 - celFw * 1.45, 0.43 + celFw * 1.45, celHalf);
  float celLit = smoothstep(0.62 - celFw * 1.25, 0.62 + celFw * 1.25, celHalf);
  float celShadowMask = 1.0 - celMid;
  float celFloor = mix(${dayFloor}, ${nightFloor}, uCelNight);
  float celMidVal = mix(${dayMid}, ${nightMid}, uCelNight);
  float celLitVal = mix(${dayLit}, ${nightLit}, uCelNight);
  float celFlameBoost = uCelNight * smoothstep(0.92, 1.85, celRawLight) * ${flameBoostScale};
  float celBand = mix(celFloor, celMidVal, celMid);
  celBand = mix(celBand, celLitVal + celFlameBoost, celLit);
  // Preserve warm local lamp/candle chromaticity in night scenes while keeping daylight pigments clean.
  float celChromaTrust = smoothstep(0.04, 0.24, celRawLight);
  vec3 celLightChroma = celEffDiff / max(celRawLight, 0.04);
  vec3 celBaseBody = mix(diffuseColor.rgb, celLightChroma, celChromaTrust * mix(0.42, 0.78, uCelNight));
  // Luminance-normalized pastel shadow hue shift: milky taro/almond-rose by day, lilac-lavender by night.
  vec3 celDayShadowTint = vec3(1.03, 0.94, 1.04) / 0.9664;
  vec3 celNightShadowTint = vec3(0.96, 0.93, 1.18) / 0.9544;
  vec3 celShadowTarget = mix(celDayShadowTint, celNightShadowTint, uCelNight) * celPigmentLuma;
  float celTintStrength = mix(${dayTintMix}, ${nightTintMix}, uCelNight);
  vec3 celShaded = mix(celBaseBody, celShadowTarget, celShadowMask * celTintStrength) * celBand;
  // Replace oily continuous GGX specular with rounded milky icing catchlights + fine pastel Fresnel rim.
  float celSpecLuma = dot(celSpec, celLumaW);
  float celSpecFw = clamp(fwidth(celSpecLuma) * 1.45, 0.024, 0.10);
  float celSpecSoft = smoothstep(0.11 - celSpecFw, 0.11 + celSpecFw, celSpecLuma);
  float celSpecCore = smoothstep(0.32 - celSpecFw, 0.32 + celSpecFw, celSpecLuma);
  float celGlossGate = 1.0 - smoothstep(0.62, 0.88, roughnessFactor);
  float celSpecAmt = (celSpecSoft * 0.13 + celSpecCore * 0.20) * mix(0.25, 1.0, max(celGlossGate, metalnessFactor)) * ${specWeight};
  vec3 celSpecTint = mix(vec3(1.02, 0.98, 0.91), mix(diffuseColor.rgb, vec3(1.02, 0.98, 0.91), 0.62), metalnessFactor * 0.75);
  vec3 celSteppedSpec = celSpecTint * celSpecAmt * mix(1.0, 0.45, celShadowMask);
  float celNdotV = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
  float celRim = pow(1.0 - celNdotV, 4.0) * ${rimWeight};
  vec3 celRimColor = mix(vec3(1.04, 0.97, 0.95), vec3(0.94, 0.90, 1.06), uCelNight);
  vec3 celRimGlow = mix(diffuseColor.rgb, celRimColor, 0.65) * celRim * mix(0.55, 1.0, celMid);
  outgoingLight = celShaded + celSteppedSpec + celRimGlow + totalEmissiveRadiance;
}`;
}

export function createToonSurfaces(style: Exclude<RenderStyleId, "original">, sceneId = '') {
  // Standard Three.js gradient-map configuration, not a custom shader.
  const crisp = style === "toon-ink" || style === "toon-outline";
  const values = style === "toon-outline" ? [55, 145, 245] : style === "toon-ink" ? [85, 165, 235] : Array.from({ length: 128 }, (_, i) => {
    const x = i / 127, bands = [60, 110, 160, 204, 238];
    let value = bands[0];
    for (let j = 1; j < bands.length; j++) {
      // Broad plateaus with short smooth joins: cel form without crawling hard edges.
      const t = THREE.MathUtils.smoothstep(x, j / bands.length - 0.035, j / bands.length + 0.035);
      value += (bands[j] - bands[j - 1]) * t;
    }
    return Math.round(value);
  });
  const gradient = new THREE.DataTexture(new Uint8Array(values), values.length, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = crisp ? THREE.NearestFilter : THREE.LinearFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  const cache = new Map<THREE.Mesh, Entry>();
  const celNightUniform: THREE.IUniform<number> = { value: 0 };
  let colorLevels = 3;
  const mapFields = ['map','normalMap','bumpMap','aoMap','roughnessMap','metalnessMap','alphaMap','emissiveMap','lightMap','displacementMap','envMap'] as const;

  function isKeepFinish(source: THREE.Material, hint: ToonSurface) {
    const pbr = source instanceof THREE.MeshStandardMaterial ? source : undefined;
    const transmitted = source instanceof THREE.MeshPhysicalMaterial && source.transmission > 0;
    return transmitted || (style !== "toon-ink" && (hasCraftFinish(source) || source instanceof THREE.MeshPhysicalMaterial ||
      (hint.metalness ?? pbr?.metalness ?? 0) >= 0.3 || (hint.roughness ?? pbr?.roughness ?? 1) <= 0.4));
  }

  function shouldDecoupleStudioSpecular(
    source: THREE.Material,
    hint: ToonSurface,
    inEnvironment: boolean,
    keepFinish: boolean,
  ) {
    if (inEnvironment) return false;
    if (source.userData.komorebiSurface) return false;
    if (source.userData.ritualOptics?.kind === 'paper') return false;
    // In creamy cel toon-soft, drop studio HDR window reflections from opaque wood/bamboo/ceramic/lacquer/metal
    // and reserve lightweight pastel reflection strictly for transmissive glass/jelly beads.
    if (style === 'toon-soft') return isTransmissiveGlass(source);
    if (!keepFinish) return false;
    if (!(source instanceof THREE.MeshStandardMaterial || source instanceof THREE.MeshPhongMaterial || source instanceof THREE.MeshLambertMaterial)) return false;
    const pbr = source instanceof THREE.MeshStandardMaterial ? source : undefined;
    const craftKind = source.userData.craftSurface?.kind;
    if (hasCraftFinish(source) || craftKind === 'lacquer' || craftKind === 'ceramic' || craftKind === 'metal') return true;
    if (craftKind === 'bamboo' || craftKind === 'terracotta') return true;
    if (source instanceof THREE.MeshPhysicalMaterial) return true;
    const metalness = hint.metalness ?? pbr?.metalness ?? 0;
    const roughness = hint.roughness ?? pbr?.roughness ?? 1;
    return metalness >= 0.25 || roughness <= 0.45;
  }

  function resolveEnvMapIntensity(
    source: THREE.MeshStandardMaterial,
    craftKind: string | undefined,
    isCraftFinish: boolean,
    usesStudioEnv: boolean,
    hint: ToonSurface,
  ) {
    if (style === 'toon-soft') {
      if (source.envMap !== null) return source.envMapIntensity;
      if (usesStudioEnv || isTransmissiveGlass(source)) return Math.min(source.envMapIntensity, 0.46);
      if (isCraftFinish || craftKind === 'bamboo') return Math.min(source.envMapIntensity, 0.52);
      if (craftKind === 'terracotta') return Math.min(source.envMapIntensity, 0.46);
      return Math.min(source.envMapIntensity, 0.45);
    }
    if (isCraftFinish) {
      if (usesStudioEnv && source.envMapIntensity === 1) return 1.18;
      return Math.min(source.envMapIntensity, usesStudioEnv ? 1.28 : 1.18);
    }
    if (source instanceof THREE.MeshPhysicalMaterial) {
      if (usesStudioEnv && source.envMapIntensity === 1) return 1.15;
      return Math.min(source.envMapIntensity, usesStudioEnv ? 1.30 : 1.22);
    }
    if (craftKind === 'bamboo') return Math.min(source.envMapIntensity, 0.86);
    if (craftKind === 'terracotta') return Math.min(source.envMapIntensity, 0.62);
    if (usesStudioEnv) {
      const metalness = hint.metalness ?? source.metalness;
      if (metalness >= 0.25) {
        if (source.envMapIntensity === 1) return 1.12;
        return Math.min(source.envMapIntensity, 1.24);
      }
      return Math.min(source.envMapIntensity, 0.96);
    }
    return Math.min(source.envMapIntensity, 0.55);
  }

  function signature(members: THREE.Material[], hint: ToonSurface, inEnvironment: boolean) {
    return `${inEnvironment ? 1 : 0}|${JSON.stringify(hint)}` + members.map(material => {
      const pbr = material as THREE.MeshPhysicalMaterial;
      const botanical = material.userData.botanicalSurface;
      const botanicalSig = botanical ? `${botanical.kind}:${botanical.venation ?? botanical.peel ?? ''}` : '';
      const craft = material.userData.craftSurface;
      const craftSig = craft ? `${craft.kind}:${craft.axis ?? ''}:${craft.pattern ?? ''}` : '';
      const opticsKind = material.userData.ritualOptics?.kind ?? '';
      const keepFinish = isKeepFinish(material, hint);
      const studioEnv = shouldDecoupleStudioSpecular(material, hint, inEnvironment, keepFinish) && pbr.envMap === null;
      return [material.version, material.transparent, material.side, material.alphaTest > 0, material.alphaHash,
        pbr.vertexColors, pbr.metalness >= .3, pbr.roughness <= .4, ...mapFields.map(key => !!pbr[key]), pbr.transmission > 0, pbr.clearcoat > 0, pbr.sheen > 0, pbr.iridescence > 0, pbr.anisotropy > 0, botanicalSig, craftSig, opticsKind, studioEnv].join(':');
    }).join('|');
  }

  function adapt(source: THREE.Material, hint: ToonSurface, owned: Painted[], adapted: Adapted[], inEnvironment: boolean, night: boolean) {
    // This source owns its pigment/light response and deformation. Replacing it
    // with a toon shader would copy incompatible Phong hooks and erase vertex color.
    if (source.userData.komorebiSurface) return source;
    const glass = isTransmissiveGlass(source);
    const isPaper = source.userData.ritualOptics?.kind === 'paper';
    if (!(source instanceof THREE.MeshStandardMaterial || source instanceof THREE.MeshPhongMaterial || source instanceof THREE.MeshLambertMaterial) || source.transparent && !(style === 'toon-soft' && glass)) return source;
    const pbr = source instanceof THREE.MeshStandardMaterial ? source : undefined;
    const keepFinish = isKeepFinish(source, hint);
    const usesStudioEnv = shouldDecoupleStudioSpecular(source, hint, inEnvironment, keepFinish) && source.envMap === null;
    const painted = {
      color: hint.color ?? source.color,
      map: hint.simplifyMap ? null : source.map,
      aoMap: source.aoMap,
      aoMapIntensity: hint.aoIntensity ?? (style === 'toon-soft' ? source.aoMapIntensity : Math.min(source.aoMapIntensity, 0.45)),
      // Preserve fine relief in continuous soft shading; stepped ink remains quieter.
      normalMap: style === 'toon-soft' || keepFinish && !hint.simplifyMap ? source.normalMap : null,
      bumpMap: style === 'toon-soft' || keepFinish && !hint.simplifyMap ? source.bumpMap : null,
      emissive: source.emissive,
      emissiveMap: source.emissiveMap,
      emissiveIntensity: source.emissiveIntensity,
      alphaMap: source.alphaMap,
      alphaTest: source.alphaTest,
      opacity: source.opacity,
      side: source.side,
      vertexColors: source.vertexColors,
      depthWrite: source.depthWrite,
      depthTest: source.depthTest,
      // A surface pushed back in depth lets ink lines lie exactly on it.
      polygonOffset: source.polygonOffset,
      polygonOffsetFactor: source.polygonOffsetFactor,
      polygonOffsetUnits: source.polygonOffsetUnits,
      visible: source.visible,
      wireframe: source.wireframe,
      fog: source.fog,
      displacementMap: source.displacementMap,
      displacementScale: source.displacementScale,
      displacementBias: source.displacementBias,
    };
    let toon: Painted;
    if (keepFinish || style === 'toon-soft') {
      // Preserve the original PBR subclass: glass beads and lacquer keep clearcoat,
      // metalness and their authored texture maps instead of becoming matte plastic.
      toon = pbr?.clone() ?? new THREE.MeshStandardMaterial();
      owned.push(toon);
      toon.setValues({ ...painted, roughness: hint.roughness ?? pbr?.roughness ?? (style === 'toon-soft' ? .88 : .35),
        metalness: hint.metalness ?? pbr?.metalness ?? 0 });
    } else if (style === "gouache") {
      toon = new THREE.MeshStandardMaterial({ ...painted, roughness: 0.94, metalness: 0, envMapIntensity: 0.45 });
      owned.push(toon);
    } else { toon = new THREE.MeshToonMaterial({ ...painted, gradientMap: gradient }); owned.push(toon); }
    toon.name = `${source.name || "surface"} / ${style}`;
    copyRitualOptics(source, toon);
    copyCraftSurface(source, toon);
    copyBotanicalSurface(source, toon);
    if (style === 'toon-soft' && glass) {
      const before = toon.onBeforeCompile, baseKey = toon.customProgramCacheKey();
      toon.onBeforeCompile = function(shader, renderer) {
        before.call(this, shader, renderer);
        if (shader.fragmentShader.includes('/* WBR_JELLY_GLASS_V1 */')) return;
        shader.uniforms.uCelNight = celNightUniform;
        if (!shader.fragmentShader.includes('uniform float uCelNight;')) {
          shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uCelNight;\nvoid main() {');
        }
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
/* WBR_JELLY_GLASS_V1 */
{
  // Translucent anime soda-jelly glass rim + grazing colored-trace contour + plump milky catchlight dot.
  vec3 celGlassN = normalize(normal);
  vec3 celGlassV = normalize(vViewPosition);
  float celGlassNdotV = clamp(abs(dot(celGlassN, celGlassV)), 0.0, 1.0);
  float celGlassRim = pow(1.0 - celGlassNdotV, 2.2);
  vec3 celJellyEdge = mix(diffuseColor.rgb, vec3(0.96, 0.99, 1.02), 0.42);
  outgoingLight = mix(outgoingLight, max(outgoingLight * 0.92 + celJellyEdge * 0.16, outgoingLight), celGlassRim * 0.56);
  vec3 celGlassKey = normalize(vec3(-0.46, 0.68, 0.57));
  float celGlassSunThin = mix(1.0, 0.50, smoothstep(0.20, 0.82, dot(celGlassN, celGlassKey)));
  float celGlassTrace = (1.0 - smoothstep(0.08, 0.28, celGlassNdotV)) * celGlassSunThin;
  vec3 celGlassInk = mix(diffuseColor.rgb * 0.22, vec3(0.112, 0.056, 0.054), 0.52);
  outgoingLight = mix(outgoingLight, celGlassInk, celGlassTrace * 0.68);
  vec3 celGlassH = normalize(celGlassKey + celGlassV);
  float celGlassNdotH = max(dot(celGlassN, celGlassH), 0.0);
  float celGlassFw = clamp(fwidth(celGlassNdotH) * 1.45, 0.010, 0.055);
  float celGlassDot = smoothstep(0.952 - celGlassFw, 0.952 + celGlassFw, celGlassNdotH);
  float celGlassDiag = abs(celGlassN.x * 0.66 - celGlassN.y * 0.75 + 0.16);
  float celGlassStrip = (1.0 - smoothstep(0.060, 0.115, celGlassDiag)) * smoothstep(0.34, 0.62, celGlassN.z) * smoothstep(0.28, 0.60, celGlassN.y + 0.35);
  vec3 celGlassSpec = max(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.0));
  float celGlassSpecLuma = dot(celGlassSpec, vec3(0.2126, 0.7152, 0.0722));
  float celGlassSpecStep = smoothstep(0.17, 0.30, celGlassSpecLuma);
  float celGlassCatch = clamp(max(celGlassDot * 0.92, max(celGlassStrip * 0.52, celGlassSpecStep * 0.58)), 0.0, 1.0);
  vec3 celMilkyGlint = mix(vec3(1.02, 0.99, 0.95), vec3(1.04, 0.96, 0.92), uCelNight);
  outgoingLight = mix(outgoingLight, max(outgoingLight, celMilkyGlint), celGlassCatch * 0.78);
}
#include <opaque_fragment>`);
      };
      toon.customProgramCacheKey = () => `${baseKey}|icon-glass-rim-v2`;
    }
    if (source.userData.treeClusterNormals) softenTreeFoliage(toon);
    copyKomorebiTreeWind(source, toon);
    if (source.userData.komorebiGrass) {
      toon.onBeforeCompile = source.onBeforeCompile;
      toon.customProgramCacheKey = source.customProgramCacheKey;
    }
    // 100% exempt ritual-optics paper (including sheet layout), transmissive glass, and komorebiGrass.
    if (style === 'toon-soft' && !isPaper && !glass && !source.userData.komorebiGrass) {
      const inSoftBackdrop = inEnvironment || hint.shading === 'smooth';
      const before = toon.onBeforeCompile, baseKey = toon.customProgramCacheKey();
      toon.onBeforeCompile = function(shader, renderer) {
        before.call(this, shader, renderer);
        if (shader.fragmentShader.includes('/* WBR_CREAMY_CEL_V1 */')) return;
        shader.uniforms.uCelNight = celNightUniform;
        if (!shader.fragmentShader.includes('uniform float uCelNight;')) {
          shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uCelNight;\nvoid main() {');
        }
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `\n/* WBR_CREAMY_CEL_V1 */\n${buildCreamyCelChunk(inSoftBackdrop)}\n#include <opaque_fragment>`,
        );
      };
      toon.customProgramCacheKey = () => `${baseKey}|wbr-creamy-cel-v1:${inSoftBackdrop ? 'env' : 'hero'}`;
    }
    if (usesStudioEnv && toon instanceof THREE.MeshStandardMaterial) {
      toon.envMap = getDramaticStudioEnv(night);
      const before = toon.onBeforeCompile, baseKey = toon.customProgramCacheKey();
      toon.onBeforeCompile = function(shader, renderer) {
        before.call(this, shader, renderer);
        if (shader.fragmentShader.includes('/* WBR_STUDIO_IBL_DECOUPLE */')) return;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          '\n/* WBR_STUDIO_IBL_DECOUPLE */\niblIrradiance *= 0.16;\n#include <lights_fragment_end>',
        );
      };
      toon.customProgramCacheKey = () => `${baseKey}|studio-ibl-decouple-v1`;
    }
    adapted.push([source, toon, hint.color !== undefined ? new THREE.Color(hint.color) : undefined, usesStudioEnv]);
    return toon;
  }

  return {
    setColorLevels(value: number) {
      if (style !== "toon-outline" || !Number.isFinite(value)) return;
      const count = THREE.MathUtils.clamp(Math.round(value), 2, 8);
      if (count === colorLevels) return;
      colorLevels = count;
      const bands = [55, 145, 245];
      const data = Uint8Array.from({ length: count }, (_, i) => {
        const position = i / (count-1)*2, low = Math.min(Math.floor(position), 1);
        return Math.round(THREE.MathUtils.lerp(bands[low], bands[low+1], position-low));
      });
      // Reupload the same map at its new dimensions; cached materials keep it.
      gradient.dispose();
      gradient.image = { data, width: count, height: 1 };
      gradient.needsUpdate = true;
    },
    apply(scene: THREE.Scene) {
      const live = new Set<THREE.Mesh>();
      const swaps: [THREE.Mesh, Entry][] = [];
      const outlined: THREE.Mesh[] = [];
      const restore = () => { swaps.forEach(([mesh, entry]) => { mesh.material = entry.original; }); };
      const night = !!scene.userData.environmentNight;
      celNightUniform.value = night ? 1 : 0;
      try {
        scene.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return;
          live.add(object);
          let entry = cache.get(object);
          const hint: ToonSurface = object.userData.toonSurface ?? {};
          const inEnvironment = isSceneEnvironment(object);
          const members = Array.isArray(object.material) ? object.material : [object.material];
          const currentSignature = signature(members, hint, inEnvironment);
          if (!entry || entry.original !== object.material || entry.members.length !== members.length || entry.members.some((member, i) => member !== members[i]) || entry.signature !== currentSignature) {
            entry?.owned.forEach((material) => material.dispose());
            cache.delete(object);
            const owned: Painted[] = [];
            const adapted: Adapted[] = [];
            const original = object.material;
            let styled: THREE.Material | THREE.Material[];
            try { styled = Array.isArray(original) ? original.map(material => adapt(material, hint, owned, adapted, inEnvironment, night)) : adapt(original, hint, owned, adapted, inEnvironment, night); }
            catch (error) { owned.forEach(material => material.dispose()); throw error; }
            entry = { original, members: [...members], signature: currentSignature, styled, owned, adapted };
            cache.set(object, entry);
          }
          if (entry.owned.length) {
            // Scenes animate glow, fades and tints on their source materials.
            for (const [source, toon, fixedColor, usesStudioEnv] of entry.adapted) {
              toon.color.copy(fixedColor ?? source.color);
              if (style === 'toon-soft' && sceneId && !inEnvironment && !source.vertexColors && (!source.map || hint.simplifyMap) && !(source.emissiveIntensity > .1 && source.emissive.getHex() !== 0))
                calibrateIconPigment(toon.color, toon.color, sceneId);
              toon.emissive.copy(source.emissive);
              toon.emissiveIntensity = source.emissiveIntensity;
              toon.opacity = source.opacity;
              toon.visible = source.visible;
              if (style === 'toon-soft' && source instanceof THREE.MeshStandardMaterial && toon instanceof THREE.MeshStandardMaterial) {
                for (const key of mapFields) {
                  if (key === 'envMap') toon.envMap = usesStudioEnv ? getDramaticStudioEnv(night) : source.envMap;
                  else toon[key] = key === 'map' && hint.simplifyMap ? null : source[key];
                }
                toon.roughness = hint.roughness ?? source.roughness;
                const craftKind = source.userData.craftSurface?.kind;
                if (craftKind === 'wood' && hint.roughness === undefined) toon.roughness = Math.min(toon.roughness, .78);
                if (craftKind === 'bamboo' && hint.roughness === undefined) toon.roughness = Math.min(toon.roughness, .50);
                if (craftKind === 'straw' && hint.roughness === undefined) toon.roughness = Math.min(toon.roughness, .72);
                toon.metalness = hint.metalness ?? source.metalness;
                toon.normalScale.copy(source.normalScale); toon.bumpScale = source.bumpScale;
                toon.normalMapType = source.normalMapType;
                toon.aoMapIntensity = hint.aoIntensity ?? source.aoMapIntensity;
                toon.lightMapIntensity = source.lightMapIntensity;
                const isCraftFinish = hasCraftFinish(source) || craftKind === 'lacquer' || craftKind === 'ceramic' || craftKind === 'metal';
                toon.envMapIntensity = resolveEnvMapIntensity(source, craftKind, isCraftFinish, usesStudioEnv, hint);
                toon.displacementScale = source.displacementScale; toon.displacementBias = source.displacementBias;
              } else if (usesStudioEnv && toon instanceof THREE.MeshStandardMaterial) {
                toon.envMap = getDramaticStudioEnv(night);
                if (source instanceof THREE.MeshStandardMaterial) {
                  const craftKind = source.userData.craftSurface?.kind;
                  const isCraftFinish = hasCraftFinish(source) || craftKind === 'lacquer' || craftKind === 'ceramic' || craftKind === 'metal';
                  toon.envMapIntensity = resolveEnvMapIntensity(source, craftKind, isCraftFinish, true, hint);
                }
              }
              if ((style === 'toon-soft' || source.userData.ritualOptics || source.userData.craftSurface || source.userData.botanicalSurface) && source instanceof THREE.MeshStandardMaterial && toon instanceof THREE.MeshStandardMaterial) {
                if (style !== 'toon-soft') {
                toon.roughness = (object.userData.toonSurface as ToonSurface | undefined)?.roughness ?? source.roughness;
                toon.metalness = (object.userData.toonSurface as ToonSurface | undefined)?.metalness ?? source.metalness;
                }
                if (source instanceof THREE.MeshPhysicalMaterial && toon instanceof THREE.MeshPhysicalMaterial) {
                  toon.transmission = source.transmission;
                  toon.thickness = source.thickness;
                  toon.attenuationColor.copy(source.attenuationColor);
                  toon.attenuationDistance = source.attenuationDistance;
                  toon.ior = source.ior;
                  toon.clearcoat = source.clearcoat;
                  toon.clearcoatRoughness = source.clearcoatRoughness;
                  for (const key of ['transmissionMap','thicknessMap','clearcoatMap','clearcoatRoughnessMap','clearcoatNormalMap','sheenColorMap','sheenRoughnessMap','iridescenceMap','iridescenceThicknessMap','specularIntensityMap','specularColorMap','anisotropyMap'] as const) toon[key] = source[key] ?? null;
                  for (const key of ['sheen','sheenRoughness','iridescence','iridescenceIOR','anisotropy','anisotropyRotation','specularIntensity','reflectivity','dispersion'] as const) { const value = source[key]; if (value !== undefined) toon[key] = value; }
                  toon.clearcoatNormalScale.copy(source.clearcoatNormalScale); toon.sheenColor.copy(source.sheenColor); toon.specularColor.copy(source.specularColor);
                  toon.iridescenceThicknessMinimum = source.iridescenceThicknessMinimum;
                  toon.iridescenceThicknessMaximum = source.iridescenceThicknessMaximum;
                }
              }
            }
            swaps.push([object, entry]);
            object.material = entry.styled;
            if ((object.userData.toonSurface as ToonSurface | undefined)?.outline !== false && entry.members.some(material => !material.transparent)) outlined.push(object);
          }
        });
        for (const [mesh, entry] of cache) {
          if (!live.has(mesh)) {
            entry.owned.forEach((material) => material.dispose());
            cache.delete(mesh);
          }
        }
      } catch (error) { restore(); throw error; }
      return { outlined, restore };
    },
    dispose() {
      cache.forEach((entry) => entry.owned.forEach((material) => material.dispose()));
      cache.clear();
      gradient.dispose();
    },
  };
}

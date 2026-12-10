import * as THREE from 'three';
import type { NonOriginalVisualStyleId, RenderStyleHooks } from 'three-render-styles/webgl';
import { copyRitualOptics } from './ritual-optics';
import { copyCraftSurface, hasCraftFinish } from './craft-surfaces';
import { copyBotanicalSurface } from './botanical-surfaces';
import { softenTreeFoliage } from './tree-foliage';
import { calibrateIconPigment, isSceneEnvironment, softenObjectLighting } from './icon-style';
import { copyKomorebiTreeWind } from './komorebi-tree-wind';

type StyledId = NonOriginalVisualStyleId;

const PHYSICAL_MAP_KEYS = [
  'transmissionMap',
  'thicknessMap',
  'clearcoatMap',
  'clearcoatRoughnessMap',
  'clearcoatNormalMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'specularIntensityMap',
  'specularColorMap',
  'anisotropyMap',
] as const;

const PHYSICAL_SCALAR_KEYS = [
  'sheen',
  'sheenRoughness',
  'iridescence',
  'iridescenceIOR',
  'anisotropy',
  'anisotropyRotation',
  'specularIntensity',
  'reflectivity',
  'dispersion',
] as const;

function isWbrTransmissiveGlass(source: THREE.Material): source is THREE.MeshPhysicalMaterial {
  return (
    source instanceof THREE.MeshPhysicalMaterial &&
    (source.transmission > 0 || source.userData.ritualOptics?.kind === 'glass')
  );
}

function syncPhysicalProperties(
  source: THREE.MeshPhysicalMaterial,
  target: THREE.MeshPhysicalMaterial,
) {
  target.transmission = source.transmission;
  target.thickness = source.thickness;
  target.attenuationColor.copy(source.attenuationColor);
  target.attenuationDistance = source.attenuationDistance;
  target.ior = source.ior;
  target.clearcoat = source.clearcoat;
  target.clearcoatRoughness = source.clearcoatRoughness;
  for (const key of PHYSICAL_MAP_KEYS) {
    target[key] = source[key] ?? null;
  }
  for (const key of PHYSICAL_SCALAR_KEYS) {
    const value = source[key];
    if (value !== undefined) target[key] = value;
  }
  target.clearcoatNormalScale.copy(source.clearcoatNormalScale);
  target.sheenColor.copy(source.sheenColor);
  target.specularColor.copy(source.specularColor);
  target.iridescenceThicknessMinimum = source.iridescenceThicknessMinimum;
  target.iridescenceThicknessMaximum = source.iridescenceThicknessMaximum;
}

/**
 * cyber-bless domain hooks for `three-render-styles/webgl`.
 * Keeps ritual optics, craft/botanical surfaces, icon pigment calibration,
 * komorebi foliage/wind/grass preservation, and woodfish lighting nuances
 * strictly inside `@wbr/scene-runtime`.
 */
export const wbrRenderStyleHooks: RenderStyleHooks = {
  isEnvironmentObject: isSceneEnvironment,

  copyMaterialHooks(source: THREE.Material, target: THREE.Material) {
    copyRitualOptics(source, target);
    copyCraftSurface(source, target);
  },

  adaptClonedMaterial(source: THREE.Material, target: THREE.Material, _style: StyledId) {
    copyBotanicalSurface(source, target);
    if (source.userData.treeClusterNormals) softenTreeFoliage(target);
    copyKomorebiTreeWind(source, target);
    if (source.userData.komorebiGrass) {
      target.onBeforeCompile = source.onBeforeCompile;
      target.customProgramCacheKey = source.customProgramCacheKey;
    }
  },

  hasCraftFinish,
  calibratePigment: calibrateIconPigment,
  softenLighting: softenObjectLighting,

  shouldPreserveMaterial(source: THREE.Material, _style: StyledId) {
    return Boolean(source.userData.komorebiSurface);
  },

  isTransmissiveGlass: isWbrTransmissiveGlass,

  shouldSkipCelShading(source: THREE.Material, _style: StyledId) {
    return source.userData.ritualOptics?.kind === 'paper' || Boolean(source.userData.komorebiGrass);
  },

  shouldDecoupleStudioEnv(
    source: THREE.Material,
    defaultValue: boolean,
    context: { style: StyledId; inEnvironment: boolean; keepFinish: boolean },
  ) {
    if (context.inEnvironment) return false;
    if (source.userData.komorebiSurface) return false;
    if (source.userData.ritualOptics?.kind === 'paper') return false;
    if (context.style === 'toon-soft') return isWbrTransmissiveGlass(source);
    if (!context.keepFinish) return false;
    if (
      !(
        source instanceof THREE.MeshStandardMaterial ||
        source instanceof THREE.MeshPhongMaterial ||
        source instanceof THREE.MeshLambertMaterial
      )
    ) {
      return false;
    }
    const craftKind = source.userData.craftSurface?.kind;
    if (
      hasCraftFinish(source) ||
      craftKind === 'lacquer' ||
      craftKind === 'ceramic' ||
      craftKind === 'metal' ||
      craftKind === 'bamboo' ||
      craftKind === 'terracotta'
    ) {
      return true;
    }
    return defaultValue;
  },

  getMaterialSignature(source: THREE.Material) {
    const botanical = source.userData.botanicalSurface;
    const botanicalSig = botanical ? `${botanical.kind}:${botanical.venation ?? botanical.peel ?? ''}` : '';
    const craft = source.userData.craftSurface;
    const craftSig = craft ? `${craft.kind}:${craft.axis ?? ''}:${craft.pattern ?? ''}` : '';
    const opticsKind = source.userData.ritualOptics?.kind ?? '';
    return `${botanicalSig}:${craftSig}:${opticsKind}`;
  },

  syncAdaptedMaterial(
    source: THREE.Material,
    target: THREE.Material,
    context: {
      style: StyledId;
      hint: Record<string, unknown>;
      inEnvironment: boolean;
      usesStudioEnv: boolean;
      night: boolean;
    },
  ) {
    if (!(source instanceof THREE.MeshStandardMaterial && target instanceof THREE.MeshStandardMaterial)) return;
    const hintRoughness = typeof context.hint.roughness === 'number' ? context.hint.roughness : undefined;
    const hintMetalness = typeof context.hint.metalness === 'number' ? context.hint.metalness : undefined;
    const craftKind = source.userData.craftSurface?.kind as string | undefined;
    const isCraftFinish =
      hasCraftFinish(source) || craftKind === 'lacquer' || craftKind === 'ceramic' || craftKind === 'metal';

    if (context.style === 'toon-soft') {
      if (craftKind === 'wood' && hintRoughness === undefined) target.roughness = Math.min(target.roughness, 0.78);
      if (craftKind === 'bamboo' && hintRoughness === undefined) target.roughness = Math.min(target.roughness, 0.50);
      if (craftKind === 'straw' && hintRoughness === undefined) target.roughness = Math.min(target.roughness, 0.72);
      if (source.envMap !== null) target.envMapIntensity = source.envMapIntensity;
      else if (context.usesStudioEnv || isWbrTransmissiveGlass(source)) target.envMapIntensity = Math.min(source.envMapIntensity, 0.46);
      else if (isCraftFinish || craftKind === 'bamboo') target.envMapIntensity = Math.min(source.envMapIntensity, 0.52);
      else if (craftKind === 'terracotta') target.envMapIntensity = Math.min(source.envMapIntensity, 0.46);
      else target.envMapIntensity = Math.min(source.envMapIntensity, 0.45);
      return;
    }

    if (context.usesStudioEnv) {
      if (isCraftFinish) {
        target.envMapIntensity = source.envMapIntensity === 1 ? 1.18 : Math.min(source.envMapIntensity, 1.28);
      } else if (source instanceof THREE.MeshPhysicalMaterial) {
        target.envMapIntensity = source.envMapIntensity === 1 ? 1.15 : Math.min(source.envMapIntensity, 1.30);
      } else if (craftKind === 'bamboo') {
        target.envMapIntensity = Math.min(source.envMapIntensity, 0.86);
      } else if (craftKind === 'terracotta') {
        target.envMapIntensity = Math.min(source.envMapIntensity, 0.62);
      }
    }

    if (source.userData.ritualOptics || source.userData.craftSurface || source.userData.botanicalSurface) {
      target.roughness = hintRoughness ?? source.roughness;
      target.metalness = hintMetalness ?? source.metalness;
      if (source instanceof THREE.MeshPhysicalMaterial && target instanceof THREE.MeshPhysicalMaterial) {
        syncPhysicalProperties(source, target);
      }
    }
  },
};

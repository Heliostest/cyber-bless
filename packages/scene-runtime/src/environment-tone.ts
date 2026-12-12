import * as THREE from 'three';
import type { EnvironmentTone } from './debug-environment-tone';
import type { ToonCloudDaylight } from './toon-cloud-backdrop';

// Art direction inferred from the reference's outdoor screenshots, not extracted assets.
export const DELIVERY_PALETTE = {
  grass: 0x83bf3b, sand: 0xe5d4ad, wood: 0xc5a076, trim: 0x9d805e,
  hill: 0x71ad3d, distantHill: 0x98c65e, stone: 0xb7b6a0,
  foliage: 0x63ab38, canopy: 0x63ab38, flower: 0xe9b8a4, horizon: 0x67caff, zenith: 0x248fe6,
};
export const KOMOREBI_PALETTE: typeof DELIVERY_PALETTE = {
  grass: 0x8ec978, sand: 0xeadbc2, wood: 0xdcc09a, trim: 0xc4a886,
  hill: 0x84b678, distantHill: 0xa6cca0, stone: 0xc2bfc8,
  // Non-tree greenery uses `foliage`; Simple Tree green canopies use `canopy` in daylight
  // and a lifted pastel mint-lilac tint at night so crowns harmonize with the illustration night.
  foliage: 0x6ca868, canopy: 0x80b86c, flower: 0xf4c2cf, horizon: 0xc4e2f2, zenith: 0x88bce6,
};
export const KOMOREBI_NIGHT_CANOPY = 0x76949e;

/** Only background-owned surfaces are visited. Source maps and geometry stay owned by their loaders. */
export function createEnvironmentTone(root: THREE.Group, night = false) {
  let tone: EnvironmentTone = 'original';
  const colors = new WeakMap<THREE.Material, THREE.Color>();
  const vertices = new WeakMap<THREE.BufferAttribute, Float32Array>();
  const cloudColors = new WeakMap<THREE.Material, THREE.Color>();
  const source = new THREE.Color(), target = new THREE.Color();
  function remap(color: THREE.Color, role?: keyof typeof DELIVERY_PALETTE, options?: { amount?: number; treeCanopy?: boolean }) {
    const green = color.g > color.r * 1.08 && color.g > color.b * 1.1;
    // Pink blossoms and autumn foliage accents keep their authored identity.
    if ((role === 'foliage' || role === 'canopy') && !green) return color;
    const neutral = Math.max(color.r, color.g, color.b) - Math.min(color.r, color.g, color.b) < .12;
    if (options?.treeCanopy && night && tone === 'komorebi') {
      target.setHex(KOMOREBI_NIGHT_CANOPY).multiplyScalar(.88);
    } else {
      target.setHex((tone === 'komorebi' ? KOMOREBI_PALETTE : DELIVERY_PALETTE)[role ?? (green ? 'foliage' : neutral ? 'stone' : 'wood')]);
      if (night && role === 'grass' && tone === 'komorebi') target.setHex(0x79bd89);
      if (night) target.multiplyScalar(options?.treeCanopy ? .84 : .78);
    }
    // Preserve source variation so tree crowns and small stones retain their facets.
    const brightness = THREE.MathUtils.clamp(.8 + color.r * .15 + color.g * .3 + color.b * .05, .8, 1.3);
    const amount = options?.amount ?? (role ? .9 : .72);
    return color.lerp(target.multiplyScalar(brightness), amount);
  }
  function refresh() {
    const seenMaterials = new Set<THREE.Material>(), seenAttributes = new Set<THREE.BufferAttribute>();
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const surfaces = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of surfaces) {
        if (seenMaterials.has(material)) continue;
        seenMaterials.add(material);
        if (material instanceof THREE.ShaderMaterial && material.name === 'Toon Cloud distant layer') {
          const color = material.uniforms.uColor.value as THREE.Color;
          if (!cloudColors.has(material)) cloudColors.set(material, color.clone());
          color.copy(cloudColors.get(material)!);
          // Komorebi daylight has no ACES pass: display-referred crests and a cool base avoid clipping.
          const daylight = tone === 'komorebi' && !night ? material.userData.komorebiDaylight as ToonCloudDaylight | undefined : undefined;
          if (material.uniforms.uShadeAmount) material.uniforms.uShadeAmount.value = daylight ? daylight.amount : 0;
          if (daylight) { color.copy(daylight.color); material.uniforms.uShade.value.copy(daylight.shade); }
          else if (tone !== 'original') color.lerp(new THREE.Color(night ? 0xb4aad8 : 0xfff4d9).multiplyScalar(night ? .92 : 2.4), night ? .35 : .18);
        }
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        if (!colors.has(material)) colors.set(material, material.color.clone());
        material.color.copy(colors.get(material)!);
        // The meadow owns its painted ground texture and per-blade palette.
        if (tone !== 'original' && material.map?.name !== 'painted-meadow-patches' && !(tone === 'komorebi' && material.userData.komorebiPigment)) {
          if (material.vertexColors) {
            // Simple Tree keeps its pink/autumn/green tint in the base material; its
            // vertex colors mostly hold AO. White would erase authored foliage hues.
            if (object.userData.treeRole === 'leaves') {
              remap(material.color, 'canopy', { amount: tone === 'komorebi' ? .68 : .72, treeCanopy: true });
            } else if (object.userData.treeRole === 'wood') {
              remap(material.color, 'wood', { amount: .65 });
            }
          } else if (object.userData.treeRole === 'wood') {
            // Honor explicit tree wood role so low-chroma trunks are never mistaken for stone.
            remap(material.color, 'wood', { amount: .65 });
          } else {
            remap(material.color, material.userData.environmentRole);
          }
        }
      }
      // This meadow owns both root-to-tip vertex pigment and its per-instance
      // palette. Shared remapping would recolor it a second time after captures
      // or palette changes, making the result depend on selection order.
      // Simple Tree vertex colors hold AO only and must not be hue-remapped.
      if (object.userData.komorebiGrass || object.userData.stonePath || object.userData.courtyardSkin || object.userData.simpleTree) return;
      const attribute = object.geometry.getAttribute('color');
      if (!(attribute instanceof THREE.BufferAttribute) || seenAttributes.has(attribute)) return;
      seenAttributes.add(attribute);
      if (!vertices.has(attribute)) vertices.set(attribute, Float32Array.from(attribute.array));
      const original = vertices.get(attribute)!;
      for (let i = 0; i < attribute.count; i++) {
        source.fromArray(original, i * attribute.itemSize);
        const role = object.userData.treeRole === 'leaves'
          ? (object.userData.backdropCanopy ? 'canopy' : 'foliage')
          : object.userData.treeRole === 'wood' ? 'wood' : undefined;
        if (tone !== 'original' && !(tone === 'komorebi' && surfaces.some(material => material.userData.komorebiPigment))) remap(source, role);
        attribute.setXYZ(i, source.r, source.g, source.b);
      }
      attribute.needsUpdate = true;
    });
  }
  return {
    refresh,
    setTone(next: EnvironmentTone) { tone = next; refresh(); },
  };
}

import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { applyCraftSurface } from './craft-surfaces';
import { createToonSurfaces } from './toon-surfaces';
import {
  applyMotivatedGoboToStandardMaterial,
  createMotivatedGobo,
  evaluateMotivatedGobo,
  getNeutralMotivatedGoboUniforms,
  isOpenSkyWindScene,
  resolveMotivatedGoboSpec,
} from './motivated-gobo';

function rec709Luma(rgb: readonly [number, number, number]): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

describe('analytical motivated gobo chiaroscuro stage', () => {
  it('resolves scene modes across veranda, courtyard, garden, table, open-sky wind, river, and night', () => {
    expect(resolveMotivatedGoboSpec({ id: 'woodfish', kind: 'veranda', skin: 'chinese-jiangnan', night: false }).mode).toBe('eave');
    expect(resolveMotivatedGoboSpec({ id: 'venetian-glass-bead', kind: 'veranda', skin: 'warm-terracotta-arch', night: false }).mode).toBe('eave');
    expect(resolveMotivatedGoboSpec({ id: 'chinese-longevity-lock', kind: 'courtyard', skin: 'chinese-jiangnan', night: false }).mode).toBe('eave');
    expect(resolveMotivatedGoboSpec({ id: 'blang-tea', kind: 'garden', skin: 'none', night: false }).mode).toBe('canopy');
    expect(resolveMotivatedGoboSpec({ id: 'tanzaku-tanabata', kind: 'garden', skin: 'japanese-karesansui', night: false }).mode).toBe('canopy');
    expect(resolveMotivatedGoboSpec({ id: 'weifang-paper-kite', kind: 'garden', skin: 'none', night: false }).mode).toBe('open-sky');
    expect(resolveMotivatedGoboSpec({ id: 'paper-pinwheel', kind: 'garden', skin: 'none', night: false }).mode).toBe('open-sky');
    expect(resolveMotivatedGoboSpec({ id: 'japanese-koinobori', kind: 'garden', skin: 'japanese-karesansui', night: false }).mode).toBe('open-sky');
    expect(resolveMotivatedGoboSpec({ id: 'diya-oil-lamp', kind: 'courtyard', skin: 'warm-terracotta-arch', night: true }).mode).toBe('night-moon');
    expect(resolveMotivatedGoboSpec({ id: 'floating-lantern-loy-krathong', kind: 'river', skin: 'none', night: true }).mode).toBe('night-moon');
    expect(isOpenSkyWindScene('weifang-paper-kite')).toBe(true);
    expect(isOpenSkyWindScene('woodfish')).toBe(false);
  });

  it('delivers airy high-key 11%-14% veranda/courtyard pastel eave shade with paper-safe focal center', () => {
    const cases = [
      { id: 'woodfish', kind: 'veranda' as const, skin: 'chinese-jiangnan' as const },
      { id: 'venetian-glass-bead', kind: 'veranda' as const, skin: 'warm-terracotta-arch' as const },
      { id: 'chinese-longevity-lock', kind: 'courtyard' as const, skin: 'chinese-jiangnan' as const },
    ];
    for (const c of cases) {
      const spec = resolveMotivatedGoboSpec({ ...c, night: false });
      expect(spec.shadeDepth, c.id).toBeGreaterThanOrEqual(0.11);
      expect(spec.shadeDepth, c.id).toBeLessThanOrEqual(0.14);

      const center = evaluateMotivatedGobo(0, 0.1, spec, 0);
      expect(rec709Luma(center), `${c.id} center luma`).toBeGreaterThan(0.98);
      expect(Math.max(...center), `${c.id} center peak`).toBeLessThanOrEqual(1.005);

      // Rear and far-side deck/flagstones hold a gentle high-key pastel veil (never darkroom brown/black).
      const rearShade = evaluateMotivatedGobo(0, -3.2, spec, 0);
      const sideShade = evaluateMotivatedGobo(-3.6, 0.2, spec, 0);
      for (const sample of [rearShade, sideShade]) {
        const luma = rec709Luma(sample);
        expect(luma, c.id).toBeGreaterThanOrEqual(0.84);
        expect(luma, c.id).toBeLessThanOrEqual(0.94);
        expect(Math.min(...sample), `${c.id} airy pastel floor`).toBeGreaterThan(0.80);
      }
      expect(rec709Luma(center) - rec709Luma(rearShade), c.id).toBeGreaterThan(0.08);
    }
  });

  it('gives garden canopy scenes airy milk-blue/lilac shade (12%-14%) and wind-driven breathing leaf-gap pools', () => {
    const spec = resolveMotivatedGoboSpec({ id: 'blang-tea', kind: 'garden', skin: 'none', night: false });
    expect(spec.shadeDepth).toBeGreaterThanOrEqual(0.12);
    expect(spec.shadeDepth).toBeLessThanOrEqual(0.14);

    const center0 = evaluateMotivatedGobo(0, 0.08, spec, 0);
    expect(rec709Luma(center0)).toBeGreaterThan(0.96);
    expect(Math.max(...center0)).toBeLessThanOrEqual(1.005);

    // Outer canopy shade is airy pastel milk-blue/lilac (B > R) and softly shaded below center.
    const outer0 = evaluateMotivatedGobo(4.5, -4.0, spec, 0);
    expect(rec709Luma(outer0)).toBeGreaterThanOrEqual(0.84);
    expect(rec709Luma(outer0)).toBeLessThan(0.96);
    expect(Math.min(...outer0)).toBeGreaterThan(0.80);
    expect(outer0[2]).toBeGreaterThan(outer0[0]);

    // Deterministic at windTime = 0, and smoothly animates dappled leaf-gap pools as windTime advances.
    expect(evaluateMotivatedGobo(2.2, -1.5, spec, 0)).toEqual(evaluateMotivatedGobo(2.2, -1.5, spec, 0));
    const probes: readonly [number, number][] = [
      [1.8, -1.4],
      [-2.1, -1.6],
      [2.4, 0.9],
      [-1.9, 1.3],
    ];
    const maxShift = Math.max(
      ...probes.map(([px, pz]) => {
        const a = evaluateMotivatedGobo(px, pz, spec, 0);
        const b = evaluateMotivatedGobo(px, pz, spec, 3.8);
        return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      }),
    );
    expect(maxShift).toBeGreaterThan(0.02);
  });

  it('keeps table/open-sky/river gentle (8%-12%) with table <= 1.0 and frames illustration night with 14%-18% dreamy lilac-blue', () => {
    const tableSpec = resolveMotivatedGoboSpec({ id: 'crane', kind: 'table', skin: 'japanese-karesansui', night: false });
    expect(tableSpec.shadeDepth).toBeGreaterThanOrEqual(0.08);
    expect(tableSpec.shadeDepth).toBeLessThanOrEqual(0.12);
    const tableCenter = evaluateMotivatedGobo(0, 0.3, tableSpec, 0);
    expect(Math.max(...tableCenter)).toBeLessThanOrEqual(1.0001);
    expect(rec709Luma(tableCenter)).toBeGreaterThan(0.98);

    const openSpec = resolveMotivatedGoboSpec({ id: 'weifang-paper-kite', kind: 'garden', skin: 'none', night: false });
    expect(openSpec.shadeDepth).toBeGreaterThanOrEqual(0.08);
    expect(openSpec.shadeDepth).toBeLessThanOrEqual(0.12);

    const riverSpec = resolveMotivatedGoboSpec({ id: 'slavic-wreath', kind: 'river', skin: 'none', night: false });
    expect(riverSpec.shadeDepth).toBeGreaterThanOrEqual(0.08);
    expect(riverSpec.shadeDepth).toBeLessThanOrEqual(0.12);

    const nightSpec = resolveMotivatedGoboSpec({ id: 'diya-oil-lamp', kind: 'courtyard', skin: 'warm-terracotta-arch', night: true });
    expect(nightSpec.shadeDepth).toBeGreaterThanOrEqual(0.14);
    expect(nightSpec.shadeDepth).toBeLessThanOrEqual(0.18);
    const nightCenter = evaluateMotivatedGobo(0, 0.05, nightSpec, 0);
    const nightOuter = evaluateMotivatedGobo(3.8, -3.5, nightSpec, 0);
    expect(nightCenter).toEqual([1, 1, 1]);
    expect(rec709Luma(nightOuter)).toBeGreaterThanOrEqual(0.82);
    expect(rec709Luma(nightOuter)).toBeLessThanOrEqual(0.86);
    expect(nightOuter[2]).toBeGreaterThan(nightOuter[0]);
  });

  it('freezes uGoboWindTime on reducedMotion, disables cleanly at strength 0, and survives toon-soft adaptation', () => {
    const gobo = createMotivatedGobo({ id: 'woodfish', kind: 'veranda', skin: 'chinese-jiangnan', night: false });
    gobo.update(2.4, false);
    expect(gobo.uniforms.uGoboWindTime.value).toBeCloseTo(2.4, 6);
    gobo.update(3.1, true);
    expect(gobo.uniforms.uGoboWindTime.value).toBe(0);

    gobo.setStrength(0);
    expect(gobo.uniforms.uGoboStrength.value).toBe(0);
    expect(evaluateMotivatedGobo(-3.5, -3.5, gobo.spec, 0, 0)).toEqual([1, 1, 1]);
    gobo.setStrength(1);

    const neutral = getNeutralMotivatedGoboUniforms();
    expect(neutral.uGoboStrength.value).toBe(0);
    expect(neutral.uGoboMode.value).toBe(0);

    const mat = new THREE.MeshStandardMaterial({ color: 0xd9b98c, roughness: 0.91 });
    applyCraftSurface(mat, { kind: 'wood', axis: 'z', scale: 0.56, strength: 0.14 });
    applyMotivatedGoboToStandardMaterial(mat, gobo.uniforms);

    expect(mat.userData.motivatedGobo).toBe(true);
    expect(mat.userData.komorebiSurface).toBe(true);
    expect(mat.envMapIntensity).toBeLessThanOrEqual(0.55);
    expect(mat.customProgramCacheKey()).toContain('wbr-craft-v6:wood:z');
    expect(mat.customProgramCacheKey()).toContain('wbr-motivated-gobo-v1');

    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: '#include <begin_vertex>',
      fragmentShader: '#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <opaque_fragment>',
    };
    mat.onBeforeCompile(shader as never, {} as never);
    expect(shader.vertexShader).toContain('vWbrGoboWorldXZ');
    expect(shader.fragmentShader).toContain('wbrEvalMotivatedGobo');
    expect(shader.uniforms.uGoboMode).toBe(gobo.uniforms.uGoboMode);
    expect(shader.uniforms.uGoboWindTime).toBe(gobo.uniforms.uGoboWindTime);

    // Toon-soft keeps the gobo-patched material directly without cloning away onBeforeCompile.
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    scene.add(mesh);
    const toon = createToonSurfaces('toon-soft', 'woodfish');
    const frame = toon.apply(scene);
    expect(mesh.material).toBe(mat);
    expect(frame.outlined).not.toContain(mesh);
    frame.restore();
    toon.dispose();
    mesh.geometry.dispose();
    mat.dispose();
  });
});

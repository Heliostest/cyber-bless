import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { getProceduralNoiseAtlas } from './procedural-noise-atlas';
import { createToonSurfaces } from './toon-surfaces';
import { createSunbeamVeil, shouldMountSunbeamVeil } from './sunbeam-veil';

describe('volumetric sunbeam whisper veil', () => {
  it('stays disabled by default and mounts only when explicitly enabled on eligible daylight veranda, garden, and courtyard stages', () => {
    // Default off (saves 1 draw call and avoids hazing high-key pastel stages).
    expect(shouldMountSunbeamVeil({ id: 'woodfish', kind: 'veranda', night: false })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'blang-tea', kind: 'garden', night: false })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'chinese-longevity-lock', kind: 'courtyard', night: false })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'woodfish', kind: 'veranda', night: false, enabled: false })).toBe(false);
    expect(createSunbeamVeil({ id: 'woodfish', kind: 'veranda', surfaceY: -0.945, night: false })).toBeNull();
    expect(createSunbeamVeil({ id: 'blang-tea', kind: 'garden', surfaceY: -0.04, night: false })).toBeNull();

    // Opt-in (`enabled: true`) preserves original stage eligibility filtering.
    expect(shouldMountSunbeamVeil({ id: 'woodfish', kind: 'veranda', night: false, enabled: true })).toBe(true);
    expect(shouldMountSunbeamVeil({ id: 'venetian-glass-bead', kind: 'veranda', night: false, enabled: true })).toBe(true);
    expect(shouldMountSunbeamVeil({ id: 'blang-tea', kind: 'garden', night: false, enabled: true })).toBe(true);
    expect(shouldMountSunbeamVeil({ id: 'tanzaku-tanabata', kind: 'garden', night: false, enabled: true })).toBe(true);
    expect(shouldMountSunbeamVeil({ id: 'chinese-longevity-lock', kind: 'courtyard', night: false, enabled: true })).toBe(true);

    // Strictly skipped stages even when enabled: true.
    expect(shouldMountSunbeamVeil({ id: 'crane', kind: 'table', night: false, enabled: true })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'diya-oil-lamp', kind: 'courtyard', night: true, enabled: true })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'floating-lantern-loy-krathong', kind: 'river', night: true, enabled: true })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'slavic-wreath', kind: 'river', night: false, enabled: true })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'udo-undama', kind: 'river', night: false, coastal: true, enabled: true })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'weifang-paper-kite', kind: 'garden', night: false, enabled: true })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'paper-pinwheel', kind: 'garden', night: false, enabled: true })).toBe(false);
    expect(shouldMountSunbeamVeil({ id: 'japanese-koinobori', kind: 'garden', night: false, enabled: true })).toBe(false);

    expect(createSunbeamVeil({ id: 'crane', kind: 'table', surfaceY: -0.665, night: false, enabled: true })).toBeNull();
    expect(createSunbeamVeil({ id: 'diya-oil-lamp', kind: 'courtyard', surfaceY: -0.0225, night: true, enabled: true })).toBeNull();
  });

  it('builds a single merged 1-draw-call ShaderMaterial mesh when opted in, with soft edge fades, zero raycast/shadows, motion freeze, and clean idempotent disposal', () => {
    const veil = createSunbeamVeil({ id: 'woodfish', kind: 'veranda', surfaceY: -0.945, night: false, enabled: true })!;
    expect(veil).not.toBeNull();

    const { mesh, geometry, material } = veil;
    expect(mesh.name).toBe('sunbeam-veil');
    expect(mesh.castShadow).toBe(false);
    expect(mesh.receiveShadow).toBe(false);
    expect(mesh.userData.effect).toBe(true);
    expect(mesh.userData.toonSurface).toEqual({ outline: false });

    // Single merged geometry: 3 shafts x 2 crossed quads = 24 vertices, 36 indices (12 triangles).
    const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
    expect(pos.count).toBe(24);
    expect(geometry.index?.count).toBe(36);
    expect(geometry.getAttribute('aShaft')).toBeInstanceOf(THREE.BufferAttribute);
    for (let i = 0; i < pos.array.length; i++) {
      expect(Number.isFinite(pos.array[i])).toBe(true);
    }

    // ShaderMaterial (not MeshStandardMaterial), additive, depthWrite false, peak alpha in 0.045..0.075.
    expect(material).toBeInstanceOf(THREE.ShaderMaterial);
    expect(material).not.toBeInstanceOf(THREE.MeshStandardMaterial);
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.blending).toBe(THREE.AdditiveBlending);
    expect(material.uniforms.uPeakAlpha.value).toBeGreaterThanOrEqual(0.045);
    expect(material.uniforms.uPeakAlpha.value).toBeLessThanOrEqual(0.075);
    expect(material.uniforms.uNoiseAtlas.value).toBe(getProceduralNoiseAtlas());
    expect(material.fragmentShader).toContain('vViewDot');
    expect(material.fragmentShader).toContain('smoothstep');

    // Never intercepts pointer raycasts or receives toon outlines.
    const scene = new THREE.Scene();
    scene.add(mesh);
    scene.updateMatrixWorld(true);
    const center = geometry.boundingBox!.getCenter(new THREE.Vector3());
    const ray = new THREE.Raycaster(new THREE.Vector3(center.x, center.y, center.z + 5), new THREE.Vector3(0, 0, -1));
    expect(ray.intersectObject(mesh, true)).toHaveLength(0);

    const toon = createToonSurfaces('toon-soft', 'woodfish');
    const frame = toon.apply(scene);
    expect(mesh.material).toBe(material);
    expect(frame.outlined).not.toContain(mesh);
    frame.restore();
    toon.dispose();

    // Motion advances cleanly and freezes at 0 under reducedMotion.
    veil.update(1.75, false);
    expect(material.uniforms.uTime.value).toBeCloseTo(1.75, 6);
    veil.update(2.5, true);
    expect(material.uniforms.uTime.value).toBe(0);

    veil.setVisible(false);
    expect(mesh.visible).toBe(false);
    expect(material.uniforms.uOpacity.value).toBe(0);
    veil.setVisible(true);
    expect(mesh.visible).toBe(true);
    expect(material.uniforms.uOpacity.value).toBe(1);

    // Idempotent disposal releases owned geometry & material once, without disposing shared noise atlas.
    const geoSpy = vi.spyOn(geometry, 'dispose');
    const matSpy = vi.spyOn(material, 'dispose');
    const atlasSpy = vi.spyOn(getProceduralNoiseAtlas(), 'dispose');
    veil.dispose();
    veil.dispose();
    expect(mesh.parent).toBeNull();
    expect(geoSpy).toHaveBeenCalledOnce();
    expect(matSpy).toHaveBeenCalledOnce();
    expect(atlasSpy).not.toHaveBeenCalled();
    atlasSpy.mockRestore();
  });
});

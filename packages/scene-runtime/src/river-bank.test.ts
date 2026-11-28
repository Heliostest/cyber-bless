import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  createRiverBanks,
  isOnRiverGrassBank,
  RIVER_BANK_TOP_OFFSET,
  RIVER_PEBBLE_Z_MAX,
  RIVER_PEBBLE_Z_MIN,
  riverBankCrestDistance,
  riverBankShorelineX,
  sampleRiverBankY,
} from './river-bank';
import { createMotivatedGobo } from './motivated-gobo';

describe('meandering pebble and grass riverbanks', () => {
  it('varies both shorelines organically and asymmetrically while anchoring the left dock join cleanly', () => {
    const leftDists: number[] = [];
    const rightDists: number[] = [];
    let asymSum = 0;

    for (let z = -26; z <= 3.5; z += 0.25) {
      const l = riverBankCrestDistance(-1, z);
      const r = riverBankCrestDistance(1, z);
      expect(l).toBeGreaterThanOrEqual(2.28);
      expect(l).toBeLessThanOrEqual(2.85);
      expect(r).toBeGreaterThanOrEqual(2.28);
      expect(r).toBeLessThanOrEqual(2.85);
      leftDists.push(l);
      rightDists.push(r);
      asymSum += Math.abs(l - r);
    }

    const leftSwing = Math.max(...leftDists) - Math.min(...leftDists);
    const rightSwing = Math.max(...rightDists) - Math.min(...rightDists);
    expect(leftSwing).toBeGreaterThan(0.25);
    expect(rightSwing).toBeGreaterThan(0.25);
    expect(asymSum / leftDists.length).toBeGreaterThan(0.06);

    // Dock landing join on left bank (z ∈ [-0.2, 1.8]) reaches at least x = -2.42 cleanly.
    for (let z = -0.2; z <= 1.801; z += 0.1) {
      expect(riverBankShorelineX(-1, z), `left bank at z=${z.toFixed(2)}`).toBeGreaterThanOrEqual(-2.42);
      expect(riverBankShorelineX(-1, z)).toBeLessThanOrEqual(-2.28);
    }
  });

  it('builds 3 static meshes with exact plateau elevation, submerged watertight toe, upward normals, and clean disposal', () => {
    const floor = -0.04;
    const grass = new THREE.MeshStandardMaterial({ color: 0x90c65b, roughness: 1 });
    const gobo = createMotivatedGobo({
      id: 'floating-lantern-loy-krathong',
      kind: 'river',
      skin: 'none',
      night: true,
    });
    const banks = createRiverBanks({ floor, grassMaterial: grass, night: true, gobo: gobo.uniforms });

    const group = new THREE.Group();
    group.add(banks.leftBank, banks.rightBank, banks.pebbles);
    group.updateMatrixWorld(true);

    expect(banks.leftBank.name).toBe('river-bank-left');
    expect(banks.rightBank.name).toBe('river-bank-right');
    expect(banks.pebbles.name).toBe('river-shoreline-pebbles');
    expect(banks.leftBank.position.toArray()).toEqual([-5, 0, 0]);
    expect(banks.rightBank.position.toArray()).toEqual([5, 0, 0]);

    // Plateau peaks cleanly at floor + 0.075 and toe plunges below riverbed (floor - 0.30).
    for (const bank of [banks.leftBank, banks.rightBank]) {
      const box = new THREE.Box3().setFromObject(bank);
      expect(box.max.y).toBeCloseTo(floor + RIVER_BANK_TOP_OFFSET, 5);
      expect(box.min.y).toBeLessThan(floor - 0.32);
      expect(bank.castShadow).toBe(false);
      expect(bank.receiveShadow).toBe(true);
      expect(bank.userData.toonSurface?.outline).toBe(false);

      const normals = bank.geometry.getAttribute('normal') as THREE.BufferAttribute;
      for (let i = 0; i < normals.count; i++) {
        // Every non-outer-skirt vertex normal points upward (+Y).
        const pos = bank.geometry.getAttribute('position') as THREE.BufferAttribute;
        if (pos.getY(i) > floor - 0.31) {
          expect(normals.getY(i)).toBeGreaterThan(0);
        }
      }
    }

    // Downward raycasts hit both banks cleanly across plateau and sloped water margin.
    for (const side of [-1, 1] as const) {
      const mesh = side < 0 ? banks.leftBank : banks.rightBank;
      const plateauRay = new THREE.Raycaster(new THREE.Vector3(side * 4.2, 2, -2), new THREE.Vector3(0, -1, 0));
      const plateauHits = plateauRay.intersectObject(mesh, false);
      expect(plateauHits.length).toBeGreaterThan(0);
      expect(plateauHits[0]!.point.y).toBeCloseTo(floor + RIVER_BANK_TOP_OFFSET, 4);

      // Even at water plane outer margin (|x| = 2.70), bank stays above slavic-wreath water (floor + 0.055).
      for (let z = -22; z <= 3; z += 1.5) {
        expect(sampleRiverBankY(side, 2.70, z, floor)).toBeGreaterThan(floor + 0.068);
      }
    }

    // Single merged shoreline pebble cluster with stone roles, vertex colors, and zero shadow casting.
    expect(banks.stoneCount).toBeGreaterThan(80);
    const pebbleBox = new THREE.Box3().setFromObject(banks.pebbles);
    expect(pebbleBox.min.z).toBeGreaterThanOrEqual(RIVER_PEBBLE_Z_MIN - 0.6);
    expect(pebbleBox.max.z).toBeLessThanOrEqual(RIVER_PEBBLE_Z_MAX + 0.6);
    expect(pebbleBox.min.y).toBeLessThan(floor);
    expect(pebbleBox.max.y).toBeGreaterThan(floor + 0.02);
    expect(banks.pebbles.castShadow).toBe(false);
    expect(banks.pebbles.receiveShadow).toBe(true);
    expect(banks.pebbles.userData.toonSurface?.outline).toBe(false);

    const pebbleMat = banks.pebbles.material as THREE.MeshStandardMaterial;
    expect(pebbleMat.vertexColors).toBe(true);
    expect(pebbleMat.userData.environmentRole).toBe('stone');
    expect(pebbleMat.userData.backdropRole).toBe('stone');
    expect(pebbleMat.userData.craftSurface).toMatchObject({ kind: 'stone' });
    expect(pebbleMat.userData.motivatedGobo).toBe(true);

    // Tone switching updates material color cleanly without mutating authored pebble vertex colors.
    const origColors = Array.from(banks.pebbles.geometry.getAttribute('color').array);
    banks.setTone('tiny-delivery');
    banks.setTone('original');
    banks.setTone('komorebi');
    expect(Array.from(banks.pebbles.geometry.getAttribute('color').array)).toEqual(origColors);

    const grassDispose = vi.spyOn(grass, 'dispose');
    const leftGeoDispose = vi.spyOn(banks.leftBank.geometry, 'dispose');
    const rightGeoDispose = vi.spyOn(banks.rightBank.geometry, 'dispose');
    const pebbleGeoDispose = vi.spyOn(banks.pebbles.geometry, 'dispose');
    const pebbleMatDispose = vi.spyOn(pebbleMat, 'dispose');

    banks.dispose();
    banks.dispose();
    expect(group.children).toHaveLength(0);
    expect(grassDispose).not.toHaveBeenCalled();
    expect(leftGeoDispose).toHaveBeenCalledOnce();
    expect(rightGeoDispose).toHaveBeenCalledOnce();
    expect(pebbleGeoDispose).toHaveBeenCalledOnce();
    expect(pebbleMatDispose).toHaveBeenCalledOnce();
    grass.dispose();
  });

  it('syncs isOnRiverGrassBank strictly to the flat meandering grassy plateau', () => {
    for (let z = -24; z <= 3; z += 0.75) {
      // River channel center never grows grass.
      expect(isOnRiverGrassBank(0, z)).toBe(false);
      expect(isOnRiverGrassBank(-1.8, z)).toBe(false);
      expect(isOnRiverGrassBank(1.8, z)).toBe(false);

      for (const side of [-1, 1] as const) {
        const crest = riverBankCrestDistance(side, z);
        // Sloped pebble shoreline stays free of meadow tufts.
        expect(isOnRiverGrassBank(side * (crest - 0.10), z)).toBe(false);
        expect(isOnRiverGrassBank(side * (crest + 0.08), z)).toBe(false);
        // Flat grassy plateau beyond inset grows grass cleanly.
        expect(isOnRiverGrassBank(side * (crest + 0.28), z)).toBe(true);
        expect(isOnRiverGrassBank(side * 5.2, z)).toBe(true);
        // Beyond outer bank boundary stays clear.
        expect(isOnRiverGrassBank(side * 7.4, z)).toBe(false);
      }
    }
  });
});

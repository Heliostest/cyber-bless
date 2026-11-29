import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { createStylizedMeadow } from "./stylized-meadow";
import {
  courtyardPathCenterX,
  courtyardPathEdgeLateral,
  courtyardPathHalfWidth,
  courtyardPathT,
  isInsideCourtyardStonePath,
} from "./courtyard-stone-path";
import { isInsideGardenPaving } from "./garden-courtyard-paving";
import { isOnRiverGrassBank, riverBankCrestDistance } from "./river-bank";

describe("a small windswept meadow", () => {
  it.each(["garden", "courtyard", "veranda", "river", "table"] as const)("keeps %s interaction space and built surfaces free of grass", kind => {
    const meadow = createStylizedMeadow({ kind, floor: 0, id: "meadow-test" });
    const mesh = meadow.mesh, matrix = new THREE.Matrix4(), point = new THREE.Vector3();
    expect(mesh.count).toBeGreaterThan(1000);
    expect(mesh.count).toBeLessThan(8000);
    let closeBayTufts = 0;
    let headlandTufts = 0;
    let nearFlankTufts = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix); point.setFromMatrixPosition(matrix);
      if (kind === "river") {
        expect(Math.abs(point.x) < 1.95 && point.z > -1.45 && point.z < 1.85).toBe(false);
        expect(isOnRiverGrassBank(point.x, point.z, 0.16)).toBe(true);
        const side: -1 | 1 = point.x < 0 ? -1 : 1;
        const crest = riverBankCrestDistance(side, point.z);
        expect(Math.abs(point.x)).toBeGreaterThan(crest + 0.16);
        if (Math.abs(point.x) < 2.68) headlandTufts++;
      }
      if (kind === "veranda") expect(Math.abs(point.x) < 6.16 && point.z > -2.58).toBe(false);
      if (kind === "table") expect(Math.abs(point.x) < 3.08 && point.z > -1.50).toBe(false);
      if (kind === "garden") expect(isInsideGardenPaving(point.x, point.z, 0.14)).toBe(false);
      if (kind === "courtyard") {
        expect(Math.abs(point.x) < 1.68 && point.z > -1.30 && point.z < 1.45).toBe(false);
        expect(isInsideCourtyardStonePath(point.x, point.z, 0.09)).toBe(false);
        if (Math.abs(point.x) < 2.4 && point.z > -2.4 && point.z < 2.8) nearFlankTufts++;
        const t = courtyardPathT(point.z), center = courtyardPathCenterX(t), half = courtyardPathHalfWidth(t);
        const side: -1 | 1 = point.x >= center ? 1 : -1;
        const maxLocalEdge = Math.abs(courtyardPathEdgeLateral(t, side));
        if (point.z < -2.4 && Math.abs(point.x - center) < half + 0.34 && Math.abs(point.x - center) > maxLocalEdge) {
          closeBayTufts++;
        }
      }
    }
    if (kind === "courtyard") {
      // Grass organically tucks into concave stone-path bays and flanks the foreground stone road.
      expect(closeBayTufts).toBeGreaterThan(4);
      expect(nearFlankTufts).toBeGreaterThan(20);
    }
    if (kind === "river") {
      // Grass hugs protruding meandering headlands while keeping recessed pebble coves clear.
      expect(headlandTufts).toBeGreaterThan(2);
    }
    meadow.dispose();
  });

  it("does not grow new instances during animation and releases all owned resources exactly once", () => {
    const meadow = createStylizedMeadow({ kind: "garden", floor: -.04, id: "spring" });
    const parent = new THREE.Group(); parent.add(meadow.mesh);
    const releases = [meadow.mesh, meadow.mesh.geometry, meadow.mesh.material, meadow.groundMap].map(resource => vi.spyOn(resource, "dispose"));
    const original = meadow.mesh.instanceMatrix.array.slice();
    meadow.update(1); meadow.update(5);
    expect(meadow.mesh.instanceMatrix.array).toEqual(original);
    meadow.dispose(); meadow.dispose();
    expect(parent.children).toHaveLength(0);
    releases.forEach(release => expect(release).toHaveBeenCalledOnce());
  });
});

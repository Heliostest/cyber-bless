import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  bakeCreviceAO,
  createCraftBoxWithJoinery,
  createCurvedStreamGeometry,
  createNaturalDrapedCord,
  createOrganicBambooCulm,
  createThrownVessel,
  sampleNaturalDrapedCurve,
  updateCurvedStream,
} from './prop-geometry';

function averageBrightness(geometry: THREE.BufferGeometry, predicate: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => boolean): number {
  const pos = geometry.getAttribute('position');
  const nor = geometry.getAttribute('normal');
  const col = geometry.getAttribute('color');
  let sum = 0;
  let count = 0;
  for (let i = 0; i < pos.count; i++) {
    if (predicate(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i))) {
      sum += (col.getX(i) + col.getY(i) + col.getZ(i)) / 3;
      count++;
    }
  }
  expect(count).toBeGreaterThan(0);
  return sum / count;
}

describe('prop geometry and crevice AO kit', () => {
  it('bakes warm purple-umber crevice AO near ground contact and interior cavities while preserving existing vertex colors', () => {
    const cylinder = new THREE.CylinderGeometry(0.12, 0.12, 0.3, 24, 8);
    cylinder.translate(0, 0.15, 0);

    // Pre-paint existing vertex colors (warm cream) to verify multiplication rather than overwrite.
    const count = cylinder.getAttribute('position').count;
    const baseColors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      baseColors[i * 3] = 0.8;
      baseColors[i * 3 + 1] = 0.7;
      baseColors[i * 3 + 2] = 0.6;
    }
    cylinder.setAttribute('color', new THREE.BufferAttribute(baseColors, 3));

    bakeCreviceAO(cylinder, { groundY: 0, groundRange: 0.08, strength: 0.45 });

    const bottomLuma = averageBrightness(cylinder, (_x, y) => y < 0.02);
    const upperLuma = averageBrightness(cylinder, (_x, y, _z, _nx, ny) => y > 0.24 && ny >= 0);

    expect(bottomLuma).toBeLessThan(upperLuma * 0.9);
    // Preserved existing color ratio: upper R remains around 0.8 (not overwritten to 1.0).
    const col = cylinder.getAttribute('color');
    const pos = cylinder.getAttribute('position');
    let checked = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0.28) {
        expect(col.getX(i)).toBeLessThanOrEqual(0.801);
        expect(col.getX(i)).toBeGreaterThan(0.75);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
    cylinder.dispose();
  });

  it('defaults to gentle warm pastel mauve-apricot crevice AO and clamps extreme darkness above near-zero black', () => {
    const defaultCyl = new THREE.CylinderGeometry(0.12, 0.12, 0.3, 20, 6);
    defaultCyl.translate(0, 0.15, 0);
    bakeCreviceAO(defaultCyl, { groundY: 0, groundRange: 0.08 });

    const bottomLuma = averageBrightness(defaultCyl, (_x, y) => y < 0.02);
    const upperLuma = averageBrightness(defaultCyl, (_x, y, _z, _nx, ny) => y > 0.24 && ny >= 0);
    // Gentler default strength (~0.17) keeps shaded bases light and pastel rather than dark mud.
    expect(bottomLuma).toBeLessThan(upperLuma);
    expect(bottomLuma).toBeGreaterThan(upperLuma * 0.85);

    // Warm pastel mauve-apricot tint (0xb59aa4) shifts shaded vertices gently toward R > B > G.
    const defCol = defaultCyl.getAttribute('color');
    const defPos = defaultCyl.getAttribute('position');
    let bottomChecked = 0;
    for (let i = 0; i < defPos.count; i++) {
      if (defPos.getY(i) < 0.005) {
        expect(defCol.getX(i)).toBeGreaterThan(defCol.getZ(i));
        expect(defCol.getZ(i)).toBeGreaterThan(defCol.getY(i));
        bottomChecked++;
      }
    }
    expect(bottomChecked).toBeGreaterThan(0);

    // Extreme caller overrides (strength: 1, black tint) never crush vertex colors to near-zero black.
    const extremeCyl = new THREE.CylinderGeometry(0.12, 0.12, 0.3, 16, 4);
    extremeCyl.translate(0, 0.15, 0);
    bakeCreviceAO(extremeCyl, { groundY: 0, groundRange: 0.08, strength: 1.0, tint: 0x000000 });
    const extCol = extremeCyl.getAttribute('color');
    let minChannel = Infinity;
    for (let i = 0; i < extCol.count; i++) {
      minChannel = Math.min(minChannel, extCol.getX(i), extCol.getY(i), extCol.getZ(i));
    }
    expect(minChannel).toBeGreaterThanOrEqual(0.239);

    defaultCyl.dispose();
    extremeCyl.dispose();
  });

  it('builds a thrown vessel with welded seam normals, valid manifold indices, wall thickness, and darkened base/interior AO', () => {
    const profile: [number, number][] = [
      [0.055, 0.0],
      [0.068, 0.02],
      [0.092, 0.075],
      [0.086, 0.125],
      [0.090, 0.145],
    ];
    const segments = 24;
    const vessel = createThrownVessel(profile, {
      segments,
      wallThickness: 0.008,
      footRing: true,
      rolledLip: true,
      bodyColor: 0xe6ece4,
      rimColor: 0xf4f0e4,
      footColor: 0xd8c3a0,
      insideColor: 0xe6ece4,
      creviceAO: true,
    });

    const pos = vessel.getAttribute('position');
    const nor = vessel.getAttribute('normal');
    const col = vessel.getAttribute('color');
    const idx = vessel.getIndex();

    expect(pos).toBeDefined();
    expect(nor).toBeDefined();
    expect(col).toBeDefined();
    expect(idx).not.toBeNull();
    expect(idx!.count).toBeGreaterThan(0);
    expect(idx!.count % 3).toBe(0);

    // Every index is in bounds and every triangle is non-degenerate.
    for (let i = 0; i < idx!.count; i += 3) {
      const a = idx!.getX(i);
      const b = idx!.getX(i + 1);
      const c = idx!.getX(i + 2);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(pos.count);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(pos.count);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThan(pos.count);
      expect(a).not.toBe(b);
      expect(b).not.toBe(c);
      expect(a).not.toBe(c);
    }

    // Welded u=0 / u=1 seam normals across every latitude row.
    const stride = segments + 1;
    const rowCount = pos.count / stride;
    expect(Number.isInteger(rowCount)).toBe(true);
    for (let r = 0; r < rowCount; r++) {
      const start = r * stride;
      const end = r * stride + segments;
      expect(nor.getX(start)).toBeCloseTo(nor.getX(end), 5);
      expect(nor.getY(start)).toBeCloseTo(nor.getY(end), 5);
      expect(nor.getZ(start)).toBeCloseTo(nor.getZ(end), 5);
      expect(pos.getX(start)).toBeCloseTo(pos.getX(end), 5);
      expect(pos.getY(start)).toBeCloseTo(pos.getY(end), 5);
      expect(pos.getZ(start)).toBeCloseTo(pos.getZ(end), 5);
    }

    // All normals are finite unit vectors.
    for (let i = 0; i < nor.count; i++) {
      const len = Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i));
      expect(Number.isFinite(len)).toBe(true);
      expect(len).toBeCloseTo(1, 3);
    }

    // Interior cavity and base are darker than the sunlit upper outer wall.
    const upperOuter = averageBrightness(vessel, (x, y, z, nx, _ny, nz) => {
      const rad = Math.hypot(x, z);
      const dot = rad > 1e-4 ? (x * nx + z * nz) / rad : 0;
      return y > 0.08 && y < 0.135 && dot > 0.5;
    });
    const deepInner = averageBrightness(vessel, (x, y, z, nx, _ny, nz) => {
      const rad = Math.hypot(x, z);
      const dot = rad > 1e-4 ? (x * nx + z * nz) / rad : 0;
      return y < 0.075 && y > 0.012 && dot < -0.5;
    });
    expect(deepInner).toBeLessThan(upperOuter * 0.92);

    // Supports disabling footRing, rolledLip, and creviceAO cleanly.
    const plain = createThrownVessel(profile, { footRing: false, rolledLip: false, creviceAO: false });
    expect(plain.getAttribute('position').count).toBeGreaterThan(0);
    expect(plain.getIndex()!.count).toBeGreaterThan(0);

    vessel.dispose();
    plain.dispose();
  });

  it('creates and updates a parabolic gravity-curved liquid stream with tapering radius, shimmer, and welded seam normals', () => {
    const radial = 10;
    const tubular = 16;
    const stream = createCurvedStreamGeometry(radial, tubular);

    const start = new THREE.Vector3(0, 0.32, 0);
    const end = new THREE.Vector3(0.18, 0.0, 0.04);

    updateCurvedStream(stream, start, end, {
      startRadius: 0.012,
      endRadius: 0.004,
      sag: 0.07,
      time: 0.25,
      flow: 1.0,
    });

    const pos = stream.getAttribute('position');
    const nor = stream.getAttribute('normal');
    const stride = radial + 1;

    // Helper to compute ring center and average radius for ring index i.
    const ringStats = (ringIndex: number) => {
      const center = new THREE.Vector3();
      for (let j = 0; j < radial; j++) {
        const idx = ringIndex * stride + j;
        center.x += pos.getX(idx);
        center.y += pos.getY(idx);
        center.z += pos.getZ(idx);
      }
      center.divideScalar(radial);
      let avgR = 0;
      for (let j = 0; j < radial; j++) {
        const idx = ringIndex * stride + j;
        avgR += Math.hypot(pos.getX(idx) - center.x, pos.getY(idx) - center.y, pos.getZ(idx) - center.z);
      }
      return { center, avgR: avgR / radial };
    };

    const startRing = ringStats(0);
    const midRing = ringStats(tubular / 2);
    const endRing = ringStats(tubular);

    expect(startRing.center.distanceTo(start)).toBeLessThan(1e-4);
    expect(endRing.center.distanceTo(end)).toBeLessThan(1e-4);

    // Gravity arc lifts midpoint above the straight chord by sag (0.07).
    const chordMidY = (start.y + end.y) * 0.5;
    expect(midRing.center.y).toBeCloseTo(chordMidY + 0.07, 4);

    // Radius tapers naturally from spout to impact.
    expect(startRing.avgR).toBeCloseTo(0.012, 4);
    expect(endRing.avgR).toBeCloseTo(0.004, 4);
    expect(startRing.avgR).toBeGreaterThan(endRing.avgR * 2.5);

    // Seam normals welded at u=0 / u=1 for every ring.
    for (let i = 0; i <= tubular; i++) {
      const a = i * stride;
      const b = i * stride + radial;
      expect(nor.getX(a)).toBeCloseTo(nor.getX(b), 5);
      expect(nor.getY(a)).toBeCloseTo(nor.getY(b), 5);
      expect(nor.getZ(a)).toBeCloseTo(nor.getZ(b), 5);
    }

    // Advancing time produces subtle surface shimmer on interior rings without moving endpoints.
    const midBefore = midRing.avgR;
    updateCurvedStream(stream, start, end, {
      startRadius: 0.012,
      endRadius: 0.004,
      sag: 0.07,
      time: 0.36,
      flow: 1.0,
    });
    const midAfter = ringStats(tubular / 2).avgR;
    expect(Math.abs(midAfter - midBefore)).toBeGreaterThan(1e-5);
    expect(ringStats(0).center.distanceTo(start)).toBeLessThan(1e-4);
    expect(ringStats(tubular).center.distanceTo(end)).toBeLessThan(1e-4);

    stream.dispose();
  });

  function assertValidManifoldGeometry(geometry: THREE.BufferGeometry, radialSegs?: number) {
    const pos = geometry.getAttribute('position');
    const nor = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    const idx = geometry.getIndex();

    expect(pos).toBeDefined();
    expect(nor).toBeDefined();
    expect(uv).toBeDefined();
    expect(idx).not.toBeNull();
    expect(idx!.count).toBeGreaterThan(0);
    expect(idx!.count % 3).toBe(0);

    // Every vertex position, normal, and UV is finite; every normal is unit-length.
    for (let i = 0; i < pos.count; i++) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
      expect(Number.isFinite(uv.getX(i))).toBe(true);
      expect(Number.isFinite(uv.getY(i))).toBe(true);
      const nLen = Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i));
      expect(Number.isFinite(nLen)).toBe(true);
      expect(nLen).toBeCloseTo(1, 3);
    }

    // Every triangle has in-bounds distinct indices and non-zero area.
    for (let i = 0; i < idx!.count; i += 3) {
      const a = idx!.getX(i);
      const b = idx!.getX(i + 1);
      const c = idx!.getX(i + 2);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(pos.count);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(pos.count);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThan(pos.count);
      expect(a).not.toBe(b);
      expect(b).not.toBe(c);
      expect(a).not.toBe(c);

      const ux = pos.getX(b) - pos.getX(a);
      const uy = pos.getY(b) - pos.getY(a);
      const uz = pos.getZ(b) - pos.getZ(a);
      const vx = pos.getX(c) - pos.getX(a);
      const vy = pos.getY(c) - pos.getY(a);
      const vz = pos.getZ(c) - pos.getZ(a);
      const areaSq =
        (uy * vz - uz * vy) ** 2 + (uz * vx - ux * vz) ** 2 + (ux * vy - uy * vx) ** 2;
      expect(areaSq).toBeGreaterThan(1e-18);
    }

    if (radialSegs !== undefined) {
      const stride = radialSegs + 1;
      const rows = pos.count / stride;
      expect(Number.isInteger(rows)).toBe(true);
      for (let r = 0; r < rows; r++) {
        const s = r * stride;
        const e = r * stride + radialSegs;
        expect(pos.getX(s)).toBeCloseTo(pos.getX(e), 5);
        expect(pos.getY(s)).toBeCloseTo(pos.getY(e), 5);
        expect(pos.getZ(s)).toBeCloseTo(pos.getZ(e), 5);
        expect(nor.getX(s)).toBeCloseTo(nor.getX(e), 5);
        expect(nor.getY(s)).toBeCloseTo(nor.getY(e), 5);
        expect(nor.getZ(s)).toBeCloseTo(nor.getZ(e), 5);
      }
    }
  }

  it('builds an arched, tapered organic bamboo culm with double-ring nodal ridges, sheath-scar grooves, caps, and botanical vertex colors', () => {
    const radialSegments = 20;
    const culm = createOrganicBambooCulm({
      height: 2.2,
      baseRadius: 0.054,
      tipRadius: 0.028,
      arch: 0.24,
      archDirection: [0.6, 0.8],
      nodes: 5,
      nodeRidgeGain: 1.0,
      radialSegments,
      tubularSegments: 64,
      vertexColors: true,
    });
    assertValidManifoldGeometry(culm, radialSegments);

    const pos = culm.getAttribute('position');
    const nor = culm.getAttribute('normal');
    const col = culm.getAttribute('color');
    expect(col).toBeDefined();

    const stride = radialSegments + 1;
    const rowCount = pos.count / stride;

    const ringStats = (rowIndex: number) => {
      const center = new THREE.Vector3();
      for (let j = 0; j < radialSegments; j++) {
        const idx = rowIndex * stride + j;
        center.x += pos.getX(idx);
        center.y += pos.getY(idx);
        center.z += pos.getZ(idx);
      }
      center.divideScalar(radialSegments);
      let avgR = 0;
      for (let j = 0; j < radialSegments; j++) {
        const idx = rowIndex * stride + j;
        avgR += Math.hypot(
          pos.getX(idx) - center.x,
          pos.getY(idx) - center.y,
          pos.getZ(idx) - center.z,
        );
      }
      return { center, avgR: avgR / radialSegments };
    };

    // Watertight caps at exact root (0,0,0) and arched tip along [0.6, 0.8].
    const botPole = ringStats(0);
    const topPole = ringStats(rowCount - 1);
    expect(botPole.avgR).toBeCloseTo(0, 6);
    expect(topPole.avgR).toBeCloseTo(0, 6);
    expect(botPole.center.distanceTo(new THREE.Vector3(0, 0, 0))).toBeLessThan(1e-5);
    expect(topPole.center.x).toBeCloseTo(0.24 * 0.6, 3);
    expect(topPole.center.y).toBeCloseTo(2.2, 3);
    expect(topPole.center.z).toBeCloseTo(0.24 * 0.8, 3);
    expect(nor.getY(0)).toBeLessThan(-0.9);
    expect(nor.getY((rowCount - 1) * stride)).toBeGreaterThan(0.7);

    // Root-to-tip taper & outward normals along culm body.
    const lowWall = ringStats(2);
    const highWall = ringStats(rowCount - 3);
    expect(lowWall.avgR).toBeCloseTo(0.054, 2);
    expect(highWall.avgR).toBeCloseTo(0.028, 2);
    expect(lowWall.avgR).toBeGreaterThan(highWall.avgR * 1.7);

    // Compare against smooth nodeless culm to confirm double-ring nodal collars + sheath-scar groove.
    const smoothCulm = createOrganicBambooCulm({
      height: 2.2,
      baseRadius: 0.054,
      tipRadius: 0.028,
      arch: 0.24,
      archDirection: [0.6, 0.8],
      nodes: 5,
      nodeRidgeGain: 0,
      radialSegments,
      tubularSegments: 64,
      vertexColors: false,
    });
    assertValidManifoldGeometry(smoothCulm, radialSegments);
    expect(smoothCulm.getAttribute('color')).toBeUndefined();

    // Measure radial profile ratios across wall rows: should exhibit local peaks (>1.08)
    // and interior grooves between double rings.
    const uv = culm.getAttribute('uv');
    const wallRatios: { v: number; ratio: number }[] = [];
    for (let r = 3; r < rowCount - 3; r++) {
      const v = uv.getY(r * stride);
      const expectedTaper = 0.054 + (0.028 - 0.054) * Math.pow(v, 0.88);
      wallRatios.push({ v, ratio: ringStats(r).avgR / expectedTaper });
    }
    // Count distinct strong peaks (> 1.06): 5 nodes * 2 rings (lower + upper) = 10 local peaks.
    let localPeaks = 0;
    const upperPeakVs: number[] = [];
    for (let i = 1; i < wallRatios.length - 1; i++) {
      const prev = wallRatios[i - 1]!.ratio;
      const cur = wallRatios[i]!.ratio;
      const next = wallRatios[i + 1]!.ratio;
      if (cur > prev && cur > next && cur > 1.06) {
        localPeaks++;
        if (cur > 1.11) upperPeakVs.push(wallRatios[i]!.v);
      }
    }
    expect(localPeaks).toBe(10);
    expect(upperPeakVs).toHaveLength(5);

    // Realistic internode rhythm: mid-culm internode is longer than base and tip internodes.
    const baseInternode = upperPeakVs[0]!;
    const midInternode = upperPeakVs[2]! - upperPeakVs[1]!;
    const tipInternode = 1 - upperPeakVs[4]!;
    expect(midInternode).toBeGreaterThan(baseInternode);
    expect(midInternode).toBeGreaterThan(tipInternode);

    // Botanical vertex color modulation varies around circumference (fiber striation) and along height.
    let minLuma = Infinity;
    let maxLuma = -Infinity;
    for (let i = 0; i < col.count; i++) {
      const luma = (col.getX(i) + col.getY(i) + col.getZ(i)) / 3;
      if (luma < minLuma) minLuma = luma;
      if (luma > maxLuma) maxLuma = luma;
    }
    expect(maxLuma - minLuma).toBeGreaterThan(0.08);

    // Supports explicit custom 3D waypoints and straight nodeless culms.
    const waypoints = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.15, 0.7, -0.05),
      new THREE.Vector3(-0.08, 1.5, 0.12),
    ];
    const customCulm = createOrganicBambooCulm({ waypoints, nodes: 3, radialSegments: 14 });
    assertValidManifoldGeometry(customCulm, 14);
    const customPos = customCulm.getAttribute('position');
    expect(customPos.getX(0)).toBeCloseTo(0, 4);
    expect(customPos.getY(customPos.count - 1)).toBeCloseTo(1.5, 2);

    const straightCulm = createOrganicBambooCulm({ arch: 0, nodes: 0, radialSegments: 12 });
    assertValidManifoldGeometry(straightCulm, 12);
    expect(() => createOrganicBambooCulm({ waypoints: [new THREE.Vector3()] })).toThrow();

    culm.dispose();
    smoothCulm.dispose();
    customCulm.dispose();
    straightCulm.dispose();
  });

  it('builds rabbeted craft boxes (base, lid, solid) with plinth shadow grooves, interior wells, bevels, and crevice AO', () => {
    const base = createCraftBoxWithJoinery({
      width: 0.8,
      height: 0.18,
      depth: 0.56,
      bevelRadius: 0.018,
      wallThickness: 0.042,
      hollow: true,
      part: 'base',
      rabbetHeight: 0.026,
      rabbetInset: 0.02,
      footRecess: 0.02,
      footHeight: 0.022,
      creviceAO: true,
    });
    assertValidManifoldGeometry(base);

    const bbox = base.boundingBox!;
    expect(bbox.min.x).toBeCloseTo(-0.4, 4);
    expect(bbox.max.x).toBeCloseTo(0.4, 4);
    expect(bbox.min.y).toBeCloseTo(0, 4);
    expect(bbox.max.y).toBeCloseTo(0.18, 4);
    expect(bbox.min.z).toBeCloseTo(-0.28, 4);
    expect(bbox.max.z).toBeCloseTo(0.28, 4);

    const pos = base.getAttribute('position');
    const nor = base.getAttribute('normal');
    const col = base.getAttribute('color');
    expect(col).toBeDefined();

    // Verify plinth recess (< width/2), mid body (= width/2), and top rabbet lip (< width/2).
    let plinthMaxX = 0;
    let bodyMaxX = 0;
    let rabbetMaxX = 0;
    let innerFloorVertices = 0;
    let inwardWallVertices = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const nx = nor.getX(i);
      const ny = nor.getY(i);
      const nz = nor.getZ(i);
      const ax = Math.abs(x);
      if (y < 0.018) plinthMaxX = Math.max(plinthMaxX, ax);
      if (y > 0.05 && y < 0.13) bodyMaxX = Math.max(bodyMaxX, ax);
      if (y > 0.16) rabbetMaxX = Math.max(rabbetMaxX, ax);
      if (ny > 0.9 && y > 0.02 && y < 0.12 && ax < 0.34 && Math.abs(z) < 0.22) {
        innerFloorVertices++;
      }
      const rad = Math.hypot(x, z);
      if (rad > 0.05 && (x * nx + z * nz) / rad < -0.5 && y > 0.04 && y < 0.16) {
        inwardWallVertices++;
      }
    }
    expect(plinthMaxX).toBeCloseTo(0.4 - 0.02, 3);
    expect(bodyMaxX).toBeCloseTo(0.4, 3);
    expect(rabbetMaxX).toBeCloseTo(0.4 - 0.02, 2);
    expect(innerFloorVertices).toBeGreaterThan(10);
    expect(inwardWallVertices).toBeGreaterThan(20);

    // Crevice AO darkens plinth shadow groove and interior cavity relative to exposed upper outer walls.
    const exposedOuterLuma = averageBrightness(
      base,
      (x, y, z, nx, _ny, nz) => {
        const rad = Math.hypot(x, z);
        return rad > 0.25 && (x * nx + z * nz) / rad > 0.5 && y > 0.08 && y < 0.145;
      },
    );
    const plinthGrooveLuma = averageBrightness(
      base,
      (_x, y) => y >= 0.018 && y <= 0.024,
    );
    const interiorWellLuma = averageBrightness(
      base,
      (x, y, z, nx, _ny, nz) => {
        const rad = Math.hypot(x, z);
        return rad > 0.05 && (x * nx + z * nz) / rad < -0.5 && y > 0.03 && y < 0.12;
      },
    );
    expect(plinthGrooveLuma).toBeLessThan(exposedOuterLuma * 0.88);
    expect(interiorWellLuma).toBeLessThan(exposedOuterLuma * 0.88);

    // Lid with matching female rabbet skirt + subtly domed crown, plus solid lid and solid block modes.
    const lid = createCraftBoxWithJoinery({
      width: 0.8,
      height: 0.09,
      depth: 0.56,
      part: 'lid',
      hollow: true,
      rabbetHeight: 0.022,
      rabbetInset: 0.02,
      creviceAO: true,
    });
    assertValidManifoldGeometry(lid);
    expect(lid.boundingBox!.max.y).toBeCloseTo(0.09, 4);
    expect(lid.boundingBox!.min.y).toBeCloseTo(0, 4);
    // Crown center rises above outer bevel shoulder (subtly domed).
    const lidPos = lid.getAttribute('position');
    let outerCrownEdgeY = 0;
    let centerCrownY = 0;
    for (let i = 0; i < lidPos.count; i++) {
      const x = Math.abs(lidPos.getX(i));
      const y = lidPos.getY(i);
      const z = Math.abs(lidPos.getZ(i));
      if (x < 1e-4 && z < 1e-4 && y > centerCrownY) centerCrownY = y;
      if (x > 0.36 && y > outerCrownEdgeY) outerCrownEdgeY = y;
    }
    expect(centerCrownY).toBeGreaterThan(outerCrownEdgeY + 0.002);

    const solidLid = createCraftBoxWithJoinery({ part: 'lid', hollow: false, creviceAO: false });
    assertValidManifoldGeometry(solidLid);
    expect(solidLid.getAttribute('color')).toBeUndefined();

    const solidBlock = createCraftBoxWithJoinery({
      width: 0.3,
      height: 0.05,
      depth: 0.2,
      bevelRadius: 0.03,
      wallThickness: 0.05,
      part: 'solid',
      creviceAO: false,
    });
    assertValidManifoldGeometry(solidBlock);
    expect(solidBlock.getAttribute('color')).toBeUndefined();

    base.dispose();
    lid.dispose();
    solidLid.dispose();
    solidBlock.dispose();
  });

  it('samples natural catenary draped curves with smooth floorY resting and builds twisted cords with whipping collars', () => {
    // 1. Unsupported span sags naturally below straight chord.
    const hangingCurve = sampleNaturalDrapedCurve({
      points: [
        [-0.4, 0.5, 0],
        [0.4, 0.5, 0],
      ],
      radius: 0.012,
      sag: 0.09,
    });
    expect(hangingCurve).toBeInstanceOf(THREE.CatmullRomCurve3);
    const midPt = hangingCurve.getPointAt(0.5);
    expect(midPt.y).toBeCloseTo(0.5 - 0.09, 2);

    // 2. Floor-resting span settles cleanly onto floorY + radius without dipping underground or kinking.
    const floorY = 0.05;
    const radius = 0.014;
    const floorCurve = sampleNaturalDrapedCurve({
      points: [
        new THREE.Vector3(-0.45, 0.28, 0),
        new THREE.Vector3(0.0, 0.04, 0.06),
        new THREE.Vector3(0.45, 0.26, -0.04),
      ],
      radius,
      sag: 0.14,
      floorY,
    });
    let minCurveY = Infinity;
    let prevTan: THREE.Vector3 | null = null;
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const p = floorCurve.getPointAt(t);
      const tan = floorCurve.getTangentAt(t);
      if (p.y < minCurveY) minCurveY = p.y;
      if (prevTan) {
        // Smooth tangent evolution (no sharp V-kink at floor contact).
        expect(prevTan.dot(tan)).toBeGreaterThan(0.95);
      }
      prevTan = tan;
    }
    expect(minCurveY).toBeGreaterThanOrEqual(floorY + radius - 2e-4);

    // 3. Draped cord mesh honors floorY, hemispherical caps, plyTwist, and whippingEnds options.
    const radialSegments = 10;
    const draped = createNaturalDrapedCord({
      points: [
        [-0.35, 0.22, 0],
        [0.0, 0.08, 0.05],
        [0.35, 0.22, -0.02],
      ],
      radius,
      sag: 0.12,
      floorY,
      tubularSegments: 64,
      radialSegments,
      plyTwist: 18,
      whippingEnds: { start: true, end: false, radiusScale: 1.32 },
    });
    assertValidManifoldGeometry(draped, radialSegments);
    expect(draped.boundingBox!.min.y).toBeGreaterThanOrEqual(floorY - 1e-4);

    // Inspect start whipping collar vs end (disabled) and plyTwist modulation.
    const stride = radialSegments + 1;
    const pos = draped.getAttribute('position');
    const rowCount = pos.count / stride;
    const ringRadius = (rIdx: number) => {
      const c = new THREE.Vector3();
      for (let j = 0; j < radialSegments; j++) {
        const idx = rIdx * stride + j;
        c.x += pos.getX(idx);
        c.y += pos.getY(idx);
        c.z += pos.getZ(idx);
      }
      c.divideScalar(radialSegments);
      let sum = 0;
      let minD = Infinity;
      let maxD = 0;
      for (let j = 0; j < radialSegments; j++) {
        const idx = rIdx * stride + j;
        const d = Math.hypot(pos.getX(idx) - c.x, pos.getY(idx) - c.y, pos.getZ(idx) - c.z);
        sum += d;
        if (d < minD) minD = d;
        if (d > maxD) maxD = d;
      }
      return { avg: sum / radialSegments, spread: maxD - minD };
    };

    // Hemispherical cap poles close to radius 0 at both ends.
    expect(ringRadius(0).avg).toBeCloseTo(0, 6);
    expect(ringRadius(rowCount - 1).avg).toBeCloseTo(0, 6);

    // Start sleeve is visibly enlarged (~1.32x radius) while disabled end stays near nominal radius.
    let startSleeveMax = 0;
    for (let r = 4; r < Math.floor(rowCount * 0.22); r++) {
      startSleeveMax = Math.max(startSleeveMax, ringRadius(r).avg);
    }
    let endRegionMax = 0;
    for (let r = Math.floor(rowCount * 0.78); r < rowCount - 4; r++) {
      endRegionMax = Math.max(endRegionMax, ringRadius(r).avg);
    }
    expect(startSleeveMax).toBeGreaterThan(radius * 1.24);
    expect(endRegionMax).toBeLessThan(radius * 1.12);

    // Mid-cord exhibits radial plyTwist modulation vs smooth untwisted cord.
    const midSpreadTwisted = ringRadius(Math.floor(rowCount * 0.5)).spread;
    const untwisted = createNaturalDrapedCord({
      points: [
        [-0.35, 0.22, 0],
        [0.0, 0.08, 0.05],
        [0.35, 0.22, -0.02],
      ],
      radius,
      sag: 0.12,
      floorY,
      tubularSegments: 48,
      radialSegments,
      plyTwist: 0,
      whippingEnds: false,
    });
    assertValidManifoldGeometry(untwisted, radialSegments);
    const uPos = untwisted.getAttribute('position');
    const uRow = Math.floor((uPos.count / stride) * 0.5);
    const uc = new THREE.Vector3();
    for (let j = 0; j < radialSegments; j++) {
      const idx = uRow * stride + j;
      uc.x += uPos.getX(idx);
      uc.y += uPos.getY(idx);
      uc.z += uPos.getZ(idx);
    }
    uc.divideScalar(radialSegments);
    let uMin = Infinity;
    let uMax = 0;
    for (let j = 0; j < radialSegments; j++) {
      const idx = uRow * stride + j;
      const d = Math.hypot(uPos.getX(idx) - uc.x, uPos.getY(idx) - uc.y, uPos.getZ(idx) - uc.z);
      if (d < uMin) uMin = d;
      if (d > uMax) uMax = d;
    }
    expect(midSpreadTwisted).toBeGreaterThan((uMax - uMin) + radius * 0.08);

    // Handles purely vertical cords cleanly and rejects < 2 waypoints.
    const vertical = createNaturalDrapedCord({
      points: [
        [0, 0.6, 0],
        [0, 0.0, 0],
      ],
      radius: 0.01,
      sag: 0.05,
    });
    assertValidManifoldGeometry(vertical, 10);
    expect(() => sampleNaturalDrapedCurve({ points: [[0, 0, 0]] })).toThrow();
    expect(() => createNaturalDrapedCord({ points: [[0, 0, 0]] })).toThrow();

    draped.dispose();
    untwisted.dispose();
    vertical.dispose();
  });
});

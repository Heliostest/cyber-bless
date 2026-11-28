import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  DRAMATIC_STUDIO_ENV_HEIGHT,
  DRAMATIC_STUDIO_ENV_WIDTH,
  DRAMATIC_STUDIO_KEY_DIR,
  DRAMATIC_STUDIO_RIM_DIR,
  createDramaticStudioEnvData,
  getDramaticStudioEnv,
} from './dramatic-studio-env';

function sampleDirection(
  data: Float32Array,
  rawDir: readonly [number, number, number],
  width = DRAMATIC_STUDIO_ENV_WIDTH,
  height = DRAMATIC_STUDIO_ENV_HEIGHT,
): [number, number, number] {
  const len = Math.hypot(rawDir[0], rawDir[1], rawDir[2]) || 1;
  const dx = rawDir[0] / len;
  const dy = rawDir[1] / len;
  const dz = rawDir[2] / len;
  const u = Math.atan2(dz, dx) / (Math.PI * 2) + 0.5;
  const v = Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI + 0.5;
  const x = Math.min(width - 1, Math.max(0, Math.floor(u * width)));
  const y = Math.min(height - 1, Math.max(0, Math.floor(v * height)));
  const offset = (y * width + x) * 4;
  return [data[offset], data[offset + 1], data[offset + 2]];
}

function luma(rgb: readonly [number, number, number]): number {
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

describe('dramatic studio environment reflection map', () => {
  it('caches one shared day and one shared night 128x64 HDR equirectangular singleton and guards disposal', () => {
    const dayA = getDramaticStudioEnv(false);
    const dayB = getDramaticStudioEnv();
    const nightA = getDramaticStudioEnv(true);
    const nightB = getDramaticStudioEnv(true);

    expect(dayA).toBe(dayB);
    expect(nightA).toBe(nightB);
    expect(dayA).not.toBe(nightA);

    for (const [texture, isNight] of [[dayA, false], [nightA, true]] as const) {
      expect(texture).toBeInstanceOf(THREE.DataTexture);
      expect(texture.image.width).toBe(128);
      expect(texture.image.height).toBe(64);
      expect(texture.type).toBe(THREE.FloatType);
      expect(texture.format).toBe(THREE.RGBAFormat);
      expect(texture.colorSpace).toBe(THREE.LinearSRGBColorSpace);
      expect(texture.mapping).toBe(THREE.EquirectangularReflectionMapping);
      expect(texture.wrapS).toBe(THREE.RepeatWrapping);
      expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping);
      expect(texture.minFilter).toBe(THREE.LinearFilter);
      expect(texture.magFilter).toBe(THREE.LinearFilter);
      expect(texture.userData.sharedStudioEnv).toBe(true);
      expect(texture.userData.dramaticStudioNight).toBe(isNight);

      const bytes = (texture.image.data as Float32Array).byteLength;
      expect(bytes).toBe(128 * 64 * 4 * 4);
      expect(bytes).toBeLessThan(256 * 1024);

      const onDispose = vi.fn();
      texture.addEventListener('dispose', onDispose);
      texture.dispose();
      expect(onDispose).not.toHaveBeenCalled();
    }
  });

  it('generates deterministic finite daylight data with milky cream key band, soft pastel rim, lifted cream-apricot surround, and butter-wood bounce', () => {
    const dataA = createDramaticStudioEnvData(false);
    const dataB = createDramaticStudioEnvData(false);
    expect(dataA).toEqual(dataB);

    let peakR = 0;
    let peakG = 0;
    let peakB = 0;
    for (let i = 0; i < dataA.length; i += 4) {
      expect(Number.isFinite(dataA[i])).toBe(true);
      expect(Number.isFinite(dataA[i + 1])).toBe(true);
      expect(Number.isFinite(dataA[i + 2])).toBe(true);
      expect(dataA[i]).toBeGreaterThanOrEqual(0);
      expect(dataA[i + 1]).toBeGreaterThanOrEqual(0);
      expect(dataA[i + 2]).toBeGreaterThanOrEqual(0);
      expect(dataA[i + 3]).toBe(1);
      if (dataA[i] > peakR) peakR = dataA[i];
      if (dataA[i + 1] > peakG) peakG = dataA[i + 1];
      if (dataA[i + 2] > peakB) peakB = dataA[i + 2];
    }

    // Soft milky cream window key peaks gently in [0.90, 1.08] instead of harsh 1.85 studio glare
    const keyRgb = sampleDirection(dataA, DRAMATIC_STUDIO_KEY_DIR.day);
    expect(peakR).toBeGreaterThanOrEqual(0.90);
    expect(peakR).toBeLessThanOrEqual(1.08);
    expect(keyRgb[0]).toBeGreaterThanOrEqual(0.90);
    expect(keyRgb[0]).toBeLessThanOrEqual(1.08);
    expect(keyRgb[0]).toBeGreaterThan(keyRgb[1]);
    expect(keyRgb[1]).toBeGreaterThan(keyRgb[2]);

    // Opposite upper-back soft sky-celadon pastel rim band (blue > green > red)
    const rimRgb = sampleDirection(dataA, DRAMATIC_STUDIO_RIM_DIR.day);
    expect(rimRgb[2]).toBeGreaterThan(rimRgb[1]);
    expect(rimRgb[1]).toBeGreaterThan(rimRgb[0]);
    expect(luma(rimRgb)).toBeGreaterThan(0.32);
    expect(luma(rimRgb)).toBeLessThan(0.55);

    // Lifted creamy milk-apricot surround (~0.18–0.26 linear) prevents dark KeyShot reflections
    const surroundRgb = sampleDirection(dataA, [0.0, 0.25, -1.0]);
    expect(luma(surroundRgb)).toBeGreaterThanOrEqual(0.18);
    expect(luma(surroundRgb)).toBeLessThanOrEqual(0.26);

    // Warm butter-apricot table bounce below equator (red > green > blue)
    const bounceRgb = sampleDirection(dataA, [-0.5, -0.45, 0.65]);
    expect(bounceRgb[0]).toBeGreaterThan(bounceRgb[1]);
    expect(bounceRgb[1]).toBeGreaterThan(bounceRgb[2]);
    expect(luma(bounceRgb)).toBeGreaterThan(0.22);
    expect(luma(bounceRgb)).toBeLessThan(0.34);
  });

  it('generates soft lilac-lavender night studio data with creamy peach flame band and periwinkle moon rim', () => {
    const data = createDramaticStudioEnvData(true);

    for (let i = 0; i < data.length; i += 4) {
      expect(Number.isFinite(data[i])).toBe(true);
      expect(data[i]).toBeGreaterThanOrEqual(0);
      expect(data[i + 3]).toBe(1);
    }

    // Soft lilac-lavender night surround (~0.12–0.20 linear, blue-violet > red, no dead black)
    const surroundRgb = sampleDirection(data, [0.0, 0.4, -1.0]);
    expect(surroundRgb[2]).toBeGreaterThan(surroundRgb[0]);
    expect(luma(surroundRgb)).toBeGreaterThanOrEqual(0.12);
    expect(luma(surroundRgb)).toBeLessThanOrEqual(0.20);

    // Low-angle creamy peach warm window band (~0.92–1.08 peak)
    const flameRgb = sampleDirection(data, DRAMATIC_STUDIO_KEY_DIR.night);
    expect(flameRgb[0]).toBeGreaterThanOrEqual(0.92);
    expect(flameRgb[0]).toBeLessThanOrEqual(1.08);
    expect(flameRgb[0]).toBeGreaterThan(flameRgb[1]);
    expect(flameRgb[1]).toBeGreaterThan(flameRgb[2]);

    // Upper-right periwinkle-lilac moonlight rim band (blue > green > red)
    const moonRgb = sampleDirection(data, DRAMATIC_STUDIO_RIM_DIR.night);
    expect(moonRgb[2]).toBeGreaterThan(moonRgb[1]);
    expect(moonRgb[1]).toBeGreaterThan(moonRgb[0]);
    expect(luma(moonRgb)).toBeGreaterThan(0.32);
    expect(luma(moonRgb)).toBeLessThan(0.56);
  });
});

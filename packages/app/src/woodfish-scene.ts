import { finishCushion, finishWoodfish } from "./woodfish-finish";
import { translate as tr } from '@wbr/i18n';
import * as THREE from "three";
import { DEFAULT_PARAMETERS, type RenderStyleId } from "@wbr/content";
import { acquireWarmWebGLRenderer, type SceneEngine, type SceneMountOptions } from "@wbr/scene-runtime";
import type { WoodfishContext, WoodfishController } from "./scene-engines";
import { animate, createTimeline } from "animejs";
import { swingPose } from "./woodfish-motion";
import { parseWoodfishModel } from "./woodfish-model";
import { applyCraftSurface } from "@wbr/scene-runtime/craft-surfaces";
import { createDebugRenderStyle } from "@wbr/scene-runtime/debug-render-style";
import { debugStyles } from "@wbr/scene-runtime/debug-styles";
import { addInteractionCue } from "@wbr/scenes";
type Options = WoodfishContext & SceneMountOptions;
type WoodCalibration = {
    base: readonly [number, number, number];
    latewood: readonly [number, number, number];
    earlywood: readonly [number, number, number];
    grainContrast: number;
    chromaRetention: number;
};
// Creamy honey-apricot blonde wood calibration (product art rendering, not a wood-species claim).
export const BODY_WOOD_CALIBRATION: WoodCalibration = {
    base: [0.84, 0.64, 0.45],
    latewood: [0.74, 0.53, 0.36],
    earlywood: [0.93, 0.77, 0.59],
    grainContrast: 0.58,
    chromaRetention: 0.14,
};
export const MALLET_WOOD_CALIBRATION: WoodCalibration = {
    base: [0.86, 0.68, 0.50],
    latewood: [0.77, 0.58, 0.41],
    earlywood: [0.94, 0.80, 0.63],
    grainContrast: 0.45,
    chromaRetention: 0.12,
};
export const MALLET_HEAD_CALIBRATION: WoodCalibration = {
    base: [0.64, 0.44, 0.32],
    latewood: [0.54, 0.36, 0.26],
    earlywood: [0.74, 0.54, 0.41],
    grainContrast: 0.38,
    chromaRetention: 0.10,
};
const MASK_GRID_SIZE = 256;
type SpatialMaskGrid = {
    size: number;
    data: Float32Array; // 3 channels per texel
};
function smoothstep01(edge0: number, edge1: number, x: number): number {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}
/**
 * Rasterizes 3D geometry-space craft masks (crown strike-zone patina, hollow resonance
 * cavity, lower belly tone; or mallet striker head, collar, grip) into the mesh's UV grid
 * once at load time, with 3-pass border dilation so UV seams remain completely clean.
 */
function rasterizeWoodfishSpatialMasks(
    geometry: THREE.BufferGeometry,
    part: "body" | "mallet",
    flipY: boolean,
): SpatialMaskGrid | null {
    const pos = geometry.getAttribute("position");
    const norm = geometry.getAttribute("normal");
    const uv = geometry.getAttribute("uv");
    if (!pos || !norm || !uv)
        return null;
    const size = MASK_GRID_SIZE;
    const nCells = size * size;
    const sums = new Float32Array(nCells * 3);
    const weights = new Float32Array(nCells);
    const vCount = pos.count;
    const vMask = new Float32Array(vCount * 3);
    for (let i = 0; i < vCount; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const nx = norm.getX(i), ny = norm.getY(i), nz = norm.getZ(i);
        if (part === "body") {
            const rx = x + 0.10, ry = y - 0.02, rz = z;
            const rLen = Math.hypot(rx, ry, rz) || 1;
            const radDot = (rx * nx + ry * ny + rz * nz) / rLen;
            // Upper crown strike dome: smooth burnished mirror-patina zone across top dome.
            const crownEll = Math.hypot((x + 0.06) / 0.72, z / 0.68);
            const crownDome = (1 - smoothstep01(0.32, 1.04, crownEll))
                * smoothstep01(0.24, 0.78, y)
                * smoothstep01(0.26, 0.78, ny)
                * smoothstep01(0.10, 0.45, radDot);
            // Hollow resonance cavity & carved slit / eye recesses: inward-facing walls + recessed undercut.
            const inward = 1 - smoothstep01(-0.34, 0.10, radDot);
            const slitZone = smoothstep01(-0.78, -0.45, y) * (1 - smoothstep01(0.28, 0.65, y))
                * (1 - smoothstep01(0.15, 0.55, radDot)) * 0.42;
            const cavity = THREE.MathUtils.clamp(Math.max(inward, slitZone), 0, 1);
            // Subtle aged wood depth toward the lower belly & tail.
            const belly = smoothstep01(0.35, -0.78, y);
            vMask[i * 3] = crownDome;
            vMask[i * 3 + 1] = cavity;
            vMask[i * 3 + 2] = belly;
        }
        else {
            const r = Math.hypot(x, y, z);
            const head = 1 - smoothstep01(0.242, 0.278, r);
            const collarDist = (r - 0.268) / 0.024;
            const collar = Math.exp(-collarDist * collarDist);
            const grip = smoothstep01(0.34, 0.54, r) * (1 - smoothstep01(0.88, 1.18, r));
            vMask[i * 3] = head;
            vMask[i * 3 + 1] = collar;
            vMask[i * 3 + 2] = grip;
        }
    }
    const index = geometry.getIndex();
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(vCount / 3);
    const toPx = (u: number) => THREE.MathUtils.clamp(u, 0, 1) * (size - 1);
    const toPy = (v: number) => (flipY ? 1 - THREE.MathUtils.clamp(v, 0, 1) : THREE.MathUtils.clamp(v, 0, 1)) * (size - 1);
    for (let t = 0; t < triCount; t++) {
        const i0 = index ? index.getX(t * 3) : t * 3;
        const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
        const x0 = toPx(uv.getX(i0)), y0 = toPy(uv.getY(i0));
        const x1 = toPx(uv.getX(i1)), y1 = toPy(uv.getY(i1));
        const x2 = toPx(uv.getX(i2)), y2 = toPy(uv.getY(i2));
        const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
        const maxX = Math.min(size - 1, Math.ceil(Math.max(x0, x1, x2)));
        const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
        const maxY = Math.min(size - 1, Math.ceil(Math.max(y0, y1, y2)));
        const denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
        const m0a = vMask[i0 * 3], m0b = vMask[i0 * 3 + 1], m0c = vMask[i0 * 3 + 2];
        const m1a = vMask[i1 * 3], m1b = vMask[i1 * 3 + 1], m1c = vMask[i1 * 3 + 2];
        const m2a = vMask[i2 * 3], m2b = vMask[i2 * 3 + 1], m2c = vMask[i2 * 3 + 2];
        if (Math.abs(denom) < 1e-6) {
            const cx = Math.min(size - 1, Math.max(0, Math.round((x0 + x1 + x2) / 3)));
            const cy = Math.min(size - 1, Math.max(0, Math.round((y0 + y1 + y2) / 3)));
            const cell = cy * size + cx;
            sums[cell * 3] += (m0a + m1a + m2a) / 3;
            sums[cell * 3 + 1] += (m0b + m1b + m2b) / 3;
            sums[cell * 3 + 2] += (m0c + m1c + m2c) / 3;
            weights[cell] += 1;
            continue;
        }
        const invDenom = 1 / denom;
        for (let py = minY; py <= maxY; py++) {
            for (let px = minX; px <= maxX; px++) {
                const w0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) * invDenom;
                const w1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) * invDenom;
                const w2 = 1 - w0 - w1;
                if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02)
                    continue;
                const a0 = Math.max(0, w0), a1 = Math.max(0, w1), a2 = Math.max(0, w2);
                const s = a0 + a1 + a2 || 1;
                const cell = py * size + px;
                sums[cell * 3] += (a0 * m0a + a1 * m1a + a2 * m2a) / s;
                sums[cell * 3 + 1] += (a0 * m0b + a1 * m1b + a2 * m2b) / s;
                sums[cell * 3 + 2] += (a0 * m0c + a1 * m1c + a2 * m2c) / s;
                weights[cell] += 1;
            }
        }
    }
    const data = new Float32Array(nCells * 3);
    const filled = new Uint8Array(nCells);
    for (let i = 0; i < nCells; i++) {
        if (weights[i] > 0) {
            const inv = 1 / weights[i];
            data[i * 3] = sums[i * 3] * inv;
            data[i * 3 + 1] = sums[i * 3 + 1] * inv;
            data[i * 3 + 2] = sums[i * 3 + 2] * inv;
            filled[i] = 1;
        }
    }
    // Dilate UV island borders by 3 texels so bilinear sampling across seams never bleeds zeros.
    const nextData = new Float32Array(data.length);
    const nextFilled = new Uint8Array(nCells);
    for (let pass = 0; pass < 3; pass++) {
        nextData.set(data);
        nextFilled.set(filled);
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const idx = y * size + x;
                if (filled[idx])
                    continue;
                let sa = 0, sb = 0, sc = 0, cnt = 0;
                for (let dy = -1; dy <= 1; dy++) {
                    const ny = y + dy;
                    if (ny < 0 || ny >= size)
                        continue;
                    for (let dx = -1; dx <= 1; dx++) {
                        const nx = x + dx;
                        if (nx < 0 || nx >= size)
                            continue;
                        const ni = ny * size + nx;
                        if (!filled[ni])
                            continue;
                        sa += data[ni * 3];
                        sb += data[ni * 3 + 1];
                        sc += data[ni * 3 + 2];
                        cnt++;
                    }
                }
                if (cnt > 0) {
                    nextData[idx * 3] = sa / cnt;
                    nextData[idx * 3 + 1] = sb / cnt;
                    nextData[idx * 3 + 2] = sc / cnt;
                    nextFilled[idx] = 1;
                }
            }
        }
        data.set(nextData);
        filled.set(nextFilled);
    }
    return { size, data };
}
function sampleMaskGrid(
    grid: SpatialMaskGrid | null,
    u: number,
    v: number,
    out: [number, number, number],
): void {
    if (!grid) {
        out[0] = out[1] = out[2] = 0;
        return;
    }
    const maxIdx = grid.size - 1;
    const fx = THREE.MathUtils.clamp(u * maxIdx, 0, maxIdx);
    const fy = THREE.MathUtils.clamp(v * maxIdx, 0, maxIdx);
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = Math.min(maxIdx, x0 + 1), y1 = Math.min(maxIdx, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    const d = grid.data, s = grid.size;
    const i00 = (y0 * s + x0) * 3, i10 = (y0 * s + x1) * 3;
    const i01 = (y1 * s + x0) * 3, i11 = (y1 * s + x1) * 3;
    for (let c = 0; c < 3; c++) {
        const top = d[i00 + c] + (d[i10 + c] - d[i00 + c]) * tx;
        const bot = d[i01 + c] + (d[i11 + c] - d[i01 + c]) * tx;
        out[c] = top + (bot - top) * ty;
    }
}
function mapWoodPalette(
    grain: number,
    palette: WoodCalibration,
): [number, number, number] {
    const [bR, bG, bB] = palette.base;
    const [lR, lG, lB] = palette.latewood;
    const [eR, eG, eB] = palette.earlywood;
    if (grain < 0) {
        const k = -grain;
        return [bR + (lR - bR) * k, bG + (lG - bG) * k, bB + (lB - bB) * k];
    }
    return [bR + (eR - bR) * grain, bG + (eG - bG) * grain, bB + (eB - bB) * grain];
}
type CalibratedWoodMaps = {
    colorMap: THREE.CanvasTexture;
    ormMap: THREE.CanvasTexture;
    clearcoatMap: THREE.CanvasTexture;
};
type CachedWoodBuffers = {
    width: number;
    height: number;
    color: Uint8ClampedArray;
    orm: Uint8ClampedArray;
    coat: Uint8ClampedArray;
};
const WOODFISH_CALIBRATED_CACHE = new Map<string, CachedWoodBuffers>();
const MAX_WOODFISH_CACHE_ENTRIES = 6;
/**
 * Recolors the GLB's baked wood grain into a creamy honey-apricot cel-wood palette while
 * calming heavy streaks, lifting mouth/eye cavities to warm cocoa-apricot colored shadows,
 * and baking matte creamy roughness/AO maps that pair cleanly with Stage 1 cel shading.
 */
function calibrateWoodfishMaps(
    material: THREE.MeshStandardMaterial,
    geometry: THREE.BufferGeometry,
    part: "body" | "mallet",
    palette: WoodCalibration,
    maxAnisotropy: number,
): CalibratedWoodMaps | null {
    const source = material.map;
    const image = source?.image as (CanvasImageSource & { width?: number; height?: number }) | undefined;
    const rawW = image?.width ?? 0;
    const rawH = image?.height ?? 0;
    if (!source || !image || rawW <= 0 || rawH <= 0 || typeof document === "undefined")
        return null;
    const scale = Math.min(1, 1024 / Math.max(rawW, rawH));
    const width = Math.max(1, Math.round(rawW * scale));
    const height = Math.max(1, Math.round(rawH * scale));
    const configure = (canvas: HTMLCanvasElement, colorSpace: THREE.Texture["colorSpace"]) => {
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = colorSpace;
        tex.flipY = source.flipY;
        tex.wrapS = source.wrapS;
        tex.wrapT = source.wrapT;
        tex.minFilter = source.minFilter;
        tex.magFilter = source.magFilter;
        tex.generateMipmaps = source.generateMipmaps;
        tex.anisotropy = Math.min(maxAnisotropy, 4);
        tex.needsUpdate = true;
        return tex;
    };
    const posCount = geometry.getAttribute("position")?.count ?? 0;
    const cacheKey = `${part}:${width}x${height}:${posCount}:${source.flipY ? 1 : 0}:${palette.base.join(",")}:${palette.grainContrast}`;
    const cachedBuffers = WOODFISH_CALIBRATED_CACHE.get(cacheKey);
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = width;
    colorCanvas.height = height;
    const colorCtx = colorCanvas.getContext("2d", { willReadFrequently: !cachedBuffers });
    if (!colorCtx)
        return null;
    const ormCanvas = document.createElement("canvas");
    ormCanvas.width = width;
    ormCanvas.height = height;
    const ormCtx = ormCanvas.getContext("2d", { willReadFrequently: !cachedBuffers });
    if (!ormCtx)
        return null;
    const coatCanvas = document.createElement("canvas");
    coatCanvas.width = width;
    coatCanvas.height = height;
    const coatCtx = coatCanvas.getContext("2d");
    if (!coatCtx)
        return null;
    if (cachedBuffers) {
        const cImg = colorCtx.createImageData(width, height);
        cImg.data.set(cachedBuffers.color);
        colorCtx.putImageData(cImg, 0, 0);
        const oImg = ormCtx.createImageData(width, height);
        oImg.data.set(cachedBuffers.orm);
        ormCtx.putImageData(oImg, 0, 0);
        const kImg = coatCtx.createImageData(width, height);
        kImg.data.set(cachedBuffers.coat);
        coatCtx.putImageData(kImg, 0, 0);
        return {
            colorMap: configure(colorCanvas, source.colorSpace),
            ormMap: configure(ormCanvas, THREE.NoColorSpace),
            clearcoatMap: configure(coatCanvas, THREE.NoColorSpace),
        };
    }
    colorCtx.drawImage(image, 0, 0, width, height);
    const frame = colorCtx.getImageData(0, 0, width, height);
    const data = frame.data;
    // Read packed glTF occlusion/roughness map (R = AO, G = Roughness) if present.
    const ormSource = material.roughnessMap ?? material.aoMap;
    const ormImg = ormSource?.image as (CanvasImageSource & { width?: number; height?: number }) | undefined;
    let rawOrm: Uint8ClampedArray | null = null;
    if (ormImg && (ormImg.width ?? 0) > 0 && (ormImg.height ?? 0) > 0) {
        ormCtx.drawImage(ormImg, 0, 0, width, height);
        rawOrm = ormCtx.getImageData(0, 0, width, height).data;
    }
    const ormFrame = ormCtx.createImageData(width, height);
    const ormData = ormFrame.data;
    const coatFrame = coatCtx.createImageData(width, height);
    const coatData = coatFrame.data;
    let sumR = 0, sumG = 0, sumB = 0, sumL = 0, count = 0;
    for (let i = 0; i < data.length; i += 16) {
        const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (luma <= 0.25)
            continue;
        sumR += r;
        sumG += g;
        sumB += b;
        sumL += luma;
        count++;
    }
    if (!count)
        return null;
    const meanR = sumR / count, meanG = sumG / count, meanB = sumB / count, meanL = sumL / count;
    const meanCR = meanR - meanL, meanCG = meanG - meanL, meanCB = meanB - meanL;
    const retain = palette.chromaRetention;
    const maskGrid = rasterizeWoodfishSpatialMasks(geometry, part, source.flipY);
    const mask: [number, number, number] = [0, 0, 0];
    for (let py = 0; py < height; py++) {
        const vNorm = (py + 0.5) / height;
        for (let px = 0; px < width; px++) {
            const i = (py * width + px) * 4;
            const uNorm = (px + 0.5) / width;
            sampleMaskGrid(maskGrid, uNorm, vNorm, mask);
            const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
            const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            const rawAO = rawOrm ? rawOrm[i] / 255 : 1.0;
            const rawRough = rawOrm ? rawOrm[i + 1] / 255 : 0.56;
            const rawGrain = Math.tanh((luma - meanL) / 0.165);
            const grain = rawGrain * palette.grainContrast;
            let [tR, tG, tB] = mapWoodPalette(grain, palette);
            let outAO = rawAO;
            let outRough = rawRough;
            let outCoat = 0.06;
            if (part === "body") {
                const crown = mask[0];
                const geomCavity = mask[1];
                const belly = mask[2];
                // Combine 3D inward cavity walls with baked AO & recessed luma for warm cel depth.
                const aoRecess = 1 - smoothstep01(0.14, 0.58, rawAO);
                const lumaRecess = 1 - smoothstep01(0.10, 0.28, luma);
                const cavity = THREE.MathUtils.clamp(
                    Math.max(geomCavity, aoRecess * 0.85, lumaRecess * 0.52 * (1 - crown)),
                    0,
                    1,
                );
                // Gentle creamy honey warmth across the crown and luminous rose-apricot belly.
                tR *= (1 - belly * 0.05) * (1 + crown * 0.04);
                tG *= (1 - belly * 0.07) * (1 + crown * 0.03);
                tB *= (1 - belly * 0.05) * (1 + crown * 0.01);
                // Lift carved horizontal acoustic slit and eye recesses to warm cocoa-apricot colored shadow.
                const cavR = 0.46, cavG = 0.30, cavB = 0.25;
                const cavBlend = Math.pow(cavity, 0.90) * 0.78;
                tR = THREE.MathUtils.lerp(tR, cavR, cavBlend);
                tG = THREE.MathUtils.lerp(tG, cavG, cavBlend);
                tB = THREE.MathUtils.lerp(tB, cavB, cavBlend);
                // Matte creamy cel wood: ~0.64 crown, ~0.76 flank, ~0.90 cavity (no wet lacquer shine).
                const grainRoughDelta = THREE.MathUtils.clamp((rawRough - 0.52) * 0.20, -0.04, 0.05);
                const flankRough = THREE.MathUtils.clamp(0.76 + grainRoughDelta, 0.70, 0.84);
                const crownRough = THREE.MathUtils.clamp(0.64 + grainRoughDelta * 0.35, 0.60, 0.70);
                outRough = THREE.MathUtils.lerp(flankRough, crownRough, crown);
                outRough = THREE.MathUtils.lerp(outRough, 0.90, cavity);
                const rawAoLifted = THREE.MathUtils.lerp(0.52, 1.0, rawAO);
                outAO = THREE.MathUtils.clamp(Math.min(rawAoLifted, 1 - geomCavity * 0.38) * (1 - cavity * 0.14), 0.52, 1);
                outCoat = THREE.MathUtils.clamp((0.06 + crown * 0.42) * (1 - cavity), 0, 1);
            }
            else {
                const head = mask[0];
                const collar = mask[1];
                const grip = mask[2];
                // Warm toasted caramel-almond striker head contrasting gently against the blonde shaft.
                const [hR, hG, hB] = mapWoodPalette(rawGrain * MALLET_HEAD_CALIBRATION.grainContrast, MALLET_HEAD_CALIBRATION);
                tR = THREE.MathUtils.lerp(tR, hR, head);
                tG = THREE.MathUtils.lerp(tG, hG, head);
                tB = THREE.MathUtils.lerp(tB, hB, head);
                const collarShade = 1 - collar * 0.10;
                tR *= collarShade;
                tG *= collarShade;
                tB *= collarShade;
                const grainRoughDelta = THREE.MathUtils.clamp((rawRough - 0.52) * 0.18, -0.04, 0.05);
                const shaftRough = THREE.MathUtils.lerp(0.74, 0.66, grip) + grainRoughDelta;
                const headRough = 0.68 + grainRoughDelta * 0.4;
                outRough = THREE.MathUtils.clamp(THREE.MathUtils.lerp(shaftRough, headRough, head), 0.62, 0.82);
                const rawAoLifted = THREE.MathUtils.lerp(0.55, 1.0, rawAO);
                outAO = THREE.MathUtils.clamp(rawAoLifted * (1 - collar * 0.08), 0.55, 1);
                outCoat = THREE.MathUtils.clamp(0.10 + head * 0.24 + grip * 0.12, 0, 1);
            }
            if (r + g + b >= 0.04) {
                const dCR = (r - luma) - meanCR;
                const dCG = (g - luma) - meanCG;
                const dCB = (b - luma) - meanCB;
                const edge = THREE.MathUtils.clamp((luma - 0.02) / 0.10, 0, 1);
                const floorR = part === "body" ? 0.46 : 0.50;
                const floorG = part === "body" ? 0.30 : 0.35;
                const floorB = part === "body" ? 0.25 : 0.27;
                const outR = THREE.MathUtils.lerp(floorR, THREE.MathUtils.clamp(tR + dCR * retain, 0, 0.96), edge);
                const outG = THREE.MathUtils.lerp(floorG, THREE.MathUtils.clamp(tG + dCG * retain, 0, 0.92), edge);
                const outB = THREE.MathUtils.lerp(floorB, THREE.MathUtils.clamp(tB + dCB * retain, 0, 0.86), edge);
                data[i] = Math.round(outR * 255);
                data[i + 1] = Math.round(outG * 255);
                data[i + 2] = Math.round(outB * 255);
            }
            ormData[i] = Math.round(outAO * 255);
            ormData[i + 1] = Math.round(outRough * 255);
            ormData[i + 2] = 0;
            ormData[i + 3] = 255;
            const coatByte = Math.round(outCoat * 255);
            coatData[i] = coatByte;
            coatData[i + 1] = coatByte;
            coatData[i + 2] = coatByte;
            coatData[i + 3] = 255;
        }
    }
    if (WOODFISH_CALIBRATED_CACHE.size >= MAX_WOODFISH_CACHE_ENTRIES) {
        const oldest = WOODFISH_CALIBRATED_CACHE.keys().next().value;
        if (oldest !== undefined)
            WOODFISH_CALIBRATED_CACHE.delete(oldest);
    }
    WOODFISH_CALIBRATED_CACHE.set(cacheKey, {
        width,
        height,
        color: new Uint8ClampedArray(data),
        orm: new Uint8ClampedArray(ormData),
        coat: new Uint8ClampedArray(coatData),
    });
    colorCtx.putImageData(frame, 0, 0);
    ormCtx.putImageData(ormFrame, 0, 0);
    coatCtx.putImageData(coatFrame, 0, 0);
    return {
        colorMap: configure(colorCanvas, source.colorSpace),
        ormMap: configure(ormCanvas, THREE.NoColorSpace),
        clearcoatMap: configure(coatCanvas, THREE.NoColorSpace),
    };
}
export const woodfishEngine: SceneEngine<WoodfishContext, WoodfishController> = {
    create: (host, context, options) => createWoodfishScene(host, { ...context, ...options }),
};
/** Owned by one mounted ritual. No application state or reward logic lives here. */
export function createWoodfishScene(host: HTMLDivElement, options: Options) {
    let shaderFailed = false;
    let parameters = DEFAULT_PARAMETERS;
    let sound: AudioBuffer | undefined;
    let confirm: (() => Promise<void>) | undefined;
    let releaseContent: (() => Promise<void>) | undefined;
    const renderer = acquireWarmWebGLRenderer(undefined, {
        pixelRatioCap: 1.75,
        exposure: 1.1,
        shadowEnabled: true,
        powerPreference: "low-power",
    });
    renderer.domElement.className = "scene-canvas";
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.debug.onShaderError = () => {
        shaderFailed = true;
    };
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1.94, 1.94, 1.38, -1.38, 0.1, 40);
    const target = new THREE.Vector3(0.04, -0.04, 0);
    camera.position.set(0.85, 2.15, 6.5);
    camera.lookAt(target);
    let selectedStyle: RenderStyleId = "toon-soft";
    // Creamy pastel cel rig: strictly 1 shadow-casting key light (mobile GPU budget);
    // milky sakura-cream back-rim (index 1 for cozy-environment) and milk-salt sky fill
    // never allocate shadow maps.
    scene.add(new THREE.HemisphereLight(0xfff6ee, 0xf0d9df, 0.98));
    const key = new THREE.DirectionalLight(0xfff1dc, 1.45);
    key.position.set(-5.2, 5.2, 3.8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {
        left: -3,
        right: 3,
        top: 3,
        bottom: -3,
        near: 0.5,
        far: 14,
    });
    key.shadow.bias = -0.0003;
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 5.2;
    scene.add(key);
    // Soft sakura-cream backlight harmonizing with Stage 1 pastel rim light (no shadow map).
    const rim = new THREE.DirectionalLight(0xffe3ee, 0.62);
    rim.position.set(3.8, 3.6, -4.0);
    rim.castShadow = false;
    scene.add(rim);
    // Pastel milk-salt sky fill for standalone/object view only; never casts a shadow map.
    const fill = new THREE.DirectionalLight(0xe8eeff, 0.58);
    fill.position.set(4.0, 2.0, 1.5);
    fill.castShadow = false;
    scene.add(fill);
    const model = new THREE.Group();
    scene.add(model);
    const bodyGroup = new THREE.Group();
    model.add(bodyGroup);
    const mallet = new THREE.Group();
    model.add(mallet);
    mallet.position.set(1.02, 0.38, 1.24);
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];
    let modelAsset: Awaited<ReturnType<typeof parseWoodfishModel>> | null = null;
    let disposed = false, active = options.active, reducedMotion = options.reducedMotion;
    let frame = 0;
    let followAnimation: ReturnType<typeof animate> | null = null;
    let strikeAnimation: ReturnType<typeof createTimeline> | null = null;
    let bodyMesh: THREE.Mesh | null = null;
    const raycaster = new THREE.Raycaster();
    const aim = { x: 0.6, y: 0.45 };
    const hoverTarget = mallet.position.clone();
    let following = false;
    type StrikeTarget = {
        point: THREE.Vector3;
        normal: THREE.Vector3;
    };
    const strikes: StrikeTarget[] = [];
    // whenIdle() waiters, woken when the last queued swing has settled.
    const idleWaiters: (() => void)[] = [];
    function settleIdle() {
        if (strikeAnimation || strikes.length || !idleWaiters.length)
            return;
        idleWaiters.splice(0).forEach((wake) => wake());
    }
    const inspectMode = new URLSearchParams(window.location.search).has("inspectWoodfish");
    let phase = "idle";
    let needsStillFrame = false, loaded = false, reportedReady = false;
    let angle = 0, view = "front";
    addInteractionCue(bodyGroup, {
        kind: "tap", label: "\u8F7B\u70B9\u6728\u9C7C\u542C\u58F0", anchor: [0, 1.06, 0.7],
        enabled: () => active && !disposed && loaded && view === "front" && !host.querySelector<HTMLButtonElement>(".woodfish-object")?.disabled,
    });
    function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) {
        geometries.push(geometry);
        const m = new THREE.Mesh(geometry, material);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        return m;
    }
    const floorMaterial = new THREE.ShadowMaterial({ opacity: 0.008 });
    materials.push(floorMaterial);
    const floor = mesh(new THREE.PlaneGeometry(200, 200), floorMaterial, scene);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.945;
    floor.castShadow = false;
    // A soft, local contact shadow, independent of directional shadow resolution.
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 64;
    const ctx = shadowCanvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 32);
    // Soft warm cocoa-rose pastel contact shadow so no dark ring sits beneath the cushion.
    gradient.addColorStop(0, "rgba(136, 94, 98, 0.20)");
    gradient.addColorStop(0.55, "rgba(136, 94, 98, 0.12)");
    gradient.addColorStop(1, "rgba(136, 94, 98, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    textures.push(shadowTexture);
    const contactMaterial = new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
    });
    materials.push(contactMaterial);
    const contact = mesh(new THREE.PlaneGeometry(3.0, 1.95), contactMaterial, scene);
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(-0.12, -0.944, 0);
    contact.castShadow = false;
    // Sculpted coral-peach macaron brocade quilted ring cushion + twin creamy champagne-gold piping cords +
    // warm butter-birch beveled tray rim (product display staging, not a liturgical rule)
    // resting flush on the veranda deck (-0.945) and cradling the woodfish belly (-0.91) without
    // altering WoodfishBody world coordinates, strike raycasts, or swingPose.
    const baseCushion = new THREE.Group();
    baseCushion.name = "woodfish-base-cushion";
    baseCushion.position.set(-0.12, -0.945, 0);
    model.add(baseCushion);
    const cushionScaleZ = 0.78;
    const coasterProfile = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(1.220, 0),
        new THREE.Vector2(1.246, 0.007),
        new THREE.Vector2(1.278, 0.016),
        new THREE.Vector2(1.296, 0.029),
        new THREE.Vector2(1.300, 0.041),
        new THREE.Vector2(1.293, 0.053),
        new THREE.Vector2(1.276, 0.062),
        new THREE.Vector2(1.248, 0.067),
        new THREE.Vector2(1.206, 0.064),
        new THREE.Vector2(1.178, 0.048),
        new THREE.Vector2(1.150, 0.022),
        new THREE.Vector2(0, 0.022),
    ];
    const coasterMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xdcb98e,
        roughness: 0.64,
        metalness: 0,
        clearcoat: 0.08,
        clearcoatRoughness: 0.58,
        sheen: 0.16,
        sheenColor: new THREE.Color(0xfff4e6),
        sheenRoughness: 0.78,
        envMapIntensity: 0.38,
    });
    applyCraftSurface(coasterMaterial, { kind: "wood", axis: "x", scale: 0.85, strength: 0.20 });
    materials.push(coasterMaterial);
    const coasterRim = mesh(new THREE.LatheGeometry(coasterProfile, 108), coasterMaterial, baseCushion);
    coasterRim.name = "woodfish-coaster-rim";
    coasterRim.scale.set(1, 1, cushionScaleZ);
    const cushionProfile: readonly [number, number][] = [
        [0, 0.022],
        [1.148, 0.022],
        [1.186, 0.046],
        [1.210, 0.074],
        [1.216, 0.098],
        [1.210, 0.122],
        [1.184, 0.148],
        [1.144, 0.163],
        [1.098, 0.166],
        [1.042, 0.152],
        [0.965, 0.130],
        [0.875, 0.118],
        [0.775, 0.112],
        [0.680, 0.100],
        [0.595, 0.082],
        [0.515, 0.060],
        [0.440, 0.044],
        [0.375, 0.035],
        [0, 0.035],
    ];
    const cushionGeo = new THREE.LatheGeometry(
        cushionProfile.map(([r, y]) => new THREE.Vector2(r, y)),
        168,
    );
    const cPos = cushionGeo.getAttribute("position") as THREE.BufferAttribute;
    const cColors = new Float32Array(cPos.count * 3);
    const quiltLobes = 12;
    // The welt and fabric share a contour so the cords sit in the pleats.
    function quiltAt(angle: number) {
        const phase = quiltLobes * angle + 0.34 * Math.sin(3 * angle) + 0.17 * Math.cos(5 * angle);
        const pillow = 0.5 + 0.5 * Math.cos(phase);
        const bulge = Math.pow(pillow, 0.62) * (1 + 0.12 * Math.sin(5 * angle));
        return { pillow, bulge, edge: 0.025 * (bulge - 0.58) };
    }
    for (let i = 0; i < cPos.count; i++) {
        const x = cPos.getX(i);
        const y = cPos.getY(i);
        const z = cPos.getZ(i);
        const r = Math.hypot(x, z);
        const theta = Math.atan2(z, x);
        // Sculpt plumper 12-lobe pleated brocade bolster pillows around the outer collar
        // while keeping the inner belly seat strictly flush at y=0.035 and clear of the lower hull.
        const bolsterMask = THREE.MathUtils.smoothstep(r, 0.62, 0.96)
            * (1 - THREE.MathUtils.smoothstep(r, 1.18, 1.23))
            * THREE.MathUtils.smoothstep(y, 0.052, 0.105);
        const outerPuffMask = THREE.MathUtils.smoothstep(r, 0.94, 1.10) * bolsterMask;
        const { pillow, bulge: roundedPillow, edge } = quiltAt(theta);
        const seam = THREE.MathUtils.smoothstep(r, 1.15, 1.21) * THREE.MathUtils.smoothstep(y, 0.04, 0.075);
        const puffY = (bolsterMask * 0.015 + outerPuffMask * 0.025) * (roundedPillow - 0.16) + seam * edge * 0.25;
        const puffR = 1 + (bolsterMask * 0.025 * (roundedPillow - 0.38) * (1 - seam) + seam * edge) / Math.max(r, 0.01);
        cPos.setXYZ(i, x * puffR, y + puffY, z * puffR);
        // Bright pillowy coral-peach pleats (>= 0.80 shade floor) tinted gently toward warm rose,
        // with delicate champagne-cream brocade crests and soft cradle depth.
        const crease = Math.pow(1 - pillow, 1.75);
        const creaseShade = 1 - bolsterMask * 0.13 * crease;
        const crestLift = 1 + bolsterMask * 0.05 * roundedPillow;
        const brocadePattern = 0.5 + 0.5 * Math.cos(quiltLobes * 2 * theta + r * 26.0) * Math.cos(r * 19.0);
        const brocadeCream = bolsterMask * (1 - crease * 0.65) * brocadePattern * 0.07;
        const wellShade = 1 - (1 - THREE.MathUtils.smoothstep(r, 0.38, 0.72)) * 0.08;
        const s = THREE.MathUtils.clamp(creaseShade * crestLift * wellShade, 0.80, 1.0);
        const creaseRose = bolsterMask * crease * 0.04;
        cColors[i * 3] = Math.min(1, Math.max(0.84, s * (1 + brocadeCream * 0.9) + creaseRose));
        cColors[i * 3 + 1] = Math.min(1, Math.max(0.80, s * (0.96 + brocadeCream * 1.05)));
        cColors[i * 3 + 2] = Math.min(1, Math.max(0.80, s * (0.95 + brocadeCream * 0.75) + creaseRose * 0.6));
    }
    cushionGeo.setAttribute("color", new THREE.BufferAttribute(cColors, 3));
    cushionGeo.computeVertexNormals();
    const cushionMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xee8f88,
        roughness: 0.74,
        metalness: 0,
        sheen: 0.55,
        sheenRoughness: 0.62,
        sheenColor: new THREE.Color(0xfff0e8),
        envMapIntensity: 0.38,
        vertexColors: true,
    });
    applyCraftSurface(cushionMaterial, { kind: "fabric", scale: 1.65, strength: 0.22 });
    materials.push(cushionMaterial);
    const cushionBody = mesh(cushionGeo, cushionMaterial, baseCushion);
    cushionBody.name = "woodfish-base-cushion-body";
    cushionBody.scale.set(1, 1, cushionScaleZ);
    cushionBody.userData.toonSurface = { shading: "smooth", roughness: 0.74 };
    const pipingMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xf4da98,
        roughness: 0.48,
        metalness: 0.22,
        sheen: 0.45,
        sheenRoughness: 0.58,
        sheenColor: new THREE.Color(0xfff8e4),
        envMapIntensity: 0.42,
    });
    applyCraftSurface(pipingMaterial, { kind: "cord", scale: 2.2, strength: 0.18 });
    materials.push(pipingMaterial);
    // Double creamy champagne-gold piping cords framing the quilted brocade bolster waist.
    function welt(radius: number, thickness: number) {
        const geometry = new THREE.TorusGeometry(radius, thickness, 10, 168);
        const vertices = geometry.getAttribute("position");
        for (let i = 0; i < vertices.count; i++) {
            const angle = Math.atan2(vertices.getY(i), vertices.getX(i));
            const { edge } = quiltAt(angle);
            vertices.setXYZ(i,
                vertices.getX(i) + edge * Math.cos(angle),
                vertices.getY(i) + edge * Math.sin(angle),
                vertices.getZ(i) - edge * 0.25);
        }
        geometry.computeVertexNormals();
        return geometry;
    }
    const cushionPiping = mesh(welt(1.214, 0.012), pipingMaterial, baseCushion);
    cushionPiping.name = "woodfish-base-cushion-piping";
    cushionPiping.rotation.x = Math.PI / 2;
    cushionPiping.position.y = 0.094;
    cushionPiping.scale.set(1, cushionScaleZ, 1);
    cushionPiping.castShadow = false;
    cushionPiping.userData.toonSurface = { outline: false, shading: "smooth" };
    const cushionLowerPiping = mesh(welt(1.206, 0.008), pipingMaterial, baseCushion);
    cushionLowerPiping.name = "woodfish-base-cushion-lower-piping";
    cushionLowerPiping.rotation.x = Math.PI / 2;
    cushionLowerPiping.position.y = 0.072;
    cushionLowerPiping.scale.set(1, cushionScaleZ, 1);
    cushionLowerPiping.castShadow = false;
    cushionLowerPiping.userData.toonSurface = { outline: false, shading: "smooth" };
    const innerPiping = mesh(new THREE.TorusGeometry(0.562, 0.009, 10, 72), pipingMaterial, baseCushion);
    innerPiping.name = "woodfish-base-cushion-inner-piping";
    finishCushion(baseCushion);
    innerPiping.rotation.x = Math.PI / 2;
    innerPiping.position.y = 0.074;
    innerPiping.scale.set(1, cushionScaleZ, 1);
    innerPiping.castShadow = false;
    innerPiping.userData.toonSurface = { outline: false, shading: "smooth" };
    const sceneId = options.sceneId ?? "woodfish";
    const styleScope = renderer.domElement.closest?.(".app-shell") ?? undefined;
    const styleRenderer = createDebugRenderStyle(renderer, scene, camera, {
        id: sceneId, label: tr("\u6728\u9C7C"), invalidate: () => requestRender(true),
    });
    type WoodSurfaceBinding = {
        mesh: THREE.Mesh;
        rawMaterial: THREE.Material | THREE.Material[];
        craftedMaterial: THREE.Material | THREE.Material[];
    };
    let surfaceBindings: WoodSurfaceBinding[] = [];
    let activeBodyMesh: THREE.Mesh | null = null;
    let activeMalletMesh: THREE.Mesh | null = null;
    function resolveStyle(): RenderStyleId {
        const snapshot = debugStyles.getSnapshot();
        const entry = snapshot.find((item) => item.id === sceneId && item.scope === styleScope)
            ?? snapshot.find((item) => item.id === sceneId);
        return entry?.actual ?? selectedStyle;
    }
    function syncWoodfishSurfaceStyle(style: RenderStyleId) {
        if (!activeBodyMesh || !activeMalletMesh)
            return;
        const useRaw = style === "original";
        const simplifyCel = style === "toon-ink" || style === "toon-outline";
        let materialChanged = false;
        for (const binding of surfaceBindings) {
            const nextMaterial = useRaw || simplifyCel ? binding.rawMaterial : binding.craftedMaterial;
            if (binding.mesh.material !== nextMaterial) {
                binding.mesh.material = nextMaterial;
                materialChanged = true;
            }
        }
        activeBodyMesh.userData.toonSurface = simplifyCel
            ? { color: 0xd6a373, simplifyMap: true, aoIntensity: 0.42 }
            : { simplifyMap: false, aoIntensity: 0.42 };
        activeMalletMesh.userData.toonSurface = simplifyCel
            ? { color: 0xdbad80, simplifyMap: true, aoIntensity: 0.38 }
            : { simplifyMap: false, aoIntensity: 0.38 };
        if (materialChanged)
            requestRender(true);
    }
    const unsubscribeStyles = debugStyles.subscribe(() => {
        if (disposed)
            return;
        const nextStyle = resolveStyle();
        if (nextStyle !== selectedStyle) {
            selectedStyle = nextStyle;
            syncWoodfishSurfaceStyle(nextStyle);
        }
    });
    options.content
        .load(async (pack, bytes, soundBytes) => {
        const asset = await parseWoodfishModel(bytes, pack.bindings);
        const previousStyle = selectedStyle;
        const createdMaps: THREE.Texture[] = [];
        const createdMaterials: THREE.Material[] = [];
        try {
            const decoded = soundBytes
                ? await options.decodeSound(soundBytes)
                : undefined;
            if (disposed)
                throw Error("Scene disposed");
            parameters = pack.parameters;
            renderer.toneMappingExposure = parameters.exposure;
            const keyScale = parameters.keyIntensity / DEFAULT_PARAMETERS.keyIntensity;
            const rimScale = parameters.rimIntensity / DEFAULT_PARAMETERS.rimIntensity;
            const fillScale = parameters.fillIntensity / DEFAULT_PARAMETERS.fillIntensity;
            key.intensity = 1.45 * (Number.isFinite(keyScale) && keyScale > 0 ? keyScale : 1);
            rim.intensity = 0.62 * (Number.isFinite(rimScale) && rimScale > 0 ? rimScale : 1);
            fill.intensity = 0.58 * (Number.isFinite(fillScale) && fillScale > 0 ? fillScale : 1);
            fill.castShadow = false;
            rim.castShadow = false;
            const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
            const bindings: WoodSurfaceBinding[] = [];
            for (const [partMesh, partKind, palette] of [
                [asset.body, "body", BODY_WOOD_CALIBRATION],
                [asset.mallet, "mallet", MALLET_WOOD_CALIBRATION],
            ] as const) {
                const rawMat = partMesh.material;
                const buildCrafted = (mat: THREE.Material): THREE.Material => {
                    if (!(mat instanceof THREE.MeshStandardMaterial) || !mat.map)
                        return mat;
                    const calibrated = calibrateWoodfishMaps(mat, partMesh.geometry, partKind, palette, maxAnisotropy);
                    if (!calibrated)
                        return mat;
                    createdMaps.push(calibrated.colorMap, calibrated.ormMap, calibrated.clearcoatMap);
                    const crafted = new THREE.MeshPhysicalMaterial({
                        name: `${mat.name || partKind} / creamy-cel-wood`,
                        color: 0xffffff,
                        map: calibrated.colorMap,
                        normalMap: mat.normalMap,
                        normalScale: mat.normalScale.clone().multiplyScalar(0.42),
                        roughnessMap: calibrated.ormMap,
                        aoMap: calibrated.ormMap,
                        aoMapIntensity: partKind === "body" ? 0.42 : 0.38,
                        roughness: 1.0,
                        metalness: 0.0,
                        clearcoat: partKind === "body" ? 0.06 : 0.04,
                        clearcoatRoughness: partKind === "body" ? 0.62 : 0.66,
                        clearcoatMap: calibrated.clearcoatMap,
                        sheen: partKind === "body" ? 0.18 : 0.12,
                        sheenColor: new THREE.Color(0xfff3e2),
                        sheenRoughness: 0.78,
                        specularIntensity: partKind === "body" ? 0.32 : 0.28,
                        specularColor: new THREE.Color(0xfff4e4),
                        envMapIntensity: partKind === "body" ? 0.38 : 0.36,
                    });
                    createdMaterials.push(crafted);
                    return crafted;
                };
                const craftedMat = Array.isArray(rawMat) ? rawMat.map(buildCrafted) : buildCrafted(rawMat);
                bindings.push({ mesh: partMesh, rawMaterial: rawMat, craftedMaterial: craftedMat });
            }
            surfaceBindings = bindings;
            activeBodyMesh = asset.body;
            activeMalletMesh = asset.mallet;
            bodyGroup.add(asset.body);
            // Keep calibrated GLB carved grain & crown patina in toon-soft; cel/ink modes still simplify cleanly.
            syncWoodfishSurfaceStyle("toon-soft");
            bodyGroup.position.y = -0.91;
            asset.body.position.y = 0.91;
            mallet.add(asset.mallet);
            shaderFailed = false;
            if (typeof renderer.compileAsync === "function") {
                await renderer.compileAsync(scene, camera);
                if (disposed)
                    throw Error("Scene disposed");
            }
            else {
                renderer.compile(scene, camera);
            }
            // Three reports linking failures on first use, not necessarily compile().
            // Exercise a real frame inside candidate initialization so a bad remote
            // material can still fall back to the last known good 3D pack.
            renderer.render(scene, camera);
            if (shaderFailed)
                throw Error("Scene shader failed");
            finishWoodfish(asset.body, asset.mallet);
            styleRenderer.setStyle("toon-soft");
            selectedStyle = resolveStyle();
            syncWoodfishSurfaceStyle(selectedStyle);
            if (typeof renderer.compileAsync === "function") {
                await styleRenderer.warmupAsync();
                if (disposed)
                    throw Error("Scene disposed");
            }
            styleRenderer.render();
            if (shaderFailed)
                throw Error("Scene shader failed");
            textures.push(...createdMaps);
            materials.push(...createdMaterials);
            return { asset, decoded };
        }
        catch (error) {
            for (const binding of surfaceBindings)
                binding.mesh.material = binding.rawMaterial;
            surfaceBindings = [];
            activeBodyMesh = null;
            activeMalletMesh = null;
            createdMaterials.forEach((m) => m.dispose());
            createdMaps.forEach((t) => t.dispose());
            bodyGroup.remove(asset.body);
            mallet.remove(asset.mallet);
            asset.dispose();
            shaderFailed = false;
            styleRenderer.setStyle(previousStyle);
            throw error;
        }
    }, { signal: options.signal })
        .then((lease) => {
        if (disposed) {
            lease.value.asset.dispose();
            return;
        }
        modelAsset = lease.value.asset;
        bodyMesh = modelAsset.body;
        sound = lease.value.decoded;
        confirm = lease.confirm;
        releaseContent = lease.release;
        options.onInstruction(lease.pack.copy.instruction);
        host.dataset.contentRevision = lease.pack.revision;
        loaded = true;
        requestRender(true);
    })
        .catch((error) => {
        if (!disposed)
            options.failed(error);
    });
    function resize() {
        if (disposed)
            return;
        const { width, height } = renderer.domElement.getBoundingClientRect();
        if (!width || !height)
            return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(width, height, false);
        styleRenderer.resize(width, height);
        // Preserve room for the body, brocade cushion and mallet swing when the stage is narrow
        // (320px/346px mobile viewports) while framing ~12% closer than the legacy wide margin.
        const halfHeight = Math.max(1.38, (1.94 * height) / width), halfWidth = (halfHeight * width) / height;
        camera.left = -halfWidth;
        camera.right = halfWidth;
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
        camera.updateProjectionMatrix();
        requestRender(true);
    }
    function requestRender(still = false) {
        needsStillFrame ||= still;
        if (!disposed && (active || needsStillFrame) && !document.hidden && !frame)
            frame = requestAnimationFrame(render);
    }
    function render(time: number) {
        frame = 0;
        if (disposed || (!active && !needsStillFrame) || document.hidden)
            return;
        needsStillFrame = false;
        try {
            styleRenderer.render();
        }
        catch (error) {
            options.failed(error);
            return;
        }
        if (shaderFailed) {
            options.failed(Error("Scene shader failed"));
            return;
        }
        if (inspectMode) {
            host.dataset.mallet = JSON.stringify(mallet.position.toArray());
            host.dataset.phase = phase;
            host.dataset.queued = String(strikes.length);
        }
        if (loaded && !reportedReady && !shaderFailed) {
            reportedReady = true;
            void confirm?.()
                .then(() => options.content.prepareUpdate({ signal: options.signal }))
                .catch(() => { });
            options.ready();
        }
    }
    function stopFollowing() {
        following = false;
        followAnimation?.cancel();
        followAnimation = null;
    }
    function followTarget(immediate = false) {
        followAnimation?.cancel();
        followAnimation = null;
        if (strikeAnimation || !active || document.hidden)
            return;
        if (immediate || reducedMotion) {
            mallet.position.copy(hoverTarget);
            mallet.quaternion.identity();
            requestRender();
            return;
        }
        const from = mallet.position.clone(), rotation = mallet.quaternion.clone(), blend = { t: 0 };
        followAnimation = animate(blend, {
            t: 1,
            duration: 90,
            ease: "out(3)",
            onUpdate: () => {
                mallet.position.lerpVectors(from, hoverTarget, blend.t);
                mallet.quaternion.copy(rotation).slerp(new THREE.Quaternion(), blend.t);
                requestRender();
            },
            onComplete: () => {
                followAnimation = null;
            },
        });
    }
    function nextStrike() {
        if (disposed ||
            !active ||
            document.hidden ||
            strikeAnimation ||
            !strikes.length)
            return;
        followAnimation?.cancel();
        followAnimation = null;
        const target = strikes.shift()!;
        if (reducedMotion) {
            options.impact(sound);
            requestRender();
            queueMicrotask(nextStrike);
            return;
        }
        const start = swingPose(target.point, target.normal, 0.32, parameters);
        const contactAt = parameters.liftMs + parameters.strikeMs;
        const settleAt = contactAt + parameters.reboundMs;
        const ringMs = parameters.reboundMs + parameters.settleMs;
        const from = mallet.position.clone(), fromRotation = mallet.quaternion.clone();
        // Lift toward the viewer before lateral travel, keeping the head clear of
        // the shell. The following arc is a rigid lever about the grip, not scaling.
        const travel = new THREE.CubicBezierCurve3(from, from.clone().add(new THREE.Vector3(0, 0, 0.55)), start.head.clone().add(new THREE.Vector3(0, 0, 0.55)), start.head);
        const approach = { t: 0 }, swing = { angle: 0.32 }, ring = { seconds: 0 };
        let contacted = false;
        function applySwing() {
            if (reducedMotion)
                return;
            const pose = swingPose(target.point, target.normal, swing.angle, parameters);
            mallet.position.copy(pose.head);
            mallet.quaternion.copy(pose.rotation);
        }
        phase = "lift";
        strikeAnimation = createTimeline({
            autoplay: false,
            onUpdate: () => requestRender(),
            onComplete: () => {
                strikeAnimation = null;
                bodyGroup.rotation.z = 0;
                phase = "idle";
                requestRender();
                settleIdle();
                if (strikes.length)
                    queueMicrotask(nextStrike);
                else if (following)
                    followTarget();
            },
        })
            .add(approach, {
            t: 1,
            duration: parameters.liftMs,
            ease: "inOut(2)",
            onUpdate: () => {
                if (reducedMotion)
                    return;
                mallet.position.copy(travel.getPoint(approach.t));
                mallet.quaternion
                    .copy(fromRotation)
                    .slerp(start.rotation, approach.t);
            },
        }, 0)
            .call(() => {
            phase = "downswing";
        }, parameters.liftMs)
            .add(swing, {
            angle: 0,
            duration: parameters.strikeMs,
            ease: "in(2)",
            onUpdate: applySwing,
        }, parameters.liftMs)
            .call(() => {
            if (contacted)
                return;
            contacted = true;
            swing.angle = 0;
            applySwing();
            phase = "rebound";
            options.impact(sound);
            requestRender();
        }, contactAt)
            .add(swing, {
            angle: 0.16,
            duration: parameters.reboundMs,
            ease: "out(3)",
            onUpdate: applySwing,
        }, contactAt)
            .add(swing, {
            angle: 0.1,
            duration: parameters.settleMs,
            ease: "out(3)",
            onUpdate: applySwing,
        }, settleAt)
            .add(ring, {
            seconds: ringMs / 1000,
            duration: ringMs,
            ease: "linear",
            onUpdate: () => {
                bodyGroup.rotation.z = reducedMotion
                    ? 0
                    : 0.0025 *
                        Math.exp(-24 * ring.seconds) *
                        Math.sin(95 * ring.seconds);
            },
        }, contactAt);
        strikeAnimation.play();
    }
    function lost(event: Event) {
        event.preventDefault();
        if (!disposed)
            options.failed(Error("Graphics context lost"));
    }
    renderer.domElement.addEventListener("webglcontextlost", lost);
    window.addEventListener("resize", resize);
    const observer = new ResizeObserver(resize);
    observer.observe(renderer.domElement);
    resize();
    return {
        strike() {
            if (!loaded || !bodyMesh || !active || document.hidden)
                return;
            // Restrict contact to the solid upper shell, never the slit or inner wall.
            bodyMesh.updateWorldMatrix(true, false);
            raycaster.set(new THREE.Vector3(THREE.MathUtils.clamp(aim.x, -0.65, 0.65), THREE.MathUtils.clamp(aim.y, 0.28, 0.8), 3), new THREE.Vector3(0, 0, -1));
            const hit = raycaster.intersectObject(bodyMesh, false)[0];
            if (!hit) {
                options.impact(sound);
                return;
            }
            const normal = (hit.normal ?? hit.face!.normal)
                .clone()
                .transformDirection(bodyMesh.matrixWorld);
            strikes.push({ point: hit.point.clone(), normal });
            nextStrike();
        },
        whenIdle() {
            return new Promise<void>((resolve) => {
                if (disposed || (!strikeAnimation && !strikes.length)) {
                    resolve();
                    return;
                }
                idleWaiters.push(resolve);
            });
        },
        movePointer(x: number, y: number, immediate = false) {
            if (!active || document.hidden || view !== "front")
                return;
            raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
            const hit = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.24), new THREE.Vector3());
            if (!hit)
                return;
            aim.x = THREE.MathUtils.clamp(hit.x, -1, 1.02);
            aim.y = THREE.MathUtils.clamp(hit.y, 0.12, 1.12);
            hoverTarget.set(aim.x, aim.y, 1.24);
            following = true;
            followTarget(immediate);
        },
        stopFollowing,
        setActive(value: boolean) {
            active = value;
            if (!active) {
                cancelAnimationFrame(frame);
                frame = 0;
                stopFollowing();
                strikeAnimation?.pause();
                resize();
            }
            else {
                resize();
                if (!document.hidden) {
                    strikeAnimation?.resume();
                    nextStrike();
                }
                requestRender();
            }
        },
        setReducedMotion(value: boolean) {
            reducedMotion = value;
            if (value) {
                followAnimation?.cancel();
                followAnimation = null;
                bodyGroup.rotation.z = 0;
            }
            requestRender(true);
        },
        // Used only by the explicit inspection UI (?inspectWoodfish=1), never by scoring.
        inspect(next: string) {
            view = next;
            angle =
                next === "back"
                    ? Math.PI
                    : next === "left"
                        ? -Math.PI / 2
                        : next === "right"
                            ? Math.PI / 2
                            : next === "front"
                                ? 0.13
                                : 0;
            camera.position.set(Math.sin(angle) * 6.5, next === "top" ? 6.5 : next === "bottom" ? -6.5 : 2.15, next === "top" || next === "bottom" ? 0.01 : Math.cos(angle) * 6.5);
            camera.lookAt(target);
            mallet.visible = view === "front";
            floor.visible = contact.visible = baseCushion.visible = view !== "bottom";
            requestRender(true);
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            unsubscribeStyles();
            surfaceBindings = [];
            activeBodyMesh = null;
            activeMalletMesh = null;
            void releaseContent?.();
            stopFollowing();
            strikeAnimation?.cancel();
            strikeAnimation = null;
            strikes.length = 0;
            idleWaiters.splice(0).forEach((wake) => wake());
            modelAsset?.dispose();
            modelAsset = null;
            cancelAnimationFrame(frame);
            observer.disconnect();
            window.removeEventListener("resize", resize);
            renderer.domElement.removeEventListener("webglcontextlost", lost);
            geometries.forEach((g) => g.dispose());
            materials.forEach((m) => m.dispose());
            textures.forEach((t) => t.dispose());
            key.shadow.dispose();
            fill.shadow.dispose();
            rim.shadow.dispose();
            styleRenderer.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            renderer.domElement.remove();
        },
    };
}

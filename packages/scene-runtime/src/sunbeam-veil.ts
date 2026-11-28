import * as THREE from 'three';
import type { GardenKind } from './garden-layout';
import { isOpenSkyWindScene } from './motivated-gobo';
import { getProceduralNoiseAtlas } from './procedural-noise-atlas';

export interface SunbeamVeilOptions {
  readonly id: string;
  readonly kind: GardenKind;
  readonly surfaceY: number;
  readonly night: boolean;
  readonly coastal?: boolean;
  /** Opt-in flag; disabled by default in the high-key cel/macaron look (saves 1 draw call). */
  readonly enabled?: boolean;
}

export interface SunbeamVeilHandle {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.ShaderMaterial;
  update(windTime: number, reducedMotion: boolean): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

/** Sun travel direction aligned with Komorebi daylight sun offset (-6.2, 10.2, 5.2). */
const BEAM_TRAVEL_DIR = new THREE.Vector3(6.2, -10.2, -5.2).normalize();

/**
 * Disabled by default in the high-key pastel cel stage so volumetric shafts do not haze pastel surfaces.
 * When explicitly opted in (`enabled: true`), mounts only on daylight veranda, garden, and courtyard stages
 * while skipping night, coastal, river, table (keeps paper folding crisp), and open-sky wind scenes.
 */
export function shouldMountSunbeamVeil({
  id,
  kind,
  night,
  coastal = false,
  enabled = false,
}: Pick<SunbeamVeilOptions, 'id' | 'kind' | 'night' | 'coastal' | 'enabled'>): boolean {
  if (enabled !== true) return false;
  if (night || coastal) return false;
  if (kind !== 'veranda' && kind !== 'garden' && kind !== 'courtyard') return false;
  if (isOpenSkyWindScene(id)) return false;
  return true;
}

const SUNBEAM_VERTEX_SHADER = /* glsl */ `
attribute vec2 aShaft;
varying vec2 vUv;
varying vec2 vShaft;
varying float vViewDot;

void main() {
  vUv = uv;
  vShaft = aShaft;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vec3 viewNormal = normalize(normalMatrix * normal);
  vec3 viewDir = normalize(-mvPosition.xyz);
  vViewDot = abs(dot(viewNormal, viewDir));
  gl_Position = projectionMatrix * mvPosition;
}
`;

const SUNBEAM_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseAtlas;
uniform vec3 uColor;
uniform float uPeakAlpha;
uniform float uOpacity;
uniform float uTime;
varying vec2 vUv;
varying vec2 vShaft;
varying float vViewDot;

void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float radial = pow(max(0.0, 1.0 - across * across), 2.1);
  float bottomFade = smoothstep(0.0, 0.34, vUv.y);
  float topFade = 1.0 - smoothstep(0.66, 1.0, vUv.y);
  float along = bottomFade * topFade;
  float grazing = smoothstep(0.08, 0.58, vViewDot);

  vec2 streakUv = vec2(vUv.x * 1.6 + vShaft.y * 0.23, vUv.y * 0.45 - uTime * 0.025);
  float streaks = texture2D(uNoiseAtlas, streakUv).a;
  vec2 dustUv = vec2(vUv.x * 1.1 + uTime * 0.018, vUv.y * 1.4 - uTime * 0.032 + vShaft.y * 0.17);
  float dust = texture2D(uNoiseAtlas, dustUv).r;
  float modulation = mix(0.72, 1.18, streaks) * mix(0.84, 1.12, dust);
  float breathe = 0.90 + 0.10 * sin(uTime * 0.42 + vShaft.y);

  float alpha = radial * along * grazing * modulation * breathe * vShaft.x * uPeakAlpha * uOpacity;
  if (alpha < 0.0005) discard;
  gl_FragColor = vec4(uColor, alpha);
}
`;

interface ShaftSpec {
  readonly center: readonly [number, number, number];
  readonly length: number;
  readonly halfWidth: number;
  readonly weight: number;
  readonly phase: number;
}

function buildMergedSunbeamGeometry(surfaceY: number, kind: GardenKind): THREE.BufferGeometry {
  const shafts: readonly ShaftSpec[] =
    kind === 'garden'
      ? [
          { center: [-0.60, surfaceY + 1.92, -1.65], length: 5.2, halfWidth: 0.66, weight: 1.0, phase: 0.0 },
          { center: [-1.70, surfaceY + 2.18, -2.05], length: 4.8, halfWidth: 0.50, weight: 0.80, phase: 1.9 },
          { center: [0.58, surfaceY + 1.78, -2.25], length: 4.6, halfWidth: 0.46, weight: 0.72, phase: 4.1 },
        ]
      : [
          { center: [-0.72, surfaceY + 1.88, -1.55], length: 5.1, halfWidth: 0.68, weight: 1.0, phase: 0.3 },
          { center: [-1.72, surfaceY + 2.12, -1.95], length: 4.7, halfWidth: 0.48, weight: 0.76, phase: 2.2 },
          { center: [0.42, surfaceY + 1.70, -2.18], length: 4.5, halfWidth: 0.44, weight: 0.66, phase: 4.5 },
        ];

  const dir = BEAM_TRAVEL_DIR;
  const sideA = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1)).normalize();
  const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize();

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const shaftData: number[] = [];
  const indices: number[] = [];

  const crossAngles = [0, (72 * Math.PI) / 180] as const;
  const spanDir = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (const shaft of shafts) {
    const cx = shaft.center[0];
    const cy = shaft.center[1];
    const cz = shaft.center[2];
    const halfLen = shaft.length * 0.5;

    for (const angle of crossAngles) {
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      spanDir.set(0, 0, 0).addScaledVector(sideA, ca).addScaledVector(sideB, sa).normalize();
      faceNormal.set(0, 0, 0).addScaledVector(sideA, -sa).addScaledVector(sideB, ca).normalize();

      const base = positions.length / 3;
      // v = 0 at lower end (+halfLen along travel dir), v = 1 at upper entry (-halfLen along travel dir).
      const corners: readonly [number, number, number, number][] = [
        [-1, 1, 0, 0],
        [1, 1, 1, 0],
        [-1, -1, 0, 1],
        [1, -1, 1, 1],
      ];

      for (const [sSign, dSign, u, v] of corners) {
        pt.set(cx, cy, cz)
          .addScaledVector(spanDir, sSign * shaft.halfWidth)
          .addScaledVector(dir, dSign * halfLen);
        positions.push(pt.x, pt.y, pt.z);
        normals.push(faceNormal.x, faceNormal.y, faceNormal.z);
        uvs.push(u, v);
        shaftData.push(shaft.weight, shaft.phase);
      }

      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aShaft', new THREE.Float32BufferAttribute(shaftData, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Lightweight 1-draw-call crossed volumetric sunbeam whisper mounted behind the focal stage.
 * Uses ShaderMaterial + additive blending + shared procedural noise atlas (zero extra textures or shadows).
 */
export function createSunbeamVeil(options: SunbeamVeilOptions): SunbeamVeilHandle | null {
  if (!shouldMountSunbeamVeil(options)) return null;

  const geometry = buildMergedSunbeamGeometry(options.surfaceY, options.kind);
  const peakAlpha = options.kind === 'garden' ? 0.066 : 0.058;
  const material = new THREE.ShaderMaterial({
    name: 'Komorebi sunbeam whisper veil',
    uniforms: {
      uNoiseAtlas: { value: getProceduralNoiseAtlas() },
      uColor: { value: new THREE.Color(0xffe6b2) },
      uPeakAlpha: { value: peakAlpha },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
    },
    vertexShader: SUNBEAM_VERTEX_SHADER,
    fragmentShader: SUNBEAM_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sunbeam-veil';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.raycast = () => {};
  mesh.userData.effect = true;
  mesh.userData.toonSurface = { outline: false };

  let disposed = false;

  return {
    mesh,
    geometry,
    material,
    update(windTime: number, reducedMotion: boolean) {
      if (disposed) return;
      material.uniforms.uTime.value = reducedMotion ? 0 : windTime;
    },
    setVisible(visible: boolean) {
      if (disposed) return;
      mesh.visible = visible;
      material.uniforms.uOpacity.value = visible ? 1 : 0;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

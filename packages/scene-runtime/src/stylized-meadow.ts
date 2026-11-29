import * as THREE from "three";
import type { GardenKind } from "./garden-layout";
import type { EnvironmentTone } from './debug-environment-tone';
import { isInsideCourtyardStonePath } from './courtyard-stone-path';
import { isInsideGardenPaving } from './garden-courtyard-paving';
import { isOnRiverGrassBank } from './river-bank';

// Wind bending and root-to-tip lighting adapted from boona13's MIT-licensed
// threejs-grass-water-shaders. See assets/environments/meadow/ for provenance.
const vertex = /* glsl */ `
  #include <common>
  #include <shadowmap_pars_vertex>
  #include <fog_pars_vertex>
  uniform float meadowTime;
  varying vec3 bladeColor;
  varying float bladeHeight;
  varying vec3 bladeNormal;
  void main() {
    vec3 transformed = position;
    vec3 origin = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float tipWeight = uv.y * uv.y;
    float gust = sin(origin.x * .57 + origin.z * .31 - meadowTime * .85);
    float rustle = sin(origin.x * 2.1 - origin.z * 1.3 + meadowTime * 1.8);
    transformed.x += (.09 + gust * .11 + rustle * .025) * tipWeight;
    transformed.z += (.08 + gust * .065) * tipWeight;
    mat3 im = mat3(instanceMatrix);
    vec3 objectNormal = normal;
    vec3 transformedNormal = objectNormal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
    transformedNormal = normalize(normalMatrix * im * transformedNormal);
    bladeNormal = normalize(transformDirectionByInverseViewMatrix(transformedNormal, viewMatrix));
    bladeColor = instanceColor;
    bladeHeight = uv.y;
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    #include <fog_vertex>
  }
`;

const fragment = /* glsl */ `
  #include <common>
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  #include <fog_pars_fragment>
  varying vec3 bladeColor;
  varying float bladeHeight;
  varying vec3 bladeNormal;
  void main() {
    vec3 n = normalize(bladeNormal) * (gl_FrontFacing ? 1.0 : -1.0);
    float sunlight = .72 + .28 * abs(dot(n, normalize(vec3(-6.0, 9.0, 5.0))));
    float shadow = mix(.6, 1.0, getShadowMask());
    vec3 tip = bladeColor + vec3(.10, .115, .025);
    vec3 color = mix(bladeColor * .69, tip, smoothstep(0.0, 1.0, bladeHeight));
    gl_FragColor = vec4(color * sunlight * shadow * 1.65, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/** Broad, slow variations keep the ground readable even between the grass blades. */
function patch(x: number, z: number) {
  return .5 + .23 * Math.sin(x * .56 + Math.sin(z * .41) * 1.7)
    + .18 * Math.cos(z * .67 - Math.sin(x * .27) * 1.8)
    + .06 * Math.sin(x * 1.43 + z * .82);
}
const shade = new THREE.Color(0x619c44), sun = new THREE.Color(0xabc657), middle = new THREE.Color(0x83b44b);
const originalGrass = [shade, middle, sun];
const deliveryGrass = [0x479638, 0x83bf3b, 0xb6ce46].map(color => new THREE.Color(color));
function grassColor(x: number, z: number, target: THREE.Color, tone: EnvironmentTone = 'original') {
  const [dark, mid, bright] = tone === 'tiny-delivery' ? deliveryGrass : originalGrass;
  const value = THREE.MathUtils.smoothstep(patch(x, z), .15, .88);
  return value < .5 ? target.copy(dark).lerp(mid, value * 2) : target.copy(mid).lerp(bright, (value - .5) * 2);
}

function paintGround(bytes: Uint8Array, tone: EnvironmentTone) {
  const size = 256, color = new THREE.Color(), rgb = { r: 0, g: 0, b: 0 };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    grassColor((x / (size - 1) - .5) * 100, (.5 - y / (size - 1)) * 100 - 12, color, tone).getRGB(rgb, THREE.SRGBColorSpace);
    const i = (y * size + x) * 4;
    bytes.set([Math.round(rgb.r * 255), Math.round(rgb.g * 255), Math.round(rgb.b * 255), 255], i);
  }
}
function createGroundMap() {
  const size = 256, bytes = new Uint8Array(size * size * 4);
  paintGround(bytes, 'original');
  const texture = new THREE.DataTexture(bytes, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true; texture.needsUpdate = true;
  texture.name = "painted-meadow-patches";
  return texture;
}

/** Two curved blades cross in each tuft, so a modest count reads from all cameras. */
function tuftGeometry() {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let blade = 0; blade < 2; blade++) {
    const angle = blade * Math.PI * .55;
    for (let row = 0; row <= 3; row++) {
      const t = row / 3, width = .045 * (1 - t) + .002, bend = t * t * .07;
      for (const side of [-1, 1]) {
        const x = side * width + bend;
        positions.push(Math.cos(angle) * x, t, Math.sin(angle) * x);
        uvs.push((side + 1) / 2, t);
      }
      if (row < 3) {
        const i = blade * 8 + row * 2;
        indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export function canMeadowGrow(kind: GardenKind, x: number, z: number) {
  if (kind === "river") {
    if (Math.abs(x) < 1.95 && z > -1.45 && z < 1.85) return false;
    return isOnRiverGrassBank(x, z);
  }
  if (kind === "veranda") return !(Math.abs(x) < 6.16 && z > -2.58);
  if (kind === "table") return !(Math.abs(x) < 3.08 && z > -1.50);
  if (kind === "garden") return !isInsideGardenPaving(x, z, 0.16);
  if (kind === "courtyard") {
    if (Math.abs(x) < 1.68 && z > -1.30 && z < 1.45) return false;
    return !isInsideCourtyardStonePath(x, z, 0.11);
  }
  return true;
}

export function createStylizedMeadow({ kind, floor, id }: { kind: GardenKind; floor: number; id: string }) {
  let seed = Array.from(id).reduce((n, char) => (n * 31 + char.charCodeAt(0)) >>> 0, 91);
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const points: [number, number, number][] = [];
  const chinowa = id === "chinowa-kuguri";
  // Denser 0.26m grid in the foreground/midground framing zone; 0.36m in the far meadow.
  for (let z = -24; z < 3.2; z += z > -8.5 ? .26 : .36) {
    const stepX = z > -8.5 ? .26 : .36;
    for (let x = -12; x < 12; x += stepX) {
      if (z > -8.5 && Math.abs(x) >= 7.5 && Math.round((x + 12) / stepX) % 2 === 1) continue;
      const jitter = stepX * .88;
      const px = x + random() * jitter, pz = z + random() * jitter;
      if (chinowa && Math.abs(px) < 3.65 && pz > -1.4 && pz < 10) continue;
      if (canMeadowGrow(kind, px, pz) && random() > .10) points.push([px, pz, .22 + random() * .23]);
    }
  }
  const groundMap = createGroundMap(), geometry = tuftGeometry();
  const material = new THREE.ShaderMaterial({
    name: "sunlit-meadow-blades", vertexShader: vertex, fragmentShader: fragment,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog, { meadowTime: { value: 0 } }]),
    lights: true, fog: true, side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, points.length);
  mesh.name = "windswept-meadow"; mesh.userData.toonSurface = { outline: false };
  mesh.castShadow = false; mesh.receiveShadow = true;
  const transform = new THREE.Object3D(), color = new THREE.Color();
  const variations: number[] = [];
  points.forEach(([x, z, height], i) => {
    transform.position.set(x, floor + (kind === "river" ? .08 : .006), z);
    transform.rotation.y = random() * Math.PI * 2; transform.scale.set(1, height, 1); transform.updateMatrix();
    variations.push(.94 + random() * .12);
    mesh.setMatrixAt(i, transform.matrix); mesh.setColorAt(i, grassColor(x, z, color).multiplyScalar(variations[i]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  // Include the maximum shader bend in the culling bounds.
  if (mesh.boundingSphere) mesh.boundingSphere.radius += .3;
  let disposed = false;
  return {
    mesh, groundMap,
    setTone(tone: EnvironmentTone) {
      if (disposed) return;
      paintGround(groundMap.image.data as Uint8Array, tone); groundMap.needsUpdate = true;
      points.forEach(([x, z], i) => mesh.setColorAt(i, grassColor(x, z, color, tone).multiplyScalar(variations[i])));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    update(time: number) { if (!disposed) material.uniforms.meadowTime.value = time; },
    dispose() {
      if (disposed) return; disposed = true;
      mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); groundMap.dispose();
    },
  };
}

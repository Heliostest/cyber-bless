import * as THREE from 'three';
import type { GardenKind } from './garden-layout';
import type { EnvironmentTone } from './debug-environment-tone';
import { canMeadowGrow } from './stylized-meadow';
import { isInsideCourtyardStonePath } from './courtyard-stone-path';
import { isInsideGardenPaving } from './garden-courtyard-paving';
import { createMeadowGrass, meadowInstanceTint, meadowSurfaceTint } from './komorebi/meadow-grass';
import { sampleMeadowField } from './komorebi/meadow-field';
import { environmentHash as hash } from './komorebi/meadow-layout';
import { createKomorebiSurface } from './komorebi-surface';
import type { MotivatedGoboUniforms } from './motivated-gobo';

/** 0 away from the workbench; towards 1 within about 1–1.5 m of it, where props sit. */
export function meadowCalm(x: number, z: number) {
  const dx = Math.max(Math.abs(x) - 2.2, 0), dz = Math.max(-2.2 - z, z - 3.2, 0);
  return 1 - THREE.MathUtils.smoothstep(Math.hypot(dx, dz), .4, 1.5);
}

const MAX_MEADOW_TEX_CACHE = 16;
const GROUND_STROKE_CACHE = new Map<number, Uint8Array<ArrayBuffer>>();
const GROUND_MAP_CACHE = new Map<string, Uint8Array<ArrayBuffer>>();

function setBoundedCache<K, V>(map: Map<K, V>, key: K, value: V): void {
  if (map.has(key)) map.delete(key);
  else if (map.size >= MAX_MEADOW_TEX_CACHE) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

interface RibbonTemplate {
  positions: Float32Array;
  colors: Float32Array;
  normals: Float32Array;
  indices: Uint16Array | Uint32Array;
}

const RIBBON_TEMPLATES = new Map<number, RibbonTemplate>();

function getRibbonTemplate(variant: number): RibbonTemplate {
  let cached = RIBBON_TEMPLATES.get(variant);
  if (!cached) {
    const data = createMeadowGrass(variant, '#8ec978', 'meadow');
    const geometry = new THREE.BufferGeometry();
    const colors: number[] = [];
    const scratch = new THREE.Color();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
    for (let i = 0; i < data.colors.length; i += 4) {
      colors.push(...data.colors.slice(i, i + 3));
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(data.indices);
    geometry.computeVertexNormals();
    const normals = geometry.getAttribute('normal');
    for (let i = 0; i < normals.count; i++) {
      scratch.setRGB(normals.getX(i) * .3, .85 + normals.getY(i) * .15, normals.getZ(i) * .3);
      const length = Math.hypot(scratch.r, scratch.g, scratch.b);
      normals.setXYZ(i, scratch.r / length, scratch.g / length, scratch.b / length);
    }
    const idx = geometry.getIndex()!;
    cached = {
      positions: new Float32Array((geometry.getAttribute('position') as THREE.BufferAttribute).array),
      colors: new Float32Array((geometry.getAttribute('color') as THREE.BufferAttribute).array),
      normals: new Float32Array((normals as THREE.BufferAttribute).array),
      indices: idx.array instanceof Uint16Array ? new Uint16Array(idx.array) : new Uint32Array(idx.array),
    };
    geometry.dispose();
    RIBBON_TEMPLATES.set(variant, cached);
  }
  return cached;
}

/** Low-contrast short strokes (mean .5) that read as close-cropped grass on the bare ground. */
function createGroundStrokes(seed: number) {
  const size = 256;
  let template = GROUND_STROKE_CACHE.get(seed);
  if (!template) {
    const field = new Float32Array(size * size);
    let state = seed >>> 0;
    const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
    for (let n = 0; n < 420; n++) {
      const cx = random() * size, cy = random() * size, length = 5 + random() * 7, angle = Math.PI / 2 + (random() - .5) * .9;
      const value = random() < .6 ? -1 : .8, dx = Math.cos(angle), dy = Math.sin(angle);
      for (let step = -length / 2; step <= length / 2; step += .5) {
        const taper = 1 - Math.abs(step) / (length / 2) * .6;
        for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
          const px = Math.floor(cx + dx * step) + ox, py = Math.floor(cy + dy * step) + oy;
          const across = Math.abs((px + .5 - cx) * dy - (py + .5 - cy) * dx), weight = Math.max(0, 1 - across / 1.1) * taper;
          if (weight <= 0) continue;
          const at = ((py % size + size) % size) * size + ((px % size + size) % size);
          field[at] = Math.max(-1, Math.min(1, field[at] + value * weight * .35));
        }
      }
    }
    const mean = field.reduce((sum, value) => sum + value, 0) / field.length;
    template = new Uint8Array(size * size * 4);
    field.forEach((value, i) => { const v = Math.round(THREE.MathUtils.clamp(.5 + (value - mean) * .5, 0, 1) * 255); template!.set([v, v, v, 255], i * 4); });
    setBoundedCache(GROUND_STROKE_CACHE, seed, template);
  }
  const texture = new THREE.DataTexture(template.slice(), size, size);
  texture.name = 'komorebi-ground-strokes'; texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Adds the stroke detail to a Komorebi ground surface in world space, so stretched UVs never smear it. */
export function decorateMeadowGround(material: THREE.MeshPhongMaterial, strokes: THREE.Texture) {
  const compileSurface = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    compileSurface.call(material, shader, renderer);
    shader.uniforms.kmGroundStrokes = { value: strokes };
    shader.vertexShader = 'varying vec2 kmGroundXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nkmGroundXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = 'uniform sampler2D kmGroundStrokes;\nvarying vec2 kmGroundXZ;\n' + shader.fragmentShader.replace('vec3 outgoingLight=clamp(', `
        // Two rotated scales hide the tile; mipmaps return the neutral mean in the distance.
        float kmStrokeA=texture2D(kmGroundStrokes,kmGroundXZ/1.37).r;
        float kmStrokeB=texture2D(kmGroundStrokes,mat2(.8,-.6,.6,.8)*kmGroundXZ/2.03+vec2(.31,.17)).r;
        kmPigment*=1.0+(kmStrokeA+kmStrokeB-1.0)*vec3(.30,.26,.20);
        vec3 outgoingLight=clamp(`);
  };
  material.customProgramCacheKey = () => 'komorebi-meadow-ground-v1';
  material.userData.komorebiGroundStrokes = strokes;
  return material;
}

/** Original Komorebi ribbon geometry and coherent growth field, placed in Cyber Bless's garden. */
export function createKomorebiMeadow({
  kind,
  floor,
  id,
  gobo,
  isPointVisible,
}: {
  kind: GardenKind;
  floor: number;
  id: string;
  gobo?: MotivatedGoboUniforms;
  /** Optional viewport-frustum filter skipping tufts completely outside the active camera view. */
  isPointVisible?: (x: number, z: number) => boolean;
}) {
  const root = new THREE.Group(); root.name = 'komorebi-meadow';
  const seed = Array.from(id).reduce((n, char) => (n * 31 + char.charCodeAt(0)) >>> 0, 91);
  const time = { value: 0 }, color = new THREE.Color(), transform = new THREE.Object3D();
  const material = createKomorebiSurface(undefined, gobo); material.vertexColors = true; material.side = THREE.DoubleSide;
  material.name = 'Komorebi meadow ribbons'; material.userData.komorebiPigment = true;
  material.userData.komorebiGrass = true;
  const compileSurface = material.onBeforeCompile;
  material.onBeforeCompile = (shader,renderer) => {
    compileSurface.call(material,shader,renderer);
    shader.uniforms.kmGrassTime = time;
    shader.vertexShader = 'uniform float kmGrassTime;\nattribute float kmCalm;\nvarying float kmTipCalm;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      // Near the workbench, quieter tips and gentler sway keep small props legible; the far meadow is unchanged.
      kmTipCalm = kmCalm * smoothstep(.04,.22,position.y);
      vec3 kmOrigin = (modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
      float kmTip = pow(clamp(position.y / .35,0.0,1.0),2.0);
      transformed.xz += vec2(sin(kmGrassTime*.85+kmOrigin.x*.57+kmOrigin.z*.31),
        cos(kmGrassTime*.71+kmOrigin.z*.43)) * .045 * kmTip * (1.0 - .55 * kmCalm);
    `);
    // Preserve the source's upward, soft normals on both sides of each ribbon.
    shader.fragmentShader = 'varying float kmTipCalm;\n' + shader.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', 'normal *= 1.0;'))
      .replace('vec3 outgoingLight=clamp(', 'kmPigment*=1.0-.10*kmTipCalm;\nvec3 outgoingLight=clamp(');
  };
  material.customProgramCacheKey = () => 'komorebi-meadow-v2';
  const chinowa = id === 'chinowa-kuguri';
  const canKomorebiTuftGrow = (px: number, pz: number): boolean => {
    if (chinowa && Math.abs(px) < 3.65 && pz > -1.4 && pz < 10) return false;
    if (kind === 'courtyard') {
      // Protect central doorway/cutaway/altar bases while letting lush foreground grass flank the narrow S-curve stone road.
      if (Math.abs(px) < 1.72 && pz > -1.34 && pz < 1.48) return false;
      const pathPad = .14;
      return !(
        isInsideCourtyardStonePath(px, pz, .05) ||
        isInsideCourtyardStonePath(px - pathPad, pz, .04) ||
        isInsideCourtyardStonePath(px + pathPad, pz, .04) ||
        isInsideCourtyardStonePath(px, pz - pathPad, .04) ||
        isInsideCourtyardStonePath(px, pz + pathPad, .04)
      );
    }
    if (kind === 'garden') {
      // The 5.25 × 4.25 tangram mat extends beyond the paving. Allow for the
      // width and sway of each tuft around the stitched edges and loose pieces.
      if (id === 'chinese-tangram' && Math.abs(px) < 2.92 && Math.abs(pz - .52) < 2.42) return false;
      // Single-margin check matching actual 0.245m tuft radius so grass hugs the stone curb & moss border without a 70cm bald gap.
      return !isInsideGardenPaving(px, pz, .19);
    }
    if (kind === 'veranda') {
      // Veranda deck ends at z = -2.45 (rail at z = -2.50); allow grass right behind the deck at z <= -2.60.
      return !(Math.abs(px) < 6.16 && pz > -2.60);
    }
    if (kind === 'table') {
      // Table deck ends at z = -1.35, |x| <= 2.90; allow grass close behind & beside the table.
      return !(Math.abs(px) < 3.10 && pz > -1.54);
    }
    if (kind === 'river') {
      const bankPad = .12;
      return (
        canMeadowGrow('river', px, pz) &&
        canMeadowGrow('river', px - bankPad, pz) &&
        canMeadowGrow('river', px + bankPad, pz)
      );
    }
    return canMeadowGrow(kind, px, pz);
  };

  const batches: { mesh: THREE.InstancedMesh; points: [number, number][] }[] = [];
  for (let variant = 0; variant < 3; variant++) {
    const tpl = getRibbonTemplate(variant);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(tpl.positions.slice(), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(tpl.colors.slice(), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(tpl.normals.slice(), 3));
    geometry.setIndex(new THREE.BufferAttribute(tpl.indices.slice(), 1));
    const points: [number, number][] = [];
    // Two-zone adaptive sampling: 0.36m in the near/mid camera framing region (z > -8.5, |x| < 7.5)
    // with zero 50% near-stage thinning; 0.58m across the distant background meadow.
    for (let z = -24; z < 3.2; z += z > -8.5 ? .36 : .58) {
      const nearZ = z > -8.5;
      const stepX = nearZ ? .36 : .58;
      for (let x = -12; x < 12; x += stepX) {
        if (nearZ && Math.abs(x) >= 7.5 && Math.round((x + 12) / stepX) % 2 === 1) continue;
        if (Math.floor(hash(x,z,seed) * 3) !== variant) continue;
        const jitter = nearZ ? .25 : .35;
        const px = x + hash(x,z,seed+1) * jitter, pz = z + hash(x,z,seed+2) * jitter;
        if (isPointVisible && !isPointVisible(px, pz)) continue;
        if (!canKomorebiTuftGrow(px, pz)) continue;
        const field = sampleMeadowField(px,pz,seed);
        const nearStage = nearZ && Math.abs(px) < 6.5;
        const keepThreshold = nearStage
          ? .68 + field.density * .30
          : .44 + field.density * .53;
        if (hash(x,z,seed+3) > keepThreshold) continue;
        points.push([px,pz]);
      }
    }
    geometry.setAttribute('kmCalm', new THREE.InstancedBufferAttribute(Float32Array.from(points, ([x,z]) => meadowCalm(x,z)), 1));
    const mesh = new THREE.InstancedMesh(geometry, material, points.length);
    mesh.name = `komorebi-grass-${variant}`; mesh.receiveShadow = true; mesh.userData.komorebiGrass = true;
    mesh.userData.toonSurface = { outline: false, shading: 'smooth' };
    points.forEach(([x,z],i) => {
      const calm = meadowCalm(x, z);
      const rawH = sampleMeadowField(x, z, seed).height;
      const nearLift = z > -6.5 && Math.abs(x) < 5.5 ? Math.max(.82, rawH) : rawH;
      transform.position.set(x, floor + (kind === 'river' ? .08 : .006), z);
      transform.rotation.y = hash(x,z,seed+7) * Math.PI * 2;
      transform.scale.set(1, nearLift * (1 - .10 * calm), 1); transform.updateMatrix(); mesh.setMatrixAt(i,transform.matrix);
    });
    if (points.length > 0) {
      mesh.computeBoundingSphere(); if (mesh.boundingSphere) mesh.boundingSphere.radius += .1;
    }
    batches.push({ mesh,points }); root.add(mesh);
  }
  const size = 256, bytes = new Uint8Array(size * size * 4), groundMap = new THREE.DataTexture(bytes,size,size);
  const groundStrokes = createGroundStrokes(seed);
  groundMap.name = 'painted-meadow-patches'; groundMap.colorSpace = THREE.SRGBColorSpace;
  groundMap.magFilter = THREE.LinearFilter; groundMap.minFilter = THREE.LinearMipmapLinearFilter; groundMap.generateMipmaps = true;
  let disposed = false;
  let activeTone: EnvironmentTone | undefined;
  function setTone(tone: EnvironmentTone) {
    if (disposed) return;
    const delivery = tone === 'tiny-delivery';
    if (activeTone === tone) return;
    activeTone = tone;
    const mapKey = `${seed}:${tone}`;
    let cachedMap = GROUND_MAP_CACHE.get(mapKey);
    if (!cachedMap) {
      cachedMap = new Uint8Array(size * size * 4);
      for (let row=0;row<size;row++) for (let col=0;col<size;col++) {
        const x=(col/(size-1)-.5)*100,z=(.5-row/(size-1))*100-12;
        const value=meadowSurfaceTint(x,z,seed);
        if (delivery) color.set(0x83bf3b).multiplyScalar(.78+value*.27);
        else color.setRGB(0x78/255*(.88+value*.22),0xa4/255*(.80+value*.18),0x6b/255*(.78+value*.18));
        if (tone === 'komorebi') {
          color.r *= .925; color.g *= 1.032; color.b *= 1.13;
        }
        const rgb=color.getRGB({r:0,g:0,b:0},THREE.SRGBColorSpace), at=(row*size+col)*4;
        cachedMap.set([rgb.r*255,rgb.g*255,rgb.b*255,255],at);
      }
      setBoundedCache(GROUND_MAP_CACHE, mapKey, cachedMap);
    }
    bytes.set(cachedMap);
    groundMap.needsUpdate = true;
    for (const {mesh,points} of batches) {
      points.forEach(([x,z],i) => {
        const tint=meadowInstanceTint(x,z,seed);
        color.setRGB(tint[0],tint[1],tint[2]);
        if (tone === 'komorebi') {
          color.r *= .91; color.g *= 1.025; color.b = color.b * 1.12 + .11;
        }
        if (delivery) color.multiply(new THREE.Color(1.07,1.02,.8));
        else color.multiply(new THREE.Color(.96,1.00,.92));
        mesh.setColorAt(i,color);
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  setTone('original');
  return { root, groundMap, groundStrokes, setTone,
    update(value: number) { time.value = value; },
    dispose() {
      if (disposed) return; disposed = true; root.removeFromParent();
      batches.forEach(({mesh})=>{ mesh.dispose(); mesh.geometry.dispose(); }); material.dispose(); groundMap.dispose(); groundStrokes.dispose();
    },
  };
}

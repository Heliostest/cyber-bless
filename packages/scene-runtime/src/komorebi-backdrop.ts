import * as THREE from 'three';
import { createKomorebiSurface } from './komorebi-surface';
import type { MotivatedGoboUniforms } from './motivated-gobo';

/**
 * Display-referred Komorebi daylight pigments for shared backdrop surfaces that were
 * still lit as PBR after 2026-11-06: sand pads, Kenney rocks, planting beds and distant hills.
 * The Komorebi diffuse response clamps the light sum before the pigment, so a sunlit
 * surface shows approximately this colour after the Komorebi grade.
 * Grass, its ground texture, the approved grass palette, and the courtyard stone path
 * own their own Komorebi surfaces and are not remapped here.
 */
export const KOMOREBI_BACKDROP_PIGMENTS = {
  /** Garden sand pads lift into warm cream-almond macaron sand. */
  sand: 0xe6d7be,
  /** Warm milk-salt grey Kenney rocks framing the sunlit focal stage. */
  stone: 0xbab5be,
  /** Bushes, leaves and bed grasses shift into fresh sage-pistachio pastel green. */
  foliage: 0x74ae6b,
  /** Kenney flower petals and centres lift into sakura pink, lilac bloom, and lemon butter. */
  flower: 0xf5c4d2,
  bloom: 0xd8c4ec,
  blossomHeart: 0xf8e5a6,
  /** Layered rolling horizon ridges step gently into milk-mint and pastel sky blue. */
  hill: 0x86b87a,
  distantHill: 0xa6cca2,
  farRidge: 0xc2dde8,
} as const;
export type BackdropRole = keyof typeof KOMOREBI_BACKDROP_PIGMENTS;

function isBackdropRole(value: unknown): value is BackdropRole {
  return typeof value === 'string' && Object.hasOwn(KOMOREBI_BACKDROP_PIGMENTS, value);
}

const FLOWER_CALIBRATION_ROLES = new Set<BackdropRole>(['flower', 'bloom', 'blossomHeart']);

type AtmosphereProfile = { readonly near: number; readonly far: number; readonly strength: number };
const ATMOSPHERE_PROFILES: Partial<Record<BackdropRole, AtmosphereProfile>> = {
  foliage: { near: 10, far: 44, strength: 0.06 },
  stone: { near: 10, far: 44, strength: 0.055 },
  hill: { near: 12, far: 46, strength: 0.085 },
  distantHill: { near: 14, far: 48, strength: 0.115 },
  farRidge: { near: 16, far: 52, strength: 0.145 },
};

// Matches Komorebi's elevated daylight upper-left key sun direction (-6.2, 10.2, 5.2).
const KOMOREBI_SUN_DIRECTION = new THREE.Vector3(-6.2, 10.2, 5.2).normalize();
// Display-referred mist endpoints: airy milk-salt sky blue vs creamy apricot-blush haze.
const KOMOREBI_COOL_MIST = new THREE.Vector3(0.76, 0.87, 0.94);
const KOMOREBI_WARM_MIST = new THREE.Vector3(0.99, 0.93, 0.88);

/**
 * Soften Kenney flower petal/centre shadows under Komorebi's high-key pastel rig:
 * thin Kenney petals lift their shaded undersides into a creamy pastel lilac-pink floor
 * so blossoms stay luminous from every angle while sunlit faces stay exact.
 */
function calibrateFlowerSurface(surface: THREE.MeshPhongMaterial) {
  const compileSurface = surface.onBeforeCompile;
  surface.onBeforeCompile = (shader, renderer) => {
    compileSurface.call(surface, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\nobjectNormal = normalize(vec3(objectNormal.x * 0.55, abs(objectNormal.y) * 0.5 + 0.55, objectNormal.z * 0.55));',
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      'vec3 outgoingLight=mix(vec3(0.405,0.43,0.52),vec3(1.0),clamp(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,0.0,1.0))*kmPigment',
      'vec3 outgoingLight=mix(vec3(.74,.70,.78),vec3(1.0),clamp(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,0.0,1.0))*kmPigment',
    );
  };
  surface.customProgramCacheKey = () => 'komorebi-backdrop-flower-v1';
}

/**
 * Add lightweight warm solar forward-inscattering and distance aerial mist to distant ridges,
 * foliage, and stones while keeping foreground props (< 10 m) and sand pads crisp.
 */
function applyBackdropAtmosphere(surface: THREE.MeshPhongMaterial, profile: AtmosphereProfile) {
  const compileSurface = surface.onBeforeCompile;
  const atmosRange = new THREE.Vector2(profile.near, profile.far);
  surface.onBeforeCompile = (shader, renderer) => {
    compileSurface.call(surface, shader, renderer);
    shader.uniforms.uKmSunDir = { value: KOMOREBI_SUN_DIRECTION };
    shader.uniforms.uKmCoolMist = { value: KOMOREBI_COOL_MIST };
    shader.uniforms.uKmWarmMist = { value: KOMOREBI_WARM_MIST };
    shader.uniforms.uKmAtmosRange = { value: atmosRange };
    shader.uniforms.uKmAtmosStrength = { value: profile.strength };
    shader.vertexShader =
      'varying vec3 vKmWorldPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vec4 kmAtmosPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          kmAtmosPos = instanceMatrix * kmAtmosPos;
        #endif
        vKmWorldPos = (modelMatrix * kmAtmosPos).xyz;
        `,
      );
    shader.fragmentShader =
      /* glsl */ `
      uniform vec3 uKmSunDir;
      uniform vec3 uKmCoolMist;
      uniform vec3 uKmWarmMist;
      uniform vec2 uKmAtmosRange;
      uniform float uKmAtmosStrength;
      varying vec3 vKmWorldPos;
      ` +
      shader.fragmentShader.replace(
        'outgoingLight=pow(max(outgoingLight,vec3(0.0)),vec3(2.2));',
        /* glsl */ `
        {
          vec3 kmViewVec = vKmWorldPos - cameraPosition;
          float kmDist = length(kmViewVec);
          vec3 kmViewDir = kmViewVec / max(kmDist, 1e-4);
          float kmSunAlign = dot(kmViewDir, uKmSunDir);
          float kmScatter = clamp(
            pow(max(kmSunAlign, 0.0), 4.0) * 0.68 + smoothstep(-0.48, 0.35, kmSunAlign) * 0.48,
            0.0,
            1.0
          );
          vec3 kmMist = mix(uKmCoolMist, uKmWarmMist, kmScatter);
          float kmDistFade = smoothstep(uKmAtmosRange.x, uKmAtmosRange.y, kmDist);
          float kmHeightFade = mix(0.62, 1.0, exp(-max(vKmWorldPos.y + 0.6, 0.0) * 0.16));
          outgoingLight = mix(outgoingLight, kmMist, clamp(kmDistFade * kmHeightFade * uKmAtmosStrength, 0.0, 0.72));
        }
        outgoingLight=pow(max(outgoingLight,vec3(0.0)),vec3(2.2));`,
      );
  };
  surface.customProgramCacheKey = () => 'komorebi-backdrop-atmosphere-v1';
}

function calibratePropSurface(surface: THREE.MeshPhongMaterial, role: BackdropRole) {
  if (FLOWER_CALIBRATION_ROLES.has(role)) {
    calibrateFlowerSurface(surface);
    return;
  }
  const atmosphere = ATMOSPHERE_PROFILES[role];
  if (atmosphere) {
    applyBackdropAtmosphere(surface, atmosphere);
  }
}

/**
 * Komorebi daylight paints tagged backdrop materials (`userData.backdropRole`) with the
 * meadow's clamped diffuse response. Their PBR sources are kept and restored for other
 * tones and night, so the comparison console and teardown see the original materials.
 */
export function createKomorebiBackdrop(root: THREE.Object3D, gobo?: MotivatedGoboUniforms) {
  const surfaces = new Map<THREE.MeshStandardMaterial, THREE.MeshPhongMaterial>();
  const swapped = new Map<THREE.Mesh, THREE.Material>();
  let enabled = false, disposed = false;
  function surfaceFor(source: THREE.MeshStandardMaterial, role: BackdropRole) {
    let surface = surfaces.get(source);
    if (!surface) {
      surface = createKomorebiSurface(source, role === 'sand' ? gobo : undefined);
      // Preserve vertex color modulation (e.g. sunlit ridge crests vs misty bases).
      surface.vertexColors = source.vertexColors;
      // Like the meadow, Komorebi pigments are display values carried in the linear slots.
      surface.color.setHex(KOMOREBI_BACKDROP_PIGMENTS[role], THREE.LinearSRGBColorSpace);
      surface.name = `Komorebi backdrop ${role}`;
      // An optional linear multiplier (grain, worn edges) owned by the environment, daylight only.
      const detail = source.userData.komorebiDetailMap;
      if (detail instanceof THREE.Texture) surface.map = detail;
      calibratePropSurface(surface, role);
      surfaces.set(source, surface);
    }
    return surface;
  }
  function attach() {
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh) || Array.isArray(object.material) || swapped.has(object)) return;
      if (object.userData.stonePath || object.userData.courtyardSkin) return;
      const source = object.material, role = source.userData.backdropRole;
      if (!(source instanceof THREE.MeshStandardMaterial) || source.userData.komorebiPigment || !isBackdropRole(role)) return;
      swapped.set(object, source);
      object.material = surfaceFor(source, role);
    });
  }
  function detach() {
    swapped.forEach((source, mesh) => { mesh.material = source; });
    swapped.clear();
  }
  return {
    get enabled() { return enabled; },
    /** Night and the comparison tones keep the PBR backdrop; Komorebi daylight uses the calibrated diffuse. */
    setEnabled(next: boolean) {
      if (disposed) return;
      enabled = next;
      if (next) attach(); else detach();
    },
    dispose() {
      if (disposed) return;
      disposed = true; detach();
      surfaces.forEach(surface => surface.dispose()); surfaces.clear();
    },
  };
}

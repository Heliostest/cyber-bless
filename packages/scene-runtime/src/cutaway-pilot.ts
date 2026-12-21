import * as THREE from 'three'
import type { RenderStyleHooks } from 'three-render-styles/webgl'
import { getEnvironmentProfile } from './environment-profiles'

type CutawayProfile = {
  enabled: boolean
  tone: number
  contact: number
  radius: number // Scene units, independent of DPR and camera zoom.
}

const daylight: CutawayProfile = { enabled: true, tone: .82, contact: .60, radius: .10 }
// The night grade already deepens shadows around the pools of warm light.
const night: CutawayProfile = { enabled: true, tone: .68, contact: .42, radius: .10 }

// Keep the five approved comparisons, including the lighter contact on woodfish.
const overrides = new Map<string, CutawayProfile>([
  ['alasita-miniature-house', { enabled: true, tone: .94, contact: .82, radius: .14 }],
  ['pucara-rooftop-bulls',    { enabled: true, tone: .86, contact: .76, radius: .115 }],
  ['ema-votive-plaque',       { enabled: true, tone: .87, contact: .64, radius: .095 }],
  ['woodfish',                { enabled: true, tone: .77, contact: .34, radius: .085 }],
  ['furin-wind-chime',        { enabled: true, tone: .90, contact: .48, radius: .065 }],
])

export function cutawayProfile(id: string, search = typeof location === 'undefined' ? '' : location.search) {
  const variant = new URLSearchParams(search).get('cutaway') ?? '1'
  if (variant !== '1') return undefined
  const profile = overrides.get(id) ?? (getEnvironmentProfile(id)?.night ? night : daylight)
  return profile.enabled ? profile : undefined
}

// Reuse the subject normal pass's depth before drawing the opaque colour.
// Transparent panes, focus shells and UI never enter that selection. Project
// from view space so even the transmission buffer uses the correct UVs.
const contactGLSL = /* glsl */ `
uniform highp sampler2D cutawayDepth;
uniform mat4 cutawayProjection;
uniform vec2 cutawayContact;

float cutawaySlope(vec2 uv, float center, float radius) {
  float z = textureLod(cutawayDepth, uv, 0.).r;
  // An empty tap cancels its pair, so a silhouette never gains a second rim.
  if (z >= 1.) return -1.;
  float ndc = z * 2. - 1.;
  mat4 p = cutawayProjection;
  // Solve clip.z / clip.w for positive view distance, for either camera.
  float distanceZ = (p[3][2] - ndc * p[3][3]) / (p[2][2] - ndc * p[2][3]);
  float dz = center - distanceZ;
  return dz * inversesqrt(dz*dz + radius*radius)
    * (1. - smoothstep(radius * 1.6, radius * 3.8, abs(dz)));
}

float cutawayOcclusion(vec3 viewPosition) {
  vec4 clip = cutawayProjection * vec4(-viewPosition, 1.);
  vec2 uv = .5 + .5 * clip.xy / clip.w;
  vec2 margin = min(uv, 1. - uv);
  vec2 perUnit = .5 * vec2(cutawayProjection[0][0], cutawayProjection[1][1]) / clip.w;
  float pixel = 1. / (perUnit.y * float(textureSize(cutawayDepth, 0).y));
  float sum = 0.;
  vec2 dir = vec2(1., 0.);
  // Five opposed pairs cancel a plane's slope. Ignore remote silhouettes
  // and increase bias when a sample spans only a few framebuffer pixels.
  for (int i = 0; i < 5; ++i) {
    float radius = max(1.5 * pixel, cutawayContact.x * (.24 + .19 * float(i)));
    vec2 offset = dir * perUnit * radius;
    if (all(greaterThan(margin, abs(offset)))) {
      float a = cutawaySlope(uv + offset, viewPosition.z, radius);
      float b = cutawaySlope(uv - offset, viewPosition.z, radius);
      sum += clamp(a + b - (.055 + .45 * pixel / radius), 0., 1.);
    }
    dir = mat2(.309017, .951057, -.951057, .309017) * dir;
  }
  return min(.52, sum * .23) * cutawayContact.y;
}
`

// Work in linear light after the existing subject finish. A stepped key and
// cool fill follow the model normals, with actual diffuse light gating sunlit
// faces. Leave the specular and emissive contributions out of the tint.
const toneGLSL = /* glsl */ `
{
  vec3 key = normalize(mat3(viewMatrix) * vec3(-.52, .82, .46));
  vec3 luma = vec3(.2126, .7152, .0722);
  float direct = dot(reflectedLight.directDiffuse, luma) / max(.02, dot(diffuseColor.rgb, luma));
  float exposure = .70 * dot(normal, key) + .30 * clamp(direct, 0., 1.);
  float aa = clamp(fwidth(exposure), .035, .12);
  vec3 shade = mix(vec3(.57,.66,.86), vec3(.96,.88,.82), smoothstep(.06-aa,.06+aa,exposure));
  shade = mix(shade, vec3(1.34,1.14,.90), smoothstep(.48-aa,.48+aa,exposure));
  vec3 gain = mix(vec3(1.), shade, cutawayTone);
  #ifdef CUTAWAY_CONTACT
    gain *= exp(-vec3(.98, 1.13, 1.19) * cutawayOcclusion(vViewPosition));
  #endif
  vec3 spec = totalSpecular;
  #ifdef USE_SHEEN
    spec += sheenSpecularDirect + sheenSpecularIndirect;
  #endif
  #ifdef USE_CLEARCOAT
    spec = spec * (1. - material.clearcoat * Fcc)
      + material.clearcoat * (clearcoatSpecularDirect + clearcoatSpecularIndirect);
  #endif
  vec3 body = max(vec3(0.), gl_FragColor.rgb - max(spec, vec3(0.)) - totalEmissiveRadiance);
  // Roll off positive gain near white, including hand-painted glints.
  vec3 lift = (1. - smoothstep(vec3(.58), vec3(1.), gl_FragColor.rgb)) * max(gain - 1., vec3(0.));
  gl_FragColor.rgb += body * (min(gain - 1., vec3(0.)) + lift);
}
`

function solid(material: THREE.Material) {
  return material instanceof THREE.MeshStandardMaterial &&
    !material.transparent && material.opacity === 1 && material.depthTest && material.depthWrite &&
    material.colorWrite && material.blending === THREE.NormalBlending && !material.wireframe &&
    !material.alphaTest && !material.alphaHash && !material.alphaMap &&
    !material.emissiveMap && !(material.emissiveIntensity > 0 &&
      (material.emissive.r > 0 || material.emissive.g > 0 || material.emissive.b > 0)) &&
    !(material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0) &&
    !material.userData.ritualOptics && !material.userData.botanicalSurface &&
    !material.userData.komorebiSurface && !material.userData.komorebiGrass &&
    !material.userData.waterRendering && material.metalness < .5
}

export function cutawayHooks(base: RenderStyleHooks, profile: CutawayProfile,
  camera: THREE.Camera, depth: THREE.DepthTexture | null): RenderStyleHooks {
  const installed = new WeakSet<THREE.Material>()
  const uniforms = {
    cutawayTone: new THREE.Uniform(profile.tone),
    ...(depth && {
      cutawayDepth: new THREE.Uniform(depth),
      cutawayProjection: new THREE.Uniform(camera.projectionMatrix),
      cutawayContact: new THREE.Uniform(new THREE.Vector2(profile.radius, profile.contact)),
    }),
  }
  return {
    ...base,
    // Rebuild the clone if a live prop becomes emissive or changes eligibility.
    getMaterialSignature(source) {
      return (base.getMaterialSignature?.(source) ?? '') + '|solid:' + solid(source)
    },
    syncAdaptedMaterial(source, target, context) {
      base.syncAdaptedMaterial?.(source, target, context)
      // Respect hand-painted details (e.g. flowers on the chime) and the
      // deliberately smooth woodfish cushion, even when they are opaque PBR.
      if (installed.has(target) || context.inEnvironment || context.style !== 'toon-soft' ||
          context.hint.outline === false || context.hint.shading === 'smooth' ||
          source === target || !solid(source) || !solid(target)) return
      installed.add(target)
      const before = target.onBeforeCompile
      const key = target.customProgramCacheKey() + (depth ? '|cutaway-contact-v1' : '|cutaway-tone-v1')
      target.customProgramCacheKey = () => key
      target.onBeforeCompile = function(shader, renderer) {
        before.call(this, shader, renderer)
        const output = '#include <opaque_fragment>'
        if (!shader.fragmentShader.includes(output)) return
        Object.assign(shader.uniforms, uniforms)
        // Subject finishes prepend their paint to this same include at draw
        // time. Keep the include intact and only modify RGB after it.
        shader.fragmentShader = 'uniform float cutawayTone;\n' +
          (depth ? '#define CUTAWAY_CONTACT\n' + contactGLSL : '') +
          shader.fragmentShader.replace(output, output + '\n' + toneGLSL)
      }
    },
  }
}

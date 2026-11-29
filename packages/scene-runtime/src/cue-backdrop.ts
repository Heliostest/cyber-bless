import * as THREE from 'three'

/** One GPU-only copy of the finished world, shared by all labels in a scene. */
export function createCueBackdrop() {
  const resolution = new THREE.Vector2(1, 1)
  const uniforms = { cueBackdrop: { value: null as THREE.FramebufferTexture | null },
    cueResolution: { value: resolution }, cuePixelRatio: { value: 1 }, cueGlassReady: { value: 0 }, cueBackdropSrgb: { value: 1 },
    cueNight: { value: 0 }, cueGlareProgress: { value: -1 } }
  let disposed = false
  return {
    uniforms,
    setNight(night: boolean) {
      uniforms.cueNight.value = night ? 1 : 0
    },
    capture(renderer: THREE.WebGLRenderer) {
      if (disposed) return
      renderer.getDrawingBufferSize(resolution)
      if (resolution.x < 1 || resolution.y < 1) return
      let texture = uniforms.cueBackdrop.value
      if (!texture || texture.image.width !== resolution.x || texture.image.height !== resolution.y) {
        texture?.dispose()
        texture = new THREE.FramebufferTexture(resolution.x, resolution.y)
        texture.minFilter = texture.magFilter = THREE.LinearFilter
        // Default RGBA8 framebuffers cannot copy into SRGB8_ALPHA8 on WebGL.
        // Keep compatible raw storage and decode each sample in the shader.
        uniforms.cueBackdrop.value = texture
      }
      uniforms.cuePixelRatio.value = renderer.getPixelRatio()
      uniforms.cueBackdropSrgb.value = renderer.outputColorSpace === THREE.LinearSRGBColorSpace ? 0 : 1
      // r170 can skip activating unit 0 when this texture is already cached
      // there. copyTexSubImage2D must not write into the last text-map unit.
      renderer.state.activeTexture(renderer.getContext().TEXTURE0)
      renderer.copyFramebufferToTexture(texture)
      uniforms.cueGlassReady.value = 1
    },
    dispose() {
      if (disposed) return
      disposed = true; uniforms.cueBackdrop.value?.dispose()
      uniforms.cueBackdrop.value = null; uniforms.cueGlassReady.value = 0
    },
  }
}
export type CueBackdrop = ReturnType<typeof createCueBackdrop>

/** Keep Sprite's typography/opacity while replacing only its glass backing. */
export function applyCueGlass(material: THREE.SpriteMaterial, backdrop: CueBackdrop, size: THREE.Vector2) {
  material.customProgramCacheKey = () => 'scene-cue-frosted-glass-v4'
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, backdrop.uniforms, { cueSize: { value: size } })
    shader.fragmentShader = /* glsl */`
uniform sampler2D cueBackdrop;
uniform vec2 cueResolution;
uniform float cuePixelRatio;
uniform float cueGlassReady;
uniform float cueBackdropSrgb;
uniform float cueNight;
uniform float cueGlareProgress;
uniform vec2 cueSize;
vec3 cueRead(vec2 uv) {
  vec4 color = texture2D(cueBackdrop, uv);
  return mix(color.rgb, sRGBTransferEOTF(color).rgb, cueBackdropSrgb);
}
vec3 cueFrost(vec2 uv) {
  vec2 d = vec2(3.0 * cuePixelRatio) / cueResolution;
  vec3 color = cueRead(uv) * .16;
  color += cueRead(uv + d * vec2(1., 0.)) * .10;
  color += cueRead(uv + d * vec2(-1., 0.)) * .10;
  color += cueRead(uv + d * vec2(0., 1.)) * .10;
  color += cueRead(uv + d * vec2(0., -1.)) * .10;
  color += cueRead(uv + d * vec2(.75, .75)) * .07;
  color += cueRead(uv + d * vec2(-.75, .75)) * .07;
  color += cueRead(uv + d * vec2(.75, -.75)) * .07;
  color += cueRead(uv + d * vec2(-.75, -.75)) * .07;
  color += cueRead(uv + d * vec2(1.8, .4)) * .04;
  color += cueRead(uv + d * vec2(-1.8, -.4)) * .04;
  color += cueRead(uv + d * vec2(.4, -1.8)) * .04;
  color += cueRead(uv + d * vec2(-.4, 1.8)) * .04;
  return mix(vec3(dot(color, vec3(.2126, .7152, .0722))), color, .88);
}
` + shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
#include <map_fragment>
#ifdef USE_MAP
  if (cueGlassReady > .5) {
    float radius = min(14., (cueSize.y - 8.) * .5);
    vec2 corner = abs((vMapUv - .5) * cueSize) - (cueSize * .5 - 4. - radius);
    float distanceToEdge = length(max(corner, 0.)) + min(max(corner.x, corner.y), 0.) - radius;
    float glassMask = 1. - smoothstep(-.5, .5, distanceToEdge);
    float inkAlpha = diffuseColor.a / max(opacity, .0001);
    vec3 behind = cueFrost(gl_FragCoord.xy / cueResolution);
    // Lock light/dark glass polarity to the scene's actual day/night stage rather than
    // per-frame raw background texels, so swaying foliage or breathing cameras never strobe.
    float night = clamp(cueNight, 0., 1.);
    vec3 dayGlass = mix(behind, vec3(.992, .978, .945), .58);
    vec3 nightGlass = mix(behind * .52, vec3(.032, .044, .072), .56);
    vec3 frosted = mix(dayGlass, nightGlass, night);
    float pigment = 1. - smoothstep(.12, .4, dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)));
    float lettering = pigment * smoothstep(.18, .65, inkAlpha);
    float surface = (1. - lettering) * (1. - smoothstep(.22, .65, inkAlpha));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02, .03, .05), night * surface);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .96, .95), night * lettering);
    diffuseColor.rgb = mix(frosted, diffuseColor.rgb, inkAlpha);
    if (cueGlareProgress >= 0.) {
      float phase = cueGlareProgress * cueGlareProgress * (3. - 2. * cueGlareProgress);
      vec2 local = (vMapUv - .5) * cueSize;
      float reach = cueSize.x * .5 + cueSize.y * .24 + 24.;
      float along = local.x + local.y * .48 - mix(-reach, reach, phase);
      float width = max(16., cueSize.x * .17);
      float broad = along / width;
      float softBand = exp(-broad * broad);
      float rim = 1. - smoothstep(.3, 1.5, abs(distanceToEdge));
      float envelope = sin(cueGlareProgress * 3.14159265);
      float reflection = envelope * rim * softBand * .12;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), min(.06, reflection) * glassMask * (1. - lettering));
    }
    diffuseColor.a = max(diffuseColor.a, glassMask * opacity * .92);
  }
#endif
`)
  }
}

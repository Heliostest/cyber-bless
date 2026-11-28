import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { Texture, Uniform } from "three";

const CEL_OUTLINE_FRAGMENT = /* glsl */ `
  uniform sampler2D normalTexture;
  uniform sampler2D subjectDepth;
  uniform float pixelRatio;
  uniform float lineWidth;
  uniform float strength;

  vec2 celOutlineBounded(vec2 uv) {
    return clamp(uv, vec2(0.0), vec2(1.0));
  }

  // Validates that a normal-buffer pixel belongs to a visible selected subject
  // rather than an occluded surface peeking through an unselected wall or table.
  float celOutlineSubjectVisible(vec4 normalSample, float actualViewZ, float selectedViewZ) {
    return normalSample.a * float(abs(actualViewZ - selectedViewZ) < max(0.004, actualViewZ * 0.002));
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    if (inputColor.a < 0.001) {
      outputColor = inputColor;
      return;
    }
    float rawDepth = readDepth(uv);
    if (rawDepth >= 0.999999) {
      outputColor = inputColor;
      return;
    }
    vec4 center = texture2D(normalTexture, uv);
    // Fast skip for sky, ground, grass, water, and unselected backdrops.
    if (center.a < 0.5) {
      outputColor = inputColor;
      return;
    }
    float actualViewZ = -getViewZ(rawDepth);
    float selectedViewZ = -getViewZ(texture2D(subjectDepth, uv).r);
    float subject = celOutlineSubjectVisible(center, actualViewZ, selectedViewZ);
    if (subject < 0.5) {
      outputColor = inputColor;
      return;
    }
    float nearDetail = 1.0 - smoothstep(9.0, 20.0, actualViewZ);
    if (nearDetail <= 0.001) {
      outputColor = inputColor;
      return;
    }

    vec2 stepPx = texelSize * pixelRatio * lineWidth;
    float boundary = 0.0;
    float crease = 0.0;
    for (int i = 0; i < 8; i++) {
      vec2 dir;
      float weight;
      if (i == 0) { dir = vec2(1.0, 0.0); weight = 1.0; }
      else if (i == 1) { dir = vec2(-1.0, 0.0); weight = 1.0; }
      else if (i == 2) { dir = vec2(0.0, 1.0); weight = 1.0; }
      else if (i == 3) { dir = vec2(0.0, -1.0); weight = 1.0; }
      else if (i == 4) { dir = vec2(0.7071, 0.7071); weight = 0.85; }
      else if (i == 5) { dir = vec2(-0.7071, 0.7071); weight = 0.85; }
      else if (i == 6) { dir = vec2(0.7071, -0.7071); weight = 0.85; }
      else { dir = vec2(-0.7071, -0.7071); weight = 0.85; }

      vec2 p = celOutlineBounded(uv + dir * stepPx);
      vec4 neighbor = texture2D(normalTexture, p);
      float neighborSubjZ = -getViewZ(texture2D(subjectDepth, p).r);
      float neighborActualZ = -getViewZ(readDepth(p));
      float neighborVis = celOutlineSubjectVisible(neighbor, neighborActualZ, neighborSubjZ);

      float silhouette = abs(center.a - neighborVis);
      float depthJump = smoothstep(0.012, 0.038, abs(actualViewZ - neighborSubjZ) / max(actualViewZ, 0.1)) * neighborVis;
      boundary = max(boundary, max(silhouette, depthJump) * weight);
      crease = max(crease, smoothstep(0.22, 0.50, length(center.rgb - neighbor.rgb)) * neighborVis * weight);
    }

    float edge = max(boundary, crease * 0.82);
    // Colored trace (色トレス): tint each contour with local sRGB pigment + roasted cocoa-plum (#5e4342).
    vec3 baseSrgb = pow(max(inputColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
    float baseLuma = dot(baseSrgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 inkSrgb = mix(baseSrgb * 0.45, vec3(0.3686, 0.2627, 0.2588), 0.52);
    vec3 inkLinear = sRGBToLinear(vec4(clamp(inkSrgb, 0.0, 1.0), 1.0)).rgb;

    // Soften sunlit upper-left rims (~50% lighter) and fade gently on very bright glints.
    vec3 viewN = normalize(center.rgb * 2.0 - 1.0 + vec3(0.00001));
    float sunThin = mix(1.0, 0.48, smoothstep(0.22, 0.84, dot(viewN, normalize(vec3(-0.45, 0.72, 0.52)))));
    float brightFade = mix(1.0, 0.72, smoothstep(0.86, 0.99, baseLuma));

    float inkAmount = clamp(edge * subject * nearDetail * sunThin * brightFade * strength, 0.0, 0.92);
    outputColor = vec4(mix(inputColor.rgb, inkLinear, inkAmount), inputColor.a);
  }
`;

/**
 * Clean-room colored-trace (色トレス) outer silhouette and interior crease outline effect.
 * Declares only `EffectAttribute.DEPTH` (never `CONVOLUTION`) so it merges cleanly into
 * the final Bloom + Grade/ToneMapping `EffectPass` with zero extra full-screen passes.
 */
export function createCelOutlineEffect(
  normalTexture: Texture,
  subjectDepth: Texture,
  pixelRatio: number,
) {
  return new Effect("CelOutlineEffect", CEL_OUTLINE_FRAGMENT, {
    blendFunction: BlendFunction.NORMAL,
    attributes: EffectAttribute.DEPTH,
    uniforms: new Map<string, Uniform>([
      ["normalTexture", new Uniform(normalTexture)],
      ["subjectDepth", new Uniform(subjectDepth)],
      ["pixelRatio", new Uniform(pixelRatio)],
      ["lineWidth", new Uniform(1.05)],
      ["strength", new Uniform(0.82)],
    ]),
  });
}

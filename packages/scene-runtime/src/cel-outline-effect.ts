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

  vec2 celOutlineDir(int k) {
    if (k == 0) return vec2(1.0, 0.0);
    if (k == 1) return vec2(0.8660254, 0.5);
    if (k == 2) return vec2(0.5, 0.8660254);
    if (k == 3) return vec2(0.0, 1.0);
    if (k == 4) return vec2(-0.5, 0.8660254);
    return vec2(-0.8660254, 0.5);
  }

  void celOutlinePushCrease(float c, inout float maxC, inout float secondC) {
    if (c > maxC) {
      secondC = maxC;
      maxC = c;
    } else if (c > secondC) {
      secondC = c;
    }
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    if (inputColor.a < 0.001) {
      outputColor = inputColor;
      return;
    }
    vec4 center = texture2D(normalTexture, uv);
    float rawDepth = readDepth(uv);
    bool isSky = rawDepth >= 0.999999;
    float actualViewZ = isSky ? 1000.0 : -getViewZ(rawDepth);
    float subject = 0.0;
    if (center.a >= 0.5 && !isSky) {
      float selectedViewZ = -getViewZ(texture2D(subjectDepth, uv).r);
      subject = celOutlineSubjectVisible(center, actualViewZ, selectedViewZ);
    }

    vec2 pxUnit = texelSize * pixelRatio;

    // Outside selected subjects (sky, ground, water, unselected backdrops): fast 4-tap skip,
    // then straddle the outer ~42% of the stroke with a smooth 12-direction circular kernel
    // so diagonal silhouettes get round, anti-aliased outer edges instead of 1px staircases.
    if (subject < 0.5) {
      vec2 outerProbe = pxUnit * (lineWidth * 0.46);
      float nearMask = max(
        max(texture2D(normalTexture, celOutlineBounded(uv + vec2(outerProbe.x, 0.0))).a,
            texture2D(normalTexture, celOutlineBounded(uv - vec2(outerProbe.x, 0.0))).a),
        max(texture2D(normalTexture, celOutlineBounded(uv + vec2(0.0, outerProbe.y))).a,
            texture2D(normalTexture, celOutlineBounded(uv - vec2(0.0, outerProbe.y))).a)
      );
      if (nearMask < 0.5) {
        outputColor = inputColor;
        return;
      }

      vec2 stepOut0 = pxUnit * (lineWidth * 0.22);
      vec2 stepOut1 = pxUnit * (lineWidth * 0.42);
      float outerEdge = 0.0;
      float bestSubjZ = 1000.0;
      vec3 accumN = vec3(0.0);

      for (int k = 0; k < 6; k++) {
        vec2 dir = celOutlineDir(k);
        for (int s = 0; s < 2; s++) {
          vec2 d = s == 0 ? dir : -dir;
          vec2 p1 = celOutlineBounded(uv + d * stepOut1);
          vec4 n1 = texture2D(normalTexture, p1);
          if (n1.a >= 0.5) {
            float nSubjZ = -getViewZ(texture2D(subjectDepth, p1).r);
            float nActZ = -getViewZ(readDepth(p1));
            float nVis = celOutlineSubjectVisible(n1, nActZ, nSubjZ);
            float unoccluded = isSky ? 1.0 : float(nSubjZ <= actualViewZ + max(0.008, actualViewZ * 0.0035));
            float hit = nVis * unoccluded;
            if (hit > 0.5) {
              outerEdge = max(outerEdge, 0.54);
              bestSubjZ = min(bestSubjZ, nSubjZ);
              accumN += n1.rgb * 2.0 - 1.0;
            }
          }
          if (k == 0 || k == 2 || k == 4) {
            vec2 p0 = celOutlineBounded(uv + d * stepOut0);
            vec4 n0 = texture2D(normalTexture, p0);
            if (n0.a >= 0.5) {
              float nSubjZ0 = -getViewZ(texture2D(subjectDepth, p0).r);
              float nActZ0 = -getViewZ(readDepth(p0));
              float nVis0 = celOutlineSubjectVisible(n0, nActZ0, nSubjZ0);
              float unoccluded0 = isSky ? 1.0 : float(nSubjZ0 <= actualViewZ + max(0.008, actualViewZ * 0.0035));
              float hit0 = nVis0 * unoccluded0;
              if (hit0 > 0.5) {
                outerEdge = max(outerEdge, 0.90);
                bestSubjZ = min(bestSubjZ, nSubjZ0);
                accumN += (n0.rgb * 2.0 - 1.0) * 1.5;
              }
            }
          }
        }
      }

      if (outerEdge <= 0.001) {
        outputColor = inputColor;
        return;
      }
      float nearDetailOut = 1.0 - smoothstep(13.0, 26.0, bestSubjZ);
      vec3 baseSrgbOut = pow(max(inputColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
      vec3 inkSrgbOut = mix(baseSrgbOut * 0.42, vec3(0.3686, 0.2627, 0.2588), 0.68);
      vec3 inkLinearOut = sRGBToLinear(vec4(clamp(inkSrgbOut, 0.0, 1.0), 1.0)).rgb;
      vec3 outerViewN = normalize(accumN + vec3(0.0, 0.0, 0.0001));
      float sunThinOut = mix(1.0, 0.48, smoothstep(0.22, 0.84, dot(outerViewN, normalize(vec3(-0.45, 0.72, 0.52)))));
      float inkAmountOut = clamp(outerEdge * nearDetailOut * sunThinOut * strength, 0.0, 0.88);
      outputColor = vec4(mix(inputColor.rgb, inkLinearOut, inkAmountOut), inputColor.a);
      return;
    }

    float nearDetail = 1.0 - smoothstep(13.0, 26.0, actualViewZ);
    if (nearDetail <= 0.001) {
      outputColor = inputColor;
      return;
    }

    vec3 viewN = normalize(center.rgb * 2.0 - 1.0 + vec3(0.00001));
    float grazeGuard = mix(0.42, 1.0, abs(viewN.z));
    vec2 stepInner = pxUnit * (lineWidth * 0.30);
    vec2 stepOuter = pxUnit * (lineWidth * 0.62);
    float boundary = 0.0;
    float maxCrease = 0.0;
    float secondCrease = 0.0;

    // 12-direction circular kernel (6 opposite pairs) + 6-direction inner ring:
    // gives round stroke joins/caps, planar-invariant 2nd-order depth-step detection for
    // shallow table props under telephoto FOV, and rejects 1-texel normal diamond specks.
    for (int k = 0; k < 6; k++) {
      vec2 dir = celOutlineDir(k);

      vec2 pPlus = celOutlineBounded(uv + dir * stepOuter);
      vec4 nPlus = texture2D(normalTexture, pPlus);
      float zSubjPlus = -getViewZ(texture2D(subjectDepth, pPlus).r);
      float zActPlus = -getViewZ(readDepth(pPlus));
      float visPlus = celOutlineSubjectVisible(nPlus, zActPlus, zSubjPlus);

      vec2 pMinus = celOutlineBounded(uv - dir * stepOuter);
      vec4 nMinus = texture2D(normalTexture, pMinus);
      float zSubjMinus = -getViewZ(texture2D(subjectDepth, pMinus).r);
      float zActMinus = -getViewZ(readDepth(pMinus));
      float visMinus = celOutlineSubjectVisible(nMinus, zActMinus, zSubjMinus);

      float silPlus = 1.0 - visPlus;
      float silMinus = 1.0 - visMinus;
      float jumpPlus = smoothstep(0.010, 0.032, abs(actualViewZ - zSubjPlus) / max(actualViewZ, 0.12)) * visPlus;
      float jumpMinus = smoothstep(0.010, 0.032, abs(actualViewZ - zSubjMinus) / max(actualViewZ, 0.12)) * visMinus;
      float pairLap = abs(zSubjPlus + zSubjMinus - 2.0 * actualViewZ) / max(actualViewZ, 0.15);
      float stepLap = smoothstep(0.0022, 0.0080, pairLap * grazeGuard) * visPlus * visMinus;

      boundary = max(boundary, max(max(silPlus, silMinus), max(max(jumpPlus, jumpMinus), stepLap)) * 0.92);

      float cPlus = smoothstep(0.21, 0.48, length(center.rgb - nPlus.rgb)) * visPlus * 0.92;
      float cMinus = smoothstep(0.21, 0.48, length(center.rgb - nMinus.rgb)) * visMinus * 0.92;
      celOutlinePushCrease(cPlus, maxCrease, secondCrease);
      celOutlinePushCrease(cMinus, maxCrease, secondCrease);

      if (k == 0 || k == 2 || k == 4) {
        vec2 qPlus = celOutlineBounded(uv + dir * stepInner);
        vec4 mPlus = texture2D(normalTexture, qPlus);
        float mzSubjPlus = -getViewZ(texture2D(subjectDepth, qPlus).r);
        float mzActPlus = -getViewZ(readDepth(qPlus));
        float mVisPlus = celOutlineSubjectVisible(mPlus, mzActPlus, mzSubjPlus);

        vec2 qMinus = celOutlineBounded(uv - dir * stepInner);
        vec4 mMinus = texture2D(normalTexture, qMinus);
        float mzSubjMinus = -getViewZ(texture2D(subjectDepth, qMinus).r);
        float mzActMinus = -getViewZ(readDepth(qMinus));
        float mVisMinus = celOutlineSubjectVisible(mMinus, mzActMinus, mzSubjMinus);

        float mLap = abs(mzSubjPlus + mzSubjMinus - 2.0 * actualViewZ) / max(actualViewZ, 0.15);
        float mStep = smoothstep(0.0018, 0.0068, mLap * grazeGuard) * mVisPlus * mVisMinus;
        boundary = max(boundary, max(max(1.0 - mVisPlus, 1.0 - mVisMinus), mStep));

        celOutlinePushCrease(smoothstep(0.20, 0.46, length(center.rgb - mPlus.rgb)) * mVisPlus, maxCrease, secondCrease);
        celOutlinePushCrease(smoothstep(0.20, 0.46, length(center.rgb - mMinus.rgb)) * mVisMinus, maxCrease, secondCrease);
      }
    }

    float crease = min(maxCrease, secondCrease * 1.35);
    float edge = max(boundary, crease * 0.86);
    // Colored trace (色トレス): tint each contour with local sRGB pigment + roasted cocoa-plum (#5e4342).
    vec3 baseSrgb = pow(max(inputColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
    float baseLuma = dot(baseSrgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 inkSrgb = mix(baseSrgb * 0.44, vec3(0.3686, 0.2627, 0.2588), 0.54);
    vec3 inkLinear = sRGBToLinear(vec4(clamp(inkSrgb, 0.0, 1.0), 1.0)).rgb;

    // Soften sunlit upper-left rims (~50% lighter) and fade gently on very bright glints.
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
      ["lineWidth", new Uniform(1.95)],
      ["strength", new Uniform(0.86)],
    ]),
  });
}

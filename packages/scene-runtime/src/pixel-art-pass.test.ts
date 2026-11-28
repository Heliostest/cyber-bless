import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PixelArtPass } from "./pixel-art-pass";

describe("PixelArtPass r187 RenderPixelatedPass integration", () => {
  it("wires internal render targets and patches alpha-preserving subject-depth outlines", () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 20);
    const pass = new PixelArtPass(scene, camera);
    pass.setSize(692, 664);

    const shader = (pass as unknown as { pixels: {
      pixelatedMaterial: THREE.ShaderMaterial;
      _renderResolution: THREE.Vector2;
      _beautyRenderTarget: THREE.WebGLRenderTarget;
      _fsQuad: { render: unknown };
    } }).pixels;

    expect(shader._renderResolution.x).toBe(Math.floor(692 / 3));
    expect(shader._renderResolution.y).toBe(Math.floor(664 / 3));
    expect(shader._beautyRenderTarget).toBeInstanceOf(THREE.WebGLRenderTarget);
    expect(typeof shader._fsQuad.render).toBe("function");
    expect(shader.pixelatedMaterial.fragmentShader).toContain("gl_FragColor = vec4(texel.rgb * Strength, texel.a);");
    expect(shader.pixelatedMaterial.fragmentShader).toContain("uniform sampler2D tSubjectDepth;");
    expect(shader.pixelatedMaterial.fragmentShader).not.toContain("gl_FragColor = texel * Strength;");

    pass.dispose();
  });
});

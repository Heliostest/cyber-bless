import * as THREE from 'three'

export type FinishOptions = {
  declarations?: string
  uniforms?: Record<string, THREE.IUniform>
  update?(): void
}

// All tones below are in display space. Work *inside* the adapted material,
// before the app's depth pass, bloom, colour curves and ink. No screen overlays.
const common = `
varying vec3 vPiece;
varying vec2 vSheet;
float fleck(vec2 p) {
  vec3 a = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a += dot(a, a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float wash(vec2 p) {
  vec2 a=floor(p), b=fract(p);
  b=b*b*(3.-2.*b);
  return mix(mix(fleck(a),fleck(a+vec2(1,0)),b.x),mix(fleck(a+vec2(0,1)),fleck(a+vec2(1,1)),b.x),b.y);
}
float ribbon(float x, float width) {
  float aa=max(.0001,.65*fwidth(x));
  return 1.-smoothstep(width-aa,width+aa,abs(x));
}
float oval(vec2 p, vec2 radius, float soft) {
  float d=length(p/radius);
  float aa=max(soft, .6*fwidth(d));
  return 1.-smoothstep(1.-aa,1.+aa,d);
}
float blossom(vec2 p) {
  float radius=length(p);
  float petal=.73+.235*cos(5.*atan(p.y,p.x));
  return ribbon(radius-petal,.045)+.65*ribbon(radius-.18,.06);
}
vec3 ramp(vec3 a, vec3 b, vec3 c, float u){
  return mix(mix(a,b,smoothstep(.01,.61,u)), c, smoothstep(.54,1.,u));
}
`

const shaders = new WeakSet<THREE.Material>()
// The toon renderer swaps in adapted materials for each draw. Install once on
// the material actually being drawn, chaining the existing surface treatment.
// Mesh-local finishes must use separate materials when their uniforms differ.
export function applySubjectFinish(
  obj: THREE.Mesh, role: string, fragment: string, options: FinishOptions = {},
) {
  const old = obj.onBeforeRender
  obj.onBeforeRender = function(renderer, scene, camera, geometry, material, group) {
    old.call(this, renderer, scene, camera, geometry, material, group)
    if (!(material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial)) return
    options.update?.()
    if (shaders.has(material)) return
    shaders.add(material)
    const before = material.onBeforeCompile
    const key = material.customProgramCacheKey()+'|subject:'+role
    material.customProgramCacheKey = () => key
    material.onBeforeCompile = function(shader, r) {
      before.call(this,shader,r)
      const vertex='#include <begin_vertex>'
      const output='#include <opaque_fragment>'
      if (!shader.fragmentShader.includes(output) || !shader.vertexShader.includes(vertex)) return
      shader.vertexShader='varying vec3 vPiece; varying vec2 vSheet;\n'+shader.vertexShader.replace(vertex,
        vertex+'\nvPiece = position; vSheet = uv;')
      Object.assign(shader.uniforms,options.uniforms)
      const body=`{
        vec3 P=vPiece;
        vec2 U=vSheet;
        vec3 col=pow(max(vec3(0.),outgoingLight),vec3(1./2.2));
        float L=dot(col,vec3(.2126,.7152,.0722));
        ${material instanceof THREE.MeshStandardMaterial ?`
        vec3 N=normalize(normal);
        vec3 V=normalize(vViewPosition);
        vec3 R=reflect(-V,N);
        float rim=1.-clamp(dot(N,V),0.,1.);
        float sun=dot(N,normalize(vec3(-.55,.76,.48)));
        float keyLight=clamp(.44+.52*sun,0.,1.);
        float gloss=max(0.,dot(R,normalize(vec3(-.52,.72,.45))));
        `:''}
        ${fragment}
        outgoingLight=pow(max(col,vec3(0.)),vec3(2.2));
      }`
      shader.fragmentShader=common+(options.declarations||'')+shader.fragmentShader.replace(output,body+'\n'+output)
    }
    material.needsUpdate = true
  }
}


/** Literal sRGB swatch in the finish's display-space working range. */
export function rgb(hex: number) {
  const channels = [16, 8, 0].map(shift => (((hex >> shift) & 255) / 255).toFixed(4))
  return 'vec3(' + channels.join(',') + ')'
}

/** Walk the completed prop only, before its first render. */
export function finishMeshes(root: THREE.Object3D, apply: (part: THREE.Mesh) => void) {
  root.traverse(obj => {
    if (obj instanceof THREE.Mesh) apply(obj)
  })
}

import * as THREE from 'three'
import { BlendFunction, BloomEffect, EffectAttribute, EffectComposer, EffectPass, RenderPass } from 'postprocessing'
import { createCelOutlineEffect, createToonSurfaces, MoebiusNormals } from 'three-render-styles/webgl'
import { addRitualFocus, ritualFocus } from './ritual-focus'
import { createRitualGrade, ritualStyleHooks } from './ritual-grade'
import { cutawayHooks, cutawayProfile } from './cutaway-pilot'

// The merged pass sorts effects by attribute. Give all three the same depth
// requirement so bloom -> display curves -> ink stays in that order.
class RitualBloom extends BloomEffect {
  private readonly strength: number
  private last = 0
  private average = 0
  private slow = 0
  private fast = 0
  private target = 1
  private scale = 1

  constructor(night: boolean) {
    super({
      blendFunction: BlendFunction.ADD, mipmapBlur: true, levels: 4,
      luminanceThreshold: night ? .78 : 1.01, luminanceSmoothing: night ? .26 : .20,
      intensity: night ? .29 : .04, radius: night ? .44 : .62,
    })
    this.setAttributes(EffectAttribute.DEPTH)
    this.strength = this.intensity
  }

  // Match the shared renderer's adaptive bloom budget on slower devices.
  override update(...args: Parameters<BloomEffect['update']>) {
    const now = performance.now()
    const dt = now - this.last
    this.last = now
    if (dt > 120) {
      this.average = this.slow = this.fast = 0
      this.scale = this.target = 1
    } else if (dt > 0) {
      this.average = this.average ? this.average * .8 + dt * .2 : dt
      this.slow = this.average > 25 ? this.slow + 1 : 0
      this.fast = this.average < 17 ? this.fast + 1 : 0
      if (this.slow >= 24) this.target = 0
      if (this.fast >= 45) this.target = 1
      this.scale += THREE.MathUtils.clamp(this.target - this.scale, -.12, .12)
    }
    this.intensity = this.strength * this.scale
    if (this.intensity > 0) super.update(...args)
  }
}

export function createRitualPipeline(
  renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, id: string,
) {
  const night = !!scene.userData.environmentNight
  const focus = ritualFocus.get(id)
  const cutaway = cutawayProfile(id)
  const autoClear = renderer.autoClear
  let composer: EffectComposer
  try {
    composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 2 })
  } finally {
    renderer.autoClear = autoClear
  }
  const normals = new MoebiusNormals(scene, camera)
  const subjectDepth = normals.target.depthTexture
  const depth = cutaway && cutaway.contact > 0 && renderer.capabilities?.isWebGL2 &&
    !renderer.capabilities.logarithmicDepthBuffer && !renderer.capabilities.reversedDepthBuffer
    ? subjectDepth : null
  const hooks = cutaway ? cutawayHooks(ritualStyleHooks, cutaway, camera, depth) : ritualStyleHooks
  const surfaces = createToonSurfaces('toon-soft', id, hooks)
  const ink = subjectDepth && createCelOutlineEffect(normals.target.texture, subjectDepth, renderer.getPixelRatio())
  // Use this frame's existing subject depth, before translucent focus shells
  // write to the composer's scene depth. Keep the original order without contact.
  if (depth) composer.addPass(normals)
  composer.addPass(new RenderPass(scene, camera))
  if (!depth) composer.addPass(normals)
  if (focus) addRitualFocus(composer, renderer, camera, focus)
  composer.addPass(new EffectPass(camera, new RitualBloom(night), createRitualGrade(night), ...(ink ? [ink] : [])))

  // Write the silhouettes of explicitly marked translucent objects only after
  // their colour/transmission pass. Never put these meshes into hit testing.
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true })
  const shells = new WeakMap<THREE.Mesh, THREE.Mesh>()
  const active: THREE.Mesh[] = []

  function draw(warmup: boolean) {
    const target = renderer.getRenderTarget()
    const face = renderer.getActiveCubeFace?.()
    const mip = renderer.getActiveMipmapLevel?.()
    const { autoClear, toneMapping, toneMappingExposure } = renderer
    const { enabled, autoUpdate, type } = renderer.shadowMap
    const color = renderer.getClearColor(new THREE.Color())
    const alpha = renderer.getClearAlpha()
    const { background, overrideMaterial } = scene
    const mask = camera.layers.mask
    const onError = renderer.debug.onShaderError
    const state: [THREE.Object3D, number, boolean][] = []
    scene.traverse(obj => state.push([obj, obj.layers.mask, obj.visible]))
    let frame: ReturnType<typeof surfaces.apply> | undefined
    let lights: { restore(): void } | undefined
    let failed = false
    try {
      renderer.toneMapping = THREE.NoToneMapping
      renderer.autoClear = false
      renderer.debug.onShaderError = (...args) => { failed = true; onError?.(...args) }
      frame = surfaces.apply(scene)
      if (night) lights = ritualStyleHooks.softenLighting?.(scene, id)
      normals.selection.set(frame.outlined)
      if (ink) ink.uniforms.get('pixelRatio')!.value = renderer.getPixelRatio()
      if (focus) {
        for (const [mesh] of state) {
          if (!(mesh instanceof THREE.Mesh) || !mesh.userData.ritualFocusShell) continue
          let shell = shells.get(mesh)
          if (!shell) {
            shell = new THREE.Mesh(mesh.geometry, depthOnly)
            shell.renderOrder = 10000
            shells.set(mesh, shell)
          }
          mesh.add(shell)
          active.push(shell)
        }
      }
      if (warmup) return compile()
      composer.render()
      if (failed) throw new Error('Ritual shader compilation failed')
    } finally {
      for (const shell of active) shell.removeFromParent()
      active.length = 0
      frame?.restore()
      lights?.restore()
      scene.background = background
      scene.overrideMaterial = overrideMaterial
      camera.layers.mask = mask
      for (const [obj, layers, visible] of state) {
        obj.layers.mask = layers
        obj.visible = visible
      }
      renderer.setRenderTarget(target, face, mip)
      renderer.autoClear = autoClear
      renderer.toneMapping = toneMapping
      renderer.toneMappingExposure = toneMappingExposure
      Object.assign(renderer.shadowMap, { enabled, autoUpdate, type })
      renderer.setClearColor(color, alpha)
      renderer.debug.onShaderError = onError
    }
  }

  function compile() {
    renderer.setRenderTarget(composer.inputBuffer)
    const tasks = [renderer.compileAsync(scene, camera), normals.warmupAsync(renderer, scene, camera)]
    const shadows = new THREE.Group()
    scene.traverse(obj => {
      if (obj instanceof THREE.Mesh && obj.visible && obj.castShadow && obj.customDepthMaterial) {
        shadows.add(obj instanceof THREE.InstancedMesh
          ? new THREE.InstancedMesh(obj.geometry, obj.customDepthMaterial, 1)
          : new THREE.Mesh(obj.geometry, obj.customDepthMaterial))
      }
    })
    if (shadows.children.length) {
      scene.background = null
      tasks.push(renderer.compileAsync(shadows, camera, scene))
    }
    const ortho = new THREE.OrthographicCamera()
    for (const pass of composer.passes) {
      if (!(pass instanceof EffectPass)) continue
      renderer.setRenderTarget(pass.renderToScreen ? null : composer.outputBuffer)
      tasks.push(renderer.compileAsync(new THREE.Mesh(undefined, pass.fullscreenMaterial), ortho))
    }
    return Promise.all(tasks).then(() => {})
  }

  return {
    night,
    cutaway: cutaway ? (depth ? '1' : 'tone') : undefined,
    resize(width: number, height: number) { composer.setSize(width, height) },
    warmupAsync: async () => { if (typeof renderer.compileAsync === 'function') await draw(true) },
    render() { draw(false) },
    dispose() {
      composer.dispose()
      surfaces.dispose()
      depthOnly.dispose()
    },
  }
}

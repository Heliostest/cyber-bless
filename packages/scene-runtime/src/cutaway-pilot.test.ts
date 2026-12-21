import * as THREE from 'three'
import { builtInScenes, isSceneVisibleInApp } from '@wbr/core/daily-scenes'
import { EffectComposer, RenderPass } from 'postprocessing'
import { createToonSurfaces, MoebiusNormals } from 'three-render-styles/webgl'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyBotanicalSurface } from './botanical-surfaces'
import { cutawayHooks, cutawayProfile } from './cutaway-pilot'
import { getEnvironmentProfile } from './environment-profiles'
import { createRenderStyle } from './render-style'
import { ritualFocus } from './ritual-focus'
import { ritualStyleHooks } from './ritual-grade'
import { createRitualMaterial } from './ritual-optics'
import { applySubjectFinish } from './subject-finish'

const house = 'alasita-miniature-house'
const profile = cutawayProfile(house, '?cutaway=1')!

function compile(material: THREE.Material) {
  const lib = material instanceof THREE.MeshPhysicalMaterial ? THREE.ShaderLib.physical : THREE.ShaderLib.standard
  const shader = { ...lib, uniforms: THREE.UniformsUtils.clone(lib.uniforms) } as Parameters<typeof material.onBeforeCompile>[0]
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
  return shader
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('cutaway comparison', () => {
  const approved = [
    [house, .94, .82, .14],
    ['pucara-rooftop-bulls', .86, .76, .115],
    ['ema-votive-plaque', .87, .64, .095],
    ['woodfish', .77, .34, .085],
    ['furin-wind-chime', .90, .48, .065],
  ] as const

  it.each(approved)('defaults %s to its approved B profile and keeps the A override', (id, tone, contact, radius) => {
    const explicit = cutawayProfile(id, '?cutaway=1')
    expect(explicit).toMatchObject({ tone, contact, radius })
    expect(cutawayProfile(id, '')).toBe(explicit)
    expect(cutawayProfile(id, '?progress=0')).toBe(explicit)
    expect(cutawayProfile(id, '?progress=0&cutaway=0')).toBeUndefined()
  })

  it.each(['visible', 'hidden'])('defaults every %s ritual to cutaway and accepts the old look', visibility => {
    const scenes = builtInScenes.filter(entry => isSceneVisibleInApp(entry) === (visibility === 'visible'))
    expect(scenes.length).toBeGreaterThan(0)
    for (const { id } of scenes) {
      const environment = getEnvironmentProfile(id)
      expect(environment, id).toBeDefined()
      const selected = cutawayProfile(id, '')
      expect(selected?.enabled, id).toBe(true)
      expect(cutawayProfile(id, '?progress=0&cutaway=1'), id).toBe(selected)
      expect(cutawayProfile(id, '?cutaway=0'), id).toBeUndefined()
      if (!approved.some(([approvedId]) => approvedId === id)) {
        expect(selected, id).toMatchObject(environment?.night
          ? { tone: .68, contact: .42, radius: .10 }
          : { tone: .82, contact: .60, radius: .10 })
      }
    }
  })

  it('keeps malformed overrides off', () => {
    expect(cutawayProfile(house, '?cutaway')).toBeUndefined()
    expect(cutawayProfile(house, '?cutaway=true')).toBeUndefined()
  })

  it.each([
    new THREE.PerspectiveCamera(40, 346 / 332, .1, 40),
    new THREE.OrthographicCamera(-1.94, 1.94, 1.86, -1.86, .1, 100),
  ])('reconstructs distance and projects a world radius with $type after zoom', camera => {
    camera.zoom = 1.3
    camera.updateProjectionMatrix()
    const p = camera.projectionMatrix.elements
    for (const distance of [1, 3, 12]) {
      const point = new THREE.Vector3(0, 0, -distance).project(camera)
      const ndc = point.z
      const viewZ = (p[14] - ndc * p[15]) / (p[10] - ndc * p[11])
      expect(viewZ).toBeCloseTo(distance, 8)
      const offset = new THREE.Vector3(profile.radius, 0, -distance).project(camera)
      expect((offset.x - point.x) / 2).toBeCloseTo(.5 * p[0] * profile.radius / (p[15] - viewZ * p[11]), 8)
    }
  })

  it('chains toon and per-piece paint once, then drops the treatment when the prop lights up', () => {
    const camera = new THREE.PerspectiveCamera()
    const depth = new THREE.DepthTexture(692, 664)
    const surfaces = createToonSurfaces('toon-soft', house, cutawayHooks(ritualStyleHooks, profile, camera, depth))
    const original = new THREE.MeshStandardMaterial()
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), original)
    const scene = new THREE.Scene().add(mesh)
    applySubjectFinish(mesh, 'house', 'col *= .95;')
    for (let i = 0; i < 2; i++) {
      const frame = surfaces.apply(scene)
      expect(frame.outlined).toContain(mesh)
      mesh.onBeforeRender({} as THREE.WebGLRenderer, scene, camera, mesh.geometry, mesh.material, new THREE.Group())
      const { fragmentShader, uniforms } = compile(mesh.material)
      expect(fragmentShader).toContain('WBR_CREAMY_CEL_V1')
      expect(fragmentShader).toContain('col *= .95;')
      expect(fragmentShader.match(/uniform float cutawayTone/g)).toHaveLength(1)
      expect(fragmentShader.indexOf('col *= .95;')).toBeLessThan(fragmentShader.indexOf('gl_FragColor.rgb += body'))
      expect(uniforms.cutawayDepth?.value).toBe(depth)
      expect(uniforms.cutawayProjection?.value).toBe(camera.projectionMatrix)
      frame.restore()
      expect(mesh.material).toBe(original)
    }
    original.emissive.set(0xff8800)
    const frame = surfaces.apply(scene)
    expect(compile(mesh.material).uniforms.cutawayTone).toBeUndefined()
    frame.restore()
    surfaces.dispose()
    depth.dispose()
  })

  it('keeps glass, paper, alpha, depth-only, emissive and backdrop materials unchanged', () => {
    const surfaces = createToonSurfaces('toon-soft', 'furin-wind-chime',
      cutawayHooks(ritualStyleHooks, profile, new THREE.PerspectiveCamera(), new THREE.DepthTexture()))
    const glass = createRitualMaterial({ transmission: .82, depthWrite: true }, { kind: 'glass' })
    const bell = new THREE.Mesh(new THREE.SphereGeometry(), glass)
    const objects = [
      bell,
      new THREE.Mesh(undefined, createRitualMaterial({}, { kind: 'paper' })),
      new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ transparent: true })),
      new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ alphaTest: .5 })),
      new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ colorWrite: false })),
      new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ emissiveMap: new THREE.Texture() })),
      new THREE.Mesh(undefined, new THREE.MeshPhysicalMaterial({ transmission: .6 })),
      new THREE.Mesh(undefined, new THREE.MeshStandardMaterial()),
    ]
    objects.at(-1)!.name = 'cozy-environment'
    for (const hint of [{ outline: false }, { shading: 'smooth' }]) {
      const detail = new THREE.Mesh(undefined, new THREE.MeshStandardMaterial())
      detail.userData.toonSurface = hint
      objects.push(detail)
    }
    const frame = surfaces.apply(new THREE.Scene().add(...objects))
    expect(frame.outlined).not.toContain(bell)
    expect(bell.material).toMatchObject({ transmission: .82, depthWrite: true, transparent: true })
    expect(compile(bell.material).fragmentShader).toContain('WBR_JELLY_GLASS_V1')
    for (const mesh of objects) expect(compile(mesh.material).uniforms.cutawayTone).toBeUndefined()
    frame.restore()
    surfaces.dispose()
  })

  it('protects flame, water, foliage and metal alongside an eligible solid at night', () => {
    const id = 'floating-lantern-loy-krathong'
    const depth = new THREE.DepthTexture()
    const night = cutawayProfile(id, '')!
    const surfaces = createToonSurfaces('toon-soft', id,
      cutawayHooks(ritualStyleHooks, night, new THREE.PerspectiveCamera(), depth))
    const scene = new THREE.Scene()
    scene.userData.environmentNight = true
    const protectedMaterials = [
      new THREE.MeshStandardMaterial({ emissive: 0xff9c42, emissiveIntensity: .01 }),
      createRitualMaterial({}, { kind: 'wax' }),
      createRitualMaterial({ transparent: false, opacity: 1, depthWrite: true }, { kind: 'water' }),
      applyBotanicalSurface(new THREE.MeshStandardMaterial(), { kind: 'leaf' }),
      new THREE.MeshStandardMaterial({ metalness: .5 }),
      new THREE.MeshPhysicalMaterial({ metalness: 1 }),
      ...['waterRendering', 'komorebiSurface', 'komorebiGrass'].map(flag => {
        const material = new THREE.MeshStandardMaterial()
        material.userData[flag] = true
        return material
      }),
    ]
    const protectedMeshes = protectedMaterials.map(material => new THREE.Mesh(undefined, material))
    const solid = new THREE.Mesh(undefined, new THREE.MeshStandardMaterial({ metalness: .49 }))
    scene.add(solid, ...protectedMeshes)
    const frame = surfaces.apply(scene)
    const { uniforms } = compile(solid.material)
    expect(uniforms.cutawayTone?.value).toBe(night.tone)
    expect(uniforms.cutawayContact?.value.toArray()).toEqual([night.radius, night.contact])
    for (const mesh of protectedMeshes) {
      expect(compile(mesh.material).fragmentShader).not.toContain('cutaway')
    }
    frame.restore()
    surfaces.dispose()
    depth.dispose()
  })

  it.each([
    ['woodfish', '', true, '1'],
    ['woodfish', '', false, 'tone'],
    ['woodfish', '?cutaway=0', true, undefined],
    ['woodfish', '?cutaway=1', true, '1'],
    ['woodfish', '?cutaway=1', false, 'tone'],
    ['daruma-eye-painting', '', true, '1'],
    ['lantern', '', true, '1'],
    ['votive-candle-catholic', '?cutaway=0', true, undefined],
  ] as const)('reuses subject depth for %s only on supported frames (%s, WebGL2 %s)', (id, search, webgl2, mode) => {
    vi.stubGlobal('location', { search })
    const scene = new THREE.Scene()
    scene.userData.environmentNight = !!getEnvironmentProfile(id)?.night
    const source = new THREE.MeshStandardMaterial()
    const mesh = new THREE.Mesh(undefined, source)
    scene.add(mesh)
    const dataset: Record<string, string> = {}
    const renderer = {
      domElement: { dataset }, capabilities: { isWebGL2: webgl2, maxSamples: 4 },
      getContext: () => ({ getContextAttributes: () => ({ alpha: true }) }),
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(692, 664),
      getSize: (v: THREE.Vector2) => v.set(346, 332), getPixelRatio: () => 2,
      getRenderTarget: () => null, setRenderTarget: vi.fn(), getClearAlpha: () => 0,
      getClearColor: () => new THREE.Color(), setClearColor: vi.fn(),
      debug: {}, shadowMap: {}, autoClear: true,
    } as unknown as THREE.WebGLRenderer
    const render = vi.spyOn(EffectComposer.prototype, 'render').mockImplementation(function (this: EffectComposer) {
      const [first, second] = this.passes
      const normals = mode === '1' ? first : second
      expect(normals).toBeInstanceOf(MoebiusNormals)
      expect(mode === '1' ? second : first).toBeInstanceOf(RenderPass)
      // Normal/depth, colour, optional focus axes and the existing composite.
      expect(this.passes).toHaveLength(ritualFocus.has(id) ? 5 : 3)
      const shader = compile(mesh.material)
      expect(shader.uniforms.cutawayTone?.value).toBe(mode ? cutawayProfile(id, search)?.tone : undefined)
      expect(shader.uniforms.cutawayDepth?.value).toBe(mode === '1' ? (normals as MoebiusNormals).target.depthTexture : undefined)
      if (mode !== '1') expect(shader.fragmentShader).not.toContain('sampler2D cutawayDepth')
      if (!mode) expect(shader.fragmentShader).not.toContain('cutaway')
    })
    const camera = id === 'woodfish' ? new THREE.OrthographicCamera() : new THREE.PerspectiveCamera()
    const style = createRenderStyle(renderer, scene, camera, { sceneId: id })
    style.setStyle('toon-soft')
    style.setEnvironmentTone('komorebi')
    style.render()
    expect(render).toHaveBeenCalledOnce()
    expect(dataset.ritualLook).toBe(ritualFocus.has(id) ? 'vivid-focus' : 'vivid')
    expect(dataset.cutaway).toBe(mode)
    expect(mesh.material).toBe(source)
    style.setStyle('gouache')
    expect(dataset.cutaway).toBeUndefined()
    style.setStyle('toon-soft')
    style.render()
    expect(dataset.cutaway).toBe(mode)
    style.dispose()
    expect(dataset.cutaway).toBeUndefined()
  })
})

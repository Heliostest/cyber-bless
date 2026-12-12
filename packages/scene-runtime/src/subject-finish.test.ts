import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { applySubjectFinish, finishMeshes, rgb } from './subject-finish'

describe('ritual subject finish', () => {
  it('retains surface hooks and binds each adapted material once without changing depth passes', () => {
    const mesh = new THREE.Mesh()
    const part = new THREE.MeshStandardMaterial()
    const draw = vi.fn()
    mesh.onBeforeRender = draw
    const update = vi.fn()
    const compile = vi.fn()
    part.onBeforeCompile = compile
    const light = new THREE.Uniform(.5)
    applySubjectFinish(mesh, 'test', 'col+=vec3(glow);', {
      uniforms: { glow: light }, declarations: 'uniform float glow;\n', update,
    })
    const renderer = {} as THREE.WebGLRenderer
    const render = (mat: THREE.Material) =>
      mesh.onBeforeRender(renderer, new THREE.Scene(), new THREE.Camera(), mesh.geometry, mat, new THREE.Group())
    const depth = new THREE.MeshDepthMaterial()
    render(depth)
    expect(depth.version).toBe(0)
    render(part)
    const version = part.version
    render(part)
    expect(part.version).toBe(version)
    expect(draw).toHaveBeenCalledTimes(3)
    expect(update).toHaveBeenCalledTimes(2)
    expect(part.customProgramCacheKey()).toContain('subject:test')
    const shader = {
      uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <opaque_fragment>',
    } as Parameters<typeof part.onBeforeCompile>[0]
    part.onBeforeCompile(shader, renderer)
    expect(compile).toHaveBeenCalledOnce()
    expect(shader.uniforms.glow).toBe(light)
    expect(shader.vertexShader).toContain('vPiece = position')
    expect(shader.fragmentShader.match(/col\+=vec3\(glow\)/g)).toHaveLength(1)
    expect(shader.fragmentShader).toContain('#include <opaque_fragment>')
  })

  it('scopes the finish to prop meshes and preserves display swatches', () => {
    const prop = new THREE.Group()
    const mesh = new THREE.Mesh()
    prop.add(new THREE.Group().add(mesh), new THREE.Line(), new THREE.PointLight())
    const parts: THREE.Mesh[] = []
    finishMeshes(prop, part => parts.push(part))
    expect(parts).toEqual([mesh])
    expect(rgb(0xff8000)).toBe('vec3(1.0000,0.5020,0.0000)')
  })
})

import * as THREE from 'three'
import { createToonSurfaces } from 'three-render-styles/webgl'
import { describe, expect, it } from 'vitest'
import { environmentProfiles } from './environment-profiles'
import { ritualFocus, updateFocusBand } from './ritual-focus'
import { createRitualGrade, ritualStyleHooks } from './ritual-grade'

describe('ritual lighting and focus', () => {
  it('opts in by composition and only names existing scenes', () => {
    for (const [id, [, margin, range, spread]] of ritualFocus) {
      expect(Object.hasOwn(environmentProfiles, id), id).toBe(true)
      expect(margin, id).toBeGreaterThan(0)
      expect(range, id).toBeGreaterThan(0)
      expect(spread, id).toBeLessThanOrEqual(1.1)
    }
    for (const id of ['furin-wind-chime', 'woodfish', 'shinto-torii', 'crane']) {
      expect(ritualFocus.has(id), id).toBe(true)
    }
    for (const id of ['yeondeunghoe', 'floating-lantern-loy-krathong', 'diya-oil-lamp', 'mizuhiki', 'weifang-paper-kite']) {
      expect(ritualFocus.has(id), id).toBe(false)
    }
  })

  it('tracks the subject in camera space with a sharp margin and a bounded device radius', () => {
    for (const camera of [new THREE.PerspectiveCamera(), new THREE.OrthographicCamera()]) {
      const profile = ritualFocus.get('furin-wind-chime')!
      const band = new THREE.Vector3()
      for (const distance of [4, 8]) {
        camera.position.set(0, profile[0] + distance * .6, distance * .8)
        camera.lookAt(0, profile[0], 0)
        camera.updateMatrixWorld()
        updateFocusBand(band, camera, profile, 2)
        expect(band.x).toBeCloseTo(distance + .4)
        expect(band.y - band.x).toBeCloseTo(3.7)
        expect(band.z).toBeCloseTo(2.2)
        expect(updateFocusBand(band, camera, profile, 4).z).toBe(2.4)
      }
    }
  })

  it('keeps the shared display curves while reducing milky lift in both shaders', () => {
    const day = createRitualGrade(false), night = createRitualGrade(true)
    expect(day.getFragmentShader()).toContain('float toeLift = 0.002')
    expect(day.getFragmentShader()).toContain('* 0.018 * creamMask')
    expect(day.getFragmentShader()).toContain('vec3 headroom')
    expect(night.getFragmentShader()).toContain('* 0.009 * nightLiftMask')
    expect(night.getFragmentShader()).toContain('float amber')
    day.dispose()
    night.dispose()
  })

  it('tunes the shared cel shader once per clone without editing the authored pigment', () => {
    const scene = new THREE.Scene()
    const mat = new THREE.MeshStandardMaterial({ color: 0xce686a })
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), mat)
    scene.add(mesh)
    const surfaces = createToonSurfaces('toon-soft', 'crane', ritualStyleHooks)
    for (let i = 0; i < 2; i++) {
      const frame = surfaces.apply(scene)
      const shader = { uniforms: {}, fragmentShader: 'void main() {\n#include <opaque_fragment>\n}' }
      mesh.material.onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer)
      expect(shader.fragmentShader).toContain('celFloor = mix(0.51, 0.43')
      expect(shader.fragmentShader).toContain('celMidVal = mix(0.80, 0.76')
      expect(shader.fragmentShader).toContain('celTintStrength = mix(0.085,')
      expect(shader.fragmentShader).toContain('celNdotV, 4.0) * 0.040;')
      expect(mesh.material.customProgramCacheKey().match(/ritual-contrast/g)).toHaveLength(1)
      frame.restore()
      expect(mesh.material).toBe(mat)
      expect(mat.color.getHex()).toBe(0xce686a)
    }
    surfaces.dispose()
    mat.dispose()
    mesh.geometry.dispose()
  })
})

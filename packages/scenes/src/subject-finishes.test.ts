import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { finishParts } from './named-mesh-finishes'
import { apply as finishSelected } from './part-finishes'
import { finishCraft } from './craft-material-finishes'

function draw(mesh: THREE.Mesh, material: THREE.Material) {
  mesh.onBeforeRender({} as THREE.WebGLRenderer, new THREE.Scene(), new THREE.Camera(), mesh.geometry, material, new THREE.Group())
  return material.customProgramCacheKey()
}

describe('ritual prop selections', () => {
  it('does not accidentally paint a similarly named contact shadow', () => {
    const body = new THREE.Mesh(undefined, new THREE.MeshPhysicalMaterial())
    const shadow = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial())
    body.name = 'mat'
    shadow.name = 'mat-shadow'
    finishParts(new THREE.Group().add(body, shadow), 'felt', [[/^mat/, 'col *= .8;']])
    expect(draw(body, body.material)).toContain('subject:felt')
    expect(draw(shadow, shadow.material)).not.toContain('subject:')
  })

  it('handles every group of a selected mesh without painting other objects', () => {
    const paints = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()]
    const piece = new THREE.Mesh(undefined, paints)
    const other = new THREE.Mesh(undefined, paints[0].clone())
    finishSelected(new THREE.Group().add(piece, other), 'tiles', [[piece, 'col *= .9;']])
    for (const paint of paints) expect(draw(piece, paint)).toContain('subject:tiles')
    expect(draw(other, other.material)).not.toContain('subject:')
  })

  it('selects by original material identity even when drawing a toon replacement', () => {
    const surface = new THREE.MeshStandardMaterial()
    const wood = new THREE.Mesh(undefined, surface)
    const paper = new THREE.Mesh(undefined, surface.clone())
    finishCraft(new THREE.Group().add(wood, paper), [surface, 'col *= .7;'])
    const replacement = surface.clone()
    expect(draw(wood, replacement)).toContain('subject:')
    expect(surface.version).toBe(0)
    expect(draw(paper, paper.material)).not.toContain('subject:')
  })
})

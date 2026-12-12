import * as THREE from 'three'

/** Little-endian packed positions (1/20000), unit normals and triangle indices. */
export function decodeSculpture(surface: string, vertexCount: number) {
  const bytes = Uint8Array.from(atob(surface), char => char.charCodeAt(0))
  const data = new DataView(bytes.buffer)
  const positions = new Float32Array(vertexCount * 3)
  const normals = new Float32Array(vertexCount * 3)
  for (let i=0; i<positions.length; i++) {
    positions[i] = data.getInt16(i*2,true) / 20000
    normals[i] = data.getInt16(vertexCount*6+i*2,true) / 32767
  }
  const indices = new Uint16Array((bytes.length-vertexCount*12)/2)
  for (let i=0; i<indices.length; i++) indices[i] = data.getUint16(vertexCount*12+i*2,true)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions,3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals,3))
  geometry.setIndex(new THREE.BufferAttribute(indices,1))
  return geometry
}

import * as THREE from 'three'
import {createRenderStyle as createBase} from '../../packages/scene-runtime/src/render-style'
import {captureSceneImage} from '../../packages/scene-runtime/src/scene-capture'
import {isSceneEnvironment} from '../../packages/scene-runtime/src/icon-style'
import {refine} from './finishes.mjs'

// This adapter is loaded only by the study harness. Geometry and material
// edits live for the lifetime of one scene. Reload to compare a different look.
export function createRenderStyle(renderer, scene, camera, options) {
  const style=createBase(renderer,scene,camera,options)
  const params=new URLSearchParams(location.search)
  const look=params.get('finish') || 'base'
  const reframe=options.sceneId==='furin-wind-chime' && look!=='base'
  const targets=new Set()
  const objects=[]
  const seen=new WeakSet()
  const info={look,targets,objects,capture:()=>captureSceneImage(renderer.domElement)}
  window.subjectStudy=info
  const update=refine(options.sceneId,look,targets)
  function prepare(){
    // On the hung view, put the rim above the roof line. All three
    // treatments share the same lens and viewpoint.
    if(reframe && camera.position.z>=3.4 && scene.getObjectByName('furin-preparation-rack')?.visible===false){
      camera.position.y=1.14
      camera.lookAt(0,1.48,0)
      camera.zoom=1.115
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }
    scene.traverse(obj=>{
      if (!(obj.isMesh || obj.isLine) || seen.has(obj) || isSceneEnvironment(obj) || obj.layers.mask!==1) return
      seen.add(obj)
      const mat=Array.isArray(obj.material)?obj.material[0]:obj.material
      if (look==='base'){
        const box=new THREE.Box3().setFromBufferAttribute(obj.geometry.attributes.position)
        const fmt=v=>v.toArray().map(n=>+n.toFixed(3))
        objects.push([obj.name,obj.parent?.name,obj.geometry.type,mat.name,mat.color?.getHexString(),fmt(box.min),fmt(box.max)])
      } else update(obj)
    })
  }
  return {...style,
    render(){prepare(); style.render()},
    warmupAsync(){prepare();return style.warmupAsync()},
  }
}

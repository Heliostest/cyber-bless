import { Box3, Raycaster, Vector3 } from 'three'

// These checks run against the preview meshes, after capture, before the page closes.
export function contacts({id,model}) {
  const down = new Vector3(0,-1,0)
  const box = m=>new Box3().setFromObject(m,true)
  const fromAbove = (mesh,p)=>{
    const ray = new Raycaster(new Vector3(p.x,p.y+2,p.z),down)
    const hit = ray.intersectObject(mesh,false)[0]
    if(!hit) throw Error(mesh.name+' missing support')
    return hit.point
  }
  const near = (value,target,tolerance,label)=>{
    if(!Number.isFinite(value) || Math.abs(value-target)>tolerance) throw Error(label+' '+value+' expected '+target)
    return value
  }
  if(id==='pucara-rooftop-bulls'){
    const feet=[],depths=[]
    for(const {group,body} of model.bulls){
      const hooves = group.children.filter(m=>m.name.includes('-hoof-') && m.visible)
      const deck = box(model.board).max.y
      if(hooves.length!==4)throw Error('Missing hoof')
      for(const hoof of hooves)feet.push(near(box(hoof).min.y,deck,.00001,hoof.name))
      const origin = group.localToWorld(new Vector3())
      const floor = fromAbove(body,origin)
      depths.push(near(floor.y-origin.y,.39,.004,'Cavity floor'))
    }
    return {feet,depths}
  }
  if(id==='romanian-martisor'){
    const branch = model.root.getObjectByName('martisor-support-branch')
    const inner = model.cord.localToWorld(new Vector3(0,.208,0))
    const hit = fromAbove(branch,inner)
    return {separation:near(inner.y-hit.y,0,.001,'Loop support')}
  }
  if(id==='mongolian-ovoo'){
    return {separation:model.stones.map(stone=>{
      const bottom = box(stone).min.y
      return near(bottom-fromAbove(model.cap,stone.getWorldPosition(new Vector3())).y,0,.001,'Stone support')
    })}
  }
  // Find the nearest palm/fingertip samples using the original forehead dome,
  // then verify their distances to the actual decimated surface.
  const distances = [], p = new Vector3()
  for(let index=0;index<=12;index++){
    model.pose(1,index/12)
    const center = model.head.getWorldPosition(new Vector3())
    const candidates = []
    model.hand.traverseVisible(m=>{
      if(!m.geometry)return
      const a = m.geometry.attributes.position
      for(let j=0;j<a.count;j++){
        p.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld)
        const r = ((p.x-center.x)/.36)**2+((p.z-center.z)/.30)**2
        if(r<1 && p.y-center.y-.30*Math.sqrt(1-r)<.005) candidates.push(p.clone())
      }
    })
    const gaps = candidates.map(v=>v.y-fromAbove(model.head,v).y)
    distances.push(near(Math.min(...gaps),.002,.003,'Forehead contact'))
  }
  return {distances}
}

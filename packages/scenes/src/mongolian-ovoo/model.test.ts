import {describe,it,expect} from 'vitest'
import * as THREE from 'three'
import {isClosedTwoManifold} from '@wbr/scene-runtime/stylized-human'
import {createOvooModel} from './model'
import {disposeTree} from '../procedural-kit'
describe('Ovoo physical path',()=>{
 it('seats each offering on the flat crown with no underlying rock poking through',()=>{
   const m=createOvooModel()
   m.pose(3,0)
   const top=new THREE.Box3().setFromObject(m.cap,true).max.y
   for(const stone of m.stones){
     const ray=new THREE.Raycaster(stone.getWorldPosition(new THREE.Vector3()),new THREE.Vector3(0,-1,0))
     expect(ray.intersectObject(m.cap)[0].point.y).toBeCloseTo(new THREE.Box3().setFromObject(stone,true).min.y,6)
   }
   for(const part of m.subject.children) if(part.name.startsWith('ovoo-stone-')){
     expect(new THREE.Box3().setFromObject(part,true).max.y).toBeLessThan(top)
   }
   disposeTree(m.root)
 })
 it('makes exactly one clockwise orbit per step without entering the cairn',()=>{
  const m=createOvooModel()
  for(let step=0;step<3;step++){
   let total=0,last=m.angle0
   for(let i=0;i<=1000;i++){m.pose(step,.15+.63*i/1000);const p=m.visitor.position,theta=Math.atan2(p.x,p.z);let d=theta-last;while(d>Math.PI)d-=Math.PI*2;while(d< -Math.PI)d+=Math.PI*2;expect(d).toBeLessThanOrEqual(1e-8);total+=d;last=theta;expect(Math.hypot(p.x,p.z)).toBeCloseTo(m.radius,8)}
   expect(total).toBeCloseTo(-Math.PI*2,8)
  }disposeTree(m.root)
 })
 it('keeps every checkpoint continuous including hand, legs, torso and all three stones',()=>{
  const m=createOvooModel()
  for(let step=0;step<3;step++){
   m.pose(step,1);const end=new Map<string,number[]>();m.root.traverse(o=>end.set(o.name,[...o.matrixWorld.elements]))
   m.pose(step+1,0);m.root.traverse(o=>o.matrixWorld.elements.forEach((v,i)=>expect(v,o.name).toBeCloseTo(end.get(o.name)![i]!,7)))
  }disposeTree(m.root)
 })
 it('starts with grounded stones and moves only the current offering',()=>{
  const m=createOvooModel()
  for(let step=0;step<3;step++)for(const t of[0,.1,.3,.6,.9,1]){m.pose(step,t);for(let i=0;i<3;i++)if(i!==step)expect(m.stones[i]!.position.distanceTo(i<step?m.land[i]!:m.initial[i]!)).toBeLessThan(1e-9)}
  for(const p of m.initial)expect(p.y-.1).toBe(0);disposeTree(m.root)
 })
 it('holds the moving stone against the palm until its release and keeps the hand above ground',()=>{
  const m=createOvooModel(),hand=m.root.getObjectByName('ovoo-hand-1')!
  for(let s=0;s<3;s++)for(let i=0;i<780;i++){m.pose(s,i/1000);expect(hand.position.y-.045).toBeGreaterThanOrEqual(-1e-8);expect(hand.position.distanceTo(m.stones[s]!.position)).toBeLessThan(.1)}disposeTree(m.root)
 })
 it('uses a sash that contacts the pole',()=>{
  const m=createOvooModel()
  const sash=m.root.getObjectByName('ovoo-sash') as THREE.Mesh<THREE.TorusGeometry>;expect(sash.geometry.parameters.radius-sash.geometry.parameters.tube).toBeLessThanOrEqual(.022)
  for(const i of [0,1])expect(new THREE.Box3().setFromObject(m.root.getObjectByName('ovoo-shoe-'+i)!,true).min.y).toBeCloseTo(-.082,6)
  for(const name of ['ovoo-jacket','ovoo-neck','ovoo-hand-0','ovoo-hand-1','ovoo-wrist-0','ovoo-wrist-1','ovoo-forearm-0','ovoo-forearm-1','ovoo-shoe-0','ovoo-shoe-1']){
   expect(isClosedTwoManifold((m.root.getObjectByName(name) as THREE.Mesh).geometry),name).toBe(true)
  }
  disposeTree(m.root)
 })
 it('keeps the large head above the walking coat and one sole planted throughout each stride',()=>{
  const m = createOvooModel()
  const head = m.root.getObjectByName('ovoo-head')!
  const feet = [0,1].map(i => m.root.getObjectByName(`ovoo-shoe-${i}`)!)
  for (let i = 0; i <= 32; i++) {
   m.pose(0, .15 + .63 * i / 32)
   const bounds = new THREE.Box3().setFromObject(head, true)
   const soles = feet.map(foot => new THREE.Box3().setFromObject(foot, true).min.y)
   const floor = Math.min(...soles)
   expect(floor).toBeCloseTo(-.082, 6)
   const headHeights = (bounds.max.y - floor) / (bounds.max.y - bounds.min.y)
   expect(headHeights).toBeGreaterThan(2.4)
   expect(headHeights).toBeLessThan(3.15)
  }
  disposeTree(m.root)
 })
})

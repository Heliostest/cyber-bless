// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { configureLocale, SUPPORTED_LOCALES, translateScene } from '@wbr/i18n'
import { createPosePlacement } from './pose-placement'
import { addKeyboardPlacementInspection, placementSentences, setPlacementHint } from './placement-inspection'
import { localizeSceneOverlay } from './scene-localization'

afterEach(() => configureLocale('zh-Hans'))

function fixture() {
  const canvas=document.createElement('canvas'), button=document.createElement('button')
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:390,height:408}) as DOMRect
  const scene=new THREE.Scene(), root=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial())
  scene.add(root)
  const model={roots:[root],targets:[root],pose:(_step:number,n:number)=>{root.position.set(-1+2*n,0,0);root.quaternion.identity();scene.updateMatrixWorld(true)}}
  const camera=new THREE.PerspectiveCamera(40,390/408,.1,20);camera.position.z=6;camera.updateMatrixWorld(true)
  const placement=createPosePlacement(canvas,camera,model,scene), prepare=vi.fn(()=>true)
  let active=true
  const stop=addKeyboardPlacementInspection(button,canvas,camera,model,placement,{isActive:()=>active,step:()=>0,prepare,reset:()=>model.pose(0,0)})
  const key=(key:string)=>button.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
  return{root,button,placement,prepare,stop,key,inactive:()=>{active=false}}
}

it.each(SUPPORTED_LOCALES)('separates both instructions and inspection help after switching to %s', locale => {
  const hint = document.createElement('div')
  const first = '新年的石榴已备在门槛上。拿住果实，提到门前的提示位置。'
  const second = '拿住石榴，把它移到门槛中央上方的提示位置。'
  const help = '单指拖动拿放；双指拖动可转动查看。'
  setPlacementHint(hint, placementSentences(first, second), true, () => {})
  const stop = localizeSceneOverlay(hint)
  try {
    configureLocale(locale)
    const separator = ['zh-Hans', 'zh-Hant', 'ja'].includes(locale) ? '' : ' '
    expect(hint.textContent).toBe([first, second, help].map(text => translateScene(text)).join(separator))
    setPlacementHint(hint, second, false, () => {})
    expect(hint.textContent).toBe(translateScene(second))
  } finally { stop() }
})

it.each(SUPPORTED_LOCALES)('keeps placement instructions touch-only after switching to %s', locale => {
  const s=fixture(), overlay=document.createElement('div'), hint=document.createElement('div')
  overlay.append(hint,s.button)
  setPlacementHint(hint,'已完成',true,()=>{})
  const stop=localizeSceneOverlay(overlay)
  try {
    configureLocale(locale)
    for (const text of [hint.textContent,hint.title,s.button.title]) {
      expect(text).toBeTruthy()
      expect(text).not.toMatch(/鼠标|滑鼠|右[键鍵]|方向[键鍵]|\b(?:shift|enter|esc|mouse|arrow keys)\b|マウス|마우스/i)
    }
  } finally { stop();s.stop() }
})
describe('optional keyboard inspection',()=>{
  it('turns either way without translating or committing, and Esc restores the saved pose',()=>{
    const s=fixture(), position=s.root.position.clone()
    s.key('ArrowRight');expect(s.root.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(.2)
    expect(s.root.position.toArray()).toEqual(position.toArray())
    s.key('ArrowLeft');expect(s.root.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-7)
    s.key('ArrowUp');s.key('Escape');expect(s.root.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-7)
    expect(s.prepare).toHaveBeenCalledTimes(3);s.stop()
  })
  it('does not react after host inactivity or cleanup',()=>{
    const s=fixture();s.inactive();s.key('ArrowRight');expect(s.prepare).not.toHaveBeenCalled()
    s.stop();s.key('ArrowDown');expect(s.root.quaternion.angleTo(new THREE.Quaternion())).toBe(0)
  })
})

it('B names the object in the translated two-finger guide', () => {
  setInteractionVariant('B')
  const hint = document.createElement('div'), stop = localizeSceneOverlay(hint)
  try {
    setPlacementHint(hint,'已完成',true,()=>{})
    expect(hint.title).toContain('双指拖动物品')
    configureLocale('en')
    expect(hint.title).toContain('object with two fingers')
  } finally { stop(); setInteractionVariant('A') }
})

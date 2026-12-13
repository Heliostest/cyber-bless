import {furin,candle} from './glass-light.mjs'
import {crane,daruma} from './paper-paint.mjs'
import {woodfish,suzu} from './wood-metal.mjs'

export function refine(id,look,targets){
  const i=['a','b','c'].indexOf(look)
  const factory={'furin-wind-chime':furin,'votive-candle-catholic':candle,crane,'daruma-eye-painting':daruma,woodfish,'shrine-suzu-bell':suzu}[id]
  return i>=0 && factory ? factory(i,targets) : ()=>{}
}

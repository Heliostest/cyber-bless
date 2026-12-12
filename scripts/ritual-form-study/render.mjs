// From the repo root: node scripts/ritual-form-study/render.mjs [--serve] [scene-id...]
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { rapierWasmPlugin } from '../vite-rapier-wasm.mjs'
import { sculptures } from './sculpt.mjs'

const root = process.cwd()
const out = path.resolve('artifacts/ritual-form-study')
const steps = {
  'kitano-nadeushi':[0,1],
  'pucara-rooftop-bulls':[0,'near',3],
  'romanian-martisor':[0,3],
  'mongolian-ovoo':[0,3]
}
const args = process.argv.slice(2)
const live = args.includes('--serve')
const ids = Object.keys(steps)
const selected = ids.filter(id=>args.includes(id))
const cases = selected.length ? selected : ids
await mkdir(out,{recursive:true})
const meshes = await sculptures()

const server = await createServer({
  root:path.resolve('scripts/ritual-sheets/app'), publicDir:path.resolve('assets'),configFile:false,
  cacheDir:path.join(out,'.cache'), resolve:{alias:{'@src':root},dedupe:['three']},
  optimizeDeps:{ exclude:['@dimforge/rapier3d-simd'] },
  define:{'process.env.EXPO_BASE_URL':JSON.stringify('/')},
  plugins:[rapierWasmPlugin(),{
    name:'ritual-form-study',enforce:'pre',
    resolveId(id){if(id==='virtual:ritual-sculptures')return '\0'+id},
    load(id){
      if(id==='\0virtual:ritual-sculptures')return 'export default '+JSON.stringify(meshes)
      // This historical study replaces pieces of the original models in memory.
      // Pin those inputs now that the new forms are in the shipped scenes.
      const relative = path.relative(root,id).replaceAll('\\','/')
      if(ids.some(key=>relative==='packages/scenes/src/'+key+'/model.ts') ||
         relative==='packages/scenes/src/romanian-martisor/branch-craft.ts'){
        return execFileSync('git',['show','810f6e235eb0641f614824029b60ea3204112d17:'+relative],{cwd:root,encoding:'utf8'})
      }
    },
    transform(code,file){
      const id = ids.find(key=>file.endsWith('/packages/scenes/src/'+key+'/scene.ts'))
      if(!id)return
      const marker = 'scene.add(model.root)'
      if(!code.includes(marker))throw Error('Model hook not found in '+file)
      return "import {prepare} from '@src/scripts/ritual-form-study/models.mjs'\n"+
        code.replace(marker,'prepare('+JSON.stringify(id)+',model,camera); '+marker)
    }
  }],
  server:{host:'127.0.0.1',port:live?5191:0,strictPort:live,fs:{allow:[root]},hmr:false,watch:null},
  logLevel:'error'
})
await server.listen()
const base = server.resolvedUrls.local[0]
const url = (id,form,progress)=>base+'?scene='+id+'&form='+form+'&progress='+progress+'&overlay=0&reduced=1'
if(live) {
  for(const id of cases) console.log(url(id,'study',0))
} else {
  const exe = process.env.WBR_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  const browser = await chromium.launch({headless:true,executablePath:existsSync(exe)?exe:undefined,
    args:['--enable-unsafe-swiftshader','--hide-scrollbars','--no-proxy-server']})
  const jobs = cases.flatMap(id=>steps[id].flatMap(step=>['base','study'].map(form=>({id,form,step}))))
  const report = {}
  async function worker(){
    while(jobs.length) {
      const {id,form,step} = jobs.shift()
      const name = [id,step,form].join('-')
      const page = await browser.newPage({viewport:{width:346,height:332},deviceScaleFactor:2,locale:'zh-CN'})
      const errors = []
      page.on('pageerror',err=>errors.push(err.message))
      page.on('console',m=>{if(m.type()==='error'||m.text().includes('Ritual rendering unavailable')) errors.push(m.text().slice(0,320))})
      try {
        await page.addInitScript(()=>{let seed=42;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)})
        const source = '/@fs/'+root.replaceAll('\\','/')
        await page.goto(url(id,form,step==='near'?0:step),{waitUntil:'domcontentloaded'})
        await page.waitForFunction(()=>{
          const d = document.querySelector('#stage canvas')?.dataset
          return window.__error || (window.__ready && d?.environmentReady==='true' && d.treeStatus!=='loading')
        },null,{timeout:40000})
        if (step==='near') {
          await page.locator('.scene-inspection-action').evaluate(btn=>btn.click())
          await page.waitForSelector('[data-close-inspection=viewing]',{state:'attached'})
        }
        await page.waitForTimeout(210)
        const {image,...info} = await page.evaluate(async({source,step})=>{
          if(window.__error) throw Error(window.__error)
          const canvas = document.querySelector('#stage canvas')
          const {id,changed,camera,model} = window.formStudy
          const {captureSceneImage} = await import(source+'/packages/scene-runtime/src/scene-capture.ts')
          const {debugStyles} = await import(source+'/packages/scene-runtime/src/debug-styles.ts')
          const {contacts} = await import(source+'/scripts/ritual-form-study/contacts.mjs')
          let triangles = 0
          model.root.traverseVisible(m=>{if(m.geometry)triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3})
          return {id,changed,triangles,camera:camera.matrixWorld.toArray(),
            style:debugStyles.getSnapshot().find(s=>s.id===id)?.actual,tone:canvas.dataset.environmentTone,
            image:captureSceneImage(canvas),
            contacts:changed && (step===1||step===3) ? contacts(window.formStudy) : undefined}
        },{source,step})
        if(errors.length || !image || info.id!==id || info.changed!==(form==='study') || info.tone!=='komorebi'|| info.style!=='toon-soft') throw Error(errors[0]||JSON.stringify(info))
        await writeFile(path.join(out,name+'.png'),Buffer.from(image.split(',')[1],'base64'))
        console.log(name,info.triangles)
        report[name]=info
      } catch (e) {
        console.error(name,errors[0]||e.message)
        process.exitCode=1
      } finally {await page.close()}
    }
  }
  try{
    await Promise.all([worker(),worker()])
    if(!process.exitCode){
      for(const id of cases) for(const step of steps[id]){
        const a=report[id+'-'+step+'-base'], b=report[id+'-'+step+'-study']
        const drift = Math.max(...a.camera.map((v,i)=>Math.abs(v-b.camera[i])))
        if(drift>1e-6)throw Error(id+' camera changed at '+step+' by '+drift)
      }
      await writeFile(path.join(out,selected.length?'partial.json':'report.json'),JSON.stringify(report,null,2))
    }
  }finally{await browser.close();await server.close()}
}

// Run from the repository root. The resolver applies only to this study server.
import path from 'node:path'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { rapierWasmPlugin } from '../vite-rapier-wasm.mjs'

const root = process.cwd()
const out = path.join(root, 'artifacts/ritual-subject-study')
const ids = ['woodfish','furin-wind-chime','daruma-eye-painting','crane','shrine-suzu-bell','votive-candle-catholic']
const args = process.argv.slice(2)
const live = args.includes('--serve')
const selected = ids.filter(id => args.includes(id))
const cases = selected.length ? selected : ids
const looks = ['base','a','b','c'].filter(f => !args.some(a => a.startsWith('--look=')) || args.includes('--look='+f))
await mkdir(out,{ recursive:true })
const gallery = path.join(import.meta.dirname,'gallery.html')
await copyFile(gallery, path.join(out,'compare.html'))
const server = await createServer({
  configFile:false, root:path.join(root,'scripts/ritual-sheets/app'),
  cacheDir:path.join(out,'.cache'), publicDir:path.join(root,'assets'),
  plugins:[rapierWasmPlugin(),{
    name:'ritual-subject-study', enforce:'pre',
    configureServer(dev) {
      if (!live) return
      dev.middlewares.use('/study', async (req,res,next)=>{
        const file = req.url.split('?')[0].slice(1)
        if (file && !/^[a-z-]+-(base|a|b|c)(-start)?\.png$/.test(file)) return next()
        try {
          const bytes=await readFile(file ? path.join(out,file) : gallery)
          res.setHeader('Content-Type',file?'image/png':'text/html; charset=utf-8')
          res.setHeader('Cache-Control','no-cache')
          res.end(bytes)
        } catch (err){ next(err) }
      })
    },
    resolveId(id, importer) {
      if (id === './render-style' && importer?.endsWith('/scene-runtime/src/debug-render-style.ts')) {
        return path.join(import.meta.dirname, 'adapter.mjs').replaceAll('\\','/')
      }
    }
  }],
  resolve:{ alias:{'@src':root}, dedupe:['three'] },
  optimizeDeps:{ exclude:['@dimforge/rapier3d-simd'] },
  define:{ 'process.env.EXPO_BASE_URL': JSON.stringify('/') },
  server:{ host:'127.0.0.1', port: live ? 5187 : 0, strictPort:live, fs:{ allow:[root] }, hmr:false, watch:null },
  logLevel:'error'
})
await server.listen()
const url = server.resolvedUrls.local[0]
if (live) {
  console.log(url+'study/')
  for (const id of cases) console.log(url+'?scene='+id+'&finish=a&progress=3')
} else {
  const exe = process.env.WBR_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  const browser = await chromium.launch({headless:true, executablePath:existsSync(exe)?exe:undefined, args:['--enable-unsafe-swiftshader','--hide-scrollbars','--no-proxy-server']})
  const jobs = cases.flatMap(id => looks.flatMap(look => {
    const steps = !args.includes('--only-end') && !['woodfish','shrine-suzu-bell'].includes(id) ? [3,0] : [3]
    return steps.map(step => ({id,look,step}))
  }))
  const report = []
  async function worker() {
    while (jobs.length) {
      const {id,look,step} = jobs.shift()
      const key = id+'-'+look+(step===0?'-start':'')
      const page = await browser.newPage({ viewport:{width:346,height:332}, deviceScaleFactor:2, locale:'zh-CN' })
      const errors = []
      page.on('pageerror', e => errors.push(e.message))
      page.on('console', m => {
        if (m.type()==='error' || m.text().includes('Ritual rendering unavailable')) errors.push(m.text().slice(0,800))
      })
      try {
        await page.addInitScript(()=>{let seed=42; Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)})
        await page.goto(url+'?scene='+id+'&finish='+look+'&progress='+step+'&overlay=0&reduced=1',{waitUntil:'domcontentloaded'})
        await page.waitForFunction(()=>{
          const data=document.querySelector('#stage canvas')?.dataset
          return window.__error || (window.__ready && data?.environmentReady==='true' && data.treeStatus!=='loading')
        },undefined,{timeout:45000})
        await page.waitForTimeout(240)
        const info=await page.evaluate(async()=>{
          if (window.__error) throw Error(window.__error)
          const canvas=document.querySelector('#stage canvas')
          const frame=window.subjectStudy
          if (!frame) throw Error('Missing preview renderer')
          const image=frame.capture()
          return {image, look:frame.look, actual:canvas.dataset.ritualLook, materials:[...frame.targets], objects:frame.objects}
        })
        if (!info.image || !info.actual || info.look!==look || (look!=='base' && !info.materials.length)) errors.push('Unexpected renderer or empty capture')
        if (errors.length) throw Error(errors[0])
        await writeFile(path.join(out,key+'.png'),Buffer.from(info.image.split(',')[1],'base64'))
        if (args.includes('--inspect')) await writeFile(path.join(out,key+'.json'),JSON.stringify(info.objects,null,2))
        report.push({key,actual:info.actual,materials:info.materials})
        console.log(key,info.materials.length)
      } catch(e) {
        console.error(key,errors[0] || e.message)
        process.exitCode=1
      } finally {await page.close()}
    }
  }
  try {
    await Promise.all([worker(),worker(),worker()])
    if(!selected.length && looks.length===4 && !args.includes('--only-end') && !process.exitCode) await writeFile(path.join(out,'audit.json'),JSON.stringify(report,null,2))
  } finally {await browser.close();await server.close()}
}

import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import sharp from 'sharp'

const out = path.resolve('artifacts/ritual-subject-study')
const report = JSON.parse(await readFile(path.join(out,'audit.json'),'utf8'))
assert.equal(new Set(report.map(item=>item.key)).size,40)
const views=new Map()
for(const item of report){
  const file=path.join(out,item.key+'.png')
  const png=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([png.info.width,png.info.height],item.key.startsWith('woodfish-')?[605,581]:[692,664])
  if (!item.key.includes('-base')) assert(item.materials.length>0)
  const key=item.key.replace(/-(base|a|b|c)(-start)?$/,'$2')
  const siblings=views.get(key)||[]
  for(const image of siblings){
    let changed=0
    for(let n=0;n<png.data.length;n+=3){
      if(Math.abs(png.data[n]-image[n])+Math.abs(png.data[n+1]-image[n+1])+Math.abs(png.data[n+2]-image[n+2])>28)changed++
    }
    assert(changed>800,'No visible difference for '+item.key)
  }
  siblings.push(png.data)
  views.set(key,siblings)
}
assert.equal(views.size,10)
for(const siblings of views.values())assert.equal(siblings.length,4)
const exe=process.env.WBR_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser=await chromium.launch({headless:true,executablePath:existsSync(exe)?exe:undefined,args:['--enable-unsafe-swiftshader','--no-proxy-server']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1270,height:880}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Ritual rendering unavailable'))errors.push(m.text().slice(0,180))})
  const live=process.argv.includes('--live')
  await page.goto(live?'http://127.0.0.1:5187/study/':pathToFileURL(path.join(out,'compare.html')).href)
  const decoded=()=>page.evaluate(()=>Promise.all(Array.from(document.images).map(img=>img.decode())))
  await decoded()
  assert.equal(await page.locator('article').count(),24)
  if(!live){
    await page.evaluate(()=>document.body.classList.add('sheet'))
    await page.screenshot({path:path.join(out,'overview.png'),fullPage:true})
    await page.evaluate(()=>document.querySelector('#start').click())
    await decoded()
    await page.screenshot({path:path.join(out,'initial.png'),fullPage:true})
    await page.evaluate(()=>document.body.classList.remove('sheet'))
    await page.click('#end')
    await page.locator('.pic').first().click()
    await page.keyboard.press('ArrowRight')
    await page.click('#zoomOptions .primary')
    await page.locator('.choose').nth(7).click()
    await page.reload()
    assert.match(await page.locator('output').innerText(),/木鱼 A，风铃 C/)
    await page.selectOption('#filter','3')
    assert.equal(await page.locator('article:visible').count(),4)
    await page.click('#reset')
    await page.setViewportSize({width:375,height:812})
    await decoded()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.screenshot({path:path.join(out,'mobile.png')})
    // A six-tile contact sheet for review. Never preselect these in the gallery.
    await page.setViewportSize({width:930,height:480})
    await page.selectOption('#filter','all')
    await page.addStyleTag({content:`
      body{padding:12px} header,nav,footer,.rowhead,.choose{display:none}
      main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
      section{padding:0;border:0}
      .grid{display:block}
      .caption{padding:7px 12px}
    `})
    await page.evaluate(picks=>{
      document.querySelectorAll('section').forEach((section,i)=>{
        const name=section.querySelector('h2').textContent
        section.querySelectorAll('article').forEach((card,k)=>{
          card.hidden=picks[i]!==k
          if(!card.hidden)card.querySelector('b').prepend(name+' ')
        })
      })
    },[3,2,1,1,1,3])
    await page.mouse.move(0,0)
    await page.screenshot({path:path.join(out,'favorites.png'),fullPage:true})
  }else{
    for(let index=0;index<24;index++){
      await page.locator('.pic').nth(index).click()
      await page.click('#live')
      const child=await page.locator('#experience iframe').elementHandle()
      const frame=await child.contentFrame()
      await frame.waitForFunction(()=>window.__error||(window.__ready && (window.subjectStudy?.look==='base'||window.subjectStudy?.targets.size) && document.querySelector('canvas')?.dataset.ritualLook),undefined,{timeout:28000})
      const details=await frame.evaluate(()=>[window.__error,window.subjectStudy?.look,document.querySelector('canvas')?.dataset.ritualLook])
      assert(!details[0]&&details[1]===['base','a','b','c'][index%4]&&details[2])
      if(index===6){
        await frame.locator('#stage').click({position:{x:157,y:315}})
        await page.waitForTimeout(1200)
        await page.screenshot({path:path.join(out,'try.png')})
      }
      await page.click('#close')
      console.log('Live scene ready',index,details[1])
    }
  }
  assert.deepEqual(errors,[])
  console.log('Verified 40 frames, 10 views, 4 alternatives and '+(live?'live stages':'gallery controls'))
}finally{await browser.close()}

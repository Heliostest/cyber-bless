import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { copyFile, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const dir = path.resolve('artifacts/ritual-form-study')
const report = JSON.parse(await readFile(path.join(dir,'report.json'),'utf8'))
const html = path.join(dir,'compare.html')
await copyFile(path.join(import.meta.dirname,'compare.html'),html)
const url = pathToFileURL(html).href
const exe = process.env.WBR_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser = await chromium.launch({headless:true,executablePath:existsSync(exe)?exe:undefined})
try {
  const page = await browser.newPage({viewport:{width:960,height:900},locale:'zh-CN'})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  const ready = () => page.evaluate(async()=>{
    await Promise.all([...document.querySelectorAll('main img')].map(img=>img.decode()))
    if(document.documentElement.scrollWidth>innerWidth)throw Error('Gallery overflow')
    return [...document.querySelectorAll('main img')].map(img=>img.getAttribute('src').slice(0,-4))
  })
  await page.goto(url+'?sheet')
  await ready()
  await page.screenshot({path:path.join(dir,'overview.png'),fullPage:true})
  for(const width of [390,1200]){
    const frames = new Set()
    await page.setViewportSize({width,height:844})
    await page.goto(url)
    const rows = await page.locator('article').all()
    assert.equal(rows.length,4)
    for(const row of rows){
      for(const choice of await row.locator('.switch button').all()){
        await choice.click()
        for(const frame of await ready())frames.add(frame)
      }
    }
    assert.deepEqual(frames,new Set(Object.keys(report)))
    await page.getByRole('button',{name:'全景'}).click()
    assert(await page.locator('body.full').count())
    await page.locator('.frame').first().click()
    await page.locator('dialog .switch button').last().click()
    await page.locator('dialog img').evaluate(img=>img.decode())
    assert.match(await page.locator('dialog img').getAttribute('src'),/-study.png$/)
    await page.keyboard.press('Escape')
    assert(!await page.locator('dialog').isVisible())
    console.log(width,frames.size,'frames decoded and compared')
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}

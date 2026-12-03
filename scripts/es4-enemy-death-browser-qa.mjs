// Actual Battle render receipts: staging chooses actors, not their renderer.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const base = new URL(process.env.PREVIEW_URL ?? 'http://localhost:5173/?es4HeroRigQa=1')
const out = process.env.ES4_ENEMY_QA_OUTPUT ?? 'artifacts/es4-enemy-death'
const engine = process.env.ES4_ENEMY_QA_ENGINE ?? 'chromium'
assert.equal(base.searchParams.get('es4HeroRigQa'), '1')
assert.ok(engine === 'chromium' || engine === 'webkit')
const kinds = ['slime','bat','goblin','golem','warlock','shadow-assassin','necromancer',
  'dark-archer','plague-carrier','shield-guardian','phantom','fire-imp','frost-wraith','berserker','crystal-sentinel']
const viewports = [['desktop',1000,720], ['portrait',390,844], ['landscape',640,320]]
const browser = await (engine === 'webkit' ? webkit : chromium).launch(engine === 'webkit' ? {} : {
  args: ['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
await mkdir(out,{recursive:true})
try {
  for (const [profile,width,height] of viewports.filter(([id])=>!process.env.ES4_ENEMY_QA_VIEWPORT || id===process.env.ES4_ENEMY_QA_VIEWPORT)) {
    const options = { viewport:{width,height}, isMobile:profile!=='desktop', hasTouch:profile!=='desktop', reducedMotion:'no-preference' }
    const errors = []
    const createPage = async () => {
      const page = await browser.newPage(options)
      page.on('pageerror', error=>errors.push(error.message))
      await page.route('**/*', route=>new URL(route.request().url()).origin===base.origin ? route.continue() : route.abort())
      return page
    }
    const normal = await createPage()
    const start = async (page,url) => {
      await page.goto(url.href,{waitUntil:'domcontentloaded'})
      const startButton = page.locator('.es2-start')
      if(profile==='desktop') await startButton.click({timeout:30000})
      else await startButton.tap({timeout:30000})
      await page.waitForFunction(()=>window.__test?.mode==='play' && window.__test.battleRigQa?.hero,undefined,{timeout:25000})
    }
    try {
      await start(normal,base)
      await normal.waitForFunction(()=>Object.keys(window.__test.battleRigQa?.enemies??{}).length>0,undefined,{timeout:25000})
      assert.equal(await normal.evaluate(()=>window.__test.captureEnemyRigDeathQa('slime')),false,'ordinary URL cannot stage a kill')
      assert.equal(await normal.locator('[data-es4-boss-rig-panel]').evaluate(el=>el.open),false)
      await normal.screenshot({path:out+'/'+engine+'-'+profile+'-normal.png'})
    } finally { await normal.close() }
    const page = await createPage()
    await page.addInitScript(()=>{
      const native = CanvasRenderingContext2D.prototype.drawImage
      window.enemyDeathPaints = {}
      CanvasRenderingContext2D.prototype.drawImage = function(img,...args) {
        const result = native.call(this,img,...args)
        if (!(img instanceof HTMLImageElement) || !this.canvas.isConnected || args.length!==8) return result
        const match = decodeURIComponent(img.currentSrc || img.src).match(/\/([a-z-]+)-death-(preferred|candidate)@3x\.webp(?:\?|$)/)
        if (!match) return result
        const [,sourceKind,variant] = match
        const kind=sourceKind.replace(/-face-repair$/,'')
        const list = window.enemyDeathPaints[kind] ??= []
        if (list.length<90) list.push({ variant, sourceKind, cell:args.slice(0,4), size:[img.naturalWidth,img.naturalHeight], frame:window.__test?.frames })
        return result
      }
    })
    try {
      const staged = new URL(base); staged.searchParams.set('es4RigCoverageQa','1')
      await start(page,staged)
      assert.equal(await page.evaluate(()=>window.__test.stageBattleRigCoverageQa()),true,'all normal enemy factories can stage combat')
      await page.waitForFunction(kinds=>kinds.every(kind=>window.__test.battleRigQa?.enemies[kind]),kinds,{timeout:25000})
      await page.screenshot({path:out+'/'+engine+'-'+profile+'-living.png'})
      for (const kind of kinds) {
        // Phantom has real invulnerable phase windows. Wait for a legal hit.
        await page.waitForFunction(kind=>window.__test.captureEnemyRigDeathQa(kind),kind,{timeout:6500})
        await page.waitForFunction(kind=>window.enemyDeathPaints[kind]?.length>0,kind,{timeout:4500})
      }
      const receipts=await page.evaluate(()=>window.enemyDeathPaints)
      for (const [i,kind] of kinds.entries()) {
        assert.equal(new Set(receipts[kind].map(draw=>draw.frame)).size,receipts[kind].length,kind+' draws one body per frame')
        for (const {variant,sourceKind,cell,size} of receipts[kind]) {
          assert.equal(variant,i<5?'preferred':'candidate',kind)
          if(['crystal-sentinel','phantom','frost-wraith','shadow-assassin','necromancer'].includes(kind)) assert.equal(sourceKind,kind+'-face-repair',kind)
          const width=size[0]
          assert.deepEqual(size,[i<5?872:1254,i<5?872:1254],kind)
          assert.deepEqual(cell.slice(2),i<5?[420,420]:[627,627],kind)
          assert.ok(cell[0]>=0 && cell[1]>=0 && cell[0]+cell[2]<=width && cell[1]+cell[3]<=width,kind)
        }
      }
      assert.deepEqual(errors,[])
      await writeFile(out+'/'+engine+'-'+profile+'.json',JSON.stringify({engine,profile,width,height,kinds,receipts},null,2))
      console.log('PASS:',engine,profile,'15 authored death draws; normal Battle panel closed')
    } finally { await page.close() }
  }
} finally { await browser.close() }

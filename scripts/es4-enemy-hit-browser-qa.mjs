// Observe a nonlethal HP change and the same live actor painted through recovery.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
const kind = process.env.ES4_ENEMY_QA_ENGINE ?? 'chromium'
const base = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/?es4HeroRigQa=1')
const staged = new URL(base)
staged.searchParams.set('es4RigCoverageQa', '1')
assert.ok(['chromium','webkit'].includes(kind))
const browser = kind === 'webkit' ? await webkit.launch() : await chromium.launch({
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-accelerated-2d-canvas', '--disable-gpu'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
const viewport = kind === 'webkit' ? { width: 390, height: 844 } : { width: 800, height: 520 }
const kinds = ['slime','bat','goblin','golem','warlock','shadow-assassin','necromancer','dark-archer','plague-carrier',
  'shield-guardian','phantom','fire-imp','frost-wraith','berserker','crystal-sentinel']
const grids = {
  'dark-archer': [704,4], necromancer: [704,4], 'plague-carrier': [640,4], 'shield-guardian': [672,4],
  phantom: [616,3], 'fire-imp': [624,3], berserker: [600,6], 'crystal-sentinel': [600,6],
}
const output = process.env.ES4_ENEMY_QA_OUTPUT ?? 'artifacts/es4-enemy-hit'
const native = k => ({ bat: 'bat-flight-native-v1', golem: 'golem-idle-native-v1' }[k] ?? (grids[k] ? k+'-living' : null))
const results = {}
try {
  const requested = process.env.ES4_ENEMY_QA_ACTORS?.split(',') ?? kinds
  assert.ok(requested.length && requested.every(actor => kinds.includes(actor)))
  for (let i = 0; i < requested.length; i += 3) {
    const group = requested.slice(i,i+3)
    const page = await browser.newPage({ viewport, isMobile: kind === 'webkit', hasTouch: kind === 'webkit' })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    try {
      await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())
      await page.addInitScript(() => {
        window.qaSource = null
        window.qaCrops = new Map()
        const original = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function(img,...args) {
          const result = original.call(this,img,...args)
          if (this.canvas.id !== 'game' || !(img instanceof HTMLImageElement) || !window.qaSource || args.length !== 8) return result
          const source = decodeURIComponent(img.currentSrc || img.src).split('/').at(-1)
          if (!source?.startsWith(window.qaSource)) return result
          const f = window.__test.frames
          const cell = args.slice(0,4).join(',')
          const crops = window.qaCrops.get(f) ?? new Set()
          crops.add(cell)
          window.qaCrops.set(f,crops)
          return result
        }
      })
      await page.goto(staged.href,{waitUntil:'domcontentloaded'})
      await page.locator('.es2-start').click()
      await page.waitForFunction(() => window.__test?.mode === 'play')
      assert.equal(await page.locator('[data-es4-boss-rig-panel]').evaluate(div=>div.open),false)
      for (const actor of group) {
        const source = native(actor)
        assert.equal(await page.evaluate(({actor,source})=>{
          window.qaSource = source
          window.qaCrops.clear()
          return window.__test.stageBattleRigCoverageQa(actor)
        },{actor,source}),true,actor)
        await page.waitForFunction(({actor,source})=>window.__test.battleRigQa?.enemies[actor]===1 &&
          (!source || window.qaCrops.size > 0),{actor,source})
        const receipt = await page.evaluate(async ({actor,source})=>{
          const api=window.__test
          const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
          const deadline=performance.now()+3000
          let hit
          do {
            // Phantom is correctly immune in phase; do not override that state.
            hit=api.captureEnemyRigHitQa(actor)
            if (!hit) await nextFrame()
          } while (!hit && performance.now()<deadline)
          if (!hit) throw Error('no real nonlethal hit: '+actor)
          const samples=[]
          for (let i=0;i<75;i++){
            await nextFrame()
            const s=api.enemyRigHitStateQa(actor)
            const frame=api.frames
            const activePaint=api.battleRigQa?.enemies[actor]===1
            const crops=source ? [...(window.qaCrops.get(frame-1) ?? [])] : []
            if(s && activePaint && (!source || crops.length)) samples.push({...s,frame,crops})
            if(samples.some(x=>x.reaction>0) && samples.filter(x=>x.reaction===0).length>=5)break
          }
          return {hit,samples}
        },{actor,source})
        const struck=receipt.samples.filter(x=>x.reaction>0)
        const recovered=receipt.samples.filter(x=>x.reaction===0)
        assert.ok(receipt.hit.after>0 && receipt.hit.after<receipt.hit.before,actor+' loses HP, survives')
        assert.ok(struck.length>0 && recovered.length>=5,actor+' real living draws during recoil and after recovery')
        assert.ok(receipt.samples.every(s=>s.hp===receipt.hit.after),actor+' stays the same living actor')
        assert.ok(struck.at(-1).frame < recovered[0].frame,actor+' reaction clears after the hit')
        if (grids[actor]?.[1] < 6) {
          const [cell,columns]=grids[actor]
          const hitCrop=crop=>{
            const [x,y]=crop.split(',').map(Number)
            return Math.floor(x/cell)+Math.floor(y/cell)*columns===6
          }
          assert.ok(struck.some(s=>s.crops.some(hitCrop)),actor+' paints its dedicated hit cell')
          assert.ok(recovered.every(s=>!s.crops.some(hitCrop)),actor+' returns to normal crops')
        }
        results[actor]=receipt
        console.log('PASS',kind,actor,'nonlethal hit, drawn reaction and recovery')
      }
      assert.deepEqual(errors,[])
    } finally { await page.close() }
  }
  await mkdir(output,{recursive:true})
  await writeFile(output+'/'+kind+'.json',JSON.stringify(results,null,2))
} finally { await browser.close() }

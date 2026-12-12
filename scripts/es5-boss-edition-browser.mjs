// Formal ES5, normal player UI: each named Mythic boss renders its own
// pinned native assets without query flags. Chapter rehearsals load their
// own original 3× parts through the real production preparation route.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const url = process.env.EDITION_URL || 'http://127.0.0.1:4210/game/'
const out = process.env.EVIDENCE_DIR || '/tmp/es5-boss-edition-browser'
mkdirSync(out, { recursive: true })
const manifest = JSON.parse(readFileSync(new URL('../src/assets/es5/boss-native/manifest.json', import.meta.url), 'utf8'))
const assets = new URL('../dist-es5/assets/', import.meta.url)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const matching = new Map()
for (const file of readdirSync(assets).filter(name=>name.endsWith('.webp'))) matching.set(sha(readFileSync(new URL(file, assets))), file)
const named = ['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph']
const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] } : {})
const evidence = []
try {
  for (const id of named) {
    const names = Object.values(manifest.assets[id + '/phase-1']).map(part => matching.get(part.sha256))
    assert.ok(names.length >= 7 && names.every(Boolean), 'Missing P1 release parts: ' + id)
    const page = await browser.newPage({viewport:{width:1280,height:800}, deviceScaleFactor:1, serviceWorkers:'block'})
    const errors = []; page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(names => {
      localStorage.setItem('eclipse-survivors-locale','zh-TW')
      window.formalBossReceipts = { draws: 0, parts: {}, min: Infinity, transforms: {} }
      const namesSet = new Set(names)
      const native = CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
        const name = image?.src?.split('/').at(-1)
        if (this.canvas.id === 'game' && namesSet.has(name) && args.length === 2) {
          const m = this.getTransform()
          const sum = m.a*m.a + m.b*m.b + m.c*m.c + m.d*m.d, determinant = m.a*m.d - m.b*m.c
          const scale = Math.sqrt((sum + Math.sqrt(Math.max(0,sum*sum-4*determinant*determinant))) / 2)
          const r = window.formalBossReceipts
          if (Number.isFinite(scale) && scale > 0) {
            r.draws++; r.parts[name] = true; r.min = Math.min(r.min, 1/scale)
            const trace = r.transforms[name] ??= { first: [m.a,m.b,m.c,m.d], changed: false }
            if (trace.first.some((v,i)=> Math.abs(v-[m.a,m.b,m.c,m.d][i]) > .0001)) trace.changed=true
          }
        }
        return native.call(this,image,...args)
      }
    }, names)
    await page.goto(url)
    await page.locator('[data-es5-open-modes]').click()
    await page.locator('[data-es5-integrated-mode="apex"]').click()
    await page.locator('[data-apex-kind="mythic"]').click()
    await page.locator('[data-apex-boss="'+id+'"]').click()
    await page.locator('[data-apex-launch]').click()
    await page.locator('[data-es2-pause]:visible').waitFor()
    await page.waitForFunction(() => {
      const r=window.formalBossReceipts
      return r.draws >= 50 && Object.keys(r.parts).length >= 6 && Object.values(r.transforms).some(trace=>trace.changed)
    },null,{timeout:45000})
    const result = await page.evaluate(()=>({
      qa:'__test' in window, draws:window.formalBossReceipts.draws,
      parts:Object.keys(window.formalBossReceipts.parts).length,
      minimumNativePixelsPerCssPixel:window.formalBossReceipts.min,
    }))
    assert.equal(result.qa,false)
    assert.ok(result.minimumNativePixelsPerCssPixel>=2.999, 'Below native density '+id)
    assert.deepEqual(errors,[])
    await page.screenshot({path:out+'/'+id+'.png',timeout:15000})
    evidence.push({id,route:'formal Apex mythic',...result})
    console.log(JSON.stringify(evidence.at(-1)))
    await page.close()
  }
  const retained = JSON.parse(readFileSync(new URL('../src/assets/es5/candidates/batch-04/stage-10/retained-webp-manifest.json', import.meta.url), 'utf8'))
  for (const [chapter, id, minimum] of [['chapter-iii','celestial-archon',12],['chapter-iv','eclipse-devourer',15]]) {
    const native = JSON.parse(readFileSync(new URL('../src/assets/es5/chapter-bosses/'+id+'/native-manifest.json', import.meta.url), 'utf8'))
    // Supporting these manifests by their pinned SHA is resilient to launcher asset hash names.
    const shaStrings = v => typeof v==='string' && /^[0-9a-f]{64}$/.test(v) ? [v]
      : v && typeof v==='object' ? Object.values(v).flatMap(shaStrings) : []
    const names = new Set(shaStrings(native).concat(chapter==='chapter-iii' ? shaStrings(retained) : []).map(x=>matching.get(x)).filter(Boolean))
    assert.equal(names.size,minimum)
    const page = await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'})
    const requested=new Set(), errors=[]
    page.on('requestfinished',req=>{const name=new URL(req.url()).pathname.split('/').at(-1);if(names.has(name))requested.add(name)})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(url)
    await page.locator('[data-es5-open-modes]').click()
    await page.locator('[data-es5-integrated-mode="'+chapter+'"]').click()
    await page.locator('.es2-start').click()
    await page.locator('[data-es2-pause]:visible').waitFor({timeout:45000})
    assert.equal(await page.evaluate(()=>('__test' in window)),false)
    assert.equal(requested.size,minimum)
    assert.deepEqual(errors,[])
    evidence.push({id,route:'formal rehearsal asset readiness',parts:requested.size})
    console.log(JSON.stringify(evidence.at(-1)))
    await page.close()
  }
  writeFileSync(out+'/receipt.json',JSON.stringify(evidence,null,2))
}finally{await browser.close()}

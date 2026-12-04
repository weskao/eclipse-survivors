// Real Battle proof, not a gallery: observe original drawImage calls from the
// live animator. DEV staging supplies anatomy-neutral normal combat actors.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
const base=new URL(process.env.PREVIEW_URL??'http://localhost:5173/?es4HeroRigQa=1')
assert.equal(base.searchParams.get('es4HeroRigQa'),'1')
const out=process.env.ES4_ENEMY_QA_OUTPUT??'artifacts/es4-faction-living'
const engine=process.env.ES4_ENEMY_QA_ENGINE??'chromium'
const profiles=[['desktop',1000,720],['portrait',390,844],['landscape',640,320]]
const expected={
  'dark-archer':[2816,1408],necromancer:[2816,1408],berserker:[3600,600],
  'crystal-sentinel':[3600,600],'plague-carrier':[2560,1280],'shield-guardian':[2688,1344],
  phantom:[1848,1848],'fire-imp':[1872,1872],
}
const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{}:{
  args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
})
await mkdir(out,{recursive:true})
async function instrument(page, blocked=false) {
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    return url.origin===base.origin && !(blocked&&decodeURIComponent(url.pathname).includes('/dark-archer-living@3x.webp'))
      ? route.continue():route.abort()
  })
  await page.addInitScript(()=>{
    window.__factionLivingPaints={}
    const normal=CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args) {
      const result=normal.call(this,image,...args)
      if (image instanceof HTMLImageElement && this.canvas.isConnected && args.length===8) {
        const url=decodeURIComponent(image.currentSrc||image.src)
        const name=url.match(/\/([a-z-]+)-living(?:-candidate)?@3x\.webp(?:\?|$)/)?.[1]
        if(name) {
          const item=window.__factionLivingPaints[name]??={size:[image.naturalWidth,image.naturalHeight],crops:{}}
          const crop=args.slice(0,4).join(',')
          item.crops[crop]=(item.crops[crop]??0)+1
        }
      }
      return result
    }
  })
}
async function enter(page,url,stage) {
  await page.goto(url.href,{waitUntil:'domcontentloaded'})
  await page.locator('.es2-start').click({timeout:30000})
  await page.waitForFunction(()=>window.__test?.mode==='play'&&window.__test.battleRigQa?.hero,undefined,{timeout:35000})
  assert.equal(await page.locator('[data-es4-boss-rig-panel]').evaluate(el=>el.open),false)
  if(stage) assert.equal(await page.evaluate(()=>window.__test.stageBattleRigCoverageQa()),true)
}
const staged=new URL(base)
staged.searchParams.set('es4RigCoverageQa','1')
try {
  for(const [profile,width,height] of profiles.filter(([id])=>!process.env.ES4_ENEMY_QA_VIEWPORT||id===process.env.ES4_ENEMY_QA_VIEWPORT)){
    const page=await browser.newPage({viewport:{width,height},isMobile:profile!=='desktop',hasTouch:profile!=='desktop'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    try {
      await instrument(page)
      await enter(page,staged,true)
      const proof=await page.waitForFunction(entries=>entries.every(([kind,[w,h]])=>{
        const p=window.__factionLivingPaints[kind]
        return p?.size[0]===w && p?.size[1]===h && Object.keys(p.crops).length>=2
      }),Object.entries(expected),{timeout:60000})
      const receipts=await page.evaluate(()=>window.__factionLivingPaints)
      for(const kind of Object.keys(expected)) {
        const [w,h]=expected[kind]
        for(const crop of Object.keys(receipts[kind].crops)){
          const [x,y,c,d]=crop.split(',').map(Number)
          assert.ok(x>=0&&y>=0&&c>0&&d>0&&x+c<=w&&y+d<=h,kind+' stays inside the decoded atlas')
        }
      }
      await proof.dispose()
      await page.screenshot({path:out+'/'+engine+'-'+profile+'.png'})
      assert.deepEqual(errors,[])
      await writeFile(out+'/'+engine+'-'+profile+'.json',JSON.stringify(receipts,null,2))
      console.log('PASS',engine,profile,'8 authored faction sources painted as actual Battle frames')
    } finally {await page.close()}
  }
  const fallback=await browser.newPage({viewport:{width:1000,height:720}})
  try {
    await instrument(fallback,true)
    await enter(fallback,staged,true)
    await fallback.waitForFunction(()=>window.__test.battleRigQa?.enemies['dark-archer']>0 &&
      window.__factionLivingPaints.necromancer,undefined,{timeout:40000})
    assert.equal(await fallback.evaluate(()=>window.__factionLivingPaints['dark-archer']),undefined)
    console.log('PASS',engine,'blocked Dark Archer candidate falls back without evicting good Necromancer')
  } finally { await fallback.close() }
} finally {await browser.close()}

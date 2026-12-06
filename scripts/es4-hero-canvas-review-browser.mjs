import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasContinuousCycle, proveCanvasSource } from './es4-hero-canvas-evidence.mjs'
// Gameplay inputs are real. The DEV fixture only suppresses enemy interruption
// during the idle measurement; it does not set direction, phase or actor scale.
const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
assert.ok(['http:', 'https:'].includes(target.protocol) &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname) &&
  !target.search && !target.hash && !target.username && !target.password)
const { origin } = target
const isolated = process.env.ES4_CANVAS_ISOLATE_IDLE === '1'
if (isolated) {
  target.searchParams.set('es4HeroCanvasQa', '1')
  target.searchParams.set('heroActiveVideoQa', '1')
}
const requireOrdinaryCycle = !isolated && process.env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP === '1'
const requireAllCels = isolated || requireOrdinaryCycle || process.env.ES4_CANVAS_REQUIRE_ALL_CELS === '1'
const requiredCels = requireAllCels ? 8 : 1
const checkout = checkoutStamp()
const { revision, clean } = checkout
const roster = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin']
const heroes = process.env.ES4_CANVAS_HEROES?.split(',') ?? roster
assert.ok(heroes.length > 0 && new Set(heroes).size === heroes.length &&
  heroes.every(id => roster.includes(id)), 'Select only distinct roster IDs')
const out = 'artifacts/es4-hero-canvas-review-' + (isolated ? 'isolated' : 'ordinary') +
  (heroes.length < roster.length ? '-' + heroes.join('-') : '')
await mkdir(out,{recursive:true})
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  headless: true,
})
const outcomes=[]
try{
 for(const device of [{name:'desktop',viewport:{width:1200,height:800},deviceScaleFactor:1},{name:'portrait',viewport:{width:402,height:874},deviceScaleFactor:3,hasTouch:true,isMobile:true}]){
  for(const hero of heroes){
   const {name,...options}=device
   const ctx=await browser.newContext(options)
   const label=hero+'-'+name
   const errors=[]
   let releaseManifest
   try{
    const page=await ctx.newPage()
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    const manifestPath = '/docs/art-review/es4-hero-canvas/' + hero + '/idle-s/manifest.json'
    const proof = await proveCanvasSource(origin, manifestPath, checkout)
    const isManifest = url => url.origin === origin && url.pathname === manifestPath
    // The input will exercise the ordinary render path while the first
    // exact-facing request is held. Release it after the paired baseline image.
    const baselineGate = new Promise(resolve => { releaseManifest = resolve })
    const baselineRequested = page.waitForRequest(request => isManifest(new URL(request.url())), { timeout: 45000 })
      .then(() => true, () => false)
    if (isolated) await page.route(isManifest, async route => {
      await baselineGate
      await route.continue()
    })
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(selected => {
     window.intact=[]
     window.idleCosmetics=[]
     const draw=CanvasRenderingContext2D.prototype.drawImage
     CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      const src=image?.src
      if(this.canvas.id==='game' && window.__test?.mode==='play' && src?.includes('/es4-hero-canvas/' + selected + '/idle-s/')){
       if(args.length===8 && window.intact.length<800) window.intact.push({src,args,tick:window.__test.frames})
       if(args.length===4 && /\/idle-(fox|staff-glint|hand-fringe)\.webp$/.test(src) &&
          window.idleCosmetics.length<1600)
         window.idleCosmetics.push({tick:window.__test.frames, file:src.split('/').at(-1), args})
      }
      return draw.call(this,image,...args)
     }
    }, hero)
    await page.goto(target.href, { waitUntil: 'domcontentloaded' })
    const card=page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
    const start=page.locator('.es2-start')
    await start.waitFor()
    const use=node=>options.hasTouch?node.tap():node.click()
    if(!await card.isVisible())await use(page.locator('[data-es2-expedition-navigation]'))
    await use(card)
    assert.equal(await card.getAttribute('aria-pressed'),'true')
    await use(start)
    await page.waitForFunction(()=>window.__test?.mode==='play')
    if (isolated) assert.equal(await page.evaluate(() => window.__test.prepareHeroActiveVideo('movement')), true)
    const steer=async(south = true, distance = 175)=>{
     const startY = await page.evaluate(() => window.__test.position?.y)
     assert.ok(Number.isFinite(startY), 'Hero remains in Battle')
     const walk = () => isolated ? page.waitForTimeout(280) : page.waitForFunction(
       ({ originY, sign, distance }) => window.__test.mode !== 'play' ||
         (window.__test.position.y - originY) * sign >= distance,
       { originY: startY, sign: south ? 1 : -1, distance },
       { timeout: 10000 }).catch(() => {})
     if(options.hasTouch){
      const stick=page.getByTestId('es2-stick');await stick.waitFor()
      const b=await stick.boundingBox()
      const client=await ctx.newCDPSession(page)
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:0,x:b.x+b.width/2,y:b.y+b.height*(south ? .88 : .12)}]})
      try { await walk() }
      finally {
        await client.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] })
        await client.detach()
      }
     }else{
      const key = south ? 'ArrowDown' : 'ArrowUp'
      await page.keyboard.down(key)
      try { await walk() }
      finally { await page.keyboard.up(key) }
     }
    }
    // Ranged heroes lock on farther away. Start north of the opening pack
    // so its natural pursuit stays south instead of flipping the last aim.
    const ranged = !isolated && (hero === 'ranger' || hero === 'wizard')
    const faceSouth = async () => {
      if (ranged) await steer(false, 250)
      await steer(true, ranged ? 38 : 175)
    }
    try {
      let requested = false
      for (let attempt = 0; attempt < (isolated ? 2 : 4) && !requested; attempt++) {
        await faceSouth()
        requested = await Promise.race([baselineRequested, page.waitForTimeout(1600).then(() => false)])
      }
      assert.ok(requested, 'The real south-idle direction requested its exact manifest')
      if (isolated) {
        assert.equal(await page.evaluate(() => window.intact.length), 0, 'No candidate body before decode')
        await page.screenshot({ path: out + '/' + label + '-original.png' })
      }
    } finally {
      releaseManifest()
    }
    try {
      await page.waitForFunction(cels => new Set(window.intact.map(s => s.src + '#' + s.args.slice(0, 4))).size >= cels,
        requiredCels, { timeout: 9000 })
    } catch {
      await faceSouth()
      await page.waitForFunction(cels => new Set(window.intact.map(s => s.src + '#' + s.args.slice(0, 4))).size >= cels,
        requiredCels, { timeout: 9000 })
    }
    if (requireOrdinaryCycle) await page.waitForTimeout(1100)
    const { draws, cosmetics } = await page.evaluate(() => ({ draws: window.intact, cosmetics: window.idleCosmetics }))
    const { manifest, manifestSHA256 } = await proveCanvasSource(origin, manifestPath, checkout)
    assert.equal(manifestSHA256, proof.manifestSHA256, 'Battle capture source changed during play')
    const cropIds=new Map(manifest.frames.map((frame,i)=>[manifest.pages[frame.page].file+'#'+frame.rect,i]))
    const ordered=[], trace=[]
    const ticks=new Set()
    for(const {src,args,tick} of draws){
     assert.ok(src.includes('/'+hero+'/idle-s/'))
     assert.ok(!ticks.has(tick),'Canvas contains only one anatomy draw per Battle frame')
     ticks.add(tick)
     const index=cropIds.get(new URL(src).pathname.split('/').at(-1)+'#'+args.slice(0,4))
     assert.ok(index!==undefined,'frame must match an exact manifest asset and source rectangle')
     if(ordered.at(-1)!==index)ordered.push(index)
     trace.push({ tick, index })
     const {anchor,rect}=manifest.frames[index], k=manifest.scale
     for(const [actual,planned] of args.slice(4).map((v,i)=>[v,[-anchor[0]*k,4-anchor[1]*k,rect[2]*k,rect[3]*k][i]]))
      assert.ok(Math.abs(actual-planned)<1e-5,'authored frame preserves the exact ground contact and uniform scale')
    }
    assert.ok(new Set(ordered).size >= requiredCels, 'The ordinary Battle plays distinct exact frame crops')
    if (isolated) assert.ok(ordered.slice(1).every((v,i)=>v===(ordered[i]+1)%8),
      'All eight authored frames cycle in order without enemy interruption')
    const continuousLoop = hasContinuousCycle(trace, 8)
    if (requireOrdinaryCycle) assert.ok(continuousLoop, 'No uninterrupted ordinary idle cycle before combat or input changed the clip')
    const cosmeticFiles = new Set((manifest.cosmetics ?? []).map(effect => effect.file))
    assert.ok(cosmetics.every(sample => cosmeticFiles.has(sample.file)), 'No unrelated cosmetic drew')
    for (const effect of manifest.cosmetics ?? []) {
      const samples = cosmetics.filter(sample => sample.file === effect.file)
      assert.deepEqual(samples.map(sample => sample.tick), draws.map(body => body.tick),
        'The effect accompanies the candidate body exactly once and never appears over fallback')
      const w = effect.width * effect.scale, h = effect.height * effect.scale
      for (let i = 0; i < draws.length; i++) {
        const body = draws[i], sample = samples[i]
        const index = cropIds.get(new URL(body.src).pathname.split('/').at(-1) + '#' + body.args.slice(0, 4))
        const [x, y] = effect.sockets
          ? [body.args[4] + effect.sockets[index][0] * manifest.scale - w / 2,
            body.args[5] + effect.sockets[index][1] * manifest.scale - h / 2]
          : effect.offset
        assert.ok(sample.args.every((value, j) => Math.abs(value - [x, y, w, h][j]) < 1e-5))
      }
    }
    await page.screenshot({path:out+'/'+label+'-candidate.png'})
    assert.deepEqual(errors,[])
    outcomes.push({label,hero,profile:name,pass:true,ordered,samples:draws.length, manifestSHA256, continuousLoop, sourceVerified:true})
   }catch(e){outcomes.push({label,hero,profile:name,pass:false,reason:e.stack,errors})}
   finally{releaseManifest?.();console.log(JSON.stringify(outcomes.at(-1)));await ctx.close()}
  }
 }
} finally {
  await browser.close()
  await writeFile(out + '/report.json', JSON.stringify({ provisional: true, profileEngine: 'Chromium',
    revision, clean, isolated, requireAllCels, requireOrdinaryCycle, cases: outcomes }, null, 2) + '\n')
  const records = outcomes.map(result => ({
    revision, clean, scene: 'battle-canvas', route: isolated ? 'idle-isolation' : 'ordinary',
    hero: result.hero, profile: result.profile, action: 'idle', direction: 's', pass: result.pass,
    distinctFrames: new Set(result.ordered ?? []).size,
    wholeFrame: result.pass, controlsVerified: result.pass, sourceVerified: result.sourceVerified ?? false,
    manifestSHA256: result.manifestSHA256, continuousLoop: result.continuousLoop ?? false,
  }))
  await writeFile(out + '/progress-evidence.json', JSON.stringify(records, null, 2) + '\n')
}
process.exitCode=outcomes.every(r=>r.pass)?0:1

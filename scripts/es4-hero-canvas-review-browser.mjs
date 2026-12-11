import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasContinuousCycle, observeCanvasRequest, proveCanvasSource } from './es4-hero-canvas-evidence.mjs'
import { awaitArmedChoice } from './es4-hero-canvas-basic-reward.mjs'
import { IdleGameplayInterruption, reachOrdinaryIdleSpacing, shouldRetryIdleExpedition, useMeasuredIdleSpacing } from './es4-hero-canvas-idle-approach.mjs'
// Gameplay inputs are real. The DEV fixture only suppresses enemy interruption
// during the idle measurement; it does not set direction, phase or actor scale.
const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
assert.ok(['http:', 'https:'].includes(target.protocol) &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname) &&
  target.pathname === '/' && !target.search && !target.hash && !target.username && !target.password)
const { origin } = target
const isolated = process.env.ES4_CANVAS_ISOLATE_IDLE === '1'
const shortSpacing = process.env.ES4_CANVAS_IDLE_ROUTE === 'short-spacing'
const spacing = (process.env.ES4_CANVAS_IDLE_ROUTE === 'spacing' || shortSpacing) && !isolated
const paladinSpacing = process.env.ES4_CANVAS_IDLE_PALADIN_SPACING === '1'
const knightSpacing = process.env.ES4_CANVAS_IDLE_KNIGHT_SPACING === '1'
const shadowbladeSpacing = process.env.ES4_CANVAS_IDLE_SHADOWBLADE_SPACING === '1'
const heading = process.env.ES4_CANVAS_IDLE_DIRECTION ?? 's'
const octants = new Map(Object.entries({
  e: [1,0], se: [1,1], s: [0,1], sw: [-1,1], w: [-1,0], nw: [-1,-1], n: [0,-1], ne: [1,-1],
}))
const step = octants.get(heading)
assert.ok(step && (!isolated || heading === 's'), 'Select an authored ordinary idle heading')
const [faceX, faceY] = step
const profileOnly = process.env.ES4_CANVAS_IDLE_PROFILE
const expedition = process.env.ES4_CANVAS_IDLE_EXPEDITION
const widePortrait = process.env.ES4_CANVAS_IDLE_WIDE_PORTRAIT === '1'
assert.ok(!expedition || (!isolated && ['quick', 'standard'].includes(expedition)))
assert.ok(profileOnly === undefined || ['desktop','portrait'].includes(profileOnly))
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
  (heroes.length < roster.length ? '-' + heroes.join('-') : '') + (heading === 's' ? '' : '-' + heading) + (profileOnly ? '-' + profileOnly : '')
await mkdir(out,{recursive:true})
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  headless: true,
})
const outcomes=[], expeditions=[]
try{
 for(const device of [{name:'desktop',viewport:{width:1200,height:800},deviceScaleFactor:1},{name:'portrait',viewport:widePortrait ? {width:430,height:932} : {width:402,height:874},deviceScaleFactor:3,hasTouch:true,isMobile:true}]){
  if(profileOnly && device.name !== profileOnly) continue
  for(const hero of heroes){
   const {name,...options}=device
   const measuredSpacing = useMeasuredIdleSpacing({ hero, spacing, isolated, paladin: paladinSpacing,
     knight: knightSpacing, shadowblade: shadowbladeSpacing })
   const maxExpeditions = measuredSpacing && requireOrdinaryCycle && options.hasTouch ? 2 : 1
   for (let expeditionAttempt = 1; expeditionAttempt <= maxExpeditions; expeditionAttempt++) {
   let outcome, retryable = false
   const ctx=await browser.newContext(options)
   const label=hero+'-'+name
   const errors=[]
   let releaseManifest, page
   try{
    page=await ctx.newPage()
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    const clipPath = '/docs/art-review/es4-hero-canvas/' + hero + '/idle-' + heading + '/'
    const manifestPath = clipPath + 'manifest.json'
    const proof = await proveCanvasSource(origin, manifestPath, checkout)
    const isManifest = url => url.origin === origin && url.pathname === manifestPath
    // The input will exercise the ordinary render path while the first
    // exact-facing request is held. Release it after the paired baseline image.
    const baselineGate = new Promise(resolve => { releaseManifest = resolve })
    const baselineRequested = observeCanvasRequest(page, isManifest)
    if (isolated) await page.route(isManifest, async route => {
      await baselineGate
      await route.continue()
    })
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(clip => {
     window.intact=[]
     window.idleCosmetics=[]
     window.idleDecoded=[]
     const decode=HTMLImageElement.prototype.decode
     HTMLImageElement.prototype.decode=async function(){
      const value=await decode.call(this)
      if(this.src?.includes(clip))
       window.idleDecoded.push(new URL(this.src).pathname.split('/').at(-1))
      return value
     }
     const draw=CanvasRenderingContext2D.prototype.drawImage
     CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      const src=image?.src
      if(this.canvas.id==='game' && window.__test?.mode==='play' && src?.includes(clip)){
       if(args.length===8 && window.intact.length<800) window.intact.push({src,args,tick:window.__test.frames})
       if(args.length===4 && /\/idle-(fox|staff-glint|hand-fringe)\.webp$/.test(src) &&
          window.idleCosmetics.length<1600)
         window.idleCosmetics.push({tick:window.__test.frames, file:src.split('/').at(-1), args})
      }
      return draw.call(this,image,...args)
     }
    }, clipPath)
    await page.goto(target.href, { waitUntil: 'domcontentloaded' })
    const card=page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
    const start=page.locator('.es2-start')
    await start.waitFor()
    const use=node=>options.hasTouch?node.tap():node.click()
    if(expedition){
      const summary=page.locator('[data-es2-expedition-summary]')
      if(await summary.getAttribute('data-run-mode')!==expedition){
        const mode=page.locator(`button[data-es2-mode-id="${expedition}"]`)
        if(!await mode.isVisible()) await use(summary)
        await use(mode)
        assert.equal(await summary.getAttribute('data-run-mode'),expedition)
      }
    }
    if(!await card.isVisible())await use(page.locator('[data-es2-expedition-navigation]'))
    await use(card)
    assert.equal(await card.getAttribute('aria-pressed'),'true')
    await use(start)
    await page.waitForFunction(()=>window.__test?.mode==='play')
    if (isolated) assert.equal(await page.evaluate(() => window.__test.prepareHeroActiveVideo('movement')), true)
    const steer = async (x, y, distance, dash = false) => {
     const length = Math.hypot(x, y)
     assert.ok(length > 0)
     const dx = x / length, dy = y / length
     const start = await page.evaluate(() => window.__test.position)
     assert.ok(start && Number.isFinite(start.x) && Number.isFinite(start.y), 'Hero remains in Battle')
     const walk = () => isolated ? page.waitForTimeout(280) : page.waitForFunction(
       ({ start, dx, dy, distance }) => {
         const state = window.__test
         const p = state.position
         return state.mode !== 'play' || !!document.querySelector('.world-event-panel') ||
           (p.x - start.x) * dx + (p.y - start.y) * dy >= distance
       }, { start, dx, dy, distance }, { timeout: 10000 })
       .catch(error => { if (error.name !== 'TimeoutError') throw error })
     if (options.hasTouch) {
      const stick = page.getByTestId('es2-stick')
      const b = await stick.boundingBox()
      if (!b) return
      const client = await ctx.newCDPSession(page)
      const thumb = { id: 0, x: b.x + b.width*(.5+.38*dx), y: b.y + b.height*(.5+.38*dy) }
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] })
      try {
        if (dash) {
          const button = await page.getByTestId('es2-dash').boundingBox()
          if (button) await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
            thumb, { id: 1, x: button.x + button.width/2, y: button.y + button.height/2 },
          ] })
        }
        await walk()
      }
      finally {
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await client.detach()
      }
     } else {
      const keys = [x < 0 ? 'ArrowLeft' : x > 0 ? 'ArrowRight' : null,
        y < 0 ? 'ArrowUp' : y > 0 ? 'ArrowDown' : null].filter(Boolean)
      for(const key of keys) await page.keyboard.down(key)
      try {
        if (dash) await page.keyboard.press('Space')
        await walk()
      } finally {
        for(const key of keys) await page.keyboard.up(key)
      }
     }
    }
    // Get clear of the opening pack, then use a real short turn to set the
    // desired facing. Paladin's early real swings interrupt the idle cycle if
    // the harness instead drives her into enemies south of the spawn.
    const ranged = !isolated && ['ranger', 'wizard', 'spirit-summoner'].includes(hero)
    const rewardArm = isolated ? 0 : await page.evaluate(async()=> (await import('/src/components/es2/menu/model.ts')).CHOICE_ARM_MS)
    const visibleOffer = () => page.evaluate(() => {
      const mode = window.__test?.mode
      const cards = [...document.querySelectorAll('button.es2-choice:not([disabled]),button[data-world-choice]:not([disabled])')]
        .filter(n=>n.getBoundingClientRect().width && n.getAttribute('aria-disabled')!=='true')
      return cards.length? JSON.stringify([mode,cards.map(n=>[n.dataset.choice ?? n.dataset.worldChoice,n.textContent])]) : null
    })
    const playVisibleRewards = async () => {
      if (isolated) return
      for (let i = 0; i < 5; i++) {
        const encounter = page.locator('button[data-world-choice]:visible:not(:disabled)').first()
        const { mode } = await page.evaluate(() => ({ mode: window.__test?.mode }))
        assert.notEqual(mode, 'result', 'Battle ended before an ordinary idle cycle was observed')
        if (await encounter.isVisible()) await awaitArmedChoice(visibleOffer, ms=>page.waitForTimeout(ms), ()=>use(encounter), rewardArm)
        else if (mode === 'level') {
          const reward = page.locator('button[data-relic-claim]:visible:not(:disabled), button.es2-choice:visible:not(:disabled), ' +
            '.relic-rewards:has([data-relic-empty]) .relic-rewards__actions button:not([data-relic-reroll]):visible:not(:disabled)').first()
          if (await reward.isVisible() && await reward.evaluate(b=>b.classList.contains('es2-choice'))) {
            await awaitArmedChoice(visibleOffer, ms=>page.waitForTimeout(ms), ()=>use(reward), rewardArm)
          } else await use(reward)
        } else return
      }
    }
    let approaches = 0
    const faceRequestedHeading = async () => {
      await playVisibleRewards()
      const path = approaches++
      if (measuredSpacing) {
        await reachOrdinaryIdleSpacing(page, options.hasTouch, steer, playVisibleRewards, step, shortSpacing)
        return
      }
      if (ranged) {
        await steer(-faceX, -faceY, 250)
        await playVisibleRewards()
        await steer(faceX, faceY, 44)
        return
      }
      if (path === 0 && !isolated) {
        // The real short input picks South without prematurely closing the
        // distance to the opening ring. A paused decode below is only a wait,
        // not a manipulation of the simulation or a creditable idle frame.
        await steer(faceX, faceY, 22)
        return
      }
      if (hero === 'crimson-paladin' && !isolated) {
        // The short opening turn is enough before the first pursuit. If a
        // reward or hit interrupted it, lateral escape leaves pursuing enemies
        // away from the new settlement rather than leading them straight north.
        if (path > 0) {
          // A real Paladin shield use can clear a threatening opening pack.
          // Never wait on a modal or credit its Q sprites as idle evidence.
          const ready = page.locator('button[data-hero-special][data-ready="true"]')
          if ((path === 2 || path === 5) && await ready.isVisible()) {
            try {
              if (options.hasTouch) await ready.tap({ timeout: 850 })
              else if (await page.evaluate(() => window.__test?.mode === 'play')) await page.keyboard.press('q')
            } catch (error) {
              if (error.name !== 'TimeoutError') throw error
            }
            await playVisibleRewards()
          }
          await steer(path % 2 === 0 ? 1 : -1, 0, 300 + (path%3)*90)
          await playVisibleRewards()
          await steer(0, -1, 140)
          await playVisibleRewards()
        }
        await steer(faceX, faceY, path === 0 ? 22 : 36)
        return
      }
      await steer(faceX, faceY, 175)
    }
    try {
      let requested = false
      for (let attempt = 0; attempt < (isolated ? 2 : 4) && !requested; attempt++) {
        await faceRequestedHeading()
        requested = await Promise.race([baselineRequested, page.waitForTimeout(1600).then(() => false)])
      }
      assert.ok(requested, 'The ordinary idle turn must request its exact facing manifest')
      if (isolated) {
        assert.equal(await page.evaluate(() => window.intact.length), 0, 'No candidate body before decode')
        await page.screenshot({ path: out + '/' + label + '-original.png' })
      }
    } finally {
      releaseManifest()
    }
    const resetDraws = () => page.evaluate(() => {
      window.intact.length = 0
      window.idleCosmetics.length = 0
    })
    const waitForOrdinaryDecode = async () => {
      if (isolated) return
      const files = [...proof.manifest.pages, ...proof.manifest.cosmetics ?? []].map(entry => entry.file)
      const decoded = wanted => wanted.every(file => window.idleDecoded.includes(file))
      if (await page.evaluate(decoded, files) ||
          await page.evaluate(() => window.__test?.mode !== 'play')) return
      const pause = page.locator('[data-es2-pause]')
      if (options.hasTouch && !await pause.isVisible()) return
      if (options.hasTouch) await pause.tap()
      else await page.keyboard.press('p')
      try {
        await page.waitForFunction(() => window.__test?.mode === 'paused', null, { timeout: 780 })
      } catch (error) {
        if (error.name !== 'TimeoutError') throw error
        return
      }
      try {
        await page.waitForFunction(decoded, files, { timeout: 3200 })
      } catch (error) {
        if (error.name !== 'TimeoutError') throw error
      } finally {
        await resetDraws()
        if (options.hasTouch) await page.locator('#resume').tap()
        else await page.keyboard.press('p')
      }
    }
    await waitForOrdinaryDecode()
    const frameKeys = proof.manifest.frames.map(f => proof.manifest.pages[f.page].file + '#' + f.rect)
    const waited = async () => {
      const handle = await page.waitForFunction(({ count, cycle, frameKeys, isolated }) => {
        const mode = window.__test?.mode
        if (!isolated && (mode === 'level' || mode === 'result' ||
            document.querySelector('button[data-world-choice]:not(:disabled)'))) return 'interrupted'
        const unique = new Set()
        let prior = null, changes = 0
        for (const draw of window.intact) {
          const index = frameKeys.indexOf(draw.src.split('/').at(-1) + '#' + draw.args.slice(0,4))
          if (index < 0) continue
          unique.add(index)
          if (!cycle && unique.size >= count) return 'played'
          if (!prior || draw.tick !== prior.tick + 1) changes = 0
          else if (index !== prior.index) {
            if (index !== (prior.index + 1) % count) changes = 0
            else if (++changes === count) return 'played'
          }
          prior = { tick: draw.tick, index }
        }
        return false
      }, { count: requiredCels, cycle: requireOrdinaryCycle, frameKeys, isolated }, { timeout: 5400 })
      try { return await handle.jsonValue() }
      finally { await handle.dispose() }
    }
    let played = false
    for (let attempt = 0; attempt < (isolated || spacing ? 2 : hero === 'crimson-paladin' ? 9 : 6) && !played; attempt++) {
      if (attempt) {
        await resetDraws()
        await faceRequestedHeading()
        if (attempt <= 2) await waitForOrdinaryDecode()
      }
      try { played = await waited() === 'played' }
      catch (error) { if (error.name !== 'TimeoutError') throw error }
    }
    if (!played) throw new IdleGameplayInterruption('The ordinary game did not play a complete uninterrupted idle cycle')
    const { draws, cosmetics } = await page.evaluate(() => ({ draws: window.intact, cosmetics: window.idleCosmetics }))
    const { manifest, manifestSHA256 } = await proveCanvasSource(origin, manifestPath, checkout)
    assert.equal(manifestSHA256, proof.manifestSHA256, 'Battle capture source changed during play')
    const cropIds=new Map(manifest.frames.map((frame,i)=>[manifest.pages[frame.page].file+'#'+frame.rect,i]))
    const ordered=[], trace=[]
    const ticks=new Set()
    for(const {src,args,tick} of draws){
     assert.ok(src.includes(clipPath))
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
    outcome={label,hero,profile:name,pass:true,ordered,samples:draws.length, manifestSHA256, continuousLoop, sourceVerified:true}
   }catch(e){
    const observed = await page?.evaluate(() => {
      const state = window.__test
      const draws = window.intact ?? []
      return { mode: state?.mode, pose: state?.heroVisualPose, time: state?.time,
        health: state?.hp, position: state?.position, enemies: state?.enemies, draws: draws.length,
        distinct: new Set(draws.map(d => d.src + '#' + d.args.slice(0,4))).size }
    }).catch(() => undefined)
    retryable = shouldRetryIdleExpedition({ failure:e, pageErrorCount:errors.length,
      attempt:expeditionAttempt, limit:maxExpeditions })
    outcome={label,hero,profile:name,pass:false,reason:e.stack,errors,observed}
   } finally {
    releaseManifest?.()
    await ctx.close()
   }
   const detail = {...outcome, expeditionAttempt}
   expeditions.push(detail)
   console.log(JSON.stringify(detail))
   // Keep all genuine attempts in the report; never stitch frames across
   // two runs. Source errors and failed Canvas assertions are never retried.
   if (outcome.pass || !retryable) {
    outcomes.push(outcome)
    break
   }
   }
  }
 }
} finally {
  await browser.close()
  await writeFile(out + '/report.json', JSON.stringify({ provisional: true, profileEngine: 'Chromium',
    revision, clean, isolated, expedition, widePortrait, requireAllCels, requireOrdinaryCycle, cases: outcomes, expeditions }, null, 2) + '\n')
  const records = outcomes.map(result => ({
    revision, clean, scene: 'battle-canvas', route: isolated ? 'idle-isolation' : 'ordinary',
    hero: result.hero, profile: result.profile, action: 'idle', direction: heading, pass: result.pass,
    distinctFrames: new Set(result.ordered ?? []).size,
    wholeFrame: result.pass, controlsVerified: result.pass, sourceVerified: result.sourceVerified ?? false,
    manifestSHA256: result.manifestSHA256, continuousLoop: result.continuousLoop ?? false,
  }))
  await writeFile(out + '/progress-evidence.json', JSON.stringify(records, null, 2) + '\n')
}
process.exitCode=outcomes.every(r=>r.pass)?0:1

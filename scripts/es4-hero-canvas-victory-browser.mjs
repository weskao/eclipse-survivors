/** Approach a real win through ordinary Battle; prove a visible exact victory or the stock fallback. */
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasVisibleTerminalAction, proveCanvasCheckout, proveCanvasSource, terminalControlBox } from './es4-hero-canvas-evidence.mjs'
import { awaitArmedChoice } from './es4-hero-canvas-basic-reward.mjs'
import { pressExactOfferedChoice } from './es4-hero-canvas-victory-choice.mjs'
import { openVictoryReceipts } from './es4-hero-canvas-victory-receipts.mjs'
import { chooseTelegraphDodge } from './es4-hero-canvas-victory-dodge.mjs'
import { paladinBossOpening } from './es4-hero-canvas-victory-boss-window.mjs'
import { observedTerminalLane } from './es4-hero-canvas-terminal-lane.mjs'
import { boundedBrowserOperation, browserDeadlineReceipt } from './es4-hero-canvas-browser-deadline.mjs'
import { plainBattleUrl } from './es4-hero-canvas-ordinary-regress.mjs'

import { chooseClearSteering, mayRetryVictory, octants, rankVictoryUpgrade, traceEncounterStep, shouldUseKnightDefensiveQ, shouldUsePaladinDefensiveQ, rankPaladinBattleUpgrade, sampleFinishTargets } from './es4-hero-canvas-victory-approach.mjs'

const target = plainBattleUrl(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
const hero = process.env.ES4_CANVAS_VICTORY_HERO ?? 'knight'
const direction = process.env.ES4_CANVAS_VICTORY_DIRECTION ?? 's'
const baseline = process.env.ES4_CANVAS_VICTORY_STOCK === '1'
const observeActual=!baseline&&process.env.ES4_CANVAS_VICTORY_RECORD_ACTUAL==='1'
const requestedProfile = process.env.ES4_CANVAS_VICTORY_PROFILE
assert.ok(requestedProfile===undefined||(!baseline&&['desktop','portrait'].includes(requestedProfile)),
  'Choose a genuine authored Battle replay profile')
const stockProfile = process.env.ES4_CANVAS_VICTORY_STOCK_PROFILE
assert.ok(!stockProfile || (baseline && ['desktop', 'portrait'].includes(stockProfile)),
  'A single browser profile is allowed only for stock diagnostics')
const knightDefensivePilot = process.env.ES4_CANVAS_VICTORY_KNIGHT_DEFENSIVE_Q === '1'
const paladinGuardPilot=hero==='crimson-paladin'&&process.env.ES4_CANVAS_VICTORY_PALADIN_DEFENSIVE_Q==='1'
const paladinSustain=hero==='crimson-paladin'&&process.env.ES4_CANVAS_VICTORY_PALADIN_SUSTAIN==='1'
const paladinDodgePilot=hero==='crimson-paladin'&&process.env.ES4_CANVAS_VICTORY_PALADIN_DODGE==='1'
const paladinWindowPilot=hero==='crimson-paladin'&&process.env.ES4_CANVAS_VICTORY_OPENING==='1'
const preBossRefugePilot = process.env.ES4_CANVAS_VICTORY_PREBOSS_REFUGE === '1'
const finishBearingPilot = process.env.ES4_CANVAS_VICTORY_HOLD_BEARING === '1'
const onlyProfile=requestedProfile??stockProfile
const profiles = onlyProfile ? [onlyProfile === 'portrait'] : [false, true]
const compass = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
const vectors = [[1,0], [1,1], [0,1], [-1,1], [-1,0], [-1,-1], [0,-1], [1,-1]]
const facing = compass.indexOf(direction)
const vector = vectors[facing]
assert.ok(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'].includes(hero))
assert.ok(vector, 'Choose a screen-space direction')
const checkout = checkoutStamp()
const clip = '/docs/art-review/es4-hero-canvas/' + hero + '/victory-' + direction + '/'
const victoryRoot = '/docs/art-review/es4-hero-canvas/' + hero + '/victory-'
const outputRoot = 'artifacts/es4-hero-canvas-victory-' + hero + '-' + (baseline ? 'stock-' + direction : direction) + (requestedProfile ? '-' + requestedProfile : '')
let source
if (baseline) await proveCanvasCheckout(target.origin, checkout)
else {
  source = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
  assert.equal(source.manifest.frames.length, 8)
  assert.equal(source.manifest.direction, facing)
}
const receipts = await openVictoryReceipts(outputRoot, { ...checkout, hero, direction, baseline, knightDefensivePilot, preBossRefugePilot, finishBearingPilot, paladinGuardPilot,paladinSustain,
  manifestSHA256: source?.manifestSHA256 ?? null })
const output = receipts.dir
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  headless: true,
})
const results = []
const attempts = []
const browserCall = (phase, call, timeoutMs = 15_000) => boundedBrowserOperation(phase, call, timeoutMs)
let browserCleanupError
try {
  for (const touch of profiles) {
    const profile = touch ? 'portrait' : 'desktop'
    for (let attempt = 1; attempt <= 2; attempt++) {
      let result, ctx, page
      const errors = []
      try {
        ctx = await browserCall('open browser context', () => browser.newContext({
          viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
          isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 3 : 1,
        }))
        page = await browserCall('open browser page', () => ctx.newPage())
        page.setDefaultTimeout(30_000)
        page.on('pageerror', e => errors.push(e.message))
        await page.route('**/*', route => new URL(route.request().url()).origin === target.origin
          ? route.continue() : route.abort())
        await page.addInitScript(({ clip, victoryRoot, observeActual }) => {
          const evidence = window.__terminalCanvasEvidence = {
            outcomeTick: null, revealTick: null, settledHp: null, pose: null,
            trustedInput: false, paints: [], wrongFacing: [], living: [], settledFacing: null, decodes: [],
          }
          const battle = () => window.__test?.mode === 'play'
          addEventListener('keydown', e => {
            if (e.isTrusted && e.code.startsWith('Arrow') && battle()) evidence.trustedInput = true
          }, true)
          addEventListener('pointerdown', e => {
            if (e.isTrusted && e.pointerType === 'touch' && battle() &&
                e.target?.closest?.('[data-testid="es2-stick"]')) evidence.trustedInput = true
          }, true)
          // A reported decode is a diagnosis, never a substitute for visibly
          // painted cels. Record it separately from native draw evidence.
          const nativeDecode = HTMLImageElement.prototype.decode
          HTMLImageElement.prototype.decode = async function (...args) {
            const source = this.src && new URL(this.src)
            const eligible = source && source.origin === location.origin && source.pathname.startsWith(clip)
            try {
              const result = await nativeDecode.apply(this, args)
              if (eligible && evidence.decodes.length < 32) evidence.decodes.push({
                page: source.pathname.slice(clip.length), tick: window.__test?.frames ?? null,
                mode: window.__test?.mode ?? null, decoded: true,
              })
              return result
            } catch (error) {
              if (eligible && evidence.decodes.length < 32) evidence.decodes.push({
                page: source.pathname.slice(clip.length), tick: window.__test?.frames ?? null,
                mode: window.__test?.mode ?? null, decoded: false,
              })
              throw error
            }
          }
          // Observe the actual nearby boss marker the ordinary minimap paints.
          // Its current center is the player marker (76,55), 0.078 pixels per world unit.
          window.__ordinaryMapBoss = null
          const nativeArc = CanvasRenderingContext2D.prototype.arc
          CanvasRenderingContext2D.prototype.arc = function (x, y, radius, ...args) {
            if (this.canvas.isConnected && this.canvas.width === 152 && this.canvas.height === 110 &&
                radius === 4 && this.fillStyle === '#f1b47e' && window.__test?.mode === 'play') {
              window.__ordinaryMapBoss = { x: (x-76)/.078, y: (y-55)/.078, tick: window.__test.frames }
            }
            return nativeArc.call(this, x, y, radius, ...args)
          }
          const nativeDraw = CanvasRenderingContext2D.prototype.drawImage
          CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
            const state = window.__test
            if (state?.mode === 'result' && this.canvas.id === 'game' && args.length === 8 &&
                typeof image?.src === 'string') {
              const path = new URL(image.src).pathname
              if (path.startsWith(victoryRoot)) {
                if (!observeActual && !path.startsWith(clip)) evidence.wrongFacing.push(path)
                else if (evidence.paints.length < 256) {
                  const canvas = this.canvas
                  const box = canvas.getBoundingClientRect()
                  const matrix = this.getTransform()
                  const [, , , , left, top, width, height] = args
                  const position = (u, v) => {
                    const p = matrix.transformPoint({ x: left + width * u, y: top + height * v })
                    return { x: box.left + p.x * box.width / canvas.width,
                      y: box.top + p.y * box.height / canvas.height }
                  }
                  const inViewport = [[0,0], [0,1], [1,0], [1,1]].every(([u, v]) => {
                    const { x, y } = position(u, v)
                    return x >= Math.max(0, box.left) && x <= Math.min(innerWidth, box.right) &&
                      y >= Math.max(0, box.top) && y <= Math.min(innerHeight, box.bottom)
                  })
                  const unobstructed = inViewport && [.35,.5,.65].every(v => {
                    const { x, y } = position(.5, v)
                    return document.elementFromPoint(x, y) === canvas
                  })
                  evidence.paints.push({
                    tick: state.frames, path, args, alpha: this.globalAlpha,
                    inBattleScene: canvas.hasAttribute('data-es2-combat-scene'),
                    inViewport, unoccluded: unobstructed,
                  })
                }
              }
            }
            return nativeDraw.call(this, image, ...args)
          }
          function inspect() {
            const state = window.__test
            if (state?.mode === 'play' && state.hp > 0 && evidence.living.at(-1)?.tick !== state.frames) {
              evidence.living.push({ tick: state.frames, hp: state.hp, facing: state.heroCanvasTerminalFacing })
              if (evidence.living.length > 12) evidence.living.shift()
            }
            if (state?.mode === 'result') {
              evidence.settledFacing ??= state.heroCanvasTerminalFacing
              evidence.outcomeTick ??= state.frames
              evidence.settledHp ??= state.hp
              evidence.pose ??= state.heroVisualPose
              const dialog = document.querySelector('.es2-dialog-result')
              if (dialog?.getBoundingClientRect().height) evidence.revealTick ??= state.frames
            }
            if (evidence.revealTick === null) requestAnimationFrame(inspect)
          }
          requestAnimationFrame(inspect)
        }, { clip, victoryRoot, observeActual })
        const press = locator => touch ? locator.tap() : locator.click()
        await page.goto(target.href, { waitUntil: 'domcontentloaded' })
        const start = page.locator('.es2-start')
        await start.waitFor()
        const summary = page.locator('[data-es2-expedition-summary]')
        if (await summary.getAttribute('data-run-mode') !== 'quick') {
          const quick = page.locator('button[data-es2-mode-id="quick"]')
          if (!await quick.isVisible()) await press(summary)
          await press(quick)
        }
        assert.equal(await summary.getAttribute('data-run-mode'), 'quick')
        const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
        if (!await card.isVisible()) await press(page.locator('[data-es2-expedition-navigation]'))
        await press(card)
        assert.equal(await card.getAttribute('aria-pressed'), 'true')
        await press(start)
        await browserCall('wait for ordinary Battle entry', () =>
          page.waitForFunction(() => window.__test?.mode === 'play', null, { timeout: 14_000 }))
        await playForActualWin(page, ctx, touch, press, vector)
        await browserCall('wait for the visible Results transition', () =>
          page.waitForFunction(() => window.__terminalCanvasEvidence.revealTick !== null, null, { timeout: 18_000 }), 20_000)
        const proof = await browserCall('read terminal Canvas evidence', () =>
          page.evaluate(() => window.__terminalCanvasEvidence))
        assert.ok(proof.settledHp > 0, 'A real clear leaves the ordinary hero alive')
        await page.locator('[data-es2-victory-celebration]').waitFor({ state: 'attached', timeout: 4000 })
        assert.equal(proof.pose, 'victory')
        if(!observeActual) assert.equal(proof.settledFacing?.direction, facing, 'Real settlement must use the requested facing')
        const lastLiving = proof.living.at(-1)
        assert.ok(lastLiving?.hp > 0 && proof.outcomeTick - lastLiving.tick <= 3,
          'Observe a living body immediately before actual clear')
        assert.deepEqual(lastLiving.facing, proof.settledFacing, 'Settlement must follow the last living body')
        assert.ok(proof.trustedInput, 'Battle movement must be from genuine controller input')
        assert.deepEqual(proof.wrongFacing, [], 'Different authored facings cannot fill the requested slot')
        const pixels = []
        let resultSource=source, actualDirection=direction
        if (baseline) {
          assert.equal(proof.paints.length, 0, 'There is no authored art to credit in this run')
          assert.ok(proof.revealTick - proof.outcomeTick <= 1, 'Unregistered art must not delay the actual result')
        } else {
          const observed=observedTerminalLane({hero,pose:'victory',settledFacing:proof.settledFacing?.direction,
            requestedDirection:direction,observeActual,paints:proof.paints})
          assert.ok(observed,'Observed victory must use one settled facing and its exact source')
          const exact = await proveCanvasSource(target.origin, observed.root + 'manifest.json', checkout)
          assert.equal(exact.manifest.direction, compass.indexOf(observed.direction))
          if(observed.direction===direction) assert.equal(exact.manifestSHA256, source.manifestSHA256)
          resultSource=exact
          actualDirection=observed.direction
          const { manifest } = exact
          for (const sample of proof.paints) {
            const { tick, args } = sample
            const index = manifest.frames.findIndex(f => observed.root + manifest.pages[f.page].file === sample.path &&
              f.rect.every((v, i) => args[i] === v))
            assert.ok(index >= 0, 'Each Canvas draw must use the exact authored crop')
            const { anchor, rect } = manifest.frames[index], scale = manifest.scale
            const dest = [-anchor[0] * scale, 4 - anchor[1] * scale, rect[2] * scale, rect[3] * scale]
            assert.ok(dest.every((v, i) => Math.abs(args[i+4] - v) < 1e-5), 'Actual Battle body size and ground anchor')
            pixels.push({
              tick, index, inBattleScene: sample.inBattleScene,
              inViewport: sample.inViewport, unoccluded: sample.unoccluded && sample.alpha >= .8,
            })
          }
          assert.ok(hasVisibleTerminalAction(pixels, 8, proof.revealTick), 'All eight visible victory cels must precede results')
        }
        assert.deepEqual(errors, [])
        await browserCall('save terminal screenshot', () =>
          page.screenshot({ path: `${output}/${profile}-${attempt}-result.png`, timeout: 10_000 }))
        result = { profile, attempt, pass: true, baseline, outcomeTick: proof.outcomeTick, dialogTick: proof.revealTick,
          lastLiving, settledFacing: proof.settledFacing, direction: actualDirection,
          manifestSHA256: resultSource?.manifestSHA256, drawCount: proof.paints.length, decodes: proof.decodes, pixels }
      } catch (e) {
        let diagnosticError
        const observed = page && await browserCall('read failure snapshot', () => page.evaluate(() => ({
          mode: window.__test?.mode, hp: window.__test?.hp, time: window.__test?.time, evidence: window.__terminalCanvasEvidence,
          dialogs:[...document.querySelectorAll('[role="dialog"], .relic-rewards, .world-event-panel, [data-testid="es2-stick"]')]
            .filter(n=>n.getBoundingClientRect().width).map(n=>({className:String(n.className),text:n.textContent?.trim().slice(0,170)})),
          buttons:[...document.querySelectorAll('button')].filter(n=>n.getBoundingClientRect().width&&!n.disabled)
            .slice(-24).map(n=>({title:n.getAttribute('aria-label')??n.title??'',text:n.textContent?.trim().slice(0,85),role:n.dataset.testid})),
          visibility:document.visibilityState,
        })), 3_000).catch(snapshotError => { diagnosticError = String(snapshotError) })
        result = { profile, attempt, pass: false, baseline, error: String(e),
          stall: browserDeadlineReceipt(e), diagnosticError, observed, errors }
      } finally {
        if (ctx) {
          await browserCall('close failed or finished browser context', () => ctx.close(), 8_000)
            .catch(error => {
              result = { ...result, pass: false, error: result?.error ?? String(error),
                cleanupError: String(error), stall: result?.stall ?? browserDeadlineReceipt(error) }
            })
        }
        if (result) await receipts.save(result)
      }
      attempts.push(result)
      console.log(JSON.stringify(result))
      if (!result.pass && !result.stall && !result.diagnosticError && !result.cleanupError &&
          mayRetryVictory(result.observed, facing, errors, attempt, baseline)) continue
      results.push(result)
      break
    }
  }
} finally {
  await browserCall('close browser after victory suite', () => browser.close(), 8_000)
    .catch(error => { browserCleanupError = String(error) })
  await writeFile(`${output}/report.json`, JSON.stringify({ ...checkout, hero, direction, baseline,
    suiteComplete: !browserCleanupError && results.length === profiles.length, browserCleanupError, results, attempts }, null, 2) + '\n')
  // The stock fallback sanity check is expressly ineligible for coverage.
  if (!baseline && !browserCleanupError && results.length === profiles.length && results.every(r => r.pass)) {
    const records = results.map(r => ({
      ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, direction: r.direction??direction, action: 'victory', profile: r.profile,
      pass: r.pass, wholeFrame: r.pass, controlsVerified: r.pass, sourceVerified: r.pass,
      continuousAction: r.pass, distinctFrames: new Set(r.pixels?.map(p => p.index)).size,
      manifestSHA256: r.manifestSHA256,
    }))
    await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
  }
}
// Write the receipt before exiting: a stalled connection can otherwise keep
// Node's handles open even after a failed browser.close().
if (browserCleanupError) process.exit(1)
process.exitCode = results.length === profiles.length && results.every(x => x.pass) ? 0 : 1

async function playForActualWin(page, ctx, touch, press, desired) {
  // Live DOM read and normal Playwright keyboard/native CDP touch only.
  // The environment, cooldown, real rewards, HP and outcome are not modified.
  const channel = touch ? await browserCall('open touch input channel', () => ctx.newCDPSession(page)) : null
  const dashButton = page.getByTestId('es2-dash')
  const keys = new Set()
  let engaged = false, lastDash = -5, lastQ = -3, lastLog = -10, previous
  let lastBossSeen, lastMeasuredBossHP, lastFinishLog = -10, lastRefugeLog = -10
  let warningSince = null, visibleCue = null
  let lastEncounterFrame, lastEncounterInput, inputError
  const blocked = () => browserCall('read interrupted controls', () =>
    page.evaluate(() => window.__test?.mode !== 'play' ||
      !!document.querySelector('.world-event-panel,.relic-rewards') || !document.querySelector('[data-testid="es2-stick"]')))
  async function release() {
    if (engaged && channel) {
      engaged = false
      try { await browserCall('release touch input', () => channel.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})) }
      catch (e) { if (!/Must send a TouchStart first/.test(String(e)) || !await blocked()) throw e }
    }
    for (const key of keys) await browserCall('release keyboard input', () => page.keyboard.up(key), 5_000)
    keys.clear()
  }
  async function drive(vector, duration, dash=false) {
    const [dx,dy] = vector
    const desiredKeys=[dx>0?'ArrowRight':dx<0?'ArrowLeft':'',dy>0?'ArrowDown':dy<0?'ArrowUp':''].filter(Boolean)
    const prior=await page.evaluate(()=>window.__test.time)
    let dashed=false
    try {
      if (channel && desiredKeys.length) {
        const stick = await terminalControlBox(
          () => page.getByTestId('es2-stick').boundingBox(),
          () => page.evaluate(() => ({mode:window.__test?.mode,worldChoice:!!document.querySelector('.world-event-panel,.relic-rewards')})),
        )
        if (!stick) return false
        const x=stick.x+stick.width*.5, y=stick.y+stick.height*.5, n=Math.hypot(dx,dy)
        const thumb={id:0,x:x+stick.width*.39*dx/n,y:y+stick.height*.39*dy/n}
        if (!engaged) {
          await channel.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:0,x,y}]})
          engaged=true
        }
        await channel.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[thumb]})
        if (dash && await dashButton.isVisible() && await dashButton.isEnabled()) {
          const box=await dashButton.boundingBox()
          if (box) {
            await channel.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
              thumb,{id:1,x:box.x+box.width*.5,y:box.y+box.height*.5}
            ]})
            dashed=true
          }
        }
      } else if (channel) {
        await release()
      } else {
        for (const key of keys) if (!desiredKeys.includes(key)) {
          await page.keyboard.up(key)
          keys.delete(key)
        }
        for (const key of desiredKeys) if (!keys.has(key)) {
          await page.keyboard.down(key)
          keys.add(key)
        }
        if (dash && desiredKeys.length) {
          await page.keyboard.press('Space')
          dashed=true
        }
      }
      // The boss can cause a long first-draw decode on the shared renderer.
      // Keep the true movement and wait on genuine game time, never advance it.
      const completedDrive=({prior,duration})=>window.__test?.mode!=='play' ||
        !!document.querySelector('.world-event-panel,.relic-rewards') || window.__test.time>=prior+duration
      try { await page.waitForFunction(completedDrive,{prior,duration},{timeout:42000}) }
      catch(error){
        if(error?.name!=='TimeoutError'||!await browserCall('check timed-out movement',
          () => page.evaluate(completedDrive,{prior,duration}), 3_000)) throw error
      }
      return dashed
    } catch(error) {
      if (error.name === 'TimeoutError' && await blocked()) return false
      if (!channel || !/Must send a TouchStart first/.test(String(error)) || !await blocked()) throw error
      return false
    } finally {
      if (dashed && channel) await release()
    }
  }
  const rewardArm = await browserCall('read reward arming delay', () =>
    page.evaluate(async()=> (await import('/src/components/es2/menu/model.ts')).CHOICE_ARM_MS))
  async function pick(list, attribute, score) {
    const read=()=>browserCall(`read reward offers (${attribute})`,
      () => list.evaluateAll((nodes,attr)=>nodes.map(n=>n.getAttribute(attr) ?? ''),attribute))
    const observed=await read()
    if(!observed.length) return false
    const best=observed.map((id,index)=>({id,index,score:score(id)})).sort((a,b)=>b.score-a.score)[0]
    const key=JSON.stringify(observed)
    if(paladinSustain){
      const when=await browserCall('read reward-time health', () =>
        page.evaluate(()=>({time:window.__test?.time,hp:window.__test?.hp})))
      console.log(JSON.stringify({sample:'ordinary-offer',...when,attribute,offered:observed,chosen:best.id}))
    }
    await release()
    let dispatched=false
    await awaitArmedChoice(async()=> JSON.stringify(await read())===key ? key : null,
      ms=>page.waitForTimeout(ms), async()=>{
        dispatched=await pressExactOfferedChoice({page,list,attribute,id:best.id,
          press:(exact,options)=>touch?exact.tap(options):exact.click(options)})
      },rewardArm)
    return dispatched
  }
  try {
    for (let step=0;step<(paladinDodgePilot?1000:650);step++) {
      const frame=await browserCall('read live frame and hazards', () => page.evaluate(async()=>{
        const t=window.__test, p=t.position
        const combat=t.heroCanvasSpacing
        const attack=t.bossAttackPreview
        let hazards=[]
        if (t.mode==='play' && p) {
          const world=await import('/src/game/world.ts')
          const scenes=await import('/src/game/scene.ts')
          const scene=scenes.sceneIndexAt(t.time)
          const imminent=world.nearbyHazards(scene,p.x,p.y,260).filter(h=>
            world.hazardPhase(scene,h,t.time)!=='idle' || world.hazardPhase(scene,h,t.time+.36)!=='idle')
          hazards=[
            ...imminent.map(h=>({x:h.x-p.x,y:h.y-p.y,radius:h.r,weight:1.1})),
            ...world.nearbyObstacles(scene,p.x,p.y,190).map(o=>({x:o.x-p.x,y:o.y-p.y,radius:o.r,weight:.65})),
          ]
        }
        const bossHud=document.querySelector('[data-es2-boss] [aria-valuenow]')
        const healthHud=document.querySelector('.es2-hud__track--health[aria-valuenow]')
        const arrow=document.querySelector('[data-es2-boss-pointer]')
        const marker=window.__ordinaryMapBoss
        const radar=bossHud && marker && t.frames-marker.tick<=12 ? marker : null
        return {
          mode:t.mode,time:t.time,p,hp:t.hp,hpPercent:healthHud?Number(healthHud.getAttribute('aria-valuenow')):null,
          range:combat?.range??195,
          warning:attack?.id??null,impacts:attack?.activeImpacts??0,
          facing:t.heroCanvasTerminalFacing?.direction, pose:t.heroVisualPose, specialAim:t.heroSpecialAimDirection,
          radar, hazards, bossHP:bossHud?Number(bossHud.getAttribute('aria-valuenow')):null,
          bulletTargets:p?(combat?.targets??[]).map(a=>({x:a.x-p.x,y:a.y-p.y,radius:a.radius})):[],
          bearing:arrow?parseFloat(arrow.style.getPropertyValue('--es2-bearing')):null,
          distance:arrow?Number(arrow.querySelector('.es2-hud__boss-pointer-distance')?.textContent.match(/\d+/)?.[0]):null,
        }
      }))
      const newWarning=frame.warning && frame.warning!==lastEncounterFrame?.warning
      if (frame.warning !== lastEncounterFrame?.warning) warningSince = frame.warning ? frame.time : null
      const trace=traceEncounterStep(lastEncounterFrame,frame,lastEncounterInput)
      if (trace) console.log(JSON.stringify({sample:'ordinary-encounter',...trace}))
      lastEncounterFrame=frame
      lastEncounterInput=null
      if(frame.mode==='result') return
      const rankRelic=paladinSustain ? id=>rankPaladinBattleUpgrade(id,frame) : id=>({
        'dawn-feather':30,'tempered-plate':26,'merciful-seed':24,'phantom-boots':20,
        'bulwark-ring':20,'blood-coin':-20,'ashen-heart':-30,'fragile-crown':-25
      })[id]??7
      if(await pick(page.locator('button[data-relic-claim]:visible:not(:disabled):not([aria-disabled=true])'), 'data-relic-claim', rankRelic)) continue
      const empty=page.locator('.relic-rewards:has([data-relic-empty]) .relic-rewards__actions button:not([data-relic-reroll]):visible:not(:disabled)').first()
      if(await empty.isVisible()) { await release();await press(empty);continue }
      if(await pick(page.locator('button[data-world-choice]:visible:not(:disabled):not([aria-disabled=true])'),'data-world-choice',id=>({
        heal:35,drink:30,retreat:26,decline:21,ward:18,protection:18,leave:12,fight:-9,overheat:-20
      })[id]??7)) continue
      const worldDismiss=page.locator('.es2-dialog:has(.world-event-panel) button.es2-close:visible:not(:disabled)').first()
      if(await worldDismiss.isVisible()) { await release(); await press(worldDismiss); continue }
      if(frame.mode==='level') {
        if(!await pick(page.locator('button.es2-choice:not([disabled]):not([aria-disabled=true]):visible'),
          'data-choice',id=>paladinSustain?rankPaladinBattleUpgrade(id,frame):rankVictoryUpgrade(id,frame))) await page.waitForTimeout(90)
        continue
      }
      assert.equal(frame.mode,'play')
      const local=frame.bulletTargets
      const bearing=frame.bearing===null?undefined:frame.bearing*Math.PI/180
      const offscreen=Number.isFinite(bearing)?{x:Math.cos(bearing)*(frame.distance||470),
        y:Math.sin(bearing)*(frame.distance||470),radius:42,marker:true}:undefined
      const radar=frame.radar ? {...frame.radar,radius:48,marker:true} : undefined
      const visible=frame.bossHP===null||offscreen?undefined:local
        .filter(t=>t.radius>=36 && (!radar || Math.hypot(t.x-radar.x,t.y-radar.y)<50))
        .sort((a,b)=>b.radius-a.radius)[0]
      const boss=visible??offscreen??radar??null
      if(newWarning && frame.p) {
        const dist=boss ? Math.hypot(boss.x,boss.y) : 0
        visibleCue={kind:frame.warning,origin:frame.p,time:frame.time,
          axis:dist>0?[boss.x/dist,boss.y/dist]:null}
      }
      const dodge=paladinDodgePilot && visibleCue &&
        frame.time-visibleCue.time < (visibleCue.kind==='darkness-field'?3.9:1.42) ?
        chooseTelegraphDodge({cue:visibleCue,p:frame.p,targets:local,hazards:frame.hazards,boss,range:frame.range}) : null
      if (frame.bossHP !== null || boss) lastBossSeen = frame.time
      if(Number.isFinite(frame.bossHP)) lastMeasuredBossHP=frame.bossHP
      const confirmedWeakBossLeft=!boss&&frame.bossHP===null&&lastBossSeen!==undefined&&
        frame.time-lastBossSeen<=6&&lastMeasuredBossHP>0&&lastMeasuredBossHP<=3
      // A missing HUD at ordinary startup is not a defeated encounter. This
      // is only used for movement choices, never as proof of a victory.
      const bossGone = lastBossSeen !== undefined && frame.time-lastBossSeen > 1.2
      const close=local.filter(t=>Math.hypot(t.x,t.y)-t.radius<142)
      const q=page.locator('button[data-hero-special][data-ready="true"]')
      let qSent=false
      const defensiveQ = knightDefensivePilot && shouldUseKnightDefensiveQ({hero, frame, warningSince, lastQ,
        finishing: bossGone || (frame.time >= 142 && frame.time <= 155)}) ||
        paladinGuardPilot && shouldUsePaladinDefensiveQ({hero,frame,warningSince,lastQ,closeCount:close.length,bossKnown:!!boss})
      if ((defensiveQ || (!dodge && !paladinGuardPilot && frame.time-lastQ>1.8 && frame.time<147 && (hero!=='crimson-paladin'||frame.hp>=28) &&
          (close.length>=2 || boss && Math.hypot(boss.x,boss.y)<210))) && await q.isVisible()) {
        const usableDirection=boss && !boss.marker ? (Math.round(Math.atan2(boss.y,boss.x)/(Math.PI/4))+8)%8 : undefined
        if (!defensiveQ && usableDirection!==undefined && frame.specialAim!==usableDirection && close.length<=2)
          await browserCall('aim through trusted controls', () => drive(octants[usableDirection],.17), 52_000)
        if(await browserCall('check live skill controls', () =>
          page.evaluate(()=>window.__test?.mode==='play' && !document.querySelector('.world-event-panel,.relic-rewards')))) {
          try {
            if(channel) { await release(); await q.tap({timeout:1000}) }
            else await browserCall('press trusted Q', () => page.keyboard.press('q'))
            qSent=true
            lastQ=frame.time
            if (defensiveQ) console.log(JSON.stringify({sample:'ordinary-defensive-input',time:frame.time,hp:frame.hp,warning:frame.warning,warningSince}))
          } catch(error) { if(error.name!=='TimeoutError') throw error }
        }
      }
      if(frame.time-lastLog>=8) {
        lastLog=frame.time
        console.log(JSON.stringify({sample:'ordinary-win',time:frame.time,hp:frame.hp,bossHP:frame.bossHP,facing:frame.facing,near:close.length}))
      }
      const opening=paladinWindowPilot?paladinBossOpening({frame,boss,targets:local,hazards:frame.hazards}):null
      const decision=dodge??opening??chooseClearSteering({hp:frame.hp,time:frame.time,range:frame.range,targets:local,boss,
        bossHP:frame.bossHP,bossGone,confirmedWeakBossLeft,facing:frame.facing,previous,desired,hazards:frame.hazards,preBossRefugePilot,finishBearingPilot,melee:['knight','crimson-paladin','shadowblade'].includes(hero)})
      if (decision.reason.startsWith('find-') && decision.reason.endsWith('refuge') && frame.time-lastRefugeLog > 2) {
        lastRefugeLog=frame.time
        console.log(JSON.stringify({sample:'ordinary-refuge',reason:decision.reason,time:frame.time,hp:frame.hp,
          bossHP:frame.bossHP,move:decision.vector,dash:decision.dash}))
      }
      if ((frame.time >= 142 && frame.time <= 151 || frame.time > 151 && frame.bossHP > 0 && frame.bossHP <= 12) && frame.time-lastFinishLog > .5) {
        lastFinishLog=frame.time
        console.log(JSON.stringify({sample:'ordinary-finish',time:frame.time,hp:frame.hp,
          faced:frame.facing,pose:frame.pose,bossGone,bossHP:frame.bossHP,boss,
          inRange:sampleFinishTargets(local,frame.range),move:decision.vector,reason:decision.reason}))
      }
      const dashSent=await browserCall(`drive trusted controls (${decision.reason})`, () =>
        drive(decision.vector,decision.duration,decision.dash&&frame.time-lastDash>3.7), 52_000)
      if(dashSent) lastDash=frame.time
      lastEncounterInput={moveRequested:decision.vector,qSent,dashSent}
      if(decision.vector.some(Boolean)) previous=decision.vector
    }
    const end=await browserCall('read live run ending', () =>
      page.evaluate(()=>({mode:window.__test.mode,time:window.__test.time,hp:window.__test.hp})))
    assert.equal(end.mode,'result',`Genuine quick run did not settle (${end.time}s, HP ${end.hp})`)
  } catch (error) {
    inputError=error
    throw error
  } finally {
    // Preserve the named stall rather than hanging again on the same renderer.
    // Context teardown also drops any pending input operation.
    if (!browserDeadlineReceipt(inputError)) {
      try {
        await browserCall('release expedition inputs', release, 6_000)
        if (channel) await browserCall('detach touch input channel', () => channel.detach(), 5_000)
      } catch (cleanupError) {
        if (!inputError) throw cleanupError
      }
    }
  }
}

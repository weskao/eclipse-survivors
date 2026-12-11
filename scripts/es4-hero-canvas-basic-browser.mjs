/** Observe an authored ordinary basic attack through a genuine target and release. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { basicApproach, ordinaryBasicRounds, ordinaryMeleeBasicPilot, ordinaryRangedGripJob, ordinaryBasicUsesVerifiedPad, ordinaryRangedClearancePilot, ordinaryPlantedRangedOpening } from './es4-hero-canvas-basic-approach.mjs'
import { awaitArmedChoice, preferredOrdinaryBasicOffer } from './es4-hero-canvas-basic-reward.mjs'
import { nativeBasicJoystickContact, sampleTerminalJoystick, terminalJoystickDeferred } from './es4-hero-canvas-joystick-diagnostic.mjs'
import { chromium } from 'playwright'
import { checkoutStamp, findContinuousAction, proveCanvasSource, requireLoopback } from './es4-hero-canvas-evidence.mjs'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
requireLoopback(target)
assert.ok(target.pathname === '/' && !target.search && !target.hash, 'Use the ordinary Battle URL with no query')
const checkout = checkoutStamp()
const hero = process.env.ES4_CANVAS_BASIC_HERO ?? 'knight'
const heading = process.env.ES4_CANVAS_BASIC_DIRECTION ?? 's'
const compass = new Map(Object.entries({
  e:[1,0], se:[1,1], s:[0,1], sw:[-1,1], w:[-1,0], nw:[-1,-1], n:[0,-1], ne:[1,-1],
}))
const step = compass.get(heading)
assert.ok(['knight','ranger','wizard','shadowblade','spirit-summoner','crimson-paladin'].includes(hero))
assert.ok(step, 'Select an authored ordinary basic facing')
const direction = [...compass.keys()].indexOf(heading)
const releasePose = hero === 'wizard' || hero === 'spirit-summoner' ? 'cast' : 'attack'
const projectileKind = hero === 'ranger' ? 'arrow' : releasePose === 'cast' ? 'magic' : undefined
const clip = '/docs/art-review/es4-hero-canvas/' + hero + '/basic-' + heading + '/'
const profileOnly = process.env.ES4_CANVAS_BASIC_PROFILE
assert.ok(profileOnly === undefined || ['desktop','portrait'].includes(profileOnly), 'Choose a supported profile')
const output = 'artifacts/es4-hero-canvas-' + hero + '-basic-' + heading + (profileOnly ? '-' + profileOnly : '')
const expedition = process.env.ES4_CANVAS_BASIC_EXPEDITION ?? 'quick'
assert.ok(['quick','standard','current'].includes(expedition))
// Ranger uses the same read-only target geometry when requested. Only trusted
// controller movement changes position; the game still selects aim and shoots.
const formationRequested=process.env.ES4_CANVAS_BASIC_FORMATION==='1'
const quietEarnedBuild=(hero==='wizard'||hero==='spirit-summoner'&&heading==='e') &&
  process.env.ES4_CANVAS_BASIC_QUIET_EARNED_BUILD==='1'
const useVerifiedPad=ordinaryBasicUsesVerifiedPad(process.env.ES4_CANVAS_BASIC_VERIFIED_PAD)
const meleePilot=ordinaryMeleeBasicPilot(hero,formationRequested)
const rangedClearance=ordinaryRangedClearancePilot(hero,heading,formationRequested && process.env.ES4_CANVAS_BASIC_SAFE_SPACING==='1')
const stopOnBearing=hero==='spirit-summoner' && heading==='e' && !!rangedClearance && process.env.ES4_CANVAS_BASIC_STOP_ON_BEARING==='1'
const rangedGripJob=ordinaryRangedGripJob(hero,formationRequested)
const adaptiveFormation=formationRequested&&(hero==='crimson-paladin'||!!rangedGripJob||!!meleePilot)
const maximumAttempts = Number(process.env.ES4_CANVAS_BASIC_ATTEMPTS ?? 10)
const observationRounds = ordinaryBasicRounds(process.env.ES4_CANVAS_BASIC_ROUNDS)
assert.ok(Number.isInteger(maximumAttempts) && maximumAttempts > 0 && maximumAttempts <= 16)
await mkdir(output, { recursive: true })
const { manifest, manifestSHA256 } = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
assert.ok(manifest.heroId === hero && manifest.pose === 'basic' && manifest.direction === direction && manifest.frames.length === 12)
const exactCels=manifest.frames.map(c=>manifest.pages[c.page].file+'#'+c.rect)
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true })
const results = []
try {
  for (const touch of [false, true]) {
    const profile = touch ? 'portrait' : 'desktop'
    if (profileOnly && profile !== profileOnly) continue
    const errors = [], attempts = []
    let passing
    for (let attempt = 0; attempt < maximumAttempts && !passing; attempt++) {
      const context = await browser.newContext({
        viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
        hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1,
      })
      let page, stage = 'new-page'
      try {
        page = await context.newPage()
        const candidates = []
        page.on('response', response => {
          const path = new URL(response.url()).pathname
          if (path.startsWith(clip)) candidates.push({ file: path.split('/').at(-1), status: response.status() })
        })
        await page.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort())
        page.on('pageerror', error => errors.push(error.message))
        if (stopOnBearing) await page.addInitScript({content:'window.__ordinaryPlantedRangedOpening = ' + ordinaryPlantedRangedOpening.toString()})
        await page.addInitScript(({ path, captureSwipe, projectileKind }) => {
          const trace = { paints: [], swipes: [], releases: [], projectiles: [], frames: [], trusted: false }
          let previousTick, pose, wasStriking = false
          window.__ordinaryHeroBasic = trace
          function trusted(event) {
            if (!event.isTrusted || window.__test?.mode !== 'play') return
            if (event.code?.startsWith('Arrow') || event.target?.closest?.('[data-testid="es2-stick"]')) trace.trusted = true
          }
          addEventListener('keydown', trusted, true)
          addEventListener('pointerdown', trusted, true)
          const draw = CanvasRenderingContext2D.prototype.drawImage
          CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
            const api = window.__test
            if (this.canvas.id === 'game' && api?.mode === 'play') {
              const tick = api.frames
              if (tick !== previousTick) {
                pose = api.heroVisualPose
                // For ranged heroes the birth-time receipt is authoritative
                // even when a second shot renews an unbroken strike flag.
                // Never infer a ranged release merely from a painted cel.
                const striking = api.attackAnimation && api.heroSpecialVisualDirection === undefined
                if (previousTick !== undefined && tick === previousTick + 1) {
                  if (projectileKind) {
                    const actual = (api.heroCanvasBasicProjectiles ?? []).filter(shot =>
                      shot.kind === projectileKind && Math.hypot(shot.vx, shot.vy) > 0)
                    if (actual.length) trace.releases.push(tick)
                    for (const shot of actual) trace.projectiles.push({ tick, direction: shot.direction, kind: shot.kind })
                  } else if (striking && !wasStriking) trace.releases.push(tick)
                }
                if (trace.frames.length < 4800) trace.frames.push({ tick, time: api.time, pose, striking: !!striking })
                wasStriking = striking
                previousTick = tick
              }
              if (typeof image?.src !== 'string') return draw.call(this,image,...args)
              if (image.src.includes(path) && args.length === 8) {
                trace.paints.push({ file: new URL(image.src).pathname.split('/').at(-1), args, tick, pose })
              } else if (captureSwipe && pose === 'attack' && image.src.includes('attack-knight.svg') && args.length === 4) {
                const m = this.getTransform(), alpha = this.globalAlpha
                // Undo the ordinary ribbon's visual sweep, not its simulation.
                const angle = Math.atan2(m.b, m.a) - ((1 - alpha ** (1 / .75)) - .5) * .68
                trace.swipes.push({ tick, angle, alpha })
              }
            }
            return draw.call(this, image, ...args)
          }
        }, { path: clip, captureSwipe: hero === 'knight', projectileKind })
        await page.goto(target.href, { waitUntil: 'domcontentloaded' })
        const use = locator => touch ? locator.tap() : locator.click()
        const start = page.locator('.es2-start'), menu = page.locator('[data-es2-expedition-summary]')
        stage = 'choose expedition'
        await start.waitFor()
        if (expedition !== 'current' && await menu.getAttribute('data-run-mode') !== expedition) {
          const choice = page.locator(`button[data-es2-mode-id="${expedition}"]`)
          if (!await choice.isVisible()) await use(menu)
          await use(choice)
          assert.equal(await menu.getAttribute('data-run-mode'), expedition)
        }
        stage = 'select hero'
        const card = page.locator('button[data-hero="' + hero + '"],button[data-hero-id="' + hero + '"]')
        if (!await card.isVisible()) await use(menu)
        await use(card)
        assert.equal(await card.getAttribute('aria-pressed'), 'true')
        stage = 'enter ordinary Battle'
        await use(start)
        await page.waitForFunction(() => window.__test?.mode === 'play', null, {timeout:12000})
        stage = 'real combat'
        // Move away from the requested attack heading, then let natural mobs close.
        // On later attempts first give the normal opening pack time to approach.
        const route = [105, 185, 240, 145, 65][attempt % 5]
        if (attempt >= 5) await page.waitForFunction(() => window.__test.mode !== 'play' || window.__test.time > 1.5)
        if (!stopOnBearing) await walkAway(page, context, touch, route, step)
        const firingOrigins = rangedGripJob ? await page.evaluate(async job => {
          const { getFiringOrigin } = await import('/src/game/weapon-geometry.ts')
          return { left: getFiringOrigin(job, -1), right: getFiringOrigin(job, 1) }
        },rangedGripJob) : undefined
        const stopGate=stopOnBearing&&firingOrigins ? {heading:step,grips:firingOrigins,clearance:rangedClearance.clearanceRatio} : undefined
        if (stopOnBearing) await walkAway(page, context, touch, route, step, stopGate)
        const settleOrdinaryBearing=async()=>{
          if (!adaptiveFormation) return
          for (let hop=0;hop<6;hop++) {
            const sensed=await page.evaluate(()=>({mode:window.__test?.mode,position:window.__test?.position,spacing:window.__test?.heroCanvasSpacing}))
            if (sensed.mode!=='play') break
            // A release in another octant is not the end of the approach.
            // Move only when the nearest live target is still misaligned;
            // basicApproach holds a correctly lined-up cast undisturbed.
            const plan=basicApproach(sensed,step,firingOrigins,meleePilot ?? rangedClearance)
            if (!plan || plan.hold) break
            await walkAway(page,context,touch,plan.distance,plan.direction.map(v=>-v),stopGate)
          }
        }
        await settleOrdinaryBearing()
        const initial = await page.evaluate(() => window.__test.time)
        let after = initial
        const rewardArm = await page.evaluate(async()=> (await import('/src/components/es2/menu/model.ts')).CHOICE_ARM_MS)
        const visibleOffer = () => page.evaluate(() => {
          const a=window.__test
          if(!['level','play'].includes(a?.mode)) return null
          const cards = [...document.querySelectorAll('button.es2-choice:not([disabled]),button[data-world-choice]:not([disabled]),button[data-relic-claim]:not([disabled])')]
            .filter(n=>n.getBoundingClientRect().width&&n.getAttribute('aria-disabled')!=='true')
          return cards.length?JSON.stringify([a.mode,cards.map(n=>[n.dataset.choice??n.dataset.worldChoice,n.textContent])]):null
        })
        for (let round = 0; round < observationRounds; round++) {
          await page.waitForFunction(({from, releasePose, exactCels, adaptiveFormation}) => {
            const t = window.__ordinaryHeroBasic
            if (window.__test.mode !== 'play' || window.__test.time > from + 5.5 ||
                !!document.querySelector('.world-event-panel,.relic-rewards')) return true
            if (!adaptiveFormation) return t.paints.filter(p => p.pose === releasePose).length > 18 &&
                window.__test.heroVisualPose === 'idle'
            // Don't stop searching mid-expedition merely because multiple short
            // disconnected fragments were seen. The final proof still binds
            // contact and every exact cel to the actual release.
            let step=-1, priorTick=-1
            for (const paint of t.paints) {
              const index=exactCels.indexOf(paint.file+'#'+paint.args.slice(0,4))
              if (paint.tick!==priorTick+1) step=-1
              if (index===0) step=0
              else if (step>=0 && index===step+1) step=index
              else if (index!==step) step=-1
              priorTick=paint.tick
              if (step===11) return true
            }
            return false
          }, { from: after, releasePose, exactCels, adaptiveFormation }, { timeout: 14000 }).catch(error => { if (error.name !== 'TimeoutError') throw error })
          const mode = await page.evaluate(() => window.__test.mode)
          const emptyRelic = page.locator('.relic-rewards:has([data-relic-empty]) .relic-rewards__actions button:not([data-relic-reroll]):visible:not(:disabled)').first()
          if (await emptyRelic.isVisible()) {
            await use(emptyRelic)
            after = await page.evaluate(() => window.__test.time)
            continue
          }
          const levelOffers=page.locator('button.es2-choice:visible:not(:disabled):not([aria-disabled=true])')
          const levelIndex=mode==='level'&&quietEarnedBuild
            ? Math.max(0,preferredOrdinaryBasicOffer(await levelOffers.evaluateAll(cards=>cards.map(card=>card.dataset.choice??'')),true))
            : 0
          const reward = mode === 'level' ? levelOffers.nth(levelIndex)
            : page.locator('button[data-world-choice]:visible:not(:disabled):not([aria-disabled=true]),button[data-relic-claim]:visible:not(:disabled):not([aria-disabled=true])').first()
          const worldDismiss=page.locator('.es2-dialog:has(.world-event-panel) button.es2-close:visible:not(:disabled)').first()
          if (!await reward.isVisible() && await worldDismiss.isVisible()) {
            await use(worldDismiss)
            after = await page.evaluate(() => window.__test.time)
            continue
          }
          if (!await reward.isVisible()) {
            if (!adaptiveFormation || mode !== 'play') break
            await settleOrdinaryBearing()
            after = await page.evaluate(() => window.__test.time)
            continue
          }
          // The player's real reward could cut off a swing. Resolve it
          // normally and look for the next genuine complete sequence.
          stage = 'visible reward'
          const before = await visibleOffer()
          if (!await awaitArmedChoice(visibleOffer, ms=>page.waitForTimeout(ms), ()=>use(reward), rewardArm)) continue
          const settled = await page.evaluate(() => window.__test.mode)
          if (settled === 'result') break
          if (settled === 'level' && await visibleOffer() === before) continue
          stage = 'real combat'
          after = await page.evaluate(() => window.__test.time)
        }
        const { trusted, paints, swipes, releases, projectiles, frames } = await page.evaluate(() => window.__ordinaryHeroBasic)
        const trace = [], ticks = new Set()
        for (const { file, args, tick, pose } of paints) {
          assert.ok(!ticks.has(tick), 'Exactly one body per observed tick')
          ticks.add(tick)
          const index = manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
            entry.rect.every((value, i) => value === args[i]))
          assert.ok(index >= 0, 'Exact authored source rectangle')
          if (index < 4) {
            assert.ok(pose === 'idle' || pose === releasePose && !releases.includes(tick),
              'Prep may overlap the tail of an old strike flag, never a real release tick')
          } else assert.equal(pose, releasePose, 'Contact and recovery follow the actual strike')
          const { anchor, rect } = manifest.frames[index], scale = manifest.scale
          const expected = [-anchor[0] * scale, 4 - anchor[1] * scale, rect[2] * scale, rect[3] * scale]
          assert.ok(expected.every((value, i) => Math.abs(value - args[i + 4]) < 1e-5), 'Single measured anchor and scale')
          trace.push({ tick, index })
        }
        const requestedSwipes = swipes.filter(s => ((Math.round(s.angle / (Math.PI/4)) % 8) + 8) % 8 === direction)
        const complete = findContinuousAction(trace, 12, cycle => {
          const contact = cycle.find(p => p.index === 4)
          if (!contact || !releases.includes(contact.tick)) return false
          if (projectileKind && !projectiles.some(shot =>
            shot.tick === contact.tick && shot.kind === projectileKind && shot.direction === direction)) return false
          const match = requestedSwipes.find(s => s.tick === contact.tick && s.alpha > .90)
          return hero !== 'knight' || (match && !requestedSwipes.some(
            s => s.tick === match.tick - 1 && s.alpha <= match.alpha && s.alpha > .9))
        })
        const pass = trusted && complete !== null
        attempts.push({ trace, time: initial, trusted, pass, swipes: swipes.length,
          aimedSwipes: requestedSwipes.length, swipeTrace: requestedSwipes, releases, projectiles, candidates, frames })
        if (pass) {
          await page.screenshot({ path: `${output}/${profile}.png` })
          passing = { trace: complete, distinctFrames: 12 }
        }
      } catch (error) {
        const observed=await page?.evaluate(() => ({
          mode:window.__test?.mode, time:window.__test?.time, title:document.title,
          selectedMode:document.querySelector('[data-es2-expedition-summary]')?.getAttribute('data-run-mode'),
          openDialogs:[...document.querySelectorAll('[role="dialog"]:not([hidden])')]
            .filter(n=>n.getBoundingClientRect().height).slice(0,3).map(n=>n.textContent?.trim().slice(0,180)),
          startText:document.querySelector('.es2-start')?.textContent?.trim().slice(0,80),
          paints:window.__ordinaryHeroBasic?.paints.length ?? 0,
        })).catch(()=>undefined)
        attempts.push({ error: String(error), stage, observed })
        if (stage !== 'real combat' && stage !== 'visible reward' && attempt >= 1) break
      } finally { await context.close() }
    }
    results.push({ profile, pass: !!passing && errors.length === 0, attempts, errors, distinctFrames: passing?.distinctFrames ?? 0 })
    console.log(JSON.stringify({ profile, pass: !!passing, attempts: attempts.map(a =>
      ({ frames: a.trace?.length, aimedSwipes: a.aimedSwipes, releases: a.releases?.length, assets: a.candidates?.length, trusted: a.trusted, error: a.error })), errors }))
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({ provisional: true, ...checkout, results }, null, 2) + '\n')
  const finalProof = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
  assert.equal(finalProof.manifestSHA256, manifestSHA256, 'Battle source changed during the run')
  const records = results.map(r => ({
    ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, profile: r.profile, action: 'basic',
    direction: heading, pass: r.pass, distinctFrames: r.distinctFrames,
    wholeFrame: r.pass, controlsVerified: r.pass, sourceVerified: r.pass, manifestSHA256, continuousAction: r.pass,
  }))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
}
process.exitCode = results.every(r => r.pass) ? 0 : 1

async function walkAway(page, context, touch, distance, heading, stopGate) {
  const origin = await page.evaluate(() => window.__test.position)
  const length = Math.hypot(...heading)
  const dx = -heading[0]/length, dy = -heading[1]/length
  let release
  try {
    if (touch && !useVerifiedPad) {
      const stick = await page.getByTestId('es2-stick').boundingBox()
      assert.ok(stick)
      const session = await context.newCDPSession(page)
      release = async () => {
        try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } finally { await session.detach() }
      }
      await session.send('Input.dispatchTouchEvent', { type:'touchStart',
        touchPoints:[{id:0, x:stick.x+stick.width*(.5+.38*dx), y:stick.y+stick.height*(.5+.38*dy)}] })
    } else if (touch) {
      const contact = nativeBasicJoystickContact(await page.evaluate(sampleTerminalJoystick), dx, dy)
      if (contact === null) return // A real reward or outcome owns controls now.
      assert.ok(contact, 'Expected a verified active ordinary Battle joystick')
      const session = await context.newCDPSession(page)
      let touching = false
      const interruptedByReward = async error => /Must send a TouchStart first/.test(String(error)) &&
        terminalJoystickDeferred(await page.evaluate(sampleTerminalJoystick))
      release = async () => {
        try {
          if (touching) await session.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] })
        } catch (error) {
          if (!await interruptedByReward(error)) throw error
        } finally { await session.detach() }
      }
      try {
        await session.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ id:0,...contact.start }] })
        touching = true
        await session.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[{ id:0,...contact.move }] })
      } catch (error) {
        if (!await interruptedByReward(error)) throw error
        return
      }
    } else {
      const keys = [dx < 0 ? 'ArrowLeft' : dx > 0 ? 'ArrowRight' : null,
        dy < 0 ? 'ArrowUp' : dy > 0 ? 'ArrowDown' : null].filter(Boolean)
      release = async () => { for (const key of keys) await page.keyboard.up(key) }
      for (const key of keys) await page.keyboard.down(key)
    }
    await page.waitForFunction(({ origin, distance, dx, dy, stopGate }) => {
      const api = window.__test
      const p = api.position
      if (api.mode !== 'play' || !!document.querySelector('.world-event-panel,.relic-rewards')) return true
      return (p.x-origin.x)*dx+(p.y-origin.y)*dy >= distance || !!stopGate &&
        window.__ordinaryPlantedRangedOpening({mode:api.mode,position:p,spacing:api.heroCanvasSpacing},
          stopGate.heading,stopGate.grips,stopGate.clearance)
    }, { origin, distance, dx, dy, stopGate }, { timeout:5500 }).catch(error => { if (error.name !== 'TimeoutError') throw error })
  } finally { await release?.() }
}

/** Approach a real loss through ordinary Battle; prove a visible exact death or the stock fallback. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasVisibleTerminalAction, proveCanvasCheckout, proveCanvasSource, terminalControlBox } from './es4-hero-canvas-evidence.mjs'
import { boundedBrowserOperation, browserDeadlineReceipt } from './es4-hero-canvas-browser-deadline.mjs'
import { activeNativeJoystickBox, sampleTerminalJoystick, terminalJoystickDeferred } from './es4-hero-canvas-joystick-diagnostic.mjs'
import { observedTerminalLane } from './es4-hero-canvas-terminal-lane.mjs'
import { plainBattleUrl } from './es4-hero-canvas-ordinary-regress.mjs'
import { awaitArmedChoice } from './es4-hero-canvas-basic-reward.mjs'
import { chooseNearDeathPosition, chooseWeakTerminalStep, usePreciseTerminalBearing, useCommittedTerminalHeading, committedTerminalHoldSeconds } from './es4-hero-canvas-death-approach.mjs'

const target = plainBattleUrl(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
const hero = process.env.ES4_CANVAS_DEATH_HERO ?? 'wizard'
const precision=process.env.ES4_CANVAS_DEATH_PRECISE_BEARING==='1'
const direction = process.env.ES4_CANVAS_DEATH_DIRECTION ?? 'sw'
const baseline = process.env.ES4_CANVAS_DEATH_STOCK === '1'
const observeActual=!baseline&&process.env.ES4_CANVAS_DEATH_RECORD_ACTUAL==='1'
const stockProfile = process.env.ES4_CANVAS_DEATH_STOCK_PROFILE
const authoredProfile = process.env.ES4_CANVAS_DEATH_PROFILE
assert.ok(!authoredProfile || (!baseline && ['desktop','portrait'].includes(authoredProfile)),
  'Choose an ordinary native authored replay profile')
const terminalMovement = process.env.ES4_CANVAS_DEATH_FACE_WITH_INPUT === '1'
const terminalTurnHp = Number(process.env.ES4_CANVAS_DEATH_FACE_WINDOW_HP ?? '27')
const terminalHoldSeconds = committedTerminalHoldSeconds(process.env.ES4_CANVAS_DEATH_FACE_HOLD)
useCommittedTerminalHeading(false,0,terminalTurnHp)
assert.ok(!stockProfile || (baseline && ['desktop', 'portrait'].includes(stockProfile)),
  'A single browser profile is allowed only for stock diagnostics')
const profile = authoredProfile || stockProfile
const profiles = profile ? [profile === 'portrait'] : [false, true]
const compass = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
const vectors = [[1,0], [1,1], [0,1], [-1,1], [-1,0], [-1,-1], [0,-1], [1,-1]]
const facing = compass.indexOf(direction)
const vector = vectors[facing]
assert.ok(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'].includes(hero))
assert.ok(vector, 'Choose a screen-space direction')
const checkout = checkoutStamp()
const clip = '/docs/art-review/es4-hero-canvas/' + hero + '/death-' + direction + '/'
const deathRoot = '/docs/art-review/es4-hero-canvas/' + hero + '/death-'
const output = 'artifacts/es4-hero-canvas-death-' + hero + '-' + (baseline ? 'stock-' + direction : direction) + (authoredProfile ? '-' + authoredProfile : '')
let source
if (baseline) await proveCanvasCheckout(target.origin, checkout)
else {
  source = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
  assert.equal(source.manifest.frames.length, 8)
  assert.equal(source.manifest.direction, facing)
}
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  headless: true,
})
const results = []
const browserCall = (phase, task, ms = 15_000) => boundedBrowserOperation(phase, task, ms)
let browserCleanupError
try {
  for (const touch of profiles) {
    const profile = touch ? 'portrait' : 'desktop'
    let ctx, page
    const errors = []
    try {
      ctx = await browserCall('open browser context', () => browser.newContext({
        viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
        isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 3 : 1,
      }))
      page = await browserCall('open browser page', () => ctx.newPage())
      page.on('pageerror', e => errors.push(e.message))
      await page.route('**/*', route => new URL(route.request().url()).origin === target.origin
        ? route.continue() : route.abort())
      await page.addInitScript(({ clip, deathRoot, observeActual }) => {
        const evidence = window.__terminalCanvasEvidence = {
          outcomeTick: null, revealTick: null, settledHp: null, pose: null,
          trustedInput: false, paints: [], wrongFacing: [], living: [], settledFacing: null,
        }
        const battle = () => window.__test?.mode === 'play'
        addEventListener('keydown', e => {
          if (e.isTrusted && e.code.startsWith('Arrow') && battle()) evidence.trustedInput = true
        }, true)
        addEventListener('pointerdown', e => {
          if (e.isTrusted && e.pointerType === 'touch' && battle() &&
              e.target?.closest?.('[data-testid="es2-stick"]')) evidence.trustedInput = true
        }, true)
        const nativeDraw = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          const state = window.__test
          if (state?.mode === 'result' && this.canvas.id === 'game' && args.length === 8 &&
              typeof image?.src === 'string') {
            const path = new URL(image.src).pathname
            if (path.startsWith(deathRoot)) {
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
      }, { clip, deathRoot, observeActual })
      const press = locator => touch ? locator.tap() : locator.click()
      await page.goto(target.href, { waitUntil: 'domcontentloaded' })
      const start = page.locator('.es2-start')
      await start.waitFor()
      const summary = page.locator('[data-es2-expedition-summary]')
      const challenge = page.locator('button[data-es2-mode-id="challenge"]')
      if (!await challenge.isVisible()) await press(summary)
      await press(challenge)
      assert.equal(await summary.getAttribute('data-run-mode'), 'challenge')
      const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
      if (!await card.isVisible()) await press(page.locator('[data-es2-expedition-navigation]'))
      await press(card)
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      await press(start)
      await browserCall('wait for ordinary Battle entry', () =>
          page.waitForFunction(() => window.__test?.mode === 'play', null, { timeout: 14_000 }))
      await browserCall('drive ordinary Battle to lethal contact', () => approachThreat(page, ctx, touch, press, vector), 150_000)
      await browserCall('wait for the visible Results transition', () =>
          page.waitForFunction(() => window.__terminalCanvasEvidence.revealTick !== null, null, { timeout: 18_000 }), 20_000)
      const proof = await browserCall('read terminal Canvas evidence', () => page.evaluate(() => window.__terminalCanvasEvidence))
      assert.equal(proof.settledHp, 0, 'A real loss must have depleted the original health')
      assert.equal(proof.pose, 'death')
      if(!observeActual) assert.equal(proof.settledFacing?.direction, facing, 'Real settlement must use the requested facing')
      const lastLiving = proof.living.at(-1)
      assert.ok(lastLiving?.hp > 0 && proof.outcomeTick - lastLiving.tick <= 3,
        'Observe a living body immediately before actual lethal damage')
      assert.deepEqual(lastLiving.facing, proof.settledFacing, 'Settlement must follow the last living body')
      assert.ok(proof.trustedInput, 'Battle movement must be from genuine controller input')
      assert.deepEqual(proof.wrongFacing, [], 'Different authored facings cannot fill the requested slot')
      const pixels = []
      let resultSource=source, actualDirection=direction
      if (baseline) {
        assert.equal(proof.paints.length, 0, 'There is no authored art to credit in this run')
        assert.ok(proof.revealTick - proof.outcomeTick <= 1, 'Unregistered art must not delay the actual result')
      } else {
        const observed=observedTerminalLane({hero,pose:'death',settledFacing:proof.settledFacing?.direction,
          requestedDirection:direction,observeActual,paints:proof.paints})
        assert.ok(observed,'Requested and observed terminal sources must never mix')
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
        assert.ok(hasVisibleTerminalAction(pixels, 8, proof.revealTick), 'All eight visible death cels must precede results')
      }
      assert.deepEqual(errors, [])
      await browserCall('save terminal screenshot', () => page.screenshot({ path: `${output}/${profile}-result.png`, timeout: 10_000 }))
      results.push({ profile, pass: true, baseline, outcomeTick: proof.outcomeTick, dialogTick: proof.revealTick,
        lastLiving, settledFacing: proof.settledFacing, direction: actualDirection,
        manifestSHA256: resultSource?.manifestSHA256, drawCount: proof.paints.length, pixels })
    } catch (e) {
      const observed = page && await browserCall('read failure snapshot', () => page.evaluate(() => ({
        mode: window.__test?.mode, hp: window.__test?.hp, time: window.__test?.time, evidence: window.__terminalCanvasEvidence,
        dialogs:[...document.querySelectorAll('[role="dialog"]')].filter(n=>n.getBoundingClientRect().width)
          .map(n=>({className:String(n.className),text:n.textContent?.trim().slice(0,170)})),
        visibility:document.visibilityState,
      })), 3_000).catch(() => undefined)
      results.push({ profile, pass: false, error: String(e), stall: browserDeadlineReceipt(e), observed,
        joystickAtMissingBox: e?.joystickAtMissingBox, joystickDiagnosticError: e?.joystickDiagnosticError, errors })
    } finally {
      if (ctx) await browserCall('close browser context', () => ctx.close(), 8_000).catch(error => {
        const result = results.at(-1)
        if (result?.profile === profile) Object.assign(result, { pass: false, cleanupError: String(error) })
      })
    }
    console.log(JSON.stringify(results.at(-1)))
  }
} finally {
  await browserCall('close browser', () => browser.close(), 8_000).catch(error => { browserCleanupError = String(error) })
  await writeFile(`${output}/report.json`, JSON.stringify({ ...checkout, hero, direction, baseline, browserCleanupError, results }, null, 2) + '\n')
  // The stock fallback sanity check is expressly ineligible for coverage.
  if (!baseline) {
    const records = results.map(r => ({
      ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, direction: r.direction??direction, action: 'death', profile: r.profile,
      pass: r.pass && !browserCleanupError, wholeFrame: r.pass, controlsVerified: r.pass, sourceVerified: r.pass,
      continuousAction: r.pass, distinctFrames: new Set(r.pixels?.map(p => p.index)).size,
      manifestSHA256: r.manifestSHA256,
    }))
    await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
  }
}
if (browserCleanupError) process.exit(1) // Receipts were written above; do not wait on a wedged CDP pipe.
process.exitCode = results.length === profiles.length && results.every(x => x.pass) ? 0 : 1

async function approachThreat(page, ctx, touch, press, requested) {
  // Real enemies and trusted movement only. Line up with a live threat in the
  // requested octant before contact; the final hit still owns the outcome.
  const armMs = await page.evaluate(async()=> (await import('/src/components/es2/menu/model.ts')).CHOICE_ARM_MS)
  const visibleOffer = () => page.evaluate(() =>
    [...document.querySelectorAll('button.es2-choice:not([disabled]),button[data-world-choice]:not([disabled]),button[data-relic-claim]:not([disabled])')]
      .filter(b=>b.getBoundingClientRect().width && b.getAttribute('aria-disabled')!=='true')
      .map(b=>b.textContent).join('|||') || null)
  const session = touch ? await ctx.newCDPSession(page) : null
  async function drive(dx, dy, seconds) {
    const keys = [dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : '',
      dy > 0 ? 'ArrowDown' : dy < 0 ? 'ArrowUp' : ''].filter(Boolean)
    let touching = false
    const interruptedTouch = async error => /Must send a TouchStart first/.test(String(error)) &&
      await page.evaluate(() => window.__test?.mode !== 'play' ||
        !!document.querySelector('.world-event-panel,.relic-rewards') ||
        !document.querySelector('[data-testid="es2-stick"]'))
    try {
      if (session && keys.length) {
        let box
        try {
          box = await terminalControlBox(
            () => page.getByTestId('es2-stick').boundingBox({ timeout: 1500 }),
            () => page.evaluate(() => ({
              mode: window.__test?.mode,
              worldChoice: !!document.querySelector('.world-event-panel,.relic-rewards'),
            })),
          )
        } catch (error) {
          // Recover only the exact live pad's geometry, not the touch or
          // evidence. Native CDP and trusted-input gates are unchanged.
          if (error instanceof Error && Object.isExtensible(error)) {
            try {
              error.joystickAtMissingBox = await browserCall('read missing mobile joystick',
                () => page.evaluate(sampleTerminalJoystick), 3_000)
            } catch (diagnosticError) { error.joystickDiagnosticError = String(diagnosticError) }
          }
          if (error?.name === 'TimeoutError') {
            if (terminalJoystickDeferred(error.joystickAtMissingBox)) return
            box = activeNativeJoystickBox(error.joystickAtMissingBox)
          }
          if (!box) throw error
        }
        if (box === null) return
        const n = Math.hypot(dx, dy)
        const x = box.x + box.width * .5, y = box.y + box.height * .5
        const origin = box.touchOrigin ?? {x,y}
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 0, ...origin }] })
        touching = true
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [
          { id: 0, x: x + box.width * .39 * dx / n, y: y + box.height * .39 * dy / n },
        ] })
      } else if (!session) for (const key of keys) await page.keyboard.down(key)
      // Count the hold only after the native gesture is active. Looking up
      // a joystick box can itself consume the entire intended short hold.
      const prior = await page.evaluate(() => window.__test.time)
      const completedDrive = ({ prior, seconds }) => window.__test?.mode !== 'play' ||
        !!document.querySelector('.world-event-panel,.relic-rewards') || window.__test.time >= prior + seconds
      try {
        await page.waitForFunction(completedDrive, { prior, seconds }, { timeout: 13000 })
      } catch (error) {
        // The actual game can transition on the last wall-clock frame of a
        // very slow browser. Recheck the same predicate, not a weaker one.
        if (error?.name !== 'TimeoutError' || !await page.evaluate(completedDrive, { prior, seconds })) throw error
      }
    } catch (error) {
      // Real settlement or a choice dialog can remove the joystick and
      // cancel the gesture between the native press and its release.
      if (!session || !await interruptedTouch(error)) throw error
    } finally {
      if (session && touching) {
        try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
        catch (error) { if (!await interruptedTouch(error)) throw error }
      } else if (!session) for (const key of keys) await page.keyboard.up(key)
    }
  }
  try {
    for (let burst = 0; burst < 520; burst++) {
      const frame = await page.evaluate(() => {
        const t = window.__test
        return { mode: t.mode, hp: t.hp, facing: t.heroCanvasTerminalFacing?.direction, position: t.position, targets: t.heroCanvasSpacing?.targets ?? [] }
      })
      if (frame.mode === 'result') return
      const choice = page.locator('button[data-world-choice]:visible:not(:disabled):not([aria-disabled=true]),button[data-relic-claim]:visible:not(:disabled):not([aria-disabled=true])').first()
      const emptyRelic = page.locator('.relic-rewards:has([data-relic-empty]) .relic-rewards__actions button:not([data-relic-reroll]):visible:not(:disabled)').first()
      if (await emptyRelic.isVisible()) {
        await press(emptyRelic)
        continue
      }
      const worldDismiss=page.locator('.es2-dialog:has(.world-event-panel) button.es2-close:visible:not(:disabled)').first()
      if (!await choice.isVisible() && await worldDismiss.isVisible()) {
        await press(worldDismiss)
        continue
      }
      if (await choice.isVisible() || frame.mode === 'level') {
        const button=await choice.isVisible() ? choice : page.locator('button.es2-choice:not([disabled]):not([aria-disabled=true]):visible').first()
        await awaitArmedChoice(visibleOffer, ms=>page.waitForTimeout(ms), async()=>{
          if (!await button.isVisible() || !await button.isEnabled()) return
          const box=await button.boundingBox()
          if (!box) return
          const x=box.x+box.width/2,y=box.y+box.height/2
          // A legitimate selection may immediately unmount this button.
          // Send one trusted pointer gesture without waiting on that node.
          if(touch) await page.touchscreen.tap(x,y)
          else await page.mouse.click(x,y)
        }, armMs)
        continue
      }
      assert.equal(frame.mode, 'play', 'Unexpected state before the real terminal outcome')
      // A late enemy or movement change can turn any living hero. For
      // explicit precise proofs, continue steering with native input.
      if (usePreciseTerminalBearing(hero, precision, frame.hp)) {
        if (useCommittedTerminalHeading(terminalMovement,frame.hp,terminalTurnHp)) await drive(...requested,terminalHoldSeconds)
        else if (precision) await drive(...chooseWeakTerminalStep(frame,requested,facing))
        else if (frame.facing === facing) await drive(0,0,.13)
        else await drive(...requested,.075)
      } else await drive(...chooseNearDeathPosition(frame,requested))
    }
    const remaining = await page.evaluate(() => ({ mode: window.__test.mode, hp: window.__test.hp }))
    assert.equal(remaining.mode, 'result', `Bounded encounter did not end in a real loss (HP ${remaining.hp})`)
  } finally { await session?.detach() }
}

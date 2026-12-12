/** Observe the exact authored ordinary Q after a trusted input and real ability cost. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { ordinaryQMovement, stableQReadiness, readyQControl, ordinaryQRealGrip, ordinaryQStopsWalk, ordinaryQColdWindow } from './es4-hero-canvas-q-stability.mjs'
import { selectOrdinaryRunChoice } from './es4-hero-canvas-basic-reward.mjs'
import { nativeBasicJoystickContact, sampleTerminalJoystick, terminalJoystickDeferred } from './es4-hero-canvas-joystick-diagnostic.mjs'
import { basicApproach } from './es4-hero-canvas-basic-approach.mjs'
import { boundedBrowserOperation } from './es4-hero-canvas-browser-deadline.mjs'
import { checkoutStamp, hasContinuousAction, proveCanvasSource, requireLoopback } from './es4-hero-canvas-evidence.mjs'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
requireLoopback(target)
assert.ok(target.pathname === '/' && !target.search && !target.hash, 'Use the ordinary Battle URL without any query flags')
const checkout = checkoutStamp()
const hero = process.env.ES4_CANVAS_Q_HERO ?? 'crimson-paladin'
const requireStableAim = process.env.ES4_CANVAS_Q_STABLE_AIM === '1'
const heading = process.env.ES4_CANVAS_Q_DIRECTION ?? 'e'
const compass = new Map(Object.entries({ e: [1,0], se: [1,1], s: [0,1], sw: [-1,1],
  w: [-1,0], nw: [-1,-1], n: [0,-1], ne: [1,-1] }))
const aim = [...compass.keys()].indexOf(heading)
const vector = compass.get(heading)
assert.ok(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'].includes(hero))
assert.ok(vector, 'Choose an authored ordinary Q facing')
const clip = '/docs/art-review/es4-hero-canvas/' + hero + '/q-' + heading + '/'
const oneProfile = process.env.ES4_CANVAS_Q_PROFILE
assert.ok(oneProfile === undefined || ['desktop','portrait'].includes(oneProfile))
const adaptive = process.env.ES4_CANVAS_Q_ADAPTIVE_ROUTE === '1'
const sourceObservation = process.env.ES4_CANVAS_Q_SOURCE_TRACE === '1'
const reactiveRoute = adaptive && process.env.ES4_CANVAS_Q_REACTIVE_ROUTE === '1'
const warmWindow = reactiveRoute && requireStableAim && hero==='spirit-summoner' && ['n','w'].includes(heading) &&
  process.env.ES4_CANVAS_Q_REAL_PAUSE_WINDOW === '1'
const gripJob = ordinaryQRealGrip(hero,adaptive && process.env.ES4_CANVAS_Q_REAL_GRIP==='1')
const expedition = process.env.ES4_CANVAS_Q_EXPEDITION ?? 'quick'
assert.ok(['quick', 'standard'].includes(expedition), 'Select a normal expedition')

const profiles = oneProfile ? [oneProfile === 'portrait'] : [false,true]
const output = 'artifacts/es4-hero-canvas-q-' + hero + '-' + heading + (oneProfile ? '-' + oneProfile : '')
await mkdir(output, { recursive: true })
const first = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
assert.equal(first.manifest.frames.length, 12)
assert.equal(first.manifest.direction, aim)
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true,
})
const results = []
try {
  for (const touch of profiles) {
    const profile = touch ? 'portrait' : 'desktop'
    const attempts = []
    let accepted
    for (let attempt = 0; attempt < 5 && !accepted; attempt++) {
      const context = await browser.newContext({
        viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
        hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1,
      })
      const errors = [], requests = []
      try {
        const page = await context.newPage()
        await page.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort())
        page.on('pageerror', error => errors.push(error.message))
        if (sourceObservation) {
          page.on('response', response => {
            const url = new URL(response.url())
            if (url.pathname.startsWith(clip)) requests.push({ file:url.pathname.split('/').at(-1), status:response.status() })
          })
          page.on('requestfailed', request => {
            const url = new URL(request.url())
            if (url.pathname.startsWith(clip)) requests.push({ file:url.pathname.split('/').at(-1), error:request.failure()?.errorText })
          })
        }
        await page.addInitScript({ content: 'window.__nativeQReadyControl = ' + readyQControl.toString() })
        if (reactiveRoute) await page.addInitScript({ content: 'window.__nativeQStopsWalk = ' + ordinaryQStopsWalk.toString() })
        if (warmWindow) await page.addInitScript({ content: 'window.__nativeQColdWindow = ' + ordinaryQColdWindow.toString() })
        if (requireStableAim) await page.addInitScript({
          content: 'window.__nativeQHasStableAim = ' + stableQReadiness.toString(),
        })
        await page.addInitScript(({path, requireStableAim, sourceObservation}) => {
          const trace = { trusted: false, paints: [], states: [], decoded: [], aimSamples: [], bearings: {} }
          window.__paladinQCanvas = trace
          const decode = HTMLImageElement.prototype.decode
          HTMLImageElement.prototype.decode = async function () {
            const value = await decode.call(this)
            if (this.src.includes(path)) trace.decoded.push(new URL(this.src).pathname)
            return value
          }
          const observeGesture = () => {
            trace.trusted = true
            if (sourceObservation) {
              const api = window.__test
              trace.gesture = {tick:api.frames, aim:api.heroSpecialAimDirection, ready:api.heroSpecialCanvasReady,
                decoded:[...trace.decoded]}
            }
          }
          addEventListener('keydown', event => {
            if (event.isTrusted && event.code === 'KeyQ' && window.__test?.mode === 'play') observeGesture()
          }, true)
          addEventListener('pointerdown', event => {
            if (event.isTrusted && event.pointerType === 'touch' && window.__test?.mode === 'play' &&
                event.target?.closest?.('button[data-hero-special]')) observeGesture()
          }, true)
          const draw = CanvasRenderingContext2D.prototype.drawImage
          CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
            const api = window.__test
            if (requireStableAim && !trace.trusted && this.canvas.id === 'game' &&
                Number.isInteger(api?.frames) && trace.aimSamples.at(-1)?.tick !== api.frames) {
              trace.aimSamples.push({ tick: api.frames, mode: api.mode, aim: api.heroSpecialAimDirection,
                ready: api.heroSpecialCanvasReady })
              const key = api.heroSpecialAimDirection + ':' + (api.heroSpecialCanvasReady === true)
              trace.bearings[key] = (trace.bearings[key] ?? 0) + 1
              if (trace.aimSamples.length > 5) trace.aimSamples.shift()
            }
            if (trace.trusted && this.canvas.id === 'game' &&
                trace.states.at(-1)?.tick !== api?.frames && trace.states.length < 120) {
              trace.states.push({ tick: api?.frames, time: api?.time, mode: api?.mode,
                pose: api?.heroVisualPose, specialDirection: api?.heroSpecialVisualDirection,
                ...(sourceObservation ? {aim:api?.heroSpecialAimDirection, ready:api?.heroSpecialCanvasReady,
                  decoded:trace.decoded.length} : {}) })
            }
            if (trace.trusted && this.canvas.id === 'game' && api?.mode === 'play' && api.heroVisualPose === 'cast' &&
                args.length === 8 && typeof image?.src === 'string' && image.src.includes(path)) {
              trace.paints.push({
                file: new URL(image.src).pathname.split('/').at(-1),
                args, tick: api.frames, hp: api.hp, specialDirection: api.heroSpecialVisualDirection,
              })
            }
            return draw.call(this, image, ...args)
          }
        }, {path: clip, requireStableAim, sourceObservation})
        await page.goto(target.href, { waitUntil: 'domcontentloaded' })
        const press = locator => touch ? locator.tap() : locator.click()
        const start = page.locator('.es2-start')
        const summary = page.locator('[data-es2-expedition-summary]')
        await start.waitFor()
        if (await summary.getAttribute('data-run-mode') !== expedition) {
          const mode = page.locator(`button[data-es2-mode-id="${expedition}"]`)
          if (!await mode.isVisible()) await press(summary)
          await press(mode)
          assert.equal(await summary.getAttribute('data-run-mode'), expedition)
        }
        const card = page.locator('button[data-hero="' + hero + '"], button[data-hero-id="' + hero + '"]')
        if (!await card.isVisible()) await press(summary)
        await press(card)
        assert.equal(await card.getAttribute('aria-pressed'), 'true')
        await press(start)
        await page.waitForFunction(() => window.__test?.mode === 'play')
        if (attempt < 2 &&
            await page.evaluate(aim => window.__test?.heroSpecialAimDirection === aim, aim)) {
          // Use the real pause control while the opening authored pages finish
          // decoding. No harness changes simulation state or combat aim.
          if (touch) await page.locator('[data-es2-pause]').tap()
          else await page.keyboard.press('p')
          await page.waitForFunction(() => window.__test?.mode === 'paused')
          try {
            await page.waitForFunction(() => window.__test?.heroSpecialCanvasReady === true, null, { timeout: 3500 })
          } catch (error) { if (error.name !== 'TimeoutError') throw error }
          if (touch) await page.locator('#resume').tap()
          else await page.keyboard.press('p')
        }
        const special = page.locator('button[data-hero-special][data-ready="true"]')
        await special.waitFor()
        // Observe the ordinary selected-hero preload instead of using a fixed
        // wait that can miss the first cel under desktop or portrait load.
        const expected = { aim, paths: first.manifest.pages.map(page => clip + page.file), requireStableAim }
        const isReady = ({ aim, paths, requireStableAim }) => window.__test?.mode === 'play' &&
          window.__test.heroSpecialAimDirection === aim && window.__test.heroSpecialCanvasReady === true &&
          paths.every(path => window.__paladinQCanvas.decoded.includes(path)) &&
          (!requireStableAim || window.__nativeQHasStableAim?.(window.__paladinQCanvas.aimSamples, aim, window.__test.frames))
        let usedWarmWindow=false
        const pauseAtColdBearing=async()=>{
          if(!warmWindow || usedWarmWindow) return
          const observation=await page.evaluate(({aim,touch})=>{
            const api=window.__test
            if(document.querySelector('.world-event-panel,.relic-rewards')) return null
            const cold=window.__nativeQColdWindow(window.__paladinQCanvas.aimSamples,aim,{
              mode:api.mode, aim:api.heroSpecialAimDirection, ready:api.heroSpecialCanvasReady,
              armed:!!document.querySelector('button[data-hero-special][data-ready="true"]'),tick:api.frames,
            },false)
            if(!cold) return null
            if(!touch) return {keyboard:true}
            const button=document.querySelector('button[data-es2-pause]:not([disabled])')
            const rect=button?.getBoundingClientRect()
            if(!rect) return null
            const x=rect.left+rect.width/2, y=rect.top+rect.height/2
            return window.__nativeQReadyControl(true,rect,!!button?.contains(document.elementFromPoint(x,y)))
          },{aim,touch})
          if(!observation) return // A real level/relic overlay owns the input.
          try {
            if(touch) await page.touchscreen.tap(observation.x,observation.y)
            else await page.keyboard.press('p')
            await page.waitForFunction(()=>window.__test?.mode==='paused' || window.__test?.mode!=='play' ||
              !!document.querySelector('.world-event-panel,.relic-rewards'),null,{timeout:1500})
            if(!await page.evaluate(()=>window.__test?.mode==='paused')) return
            usedWarmWindow=true
            await page.waitForFunction(({aim,paths})=>window.__test.heroSpecialAimDirection===aim &&
              window.__test.heroSpecialCanvasReady===true && paths.every(path=>window.__paladinQCanvas.decoded.includes(path)),
              expected,{timeout:1600})
          } catch(error) { if(error.name!=='TimeoutError') throw error }
          finally {
            if(await page.evaluate(()=>window.__test?.mode==='paused')) {
              if(touch) await page.locator('#resume').tap({timeout:1500})
              else await page.keyboard.press('p')
            }
          }
        }
        const choiceSelectors = {
          world: 'button[data-world-choice]', relic: 'button[data-relic-claim]', level: 'button.es2-choice',
          emptyRelic: '.relic-rewards:has([data-relic-empty]) .relic-rewards__actions button:not([data-relic-reroll])',
        }
        const readOffers = () => page.evaluate(selectors => {
          const result = { mode: window.__test?.mode }
          for (const [kind, selector] of Object.entries(selectors)) {
            const button = [...document.querySelectorAll(selector)].find(element => !element.disabled &&
              element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible')
            if (button) result[kind] = button.getAttribute('data-world-choice') ??
              button.getAttribute('data-relic-claim') ?? button.getAttribute('data-choice') ?? button.textContent?.trim()
          }
          return result
        }, choiceSelectors)
        const armMs = await page.evaluate(async () => (await import('/src/components/es2/menu/model.ts')).CHOICE_ARM_MS)
        const handleChoices = async () => {
          for (let i = 0; i < 4; i++) {
            const clicked = await selectOrdinaryRunChoice(readOffers, ms => page.waitForTimeout(ms), kind => {
              const button = page.locator(choiceSelectors[kind]).filter({ visible: true })
                .and(page.locator('button:not([disabled]):not([aria-disabled="true"])')).first()
              return touch ? button.tap({ timeout: 2000 }) : button.click({ timeout: 2000 })
            }, armMs)
            if (!clicked) break
          }
        }
        try {
          await page.waitForFunction(isReady, expected, { timeout: 520 })
        } catch (error) {
          if (error.name !== 'TimeoutError') throw error
          // East is not an opening assumption. Any hero can turn toward a nearby foe.
          // Use real controls to let the requested natural target own the active cast.
          const grips = gripJob ? await page.evaluate(async job => {
            const {getFiringOrigin}=await import('/src/game/weapon-geometry.ts')
            return {left:getFiringOrigin(job,-1),right:getFiringOrigin(job,1)}
          },gripJob) : undefined
          const distances = reactiveRoute ? [75 + 30 * (attempt % 3), 55, 45, 55, 45, 55, 45, 55, 72, 55, 45, 55]
            : [242 + 35 * (attempt % 3), 190, 115, ...(adaptive ? [95, 55, 115] : [])]
          for (const [step, distance] of distances.entries()) {
            await handleChoices()
            if (await page.evaluate(isReady, expected)) break
            if (await page.evaluate(() => window.__test?.mode !== 'play')) continue
            const observed = adaptive && step > 0 ? await page.evaluate(() => ({
              position: window.__test?.position, spacing: window.__test?.heroCanvasSpacing,
            })) : undefined
            const plan = observed && basicApproach(observed, vector, grips, warmWindow ? {clearanceRatio:.54} : undefined)
            const movement = adaptive ? ordinaryQMovement(vector, distance, plan, step) : { vector, distance, dash: true }
            if (movement) await crossWithControls(page, context, touch, movement.distance, movement.vector, reactiveRoute ? false : movement.dash, reactiveRoute ? {...expected,canPauseOnce:warmWindow&&!usedWarmWindow} : undefined)
            await pauseAtColdBearing()
            try {
              await page.waitForFunction(isReady, expected, { timeout: reactiveRoute ? 820 : 3000 })
              break
            } catch (error) { if (error.name !== 'TimeoutError') throw error }
          }
          // The last real movement can open a level/relic/world choice.
          // Close it normally, then give the same exact atlas time to finish.
          await handleChoices()
          await page.waitForFunction(isReady, expected, { timeout: 2200 }).catch(error => {
            if (error.name !== 'TimeoutError') throw error
          })
          assert.ok(await page.evaluate(isReady, expected), 'No preloaded opening or natural target at the exact requested heading')
        }
        await page.waitForFunction(isReady, expected, { timeout: 4500 })
        const before = await page.evaluate(() => window.__test.hp)
        if (touch) {
          // Obtain the live center and matching aim in one rendered frame.
          // A locator wait before rechecking could lose an already-ready
          // octant when the Wizard's next genuine target turns her.
          const handle = await page.waitForFunction(expected => {
            const api = window.__test
            const trace = window.__paladinQCanvas
            const ready = api?.mode === 'play' && api.heroSpecialAimDirection === expected.aim &&
              api.heroSpecialCanvasReady === true && expected.paths.every(path => trace.decoded.includes(path)) &&
              (!expected.requireStableAim || window.__nativeQHasStableAim?.(trace.aimSamples, expected.aim, api.frames))
            const button = document.querySelector('button[data-hero-special][data-ready="true"]')
            const rect = button?.getBoundingClientRect()
            if (!ready || !rect) return null
            const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
            return window.__nativeQReadyControl(ready, rect, !!button?.contains(document.elementFromPoint(x, y)))
          }, expected, { timeout: 3300 })
          const point = await handle.jsonValue()
          await page.touchscreen.tap(point.x, point.y)
          await handle.dispose()
        } else await page.keyboard.press('q')
        await page.waitForFunction(() => document.querySelector('button[data-hero-special]')?.getAttribute('data-ready') === 'false')
        await page.waitForFunction(() => {
          const api = window.__test, trace = window.__paladinQCanvas
          return trace.states.some(state => state.specialDirection !== undefined) &&
            (api.mode !== 'play' || api.heroSpecialVisualDirection === undefined)
        }, null, { timeout: 8500 })
        const after = await page.evaluate(() => window.__test.hp)
        const { trusted, paints, states, gesture } = await page.evaluate(() => window.__paladinQCanvas)
        await writeFile(`${output}/${profile}-real-states.json`, JSON.stringify(states, null, 2) + '\n')
        assert.ok(trusted, 'Q must originate in a real player gesture')
        if (hero === 'crimson-paladin') assert.ok(after < before, 'Paladin still spends the original HP')
        const { manifest, manifestSHA256 } = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
        assert.equal(manifestSHA256, first.manifestSHA256)
        const direction = manifest.direction
        const activeStates = states.filter(state => state.specialDirection !== undefined)
        assert.ok(activeStates.length > 0 && activeStates.every(state => state.specialDirection === direction),
          'The real visual Q facing must remain the activation heading')
        const trace = [], ticks = new Set()
        for (const { file, args, tick, hp, specialDirection } of paints) {
          if (hero === 'crimson-paladin') assert.ok(hp < before, 'No Paladin Q cel before the real HP cost')
          assert.equal(specialDirection, direction, 'No ordinary basic cast may paint an authored Q cel')
          assert.ok(!ticks.has(tick), 'Exactly one body per observed Battle tick')
          ticks.add(tick)
          const index = manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
            entry.rect.every((value, i) => value === args[i]))
          assert.ok(index >= 0, 'Exact authored source rectangle')
          const { anchor, rect } = manifest.frames[index], scale = manifest.scale
          const expected = [-anchor[0] * scale, 4 - anchor[1] * scale, rect[2] * scale, rect[3] * scale]
          assert.ok(expected.every((value, i) => Math.abs(value - args[i + 4]) < 1e-5), 'Scaled from the single planted anchor')
          trace.push({ tick, index })
        }
        assert.deepEqual(errors, [])
        const distinctFrames = new Set(trace.map(sample => sample.index)).size
        const continuousAction = hasContinuousAction(trace, 12)
        const result = { profile, pass: distinctFrames === 12 && continuousAction, distinctFrames, trace,
          continuousAction, sourceVerified: true, manifestSHA256 }
        if (result.pass) {
          await page.screenshot({ path: `${output}/${profile}.png` })
          accepted = result
        } else attempts.push({ distinctFrames, trace, ...(sourceObservation ? {gesture, requests} : {}) })
      } catch (error) {
        const observed = await context.pages()[0]?.evaluate(() => ({
          mode: window.__test?.mode, time: window.__test?.time, position: window.__test?.position,
          aim: window.__test?.heroSpecialAimDirection, ready: window.__test?.heroSpecialCanvasReady, bearings: window.__paladinQCanvas?.bearings,
          decoded: window.__paladinQCanvas?.decoded.length,
        })).catch(() => undefined)
        attempts.push({ error: String(error), errors, observed, ...(sourceObservation ? {requests} : {}) })
      } finally {
        await boundedBrowserOperation('close ordinary Q context', () => context.close(), 4500).catch(() => {})
      }
    }
    results.push({ ...(accepted ?? { profile, pass: false }), attempts })
    console.log(JSON.stringify(results.at(-1)))
  }
} finally {
  await boundedBrowserOperation('close ordinary Q browser', () => browser.close(), 4500).catch(() => {})
  await writeFile(`${output}/report.json`, JSON.stringify({ provisional: true, ...checkout, results }, null, 2) + '\n')
  const records = results.map(result => ({
    ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, profile: result.profile, action: 'q',
    direction: heading, pass: result.pass, distinctFrames: result.distinctFrames ?? 0,
    wholeFrame: result.pass, controlsVerified: result.pass, sourceVerified: result.sourceVerified ?? false,
    manifestSHA256: result.manifestSHA256, continuousAction: result.continuousAction ?? false,
  }))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
}
process.exitCode = results.length === profiles.length && results.every(test => test.pass) ? 0 : 1

async function crossWithControls(page, context, touch, distance, aim, allowDash = true, reactive) {
  const origin = await page.evaluate(() => window.__test.position)
  const dx = -aim[0], dy = -aim[1], length = Math.hypot(dx, dy)
  const keys = [dx < 0 ? 'ArrowLeft' : dx > 0 ? 'ArrowRight' : null,
    dy < 0 ? 'ArrowUp' : dy > 0 ? 'ArrowDown' : null].filter(Boolean)
  let stop
  try {
    if (touch && reactive) {
      const contact = nativeBasicJoystickContact(await page.evaluate(sampleTerminalJoystick), dx / length, dy / length)
      if (contact === null) return
      assert.ok(contact, 'Expected a verified active ordinary Battle joystick')
      const session = await context.newCDPSession(page)
      let touching = false
      const interrupted = async error => /Must send a TouchStart first/.test(String(error)) &&
        terminalJoystickDeferred(await page.evaluate(sampleTerminalJoystick))
      stop = async () => {
        try { if (touching) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
        catch (error) { if (!await interrupted(error)) throw error }
        finally { await session.detach() }
      }
      try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{id: 1, ...contact.start}] })
        touching = true
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{id: 1, ...contact.move}] })
      } catch (error) { if (!await interrupted(error)) throw error; return }
    } else if (touch) {
      const stick = await page.getByTestId('es2-stick').boundingBox()
      assert.ok(stick)
      const session = await context.newCDPSession(page)
      stop = async () => {
        try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
        finally { await session.detach() }
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { id: 1, x: stick.x + stick.width * (.5 + .4 * dx / length), y: stick.y + stick.height * (.5 + .4 * dy / length) },
      ] })
      const dash = allowDash ? await page.getByTestId('es2-dash').boundingBox({ timeout: 1500 }) : null
      if (dash) await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { id: 1, x: stick.x + stick.width * (.5 + .4 * dx / length), y: stick.y + stick.height * (.5 + .4 * dy / length) },
        { id: 2, x: dash.x + dash.width / 2, y: dash.y + dash.height / 2 },
      ] })
    } else {
      stop = async () => { for (const key of keys) await page.keyboard.up(key) }
      for (const key of keys) await page.keyboard.down(key)
      if (allowDash) await page.keyboard.press('Space')
    }
    await page.waitForFunction(({ origin, distance, dx, dy, reactive }) => {
      const api = window.__test
      if (api.mode !== 'play') return true
      if (reactive && (document.querySelector('.world-event-panel,.relic-rewards') ||
          (() => {
            const sample = {mode:api.mode,aim:api.heroSpecialAimDirection,ready:api.heroSpecialCanvasReady,
              decoded:reactive.paths.every(path=>window.__paladinQCanvas.decoded.includes(path)),
              armed:!!document.querySelector('button[data-hero-special][data-ready="true"]'),tick:api.frames}
            return window.__nativeQStopsWalk(sample,reactive.aim) || !!reactive.canPauseOnce &&
              window.__nativeQColdWindow(window.__paladinQCanvas.aimSamples,reactive.aim,sample,false)
          })())) return true
      const { x, y } = api.position
      return (x-origin.x)*dx + (y-origin.y)*dy >= distance
    }, { origin, distance, dx: dx / length, dy: dy / length, reactive }, { timeout: 9000 })
  } finally { await stop?.() }
}


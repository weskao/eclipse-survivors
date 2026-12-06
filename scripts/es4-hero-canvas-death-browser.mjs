/** Approach a real loss through ordinary Battle; prove a visible exact death or the stock fallback. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasVisibleTerminalAction, proveCanvasCheckout, proveCanvasSource } from './es4-hero-canvas-evidence.mjs'
import { plainBattleUrl } from './es4-hero-canvas-ordinary-regress.mjs'

const target = plainBattleUrl(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
const hero = process.env.ES4_CANVAS_DEATH_HERO ?? 'wizard'
const direction = process.env.ES4_CANVAS_DEATH_DIRECTION ?? 'sw'
const baseline = process.env.ES4_CANVAS_DEATH_STOCK === '1'
const compass = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
assert.ok(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'].includes(hero))
assert.ok(compass.includes(direction))
const checkout = checkoutStamp()
const clip = '/docs/art-review/es4-hero-canvas/' + hero + '/death-' + direction + '/'
const deathRoot = '/docs/art-review/es4-hero-canvas/' + hero + '/death-'
const output = 'artifacts/es4-hero-canvas-death-' + hero + '-' + (baseline ? 'stock' : direction)
let source
if (baseline) await proveCanvasCheckout(target.origin, checkout)
else {
  source = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
  assert.equal(source.manifest.frames.length, 8)
}
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  headless: true,
})
const results = []
try {
  for (const touch of [false, true]) {
    const profile = touch ? 'portrait' : 'desktop'
    const ctx = await browser.newContext({
      viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
      isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 3 : 1,
    })
    const page = await ctx.newPage()
    const errors = []
    try {
      page.on('pageerror', e => errors.push(e.message))
      await page.route('**/*', route => new URL(route.request().url()).origin === target.origin
        ? route.continue() : route.abort())
      await page.addInitScript(({ clip, deathRoot }) => {
        const evidence = window.__terminalCanvasEvidence = {
          outcomeTick: null, revealTick: null, settledHp: null, pose: null,
          trustedInput: false, paints: [], wrongFacing: [],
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
              if (!path.startsWith(clip)) evidence.wrongFacing.push(path)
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
                  tick: state.frames, page: path.slice(clip.length), args, alpha: this.globalAlpha,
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
          if (state?.mode === 'result') {
            evidence.outcomeTick ??= state.frames
            evidence.settledHp ??= state.hp
            evidence.pose ??= state.heroVisualPose
            const dialog = document.querySelector('.es2-dialog-result')
            if (dialog?.getBoundingClientRect().height) evidence.revealTick ??= state.frames
          }
          if (evidence.revealTick === null) requestAnimationFrame(inspect)
        }
        requestAnimationFrame(inspect)
      }, { clip, deathRoot })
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
      await page.waitForFunction(() => window.__test?.mode === 'play')
      await approachThreat(page, ctx, touch, press)
      await page.waitForFunction(() => window.__terminalCanvasEvidence.revealTick !== null, null, { timeout: 18000 })
      const proof = await page.evaluate(() => window.__terminalCanvasEvidence)
      assert.equal(proof.settledHp, 0, 'A real loss must have depleted the original health')
      assert.equal(proof.pose, 'death')
      assert.ok(proof.trustedInput, 'Battle movement must be from genuine controller input')
      assert.deepEqual(proof.wrongFacing, [], 'Different authored facings cannot fill the requested slot')
      const pixels = []
      if (baseline) {
        assert.equal(proof.paints.length, 0, 'There is no authored art to credit in this run')
        assert.ok(proof.revealTick - proof.outcomeTick <= 1, 'Unregistered art must not delay the actual result')
      } else {
        const exact = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
        assert.equal(exact.manifestSHA256, source.manifestSHA256)
        const { manifest } = exact
        for (const sample of proof.paints) {
          const { tick, args } = sample
          const index = manifest.frames.findIndex(f => manifest.pages[f.page].file === sample.page &&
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
      await page.screenshot({ path: `${output}/${profile}-result.png` })
      results.push({ profile, pass: true, baseline, outcomeTick: proof.outcomeTick, dialogTick: proof.revealTick,
        manifestSHA256: source?.manifestSHA256, drawCount: proof.paints.length, pixels })
    } catch (e) {
      const observed = await page.evaluate(() => ({
        mode: window.__test?.mode, hp: window.__test?.hp, time: window.__test?.time, evidence: window.__terminalCanvasEvidence,
      })).catch(() => undefined)
      results.push({ profile, pass: false, error: String(e), observed, errors })
    } finally { await ctx.close() }
    console.log(JSON.stringify(results.at(-1)))
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({ ...checkout, hero, direction, baseline, results }, null, 2) + '\n')
  // The stock fallback sanity check is expressly ineligible for coverage.
  if (!baseline) {
    const records = results.map(r => ({
      ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, direction, action: 'death', profile: r.profile,
      pass: r.pass, wholeFrame: r.pass, controlsVerified: r.pass, sourceVerified: r.pass,
      continuousAction: r.pass, distinctFrames: new Set(r.pixels?.map(p => p.index)).size,
      manifestSHA256: r.manifestSHA256,
    }))
    await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
  }
}
process.exitCode = results.length === 2 && results.every(x => x.pass) ? 0 : 1

async function approachThreat(page, ctx, touch, press) {
  // These are the actual Battle inputs, not DEV HP or enemy positioning hooks.
  const axes = [[1,0,'ArrowRight'], [0,1,'ArrowDown'], [0,1,'ArrowDown'], [-1,0,'ArrowLeft']]
  const session = touch ? await ctx.newCDPSession(page) : null
  async function waitBattle(seconds, prior) {
    await page.waitForFunction(({ seconds, prior }) => window.__test?.mode !== 'play' ||
      !!document.querySelector('.world-event-panel') || window.__test.time >= prior + seconds,
      { seconds, prior }, { timeout: 16000 }).catch(e => { if (e.name !== 'TimeoutError') throw e })
  }
  try {
    for (let step = 0; step < 40; step++) {
      const mode = await page.evaluate(() => window.__test.mode)
      if (mode === 'result') return
      const choice = page.locator('button[data-world-choice]:visible:not(:disabled)').first()
      if (await choice.isVisible()) { await press(choice); continue }
      if (mode === 'level') {
        await press(page.locator('button.es2-choice:not([disabled]):visible').first())
        continue
      }
      assert.equal(mode, 'play', 'Unexpected state before the real terminal outcome')
      const [dx, dy, key] = axes[step % axes.length]
      const base = await page.evaluate(() => window.__test.time)
      if (session) {
        const box = await page.getByTestId('es2-stick').boundingBox()
        assert.ok(box, 'Actual mobile movement control must be visible')
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
          { id: 0, x: box.x + box.width * (.5 + .38*dx), y: box.y + box.height * (.5 + .38*dy) },
        ] })
      } else await page.keyboard.down(key)
      try { await waitBattle(.42, base) }
      finally {
        if (session) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        else await page.keyboard.up(key)
      }
      await waitBattle(4, base)
    }
  } finally { await session?.detach() }
}

// Compare real battle paints at identical phase/attack/progress, without moving either actor.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ids = ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph']
const id = process.env.BOSS_RIG_QA_ID ?? 'eclipse-seraph'
const phase = Number(process.env.BOSS_RIG_QA_PHASES ?? 2)
const width = Number(process.env.BOSS_RIG_QA_WIDTH ?? 390)
const mobile = width <= 480
const height = mobile ? 844 : 900
const modes = (process.env.BOSS_RIG_QA_ART_MODE ?? (phase === 2 && id !== 'infernal-titan'
  ? 'candidate,old,classic' : phase === 2 ? 'old,classic' : 'candidate,classic')).split(',')
const framingModes = (process.env.BOSS_RIG_FRAMING_MODES ?? 'original,center,fit').split(',')
assert.equal(framingModes[0], 'original')
assert.ok(framingModes.every(mode => ['original', 'center', 'fit'].includes(mode)))
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-framing'
assert.ok(ids.includes(id) && [1, 2, 3].includes(phase) && width >= 320)
assert.ok(modes.every(mode => ['candidate', 'old', 'classic'].includes(mode)))

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
const captures = []
try {
  await mkdir(output, { recursive: true })
  let matchAttack
  for (const mode of modes) for (const framing of framingModes) {
    const url = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
    if (process.env.BOSS_RIG_FRAMING_ISOLATION !== '1') url.searchParams.set('es4HeroRigQa', '1')
    url.searchParams.set('es4BossRigManualQa', '1')
    url.searchParams.set('es4BossFramingQa', framing)
    const page = await browser.newPage({
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
    })
    try {
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(enabled => localStorage.setItem('eclipse-survivors.accessibility.v1',
        JSON.stringify({ bossSkeletalAnimation: enabled, cameraShake: false })), mode === 'old')
      await page.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort())
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.es2-start').click({ timeout: 30000 })
      await page.waitForFunction(() => window.__test?.mode === 'play')
      const staged = await page.evaluate(({ id, phase, mode }) => mode === 'candidate'
        ? window.__test.stageBossRigCandidateQa(id, phase)
        : window.__test.stageBossRigQa(id, phase), { id, phase, mode })
      if (process.env.BOSS_RIG_FRAMING_ISOLATION === '1') {
        assert.equal(staged, false)
        assert.equal(await page.evaluate(() => window.__test.bossRigQa), null)
        assert.deepEqual(errors, [])
        console.log('PASS: framing flag has no effect without the main DEV QA route')
        break
      }
      assert.equal(staged, true)
      const result = await page.evaluate(({ id, phase, renderer, matchAttack }) => new Promise((resolve, reject) => {
        const poses = ['windup', 'attack', 'recover']
        const picked = {}
        const extremes = {}
        const api = window.__test
        let attack = matchAttack
        let last
        let next
        const timer = setTimeout(() => {
          cancelAnimationFrame(next)
          reject(new Error('Missing paired battle paint: ' + JSON.stringify({ id, phase, renderer, attack, last, poses: Object.keys(picked) })))
        }, 50000)
        const collect = () => {
          const f = api.bossRigQa
          if (f?.id === id && f.phase === phase && f.renderer === renderer && f.framing) {
            last = f
            if (f.pose === 'windup' && f.attackId && !attack) attack = f.attackId
            if (attack && f.attackId === attack && poses.includes(f.pose)) {
              const b = f.framing.rigEnvelope
              if (b) {
                const margins = [b.left, f.framing.viewport.width - b.right, b.top, f.framing.viewport.height - b.bottom]
                extremes[f.pose] = margins.map((m, i) => Math.min(m, extremes[f.pose]?.[i] ?? Infinity))
              }
              if (!picked[f.pose] && f.progress >= .45 && f.progress <= .60)
                picked[f.pose] = { frame: f, png: document.querySelector('#game').toDataURL('image/png') }
            }
            if (poses.every(pose => picked[pose]) && (f.pose !== 'recover' || f.progress >= .85)) {
              clearTimeout(timer)
              resolve({ attack, picked, extremes })
              return
            }
          }
          next = requestAnimationFrame(collect)
        }
        next = requestAnimationFrame(collect)
      }), { id, phase, renderer: mode === 'classic' ? 'phase-atlas' : 'pixi-rig', matchAttack })
      matchAttack ??= result.attack
      const frames = {}
      for (const [pose, { frame, png }] of Object.entries(result.picked)) {
        assert.deepEqual(frame.framing.viewport, { width, height })
        assert.equal(frame.attackId, matchAttack)
        assert.equal(!!frame.framing.rigEnvelope, mode !== 'classic')
        const file = mode + '-' + framing + '-' + pose + '.png'
        await writeFile(join(output, file), Buffer.from(png.split(',')[1], 'base64'))
        frames[pose] = { file, ...frame }
      }
      const original = captures.find(run => run.mode === mode && run.framing === 'original')
      if (original) for (const [pose, frame] of Object.entries(frames)) {
        const o = original.frames[pose]
        // Compare the same attack, approximately midpoint. Minor drift may come from motion.
        const z = framing === 'fit' ? Math.min(1, width / 680) : 1
        const cx = width / 2, cy = height * .53
        assert.equal(frame.framing.zoom, z)
        const expectedX = cx + (o.framing.origin.x - cx - Math.min(165, width * .16)) * z
        const expectedY = cy + (o.framing.origin.y - cy) * z
        assert.ok(Math.abs(expectedX - frame.framing.origin.x) < 14, pose)
        assert.ok(Math.abs(expectedY - frame.framing.origin.y) < 14, pose)
        assert.equal(frame.rigDrawSizePx, o.rigDrawSizePx == null ? null : o.rigDrawSizePx * z)
        if (framing === 'fit' && mode !== 'classic' && mobile)
          assert.ok(result.extremes[pose].every(margin => margin >= 0), pose + ': ' + result.extremes[pose])
      }
      assert.deepEqual(errors, [])
      captures.push({ mode, framing, frames, minQuadMargins: result.extremes })
      console.log(`PASS: ${id} P${phase} ${width}px ${mode} ${framing} ${matchAttack}`)
    } catch (error) {
      await page.screenshot({ path: join(output, mode + '-' + framing + '-failed.png') }).catch(() => {})
      throw error
    } finally { await page.close() }
  }
  await writeFile(join(output, 'evidence.json'), JSON.stringify({ status: 'QA_PENDING', id, phase, width, height,
    meaning: 'Margins [left,right,top,bottom] are conservative sprite quad envelopes, not silhouette bounds.',
    captures }, null, 2) + '\n')
} finally { await browser.close() }

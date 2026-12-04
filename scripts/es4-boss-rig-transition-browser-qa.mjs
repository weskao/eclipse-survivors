// Drive actual controller HP thresholds on the same live encounter. The fixture
// does not substitute poses or render paths, and runs only in the development scene.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-transitions'
const bosses = ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph']
const targets = process.env.BOSS_RIG_QA_ID ? [process.env.BOSS_RIG_QA_ID] : bosses
assert.ok(targets.every(id => bosses.includes(id)))
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
const results = []
const experimental = process.env.BOSS_RIG_TRANSFORM_QA === '1'
const missing = process.env.BOSS_RIG_TRANSFORM_MISSING === '1'
const entry = process.env.BOSS_RIG_ENTRY_QA === '1'
const missingEntry = process.env.BOSS_RIG_ENTRY_MISSING === '1'
const portrait = process.env.BOSS_RIG_QA_VIEWPORT === 'portrait'
await mkdir(output, { recursive: true })
try {
  for (const id of targets) {
    const page = await browser.newPage({ viewport: portrait ? { width: 390, height: 844 } : { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())
    const url = new URL(base)
    for (const [key, value] of Object.entries({ showcase: '1', es2BossArtQa: id, bossPhaseVideoQa: '1', es4HeroRigQa: '1', es4BossRigManualQa: '1' }))
      url.searchParams.set(key, value)
    if (experimental) url.searchParams.set('es4BossTransformQa', '1')
    if (entry) url.searchParams.set('es4BossEntryRigQa', '1')
    if (missingEntry) await page.route('**/candidates/rigs/**/phase-2/torso.webp', route => route.abort())
    if (missing) await page.route('**/candidates/rigs/**/phase-3/*.webp', route => route.abort())
    try {
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.es2-start').click({ timeout: 30000 })
      await page.waitForFunction(() => window.__test?.mode === 'play')
      assert.equal(await page.evaluate(id => window.__test.stageBossRigCandidateQa(id, 1), id), true)
      const first = await page.waitForFunction(({ id, waitEntry, waitFinal }) => {
        const f = window.__test?.bossRigQa
        return f?.id === id && f.phase === 1 && f.renderer === 'pixi-rig' &&
          (!waitEntry || f.entryTransitionReady) && (!waitFinal || f.finalTransitionReady) ? f : null
      }, { id, waitEntry: entry && !missingEntry, waitFinal: experimental && !missing }, { timeout: 35000 }).then(h => h.jsonValue())

      const phases = []
      for (const phase of [2, 3]) {
        assert.equal(await page.evaluate(p => window.__test.captureBossPhase(p), phase), true)
        const transform = await page.waitForFunction(({ id, phase }) => {
          const f = window.__test?.bossRigQa
          return f?.id === id && f.phase === phase && f.pose === 'transform' ? f : null
        }, { id, phase }, { timeout: 8000 }).then(h => h.jsonValue())
        const rigExpected = phase === 2 ? entry && !missingEntry : experimental && !missing
        const expected = rigExpected ? 'pixi-rig' : 'phase-atlas'
        assert.equal(transform.renderer, expected, `${id} P${phase} first visible transform frame`)
        assert.equal(transform.eligible, expected === 'pixi-rig')
        let sample
        if (expected === 'pixi-rig') {
          sample = await page.waitForFunction(({ id, phase }) => {
            const f = window.__test?.bossRigQa
            if (f?.id !== id || f.phase !== phase || f.pose !== 'transform' ||
                f.progress < .35 || f.progress > .7 || f.renderer !== 'pixi-rig') return null
            const canvas = document.querySelector('canvas')
            return { receipt: f, png: canvas?.toDataURL('image/png') }
          }, { id, phase }, { timeout: 5000 }).then(h => h.jsonValue())
          assert.ok(sample.png?.startsWith('data:image/png;base64,'))
          await writeFile(output + '/' + id + '-phase-' + phase + '-reveal.png', Buffer.from(sample.png.split(',')[1], 'base64'))
        }
        const steady = await page.waitForFunction(({ id, phase, frame }) => {
          const f = window.__test?.bossRigQa
          return f?.id === id && f.phase === phase && f.frame > frame && f.pose && f.pose !== 'transform' ? f : null
        }, { id, phase, frame: transform.frame }, { timeout: 25000 }).then(h => h.jsonValue())
        assert.equal(steady.renderer, expected, 'The first-frame renderer choice must survive into the steady pose')
        phases.push({ phase, transform, steady, sample: sample?.receipt })
      }
      assert.deepEqual(errors, [])
      results.push({ id, first, phases })
      console.log(`PASS: ${id} preserved the configured render path through real P1→P2→P3 thresholds`)
    } finally { await page.close() }
  }
  await writeFile(output + '/evidence.json', JSON.stringify({
    status: 'QA_PENDING', description: 'Real encounter HP transitions. A render receipt is not visual approval.', experimental, missing, entry, missingEntry, portrait, results,
  }, null, 2) + '\n')
} finally { await browser.close() }

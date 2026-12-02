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
await mkdir(output, { recursive: true })
try {
  for (const id of targets) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())
    const url = new URL(base)
    for (const [key, value] of Object.entries({ showcase: '1', es2BossArtQa: id, bossPhaseVideoQa: '1', es4HeroRigQa: '1' }))
      url.searchParams.set(key, value)
    try {
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.es2-start').click({ timeout: 30000 })
      await page.waitForFunction(() => window.__test?.mode === 'play')
      assert.equal(await page.evaluate(id => window.__test.stageBossRigCandidateQa(id, 1), id), true)
      const first = await page.waitForFunction(id => {
        const f = window.__test?.bossRigQa
        return f?.id === id && f.phase === 1 && f.renderer === 'pixi-rig' ? f : null
      }, id, { timeout: 35000 }).then(h => h.jsonValue())

      const phases = []
      for (const phase of [2, 3]) {
        assert.equal(await page.evaluate(p => window.__test.captureBossPhase(p), phase), true)
        const transform = await page.waitForFunction(({ id, phase }) => {
          const f = window.__test?.bossRigQa
          return f?.id === id && f.phase === phase && f.pose === 'transform' ? f : null
        }, { id, phase }, { timeout: 8000 }).then(h => h.jsonValue())
        assert.equal(transform.renderer, 'phase-atlas', 'Transform should paint the same Boss phase atlas')
        assert.equal(transform.eligible, false, 'Previous phase layers must not claim the transition')
        const steady = await page.waitForFunction(({ id, phase, frame }) => {
          const f = window.__test?.bossRigQa
          return f?.id === id && f.phase === phase && f.frame > frame && f.pose && f.pose !== 'transform' ? f : null
        }, { id, phase, frame: transform.frame }, { timeout: 25000 }).then(h => h.jsonValue())
        assert.equal(steady.renderer, 'phase-atlas', 'Preview must not silently activate a different phase')
        phases.push({ phase, transform, steady })
      }
      assert.deepEqual(errors, [])
      results.push({ id, first, phases })
      console.log(`PASS: ${id} held canonical render ownership through real P1→P2→P3 transitions`)
    } finally { await page.close() }
  }
  await writeFile(output + '/evidence.json', JSON.stringify({
    status: 'QA_PENDING', description: 'Real encounter HP transitions and canonical fallback only, not articulated transform approval.', results,
  }, null, 2) + '\n')
} finally { await browser.close() }

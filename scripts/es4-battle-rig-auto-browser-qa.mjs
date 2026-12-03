// Real Battle canvas QA: the URL itself selects the new art. Debug fixtures
// choose enemy kinds and boss HP thresholds but do not change renderer policy.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.env.PREVIEW_URL ?? 'http://localhost:5173/')
const portrait = process.env.BOSS_RIG_QA_VIEWPORT === 'portrait'
const ids = ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph']
const enemyKinds = ['slime', 'bat', 'goblin', 'golem', 'warlock', 'shadow-assassin', 'necromancer',
  'dark-archer', 'plague-carrier', 'shield-guardian', 'phantom', 'fire-imp', 'frost-wraith', 'berserker', 'crystal-sentinel']
const openBrowser = () => chromium.launch({ headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
const browser = await openBrowser()
const options = { viewport: portrait ? { width: 390, height: 844 } : { width: 1000, height: 720 },
  isMobile: portrait, hasTouch: portrait, reducedMotion: 'no-preference' }
const timeout = { timeout: 95000 }
async function begin(page, parameters, hero) {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => localStorage.setItem('eclipse-survivors.accessibility.v1',
    JSON.stringify({ bossSkeletalAnimation: false, cameraShake: false })))
  await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())
  const url = new URL(base)
  for (const [k, v] of Object.entries(parameters)) url.searchParams.set(k, v)
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  const start = page.locator('.es2-start')
  await start.waitFor({ state: 'visible', timeout: 30000 })
  if (hero) {
    const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
    if (!await card.isVisible()) await page.locator('[data-es2-expedition-navigation]').click()
    if (portrait) await card.tap()
    else await card.click()
    assert.equal(await card.getAttribute('aria-pressed'), 'true', hero)
  }
  await start.click()
  await page.waitForFunction(() => window.__test?.mode === 'play', undefined, timeout)
  return errors
}
try {
  if (process.env.ES4_AUTO_HERO_MATRIX === '1') {
    // Run against an unlocked DEV server to exercise the ordinary six-hero
    // character picker, not a direct state mutation.
    for (const hero of ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin']) {
      const page = await browser.newPage(options)
      try {
        const errors = await begin(page, { es4HeroRigQa: '1' }, hero)
        await page.waitForFunction(() => window.__test.battleRigQa?.hero, undefined, timeout)
        assert.deepEqual(errors, [])
        console.log('PASS: automatic hero rig', hero)
      } finally { await page.close() }
    }
  } else {
    const natural = await browser.newPage(options)
    const naturalErrors = await begin(natural, { es4HeroRigQa: '1' })
    await natural.waitForFunction(() => window.__test.battleRigQa?.hero === true &&
      Object.keys(window.__test.battleRigQa.enemies).length > 0, undefined, timeout)
    assert.equal(await natural.locator('[data-es4-boss-rig-panel]').evaluate(el => el.open), false)
    assert.equal(await natural.evaluate(() => window.__test.stageBattleRigCoverageQa()), false)
    assert.deepEqual(naturalErrors, [])
    await natural.close()
    const crowd = await browser.newPage(options)
    const crowdErrors = await begin(crowd, { es4HeroRigQa: '1', es4RigCoverageQa: '1' })
    assert.equal(await crowd.evaluate(() => window.__test.stageBattleRigCoverageQa()), true)
    const observed = await crowd.evaluate(async ({ kinds }) => {
      const seen = new Set()
      return await new Promise((resolve, reject) => {
        let raf
        const timer = setTimeout(() => { cancelAnimationFrame(raf); reject(Error('Missing ' + kinds.filter(k => !seen.has(k)))) }, 75000)
        const sample = () => {
          const receipt = window.__test.battleRigQa
          if (receipt) for (const k of Object.keys(receipt.enemies)) seen.add(k)
          if (kinds.every(k => seen.has(k))) { clearTimeout(timer); resolve([...seen]); return }
          raf = requestAnimationFrame(sample)
        }
        raf = requestAnimationFrame(sample)
      })
    }, { kinds: enemyKinds })
    assert.ok(enemyKinds.every(k => observed.includes(k)))
    assert.deepEqual(crowdErrors, [])
    console.log('PASS: real hero and all 15 ordinary/faction enemies; QA panel stayed closed')
    await crowd.close()

    for (const id of ids) {
      const page = await browser.newPage(options)
      const errors = await begin(page, { es4HeroRigQa: '1', showcase: '1', es2BossArtQa: id,
        bossPhaseVideoQa: '1', es4BossFramingQa: portrait ? 'fit' : 'center' })
      try {
        await page.evaluate(() => window.__test.showcaseBoss(1))
        for (const phase of [1, 2, 3]) {
          if (phase !== 1) assert.equal(await page.evaluate(p => window.__test.captureBossPhase(p), phase), true)
          const handle = await page.waitForFunction(({ id, phase }) => {
            const f = window.__test.bossRigQa
            return f?.id === id && f.phase === phase && f.renderer === 'pixi-rig' && f.battleMotion && f.pose !== 'transform'
              ? f : null
          }, { id, phase }, timeout)
          const frame = await handle.jsonValue()
          assert.equal(frame.enabled, false, 'URL must not change saved accessibility')
          assert.equal(frame.availability, phase !== 2 ? 'candidate-qa-pending'
            : id === 'infernal-titan' ? 'prototype-qa-pending' : 'p2-art-qa-pending')
          console.log('PASS:', id, 'P' + phase, frame.renderer)
        }
        assert.deepEqual(errors, [])
      } finally { await page.close() }
    }
    for (const parameters of [{}, { es4HeroRigQa: '0' }, { es4HeroRigQa: '1', es4BossRigManualQa: '1' }]) {
      const page = await browser.newPage(options)
      const errors = await begin(page, parameters)
      assert.equal(await page.evaluate(() => window.__test.battleRigQa), null)
      assert.equal(await page.evaluate(() => window.__test.bossRigAutoQa), false)
      assert.deepEqual(errors, [])
      await page.close()
    }
    const reduced = await browser.newPage({ ...options, reducedMotion: 'reduce' })
    const errors = await begin(reduced, { es4HeroRigQa: '1', showcase: '1', es2BossArtQa: 'frost-sovereign' })
    await reduced.evaluate(() => window.__test.showcaseBoss(1))
    await reduced.waitForFunction(() => window.__test.bossRigQa?.renderer === 'phase-atlas' && window.__test.bossRigQa.reduced, undefined, timeout)
    assert.deepEqual(await reduced.evaluate(() => window.__test.battleRigQa), { hero: false, enemies: {} })
    assert.deepEqual(errors, [])
    console.log('PASS: no-query, manual comparison and reduced-motion isolation')
  }
} finally { await browser.close() }

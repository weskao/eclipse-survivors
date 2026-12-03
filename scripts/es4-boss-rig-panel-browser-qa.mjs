import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
const target = new URL(base)
target.search = '?es4HeroRigQa=1'
const portrait = process.env.BOSS_RIG_QA_VIEWPORT === 'portrait'
const view = portrait ? { width: 390, height: 844 } : { width: 1280, height: 800 }
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
const errors = []
const requiredFrost = '/batch-72/frost-sovereign/phase-2/staff.webp'
async function open(block = false) {
  const page = await browser.newPage({ viewport: view, isMobile: portrait, hasTouch: portrait,
    deviceScaleFactor: portrait ? 2 : 1, reducedMotion: 'no-preference' })
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    return url.origin !== base.origin || (block && url.pathname.endsWith(requiredFrost)) ? route.abort() : route.continue()
  })
  await page.goto(target.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.es2-start').click({ timeout: 30000 })
  await page.locator('[data-es4-boss-rig-panel] summary').click()
  return page
}
function select(page, id, phase) {
  return Promise.all([
    page.locator('[data-es4-boss-rig-boss]').selectOption(id),
    page.locator('[data-es4-boss-rig-phase]').selectOption(String(phase)),
  ])
}
async function stage(page, id, phase, availability, renderer, baseline = false) {
  const before = await page.evaluate(() => window.__test.frames)
  await page.locator(baseline ? '[data-es4-boss-rig-baseline]' : '[data-es4-boss-rig-preview]').click()
  await page.waitForFunction(({ id, phase, availability, renderer, before }) => {
    const frame = window.__test?.bossRigQa
    return frame?.id === id && frame.phase === phase && frame.frame > before &&
      frame.renderer === renderer && frame.availability === availability && frame.pose !== 'transform'
  }, { id, phase, availability, renderer, before }, { timeout: 40000 })
}
const panelText = (page, expected, pending) => page.waitForFunction(({ expected, pending }) => {
  const result = document.querySelector('[data-es4-boss-rig-result]')?.textContent ?? ''
  return result.includes(expected) && result.includes('QA_PENDING') === pending
}, { expected, pending })
try {
  const page = await open()
  const png = process.env.BOSS_RIG_QA_SCREENSHOT
  await stage(page, 'eclipse-seraph', 1, 'candidate-qa-pending', 'pixi-rig')
  await panelText(page, 'P1', true)
  // Visit every P2 material in the same running renderer, then revisit the first.
  for (const id of ['eclipse-seraph', 'abyss-monarch', 'frost-sovereign', 'eclipse-seraph']) {
    await select(page, id, 2)
    await stage(page, id, 2, 'p2-art-qa-pending', 'pixi-rig')
    await panelText(page, 'P2', true)
    await page.waitForFunction(() => /高解析骨骼已繪製|Higher-resolution rig painted/.test(
      document.querySelector('[data-es4-boss-rig-result]')?.textContent ?? ''))
    if (png && id === 'frost-sovereign') await page.screenshot({ path: png })
    await stage(page, id, 2, 'phase-2-prototype', 'phase-atlas', true)
    await panelText(page, 'P2', false)
  }
  await select(page, 'infernal-titan', 2)
  assert.equal(await page.locator('[data-es4-boss-rig-preview]').isDisabled(), true)
  await stage(page, 'infernal-titan', 2, 'phase-2-prototype', 'phase-atlas', true)
  await select(page, 'abyss-monarch', 3)
  await stage(page, 'abyss-monarch', 3, 'candidate-qa-pending', 'pixi-rig')
  assert.equal(new URL(page.url()).search, '?es4HeroRigQa=1')
  await page.goto(new URL('/', base).href, { waitUntil: 'domcontentloaded' })
  await page.locator('.es2-start').click({ timeout: 30000 })
  await page.waitForFunction(() => window.__test?.mode === 'play')
  assert.equal(await page.locator('[data-es4-boss-rig-panel]').count(), 0)
  await page.close()

  const missing = await open(true)
  await select(missing, 'frost-sovereign', 2)
  const failed = missing.waitForEvent('requestfailed', {
    predicate: request => new URL(request.url()).pathname.endsWith(requiredFrost), timeout: 35000,
  })
  await stage(missing, 'frost-sovereign', 2, 'p2-art-qa-pending', 'phase-atlas')
  await failed
  await panelText(missing, 'P2', true)
  await stage(missing, 'frost-sovereign', 2, 'phase-2-prototype', 'phase-atlas', true)
  await panelText(missing, 'P2', false)
  assert.deepEqual(errors, [])
  console.log(`PASS: ${portrait ? 'portrait' : 'desktop'} single-query panel: three live P2 variants, repeat visit, classic comparison, missing-staff fallback, existing P1/P3, route isolation.`)
} finally {
  await browser.close()
}

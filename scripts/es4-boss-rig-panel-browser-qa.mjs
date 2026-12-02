import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
const target = new URL(base)
target.searchParams.set('es4HeroRigQa', '1')
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())
  await page.goto(target.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.es2-start').click({ timeout: 30000 })
  await page.locator('[data-es4-boss-rig-panel] summary').click()
  await page.locator('[data-es4-boss-rig-preview]').click()
  await page.waitForFunction(() => {
    const frame = window.__test?.bossRigQa
    return frame?.id === 'eclipse-seraph' && frame.phase === 1 && frame.renderer === 'pixi-rig'
  }, null, { timeout: 35000 })
  await page.waitForFunction(() => document.querySelector('[data-es4-boss-rig-result]')?.textContent.includes('QA_PENDING'))
  if (process.env.BOSS_RIG_QA_SCREENSHOT) await page.screenshot({ path: process.env.BOSS_RIG_QA_SCREENSHOT })
  await page.locator('[data-es4-boss-rig-phase]').selectOption('2')
  assert.equal(await page.locator('[data-es4-boss-rig-preview]').isDisabled(), true)
  await page.locator('[data-es4-boss-rig-boss]').selectOption('abyss-monarch')
  await page.locator('[data-es4-boss-rig-phase]').selectOption('3')
  await page.locator('[data-es4-boss-rig-preview]').click()
  await page.waitForFunction(() => {
    const frame = window.__test?.bossRigQa
    return frame?.id === 'abyss-monarch' && frame.phase === 3 && frame.renderer === 'pixi-rig'
  }, null, { timeout: 35000 })
  await page.goto(base.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.es2-start').click({ timeout: 30000 })
  await page.waitForFunction(() => window.__test?.mode === 'play')
  assert.equal(await page.locator('[data-es4-boss-rig-panel]').count(), 0)
  assert.deepEqual(errors, [])
  console.log('PASS: exact DEV query stages a real Pixi candidate from the controls; absent without query.')
} finally {
  await browser.close()
}

// Real Battle paint for the independent P2 high-resolution material variant.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const id = process.env.BOSS_RIG_QA_ID ?? 'abyss-monarch'
assert.ok(['abyss-monarch', 'eclipse-seraph', 'frost-sovereign'].includes(id))
const url = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
const mobile = process.env.BOSS_RIG_QA_VIEWPORT === 'portrait'
const mode = process.env.BOSS_RIG_QA_ART_MODE ?? 'candidate'
assert.ok(['candidate', 'old', 'classic', 'missing', 'reduced'].includes(mode))
const variant = ['candidate', 'missing', 'reduced'].includes(mode)
const rig = ['candidate', 'old'].includes(mode)
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-abyss-p2-art'
const back = id === 'eclipse-seraph' ? 'robe-back' : 'cloak-back'
const required = ['/batch-71/' + id + '/phase-2/' + back + '.webp', '/batch-72/' + id + '/phase-2/torso.webp']
if (id === 'abyss-monarch') for (const side of ['left', 'right'])
  required.push('/batch-79/abyss-monarch/phase-2/robe-' + side + '.webp')
if (id === 'frost-sovereign') required.push('/batch-72/frost-sovereign/phase-2/staff.webp')
const missingPart = required.at(-1)
const attackId = id === 'eclipse-seraph' ? 'void-fan' : id === 'frost-sovereign' ? 'glacial-ring' : 'shadow-cross'
url.searchParams.set('es4HeroRigQa', '1')
if (variant) url.searchParams.set('es4BossP2ArtQa', '1')
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
try {
  await mkdir(output, { recursive: true })
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
    reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
  })
  if (mode === 'old' || mode === 'missing') await page.addInitScript(() =>
    localStorage.setItem('eclipse-survivors.accessibility.v1', JSON.stringify({ bossSkeletalAnimation: true })))
  const errors = [], loaded = [], failed = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    const path = new URL(response.url()).pathname
    if (response.ok() && required.some(p => path.endsWith(p))) loaded.push(path)
  })
  page.on('requestfailed', request => {
    const path = new URL(request.url()).pathname
    if (required.some(p => path.endsWith(p))) failed.push(path)
  })
  await page.route('**/*', route => {
    const request = new URL(route.request().url())
    return request.origin !== url.origin || (mode === 'missing' && request.pathname.endsWith(missingPart))
      ? route.abort() : route.continue()
  })
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.es2-start').click({ timeout: 30000 })
  await page.waitForFunction(() => window.__test?.mode === 'play')
  const blocked = mode === 'missing' ? page.waitForEvent('requestfailed',
    { predicate: request => new URL(request.url()).pathname.endsWith(missingPart), timeout: 30000 }) : null
  assert.equal(await page.evaluate(id => window.__test.stageBossRigQa(id, 2), id), true)
  if (blocked) await blocked
  const captures = []
  const poses = rig ? ['move', 'windup', 'attack', 'recover'] : ['windup']
  for (const pose of poses) {
    const result = await page.waitForFunction(({ id, pose, rig, attackId }) => {
      const f = window.__test.bossRigQa
      if (f?.id !== id || f.phase !== 2 || f.pose !== pose || f.renderer !== (rig ? 'pixi-rig' : 'phase-atlas')) return null
      if (rig && pose !== 'move' && (f.attackId !== attackId || f.progress < .44 || f.progress > .73)) return null
      return { f, png: document.querySelector('#game').toDataURL('image/png') }
    }, { id, pose, rig, attackId }, { timeout: 50000 }).then(handle => handle.jsonValue())
    const { f, png } = result
    assert.equal(f.availability, variant ? 'p2-art-qa-pending' : 'phase-2-prototype')
    assert.equal(f.enabled, mode === 'old' || mode === 'missing')
    assert.equal(f.reduced, mode === 'reduced')
    assert.equal(f.rigDrawSizePx, rig ? 285.6 : null)
    assert.ok(png?.startsWith('data:image/png;base64,'))
    const file = mode + '-' + pose + '.png'
    await writeFile(join(output, file), Buffer.from(png.split(',')[1], 'base64'))
    captures.push({ file, receipt: f })
  }
  if (mode === 'candidate') assert.ok(required.every(p => loaded.some(path => path.endsWith(p))))
  if (mode === 'missing') assert.ok(failed.some(path => path.endsWith(missingPart)))
  if (!variant || mode === 'reduced') assert.deepEqual(loaded, [])
  assert.deepEqual(errors, [])
  await writeFile(join(output, 'evidence.json'), JSON.stringify({ status: 'QA_PENDING', mobile, mode, captures, loaded, failed }, null, 2) + '\n')
  console.log(`PASS: ${id} P2 ${mode}, ${mobile ? 'portrait' : 'desktop'}, ${captures.length} actual Battle paints`)
} finally { await browser.close() }

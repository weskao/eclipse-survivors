import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
target.searchParams.set('es4HeroRigQa', '1')
target.searchParams.set('es4BossRigManualQa', '1')
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-qa'
const ids = ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph']
const views = [
  ['desktop', 1440, 900, false],
  ['portrait', 390, 844, true],
  ['landscape', 844, 390, true],
]
const storageKey = 'eclipse-survivors.accessibility.v1'
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const captures = []
const checks = []
await mkdir(output, { recursive: true })

async function battle(view, enabled, reduced = false, url = target, abortRigAsset = false) {
  const [, width, height, mobile] = view
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  try {
    // A fresh profile still uses the actual persisted settings controller.
    await context.addInitScript(([key, value]) => {
      if (value) localStorage.setItem(key, JSON.stringify({ bossSkeletalAnimation: true, reducedMotion: 'system' }))
    }, [storageKey, enabled])
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    if (abortRigAsset) await page.route('**/batch-39/abyss-monarch/phase-2/head.webp', route => route.abort())
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.locator('.es2-start').click({ timeout: 30000 })
    await page.waitForFunction(() => window.__test?.mode === 'play', null, { timeout: 30000 })
    await page.locator('.es2-hud--active').waitFor({ state: 'visible' })
    return { context, page, errors }
  } catch (error) {
    await context.close()
    throw error
  }
}

async function stage(page, id, phase) {
  const before = await page.evaluate(([id, phase]) => {
    const api = window.__test
    if (!api.stageBossRigQa(id, phase)) throw new Error('Unable to stage live encounter: ' + id + ' phase ' + phase)
    return api.frames
  }, [id, phase])
  await page.waitForFunction(([id, phase, before]) => {
    const frame = window.__test?.bossRigQa
    return frame?.id === id && frame.phase === phase && frame.frame > before
  }, [id, phase, before], { timeout: 30000 })
}

async function paint(page, expected) {
  return await (await page.waitForFunction(renderer => {
    const frame = window.__test?.bossRigQa
    return frame?.renderer === renderer ? frame : false
  }, expected, { timeout: 30000 })).jsonValue()
}

try {
  for (const view of views) {
    const [name] = view
    for (const id of ids) {
      const { context, page, errors } = await battle(view, true)
      try {
        for (const phase of [1, 2, 3]) {
          await stage(page, id, phase)
          const renderer = phase === 2 ? 'pixi-rig' : 'phase-atlas'
          const frame = await paint(page, renderer)
          assert.equal(frame.id, id)
          assert.equal(frame.phase, phase)
          assert.equal(frame.eligible, phase === 2)
          assert.equal(frame.availability, phase === 2 ? 'phase-2-prototype' : 'not-wired')
          assert.equal(frame.rigDrawSizePx, phase === 2 ? 255 * 1.12 : null)
          assert.equal(frame.enabled, true)
          assert.equal(frame.reduced, false)
          const filename = id + '-p' + phase + '-' + name + '.png'
          await page.locator('#game').screenshot({ path: output + '/' + filename, animations: 'disabled' })
          captures.push({ viewport: name, file: filename, ...frame })
        }
        assert.deepEqual(errors, [], id + ' ' + name + ': uncaught page errors')
        console.log('PASS: ' + id + ' / ' + name + ': P2 real Pixi, P1/P3 canonical atlas')
      } catch (error) {
        await page.screenshot({ path: output + '/' + id + '-' + name + '-failed.png' }).catch(() => {})
        throw error
      } finally {
        await context.close()
      }
    }
  }

  for (const [label, enabled, reduced, abortRigAsset] of [
    ['default-off', false, false, false],
    ['reduced-motion', true, true, false],
    ['required-texture-unavailable', true, false, true],
  ]) {
    const { context, page, errors } = await battle(views[0], enabled, reduced, target, abortRigAsset)
    try {
      let failedTexture
      if (abortRigAsset) failedTexture = page.waitForEvent('requestfailed', {
        predicate: request => new URL(request.url()).pathname.endsWith('/batch-39/abyss-monarch/phase-2/head.webp'),
        timeout: 30000,
      })
      await stage(page, ids[0], 2)
      if (failedTexture) await failedTexture
      const frame = await paint(page, 'phase-atlas')
      assert.equal(frame.enabled, enabled)
      assert.equal(frame.reduced, reduced)
      assert.equal(frame.eligible, enabled && !reduced)
      assert.equal(frame.availability, 'phase-2-prototype')
      assert.deepEqual(errors, [], label + ': uncaught page errors')
      checks.push({ label, ...frame })
      console.log('PASS: ' + label + ' retains canonical atlas')
    } finally {
      await context.close()
    }
  }

  const toggled = await battle(views[0], false)
  try {
    const { page } = toggled
    async function changeSwitch(expected) {
      await page.locator('.es2-hud--active [data-es2-settings]').click()
      const button = page.getByTestId('es2-boss-skeletal-animation')
      assert.equal(await button.getAttribute('aria-checked'), String(!expected))
      await button.click()
      assert.equal(await button.getAttribute('aria-checked'), String(expected))
      await page.locator('.es2-dialog-preferences .es2-close').click()
      assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).bossSkeletalAnimation, storageKey), expected)
    }
    await stage(page, ids[0], 2)
    assert.equal((await paint(page, 'phase-atlas')).enabled, false)
    await changeSwitch(true)
    assert.equal((await paint(page, 'pixi-rig')).enabled, true)
    await changeSwitch(false)
    assert.equal((await paint(page, 'phase-atlas')).enabled, false)
    assert.deepEqual(toggled.errors, [], 'live toggle: uncaught page errors')
    checks.push({ label: 'live-settings-toggle-and-persistence' })
    console.log('PASS: switching on and off updates live ownership and saved preference')
  } finally {
    await toggled.context.close()
  }

  const normal = new URL(target)
  normal.searchParams.delete('es4HeroRigQa')
  const { context, page } = await battle(views[0], true, false, normal)
  try {
    assert.deepEqual(await page.evaluate(id => [
      window.__test.stageBossRigQa(id, 2), window.__test.bossRigQa,
    ], ids[0]), [false, null])
    checks.push({ label: 'no-query-no-debug-staging' })
  } finally {
    await context.close()
  }

  assert.equal(captures.length, 36)
  await writeFile(output + '/evidence.json', JSON.stringify({
    status: 'QA_PENDING',
    note: 'Live DEV render ownership only; no native density, geometry, joint, or visual approval.',
    captures, checks,
  }, null, 2) + '\n')
} finally {
  await browser.close()
}

import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { runHallProfiles } from './hall-profile-runner.mjs'

// Same loaded game and archive used by a player. Only discoveries are seeded.
const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
target.searchParams.set('es4HeroRigQa', '1')
const output = process.env.MONSTER_CATALOG_QA_OUTPUT ?? 'artifacts/es4-monster-catalog'
const requireDedicated = process.env.MONSTER_CATALOG_REQUIRE_DEDICATED === '1'
const requireAnimated = process.env.MONSTER_CATALOG_REQUIRE_ANIMATED === '1'
const animatedStems = new Set(['bolt', 'necromancer', 'dark-archer', 'fire-imp', 'frost-wraith', 'crystal-sentinel'])
const selectedProfiles = (process.env.MONSTER_CATALOG_QA_PROFILES ?? 'desktop,portrait,landscape').split(',')
const engines = (process.env.MONSTER_CATALOG_QA_ENGINES ?? 'chromium,webkit').split(',')
const reports = []
const enemies = {
  slime: 'pounce', bat: 'dive', goblin: 'jab', golem: 'slam', warlock: 'bolt',
  'shadow-assassin': 'shadow-assassin', necromancer: 'necromancer', 'dark-archer': 'dark-archer',
  'plague-carrier': 'plague-carrier', 'shield-guardian': 'shield-guardian', phantom: 'phantom',
  'fire-imp': 'fire-imp', 'frost-wraith': 'frost-wraith', berserker: 'berserker', 'crystal-sentinel': 'crystal-sentinel',
}
const profiles = [
  { id: 'desktop', width: 1280, height: 850, touch: false, reducedMotion: 'no-preference', locale: 'en' },
  { id: 'portrait', width: 390, height: 844, touch: true, reducedMotion: 'reduce', locale: 'zh-TW' },
  { id: 'landscape', width: 667, height: 375, touch: true, reducedMotion: 'no-preference', locale: 'en' },
]
await mkdir(output, { recursive: true })
for (const [name, driver] of Object.entries({ chromium, webkit })) {
  if (!engines.includes(name)) continue
  const launch = name === 'chromium' ? {
    headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  } : { headless: true }
  await runHallProfiles(driver, launch, profiles.filter(profile => selectedProfiles.includes(profile.id)), async (browser, { id, width, height, touch, reducedMotion, locale }) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion, locale })
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort())
      // This validates one checkout snapshot; another worker's edit must not
      // make Vite hot-reload and replace an in-progress dialog underneath it.
      await context.routeWebSocket(url => url.host === target.host && url.searchParams.has('token'), socket => socket.close())
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(enemyIds => {
        const skin = { knight: 'knight-default', ranger: 'ranger-default', wizard: 'wizard-default' }
        const profile = {
          version: 2, runs: 1, wins: 0, embers: 0, best: {}, achievements: [],
          recentRunIds: [], discoveredMonsters: Object.fromEntries(enemyIds.map(enemy => [enemy, 1])),
          discoveredAbilities: [], heroesPlayed: [], upgrades: { power: 0, vitality: 0 },
          unlockedCosmetics: Object.values(skin), equippedCosmetics: skin,
        }
        localStorage.setItem('eclipse-survivors.emulator.demo-eclipse-survivors.guest.guest:eclipse-survivors.profile.v2', JSON.stringify(profile))
      }, Object.keys(enemies))
      await page.goto(target.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.es2-hall-links button').nth(2).click()
      const catalog = page.locator('[data-es2-archive-page="monsters"]')
      await catalog.waitFor()
      assert.equal(await catalog.locator('[data-monster-portrait]').count(), 15, name + '/' + id + ' discoveries')
      assert.equal(await catalog.locator('[data-monster-entry="boss"] [data-monster-portrait]').count(), 0)
      for (const [enemy, stem] of Object.entries(enemies)) {
        const entry = catalog.locator('[data-monster-entry="' + enemy + '"]')
        await entry.scrollIntoViewIfNeeded()
        const portrait = entry.locator('[data-monster-portrait][data-es2-image-state="loaded"]')
        await portrait.waitFor({ state: 'attached' })
        const portraitKey = node => node instanceof HTMLImageElement ? node.currentSrc : node.style.backgroundImage
        const expected = await portrait.evaluate(portraitKey)
        assert.ok(expected, enemy + ' decoded portrait')
        const info = entry.locator('[data-es2-card-info]')
        if (touch) await info.tap()
        else await info.click()
        const dialog = page.getByRole('dialog')
        const detail = dialog.locator('[data-monster-dossier-portrait] [data-monster-portrait][data-es2-image-state="loaded"]')
        await detail.waitFor({ state: 'attached' })
        assert.equal(await detail.evaluate(portraitKey), expected, enemy + ' portrait identity')
        const skill = dialog.locator('[data-monster-skill="' + stem + '"] img[data-es2-image-state="loaded"]')
        await skill.waitFor({ state: 'attached' })
        const art = await skill.evaluate(async node => {
          await node.decode()
          return { url: decodeURIComponent(node.currentSrc), width: node.naturalWidth, height: node.naturalHeight }
        })
        assert.ok(art.width > 0 && art.height > 0 && art.url.endsWith('.webp'), enemy + ' decoded skill WebP')
        assert.ok(!art.url.includes('/skill-icons/'), enemy + ' never uses a hero skill')
        assert.ok(reducedMotion !== 'reduce' || !art.url.endsWith('@3x-animated.webp'), enemy + ' uses still art')
        if (requireDedicated) {
          assert.match(art.url, new RegExp('/enemy-dossier/' + stem + '@3x(?:-animated)?\\.webp$'))
          assert.ok(art.width >= 132 && art.height >= 132, enemy + ' skill art covers 3× at 44 CSS px')
        }
        if (requireAnimated && animatedStems.has(stem)) {
          assert.equal(art.url.endsWith('@3x-animated.webp'), reducedMotion !== 'reduce', enemy + ' respects the profile motion setting')
        }
        await skill.evaluate(node => node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }))
        const skillVisible = await skill.evaluate(node => {
          const box = node.getBoundingClientRect()
          return node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
        })
        assert.ok(skillVisible, enemy + ' skill art reachable by scrolling the detail dialog')
        const bounds = await dialog.boundingBox()
        assert.ok(bounds && bounds.width <= width + 1 && bounds.height <= height + 1, enemy + ' detail fits ' + id)
        if (enemy === 'slime' || enemy === 'frost-wraith') await dialog.screenshot({ path: output + '/' + name + '-' + id + '-' + enemy + '.png' })
        const close = dialog.locator('.es2-close')
        if (touch) await close.tap()
        else await close.click()
        await dialog.waitFor({ state: 'hidden' })
      }
      assert.deepEqual(errors, [], [name, id].join('/'))
      reports.push({ name, browserVersion: browser.version(), profile: id, width, height, locale, enemies: 15, requireDedicated, requireAnimated })
      console.log('PASS ' + name + '/' + id + ' all 15 decoded portraits and matching skill dossiers')
    } finally { await context.close() }
  })
}
await writeFile(output + '/report.json', JSON.stringify(reports, null, 2))

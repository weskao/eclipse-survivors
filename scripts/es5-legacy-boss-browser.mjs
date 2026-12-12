// Run against the source-served ES5 edition. The legacy fallback normally
// yields to the named controller; exercise its real spawn, AI and Canvas
// body painter here without adding a production encounter or QA hook.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] } : {})
const out = process.env.EVIDENCE_DIR || '/tmp/es5-legacy-boss-review'
mkdirSync(out, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1350, height: 960 } })
  const failures = []
  page.on('pageerror', e => failures.push(e.message))
  await page.goto(new URL('manifest.webmanifest', process.env.DEV_URL || 'http://127.0.0.1:5208/').href)
  const report = await page.evaluate(async () => {
    const { createState, createHero } = await import('/src/game/state.ts')
    const { tickSpawning } = await import('/src/game/spawn.ts')
    const { tickEnemies } = await import('/src/game/enemies/ai.ts')
    const { step } = await import('/src/game/step.ts')
    const { hit } = await import('/src/game/combat.ts')
    const { drawCharacter } = await import('/src/game/render/characters.ts')
    const { loadArtwork } = await import('/src/game/art.ts')
    const { prepareLegacyBossArtwork, isLegacyBossArtworkReady, sampleLegacyBossArtwork } =
      await import('/src/game/render/legacy-boss-art.ts')
    const art = loadArtwork()
    const hooks = { offerUpgrades: () => {}, sfx: () => {}, message: () => {}, end: () => {},
      onLegacyBossSpawn: () => prepareLegacyBossArtwork(art.boss) }
    const s = createState(); s.W = 1140; s.H = 880; s.mode = 'play'; s.time = 2000; s.spawnT = 30
    s.hero = createHero('knight'); s.hero.hp = s.hero.max = 20000
    tickSpawning(s, .016, hooks)
    const actor = s.mobs.find(m => m.type === 'boss' && !m.bossArtId)
    if (!actor) throw Error('No actual legacy actor spawned')
    actor.x = 450; actor.y = 340 // controlled positioning only; regular legacy AI owns the actions
    for (let i = 0; i < 120 && !isLegacyBossArtworkReady(art.boss); i++) await new Promise(r => setTimeout(r, 100))
    if (!isLegacyBossArtworkReady(art.boss)) throw Error('At least one legacy source failed to decode')
    document.body.innerHTML = ''
    document.body.style = 'margin:0;background:#17131d;display:grid;grid-template-columns:repeat(4,1fr);gap:8px'
    const canvas = document.createElement('canvas')
    canvas.width = 1140; canvas.height = 880
    const ctx = canvas.getContext('2d'), originalDraw = ctx.drawImage
    let lastDraw
    ctx.drawImage = function (img, ...args) {
      if (args.length === 4 && args[2] > 100 && args[3] > 100) lastDraw = { img, args }
      return originalDraw.call(this, img, ...args)
    }
    const evidence = {}
    function paint() {
      lastDraw = undefined
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drawCharacter(ctx, s, art, {}, actor, 0, 0, false)
      const frame = sampleLegacyBossArtwork(art.boss, actor, s.worldClock, false)
      if (!frame || lastDraw?.img !== frame.image || evidence[frame.pose]) return
      const args = lastDraw.args
      const width = frame.image.naturalWidth ?? frame.image.width
      const height = frame.image.naturalHeight ?? frame.image.height
      evidence[frame.pose] = { ai: actor.ai?.state ?? null, attack: actor.ai?.attack ?? null, phase: actor.bossPhase || 1,
        nativeRatio: Math.min(width / args[2], height / args[3]) }
      const tile = document.createElement('canvas'); tile.width = 330; tile.height = 303
      const thumbnail = tile.getContext('2d')
      thumbnail.fillStyle = '#211b26'; thumbnail.fillRect(0, 0, tile.width, tile.height)
      thumbnail.drawImage(canvas, actor.x - 165, actor.y - 270, 330, 278, 0, 0, 330, 278)
      thumbnail.fillStyle = '#fcdfaa'; thumbnail.font = 'bold 16px system-ui'
      thumbnail.fillText(frame.pose + ' · ' + evidence[frame.pose].nativeRatio.toFixed(2) + '×', 9, 298)
      document.body.append(tile)
    }
    const tick = n => { for (let i = 0; i < n; i++) { s.worldClock += 1/60; tickEnemies(s, 1/60, hooks); paint() } }
    paint()
    s.hero.x = 1400; s.hero.y = 340
    tick(100)
    s.hero.x = actor.x + 110; s.hero.y = actor.y
    tick(160)
    hit(s, actor, actor.max * .45, hooks)
    tick(220)
    s.hero.x = actor.x + 900
    tick(150)
    hit(s, actor, 1, hooks); paint()
    hit(s, actor, 100000, hooks); paint()
    for (let i = 0; i < 25; i++) { step(s, 1/60, { x: 0, y: 0 }, hooks); paint() }
    return { evidence, finalHp: actor.hp }
  })
  console.log(JSON.stringify(report))
  assert.deepEqual(Object.keys(report.evidence).sort(), ['cast','defeat','fall','hurt','idle','recover','release','step-a','step-a-pass','step-b','step-b-pass','windup'])
  assert.ok(Object.values(report.evidence).every(row => row.nativeRatio >= 3))
  assert.equal(report.finalHp, 0)
  assert.deepEqual(failures, [])
  await page.screenshot({ path: out + '/controlled-native-legacy-boss.png', fullPage: true })
  writeFileSync(out + '/receipt.json', JSON.stringify(report, null, 2))
} finally { await browser.close() }

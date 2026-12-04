// Nonlethal real hit, actual canvas paint, and same-phase recovery in the DEV battle.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ids = ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph']
const id = process.env.BOSS_RIG_QA_ID ?? ids[0]
const phases = (process.env.BOSS_RIG_QA_PHASES ?? '1,2,3').split(',').map(Number)
assert.ok(phases.every(phase => [1, 2, 3].includes(phase)))
const portrait = process.env.BOSS_RIG_QA_VIEWPORT === 'portrait'
const reduced = process.env.BOSS_RIG_QA_REDUCED === '1'
const disabled = process.env.BOSS_RIG_HURT_DISABLED === '1'
const p2Material = process.env.BOSS_RIG_HURT_P2_MATERIAL === '1'
if (p2Material) assert.ok(phases.length === 1 && phases[0] === 2 && id !== 'infernal-titan')
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-hurt'
assert.ok(ids.includes(id))
const other = ids.find(value => value !== id)
const url = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
url.searchParams.set('es4HeroRigQa', '1')
url.searchParams.set('es4BossRigManualQa', '1')
if (!disabled) url.searchParams.set('es4BossHurtQa', '1')
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
const results = []
let page
try {
  await mkdir(output, { recursive: true })
  page = await browser.newPage({
    viewport: portrait ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: portrait, hasTouch: portrait, deviceScaleFactor: portrait ? 2 : 1,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => localStorage.setItem('eclipse-survivors.accessibility.v1',
    JSON.stringify({ bossSkeletalAnimation: true, reducedMotion: 'system' })))
  await page.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort())
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.es2-start').click({ timeout: 30000 })
  await page.waitForFunction(() => window.__test?.mode === 'play')
  const renderer = reduced ? 'phase-atlas' : 'pixi-rig'
  for (const phase of phases) {
    assert.equal(await page.evaluate(({ id, phase, p2Material }) => phase !== 2 || p2Material
      ? window.__test.stageBossRigCandidateQa(id, phase)
      : window.__test.stageBossRigQa(id, phase), { id, phase, p2Material }), true)
    if (disabled) {
      assert.equal(await page.evaluate(({ id, phase }) => window.__test.captureBossRigHurtQa(id, phase), { id, phase }), null)
      continue
    }
    const result = await page.evaluate(({ id, phase, other, renderer }) => new Promise((resolve, reject) => {
      const api = window.__test
      let next
      let shot
      let before
      let hurt
      let png
      let rejectedOther
      let rejectedPhase
      let rejectedDuplicate
      const timer = setTimeout(() => {
        cancelAnimationFrame(next)
        reject(new Error('No hurt/recovery paint: ' + JSON.stringify({ id, phase, before, shot, hurt, frame: api.bossRigQa })))
      }, 35000)
      const done = (value) => { clearTimeout(timer); resolve(value) }
      const collect = () => {
        const f = api.bossRigQa
        if (f?.id === id && f.phase === phase && f.renderer === renderer) {
          if (!shot && (id === 'infernal-titan' && phase === 2 ? f.pose === 'attack' : f.pose === 'move' || f.pose === 'idle')) {
            rejectedOther = api.captureBossRigHurtQa(other, phase)
            rejectedPhase = api.captureBossRigHurtQa(id, phase === 1 ? 2 : 1)
            shot = api.captureBossRigHurtQa(id, phase)
            if (shot) {
              before = f
              rejectedDuplicate = api.captureBossRigHurtQa(id, phase)
            }
          } else if (shot && f.frame > before.frame && f.pose === 'hurt') {
            if (!hurt || Math.abs(.52 - f.progress) + .05 < Math.abs(.52 - hurt.progress)) {
              hurt = f
              png = document.querySelector('#game').toDataURL('image/png')
            }
          } else if (hurt && f.frame > hurt.frame && f.pose && !['hurt', 'transform', 'death'].includes(f.pose)) {
            done({ before, hurt, recovered: f, shot, rejectedOther, rejectedPhase, rejectedDuplicate, png })
            return
          }
        }
        next = requestAnimationFrame(collect)
      }
      next = requestAnimationFrame(collect)
    }), { id, phase, other, renderer })
    const { png, ...evidence } = result
    assert.equal(result.rejectedOther, null)
    assert.equal(result.rejectedPhase, null)
    assert.equal(result.rejectedDuplicate, null)
    assert.ok(result.shot.before > result.shot.after && result.shot.after > 0)
    assert.equal(result.shot.poiseBreak, id === 'infernal-titan' && phase === 2)
    if (p2Material) for (const frame of [result.before, result.hurt, result.recovered]) {
      assert.equal(frame.availability, 'p2-art-qa-pending')
      assert.equal(frame.renderer, renderer)
    }
    assert.equal(result.hurt.pose, 'hurt')
    assert.equal(result.hurt.reduced, reduced)
    assert.equal(result.hurt.renderer, renderer)
    assert.equal(result.hurt.rigDrawSizePx === null, reduced)
    assert.ok(png?.startsWith('data:image/png;base64,'))
    const file = `${id}-p${phase}-hurt.png`
    await writeFile(join(output, file), Buffer.from(png.split(',')[1], 'base64'))
    results.push({ id, phase, file, ...evidence })
    console.log(`PASS: ${id} P${phase} real nonlethal hit and recovery; ${renderer}`)
  }
  assert.deepEqual(errors, [])
  await writeFile(join(output, 'evidence.json'), JSON.stringify({ status: 'QA_PENDING', portrait, reduced, disabled, p2Material, results }, null, 2) + '\n')
} catch (error) {
  await page?.screenshot({ path: join(output, 'failed.png') }).catch(() => {})
  throw error
} finally {
  await browser.close()
}

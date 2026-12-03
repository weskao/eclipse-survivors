import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
target.searchParams.set('es4HeroRigQa', '1')
const boss = process.env.BOSS_RIG_QA_BOSS ?? 'eclipse-seraph'
const profiles = {
  'eclipse-seraph': { slug: 'seraph', label: 'Seraph', missingPhase: 1,
    required: phase => '/batch-73/eclipse-seraph/phase-' + phase + '/robe-back.webp' },
  'abyss-monarch': { slug: 'abyss', label: 'Abyss Monarch', missingPhase: 3,
    required: phase => phase === 1 ? '/batch-75/abyss-monarch/phase-1/cloak-back.webp'
      : '/batch-78/abyss-monarch/phase-3/crescent-left.webp' },
  'infernal-titan': { slug: 'titan', label: 'Infernal Titan', missingPhase: 3, stepAfterCast: true,
    required: phase => '/batch-74/infernal-titan/phase-' + phase + '/waist.webp' },
  'frost-sovereign': { slug: 'frost', label: 'Frost Sovereign', missingPhase: 3,
    required: phase => '/batch-77/frost-sovereign/phase-' + phase + '/head.webp' },
}
assert.ok(Object.hasOwn(profiles, boss), 'Expected a wired DEV candidate')
const profile = profiles[boss]
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-' + profile.slug + '-candidate-qa'
const phases = [1, 3]
const poses = ['move', 'windup', 'attack', 'recover']
const mode = process.env.BOSS_RIG_QA_VIEWPORT ?? 'desktop'
assert.ok(mode === 'desktop' || mode === 'portrait', 'Expected desktop or portrait viewport')
const portrait = mode === 'portrait'
const viewport = portrait ? { width: 390, height: 844 } : { width: 1440, height: 900 }
const requiredPartPath = profile.required
const missingPartPhase = profile.missingPhase
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const evidence = { status: 'QA_PENDING', viewport: { mode, ...viewport }, boss, captures: [], checks: [] }
await mkdir(output, { recursive: true })

async function open({ reduced = false, missing = false } = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, isMobile: portrait, hasTouch: portrait,
    reducedMotion: reduced ? 'reduce' : 'no-preference' })
  if (missing) await page.route('**' + requiredPartPath(missingPartPhase), route => route.abort())
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(target.href, { waitUntil: 'domcontentloaded' })
  await page.locator('.es2-start').click({ timeout: 30000 })
  await page.waitForFunction(() => window.__test?.mode === 'play', null, { timeout: 30000 })
  return { page, errors }
}
async function stage(page, phase, candidate) {
  const before = await page.evaluate(([boss, phase, candidate]) => {
    const api = window.__test
    const started = candidate ? api.stageBossRigCandidateQa(boss, phase)
      : api.stageBossRigQa(boss, phase)
    if (!started) throw new Error('Cannot stage ' + boss + ' phase ' + phase)
    return api.frames
  }, [boss, phase, candidate])
  return before
}
async function receipt(page, phase, before, renderer, pose) {
  return await (await page.waitForFunction(([boss, phase, before, renderer, pose]) => {
    const info = window.__test?.bossRigQa
    if (info?.id !== boss || info.phase !== phase || info.frame <= before ||
        info.renderer !== renderer || (pose && info.pose !== pose)) return false
    // Capture the exact sampled Battle Canvas, without DOM overlays obscuring limbs.
    return { info, png: pose ? document.querySelector('#game').toDataURL('image/png') : null }
  }, [boss, phase, before, renderer, pose ?? null], { timeout: 40000 })).jsonValue()
}

try {
  for (const phase of phases) {
    const { page, errors } = await open()
    try {
      const classic = await receipt(page, phase, await stage(page, phase, false), 'phase-atlas')
      assert.equal(classic.info.availability, 'not-wired')
      const response = page.waitForEvent('response', { timeout: 30000,
        predicate: response => new URL(response.url()).pathname.endsWith(requiredPartPath(phase)) })
      const before = await stage(page, phase, true)
      assert.equal((await response).ok(), true, 'Pinned phase-specific required part was not fetched')
      // Continues to use the actual encounter clock, directional movement and real skill cycle.
      const sequence = profile.stepAfterCast ? ['windup', 'attack', 'recover', 'move'] : poses
      for (const pose of sequence) {
        if (pose === 'move' && profile.stepAfterCast) {
          // Titan reaches standoff during transformation. Retreat with ordinary
          // game input so this case observes a real walk after its actual cast.
          const x = await page.evaluate(() => window.__test?.position?.x)
          assert.ok(Number.isFinite(x))
          await page.keyboard.down('KeyA')
          try {
            await page.waitForFunction(x => window.__test?.position?.x < x - 65, x, { timeout: 10000 })
          } finally {
            await page.keyboard.up('KeyA')
          }
        }
        const { info, png } = await receipt(page, phase, before, 'pixi-rig', pose)
        const file = profile.slug + '-p' + phase + '-' + pose + '.png'
        await writeFile(output + '/' + file, Buffer.from(png.split(',')[1], 'base64'))
        assert.equal(info.availability, 'candidate-qa-pending')
        assert.equal(info.enabled, false)
        assert.equal(info.eligible, true)
        assert.equal(info.rigDrawSizePx, 255 * (phase === 1 ? 1 : 1.24))
        evidence.captures.push({ file, ...info })
      }
      const reset = await receipt(page, phase, await stage(page, phase, false), 'phase-atlas')
      assert.equal(reset.info.availability, 'not-wired')
      assert.deepEqual(errors, [])
      console.log('PASS: ' + profile.label + ' P' + phase + ' pinned recipe painted in DEV staging; ' + mode + ' clips captured')
    } finally {
      await page.close()
    }
  }
  for (const [label, reduced, missing] of [['reduced-motion', true, false], ['required-texture-unavailable', false, true]]) {
    const { page, errors } = await open({ reduced, missing })
    try {
      const failure = missing ? page.waitForEvent('requestfailed', { timeout: 30000,
        predicate: request => new URL(request.url()).pathname.endsWith(requiredPartPath(missingPartPhase)) }) : null
      const phase = missing ? missingPartPhase : 1
      const before = await stage(page, phase, true)
      if (failure) await failure
      const { info } = await receipt(page, phase, before, 'phase-atlas')
      assert.equal(info.availability, 'candidate-qa-pending')
      assert.equal(info.reduced, reduced)
      assert.equal(info.eligible, !reduced)
      assert.deepEqual(errors, [])
      evidence.checks.push({ label, ...info })
      console.log('PASS: ' + label + ' retains canonical P' + phase + ' atlas')
    } finally {
      await page.close()
    }
  }
  await writeFile(output + '/evidence.json', JSON.stringify(evidence, null, 2) + '\n')
} finally {
  await browser.close()
}

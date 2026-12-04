// Exercise real combat defeat on the same staged actor in Vite DEV. This is
// render/cleanup evidence, not art approval, and does not synthesize any pose.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const bosses = ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph']
const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
target.searchParams.set('es4HeroRigQa', '1')
target.searchParams.set('es4BossRigManualQa', '1')
target.searchParams.set('es4BossDeathQa', '1')
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-death'
const selected = process.env.BOSS_RIG_QA_ID ? [process.env.BOSS_RIG_QA_ID] : bosses
const phases = process.env.BOSS_RIG_QA_PHASE ? [Number(process.env.BOSS_RIG_QA_PHASE)] : [1, 2, 3]
const expectedRenderer = process.env.BOSS_RIG_QA_EXPECT_DEATH_RENDERER ?? 'phase-atlas'
const unavailable = process.env.BOSS_RIG_QA_DEATH_MISSING === '1'
const materialLifecycle = process.env.BOSS_RIG_QA_P2_MATERIAL_LIFECYCLE === '1'
const unavailableMaterial = process.env.BOSS_RIG_QA_P2_MATERIAL_MISSING
if (materialLifecycle) {
  assert.ok(phases.length === 1 && phases[0] === 2 && !selected.includes('infernal-titan'))
  for (const flag of ['bossPhaseVideoQa', 'es4BossEntryRigQa', 'es4BossP2ArtQa', 'es4BossEarlyDefeatRigQa'])
    target.searchParams.set(flag, '1')
}
const gate = process.env.BOSS_RIG_QA_DEFEAT_GATE
if (gate === 'early' || (!gate && (expectedRenderer === 'pixi-rig' || unavailable) && phases.some(phase => phase < 3))) {
  target.searchParams.set('es4BossEarlyDefeatRigQa', '1')
}
if (gate === 'final' || (!gate && (expectedRenderer === 'pixi-rig' || unavailable) && phases.includes(3))) {
  target.searchParams.set('es4BossDefeatRigQa', '1')
}
const viewportName = process.env.BOSS_RIG_QA_VIEWPORT ?? 'desktop'
const viewports = { desktop: { width: 1440, height: 900 }, portrait: { width: 390, height: 844 } }
assert.ok(selected.every(id => bosses.includes(id)), 'Unrecognized boss ID')
assert.ok(phases.every(phase => [1, 2, 3].includes(phase)), 'Use phase 1, 2 or 3')
assert.ok(['phase-atlas', 'pixi-rig'].includes(expectedRenderer), 'Expected death renderer must be phase-atlas or pixi-rig')
assert.ok(Object.hasOwn(viewports, viewportName), 'Use desktop or portrait viewport')
const mobile = viewportName === 'portrait'
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const results = []

async function battle(reduced, url = target) {
  const context = await browser.newContext({
    viewport: viewports[viewportName], isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  try {
    await context.addInitScript(() => localStorage.setItem('eclipse-survivors.accessibility.v1', JSON.stringify({
      bossSkeletalAnimation: true, reducedMotion: 'system',
    })))
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort())
    if (unavailable) for (const phase of phases) await page.route(`**/candidates/rigs/**/phase-${phase}/*.webp`, route => route.abort())
    if (unavailableMaterial) await page.route('**/candidates/rigs/batch-72/**/torso.webp', route => route.abort())
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.locator('.es2-start').click({ timeout: 30000 })
    await page.waitForFunction(() => window.__test?.mode === 'play', null, { timeout: 30000 })
    return { context, page, errors }
  } catch (error) {
    await context.close()
    throw error
  }
}

async function capture(id, phase, reduced) {
  const url = new URL(target)
  if (materialLifecycle) {
    url.searchParams.set('showcase', '1')
    url.searchParams.set('es2BossArtQa', id)
  }
  const { context, page, errors } = await battle(reduced, url)
  const label = `${id}-p${phase}-${viewportName}${reduced ? '-reduced' : ''}`
  try {
    assert.equal(await page.evaluate(() => typeof window.__test?.captureBossRigDeathQa), 'function',
      'Missing real-combat DEV fixture captureBossRigDeathQa(id, phase); no synthetic kill is substituted')
    const before = await page.evaluate(({ id, phase, reduced, materialLifecycle }) => {
      const api = window.__test
      const staged = materialLifecycle ? api.stageBossRigCandidateQa(id, 1)
        : !reduced && phase !== 2 ? api.stageBossRigCandidateQa(id, phase) : api.stageBossRigQa(id, phase)
      if (!staged) throw new Error(`Could not stage ${id} phase ${phase}`)
      return api.frames
    }, { id, phase, reduced, materialLifecycle })
    let materialEntry
    if (materialLifecycle) {
      const shouldPaint = !reduced && !unavailable && !unavailableMaterial
      await page.waitForFunction(({ id, shouldPaint }) => {
        const f = window.__test.bossRigQa
        return f?.id === id && f.phase === 1 && (!shouldPaint || f.entryTransitionReady)
      }, { id, shouldPaint }, { timeout: 35000 })
      assert.equal(await page.evaluate(() => window.__test.captureBossPhase(2)), true)
      materialEntry = await page.waitForFunction(id => {
        const f = window.__test.bossRigQa
        return f?.id === id && f.phase === 2 && f.pose === 'transform' ? f : null
      }, id, { timeout: 10000 }).then(handle => handle.jsonValue())
      assert.equal(materialEntry.availability, 'p2-art-qa-pending')
      assert.equal(materialEntry.renderer, shouldPaint ? 'pixi-rig' : 'phase-atlas')
    }
    const alive = await page.waitForFunction(({ id, phase, before, reduced, unavailable }) => {
      const f = window.__test?.bossRigQa
      return f?.id === id && f.phase === phase && f.frame > before && f.pose && !['transform', 'death'].includes(f.pose)
        && f.renderer === (reduced || unavailable ? 'phase-atlas' : 'pixi-rig') ? f : null
    }, { id, phase, before, reduced, unavailable: unavailable || !!unavailableMaterial }, { timeout: 35000 }).then(handle => handle.jsonValue())
    if (materialLifecycle) assert.equal(alive.availability, 'p2-art-qa-pending')
    await page.waitForFunction(({ id, phase }) => {
      const state = window.__test?.bossRigDeathQa
      return state?.id === id && state.phase === phase && !state.defeated && state.telegraphs > 0
    }, { id, phase }, { timeout: 20000 })
    const wrongId = bosses.find(other => other !== id)
    const wrongPhase = phase === 1 ? 2 : 1
    const evidence = await page.evaluate(async ({ id, phase, wrongId, wrongPhase }) => {
      const api = window.__test
      if (!api.bossRigDeathQa) throw new Error('Missing read-only staged death lifecycle receipt')
      const liveState = api.bossRigDeathQa
      const rejectedId = api.captureBossRigDeathQa(wrongId, phase)
      const rejectedPhase = api.captureBossRigDeathQa(id, wrongPhase)
      const accepted = api.captureBossRigDeathQa(id, phase)
      const duplicate = api.captureBossRigDeathQa(id, phase)
      const immediate = api.bossRigDeathQa
      if (!accepted) return { rejectedId, rejectedPhase, accepted, duplicate, liveState, immediate, draws: [], expiry: null }

      // Read the actual canvas in the very rAF that reported its paint owner;
      // a separate asynchronous screenshot can miss this sub-second animation.
      const canvas = document.querySelector('#game')
      const draws = []
      let visualSeen = false
      let firstVisual = null
      let lastFrame = -1
      return await new Promise((resolve, reject) => {
        let nextFrame
        const timeout = setTimeout(() => {
          cancelAnimationFrame(nextFrame)
          reject(new Error(`Death visual never completed; state: ${JSON.stringify(api.bossRigDeathQa)}`))
        }, 12000)
        const poll = () => {
          const state = api.bossRigDeathQa
          const f = api.bossRigQa
          const painted = f?.id === id && f.phase === phase && f.pose === 'death'
          if (state?.visualActive) {
            visualSeen = true
            firstVisual ??= state
          }
          if (painted && lastFrame !== f.frame) {
            lastFrame = f.frame
            // Keep first actual paint and one later draw when a normalized
            // death progress field is available. Reduced motion must not paint.
            if (!draws.length || (draws.length === 1 && state?.progress >= .45)) {
              draws.push({ receipt: f, state, png: canvas.toDataURL('image/png') })
            }
          }
          if (visualSeen && state?.defeated && !state.visualActive && !painted) {
            clearTimeout(timeout)
            resolve({ rejectedId, rejectedPhase, accepted, duplicate, liveState, immediate, firstVisual, draws, expiry: state })
            return
          }
          nextFrame = requestAnimationFrame(poll)
        }
        nextFrame = requestAnimationFrame(poll)
      })
    }, { id, phase, wrongId, wrongPhase })

    assert.equal(evidence.rejectedId, false, `${label}: refusing different actor`)
    assert.equal(evidence.rejectedPhase, false, `${label}: refusing different phase`)
    assert.equal(evidence.accepted, true, `${label}: real hit must finalize the staged boss`)
    assert.equal(evidence.duplicate, false, `${label}: no second lethal hit or reward`)
    assert.deepEqual([evidence.liveState.id, evidence.liveState.phase, evidence.liveState.defeated], [id, phase, false])
    assert.ok(evidence.liveState.telegraphs > 0, `${label}: the killed actor must own a real live telegraph`)
    for (const state of [evidence.immediate, evidence.firstVisual, evidence.expiry]) {
      assert.equal(state?.id, id)
      assert.equal(state.phase, phase)
      assert.equal(state.defeated, true)
      assert.equal(state.telegraphs, 0)
      assert.equal(state.projectiles, 0)
    }
    assert.equal(evidence.firstVisual.visualActive, true)
    assert.equal(evidence.expiry.visualActive, false)
    const { draws, ...lifecycle } = evidence
    if (reduced) assert.equal(draws.length, 0, `${label}: existing reduced-motion policy omits the fallen-body visual`)
    else assert.ok(draws.length, `${label}: real fallen-body paint receipt missing`)

    const files = []
    for (const [i, { receipt, state, png }] of draws.entries()) {
      assert.equal(receipt.renderer, expectedRenderer, `${label}: wrong death paint owner`)
      assert.equal(receipt.eligible, expectedRenderer === 'pixi-rig')
      assert.equal(receipt.reduced, false)
      assert.ok(receipt.frame > alive.frame)
      assert.equal(receipt.rigDrawSizePx === null, expectedRenderer !== 'pixi-rig')
      const base64 = png.match(/^data:image\/png;base64,(.+)$/)?.[1]
      assert.ok(base64, `${label}: actual canvas could not encode the reported frame`)
      const file = `${label}-death-${i + 1}.png`
      await writeFile(join(output, file), Buffer.from(base64, 'base64'))
      files.push({ file, receipt, state })
    }
    assert.deepEqual(errors, [], `${label}: uncaught page errors`)
    if (materialLifecycle) for (const { receipt } of draws) assert.equal(receipt.availability, 'p2-art-qa-pending')
    results.push({ id, phase, viewport: viewportName, reduced, materialEntry, alive, ...lifecycle, files })
    console.log(`PASS: ${label}: real defeat, cleanup and expiry; ${reduced ? 'reduced-motion omission' : expectedRenderer}`)
  } catch (error) {
    await page.screenshot({ path: join(output, `${label}-failed.png`) }).catch(() => {})
    throw error
  } finally { await context.close() }
}

try {
  await mkdir(output, { recursive: true })
  for (const id of selected) for (const phase of phases) await capture(id, phase, false)
  if (process.env.BOSS_RIG_QA_DEATH_CONTRACT !== '0') {
    await capture(selected[0], phases.at(-1), true)
    for (const missing of ['es4HeroRigQa', 'es4BossDeathQa']) {
      const partial = new URL(target)
      partial.searchParams.delete(missing)
      const { context, page } = await battle(false, partial)
      try {
        const disabled = await page.evaluate(id => ({
          stage: window.__test?.stageBossRigQa(id, 3),
          kill: window.__test?.captureBossRigDeathQa(id, 3),
          lifecycle: window.__test?.bossRigDeathQa,
        }), selected[0])
        assert.deepEqual(disabled, { stage: missing === 'es4BossDeathQa', kill: false, lifecycle: null },
          `${missing} absent: must not expose staged combat death`)
      } finally { await context.close() }
    }
  }
  await writeFile(join(output, 'evidence.json'), JSON.stringify({
    status: 'QA_PENDING', expectedRenderer,
    description: 'Live combat defeat and actual canvas paint evidence; not death-art or animation sign-off.',
    results,
  }, null, 2) + '\n')
} finally { await browser.close() }

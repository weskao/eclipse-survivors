// Inspect the actual authored Pixi transform, not a claim of live visual acceptance.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ids = ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph']
const url = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-density'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) })
try {
  await mkdir(output, { recursive: true })
  const page = await browser.newPage()
  await page.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort())
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  const rows = []
  for (const id of ids) for (const phase of [1, 2, 3]) {
    const result = await page.evaluate(async ({ id, phase }) => {
      const { probeBossDensity } = await import('/scripts/es4-boss-rig-density-probe.ts')
      return probeBossDensity(id, phase)
    }, { id, phase })
    assert.equal(result.id, id + '/phase-' + phase)
    assert.ok(result.sampledPoses > 300)
    assert.ok(result.parts.length >= 8)
    assert.ok(result.parts.every(({ density }) => Number.isFinite(density) && density > 0))
    assert.ok(result.parts.every(({ source }) => source.includes('/' + id + '/phase-' + phase + '/')))
    rows.push(result)
    const gaps = result.parts.filter(part => !part.passes3x)
    console.log(result.id + ': ' + (gaps.map(p => p.id + ' ' + p.density.toFixed(2) + '×').join(', ') || 'all ' + result.parts.length + ' attachments reach 3×'))
  }
  await writeFile(join(output, 'evidence.json'), JSON.stringify({ status: 'MEASURED_DENSITY_NOT_VISUAL_APPROVAL', rows }, null, 2) + '\n')
  const failing = rows.flatMap(row => row.parts.filter(part => !part.passes3x).map(part => row.id + '/' + part.id))
  assert.deepEqual(failing, [], 'Review parts must retain at least 3× source density in both local texture axes')
} finally { await browser.close() }

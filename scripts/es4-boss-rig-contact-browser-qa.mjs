// Sample decoded texture alpha near articulated joints at normal rig scale.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ids = ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph']
const base = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-contact'
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) })
const rows = []
const battleMotion = process.env.BOSS_RIG_BATTLE_MOTION === '1'
try {
  await mkdir(output, { recursive: true })
  for (const id of ids) {
    const page = await browser.newPage()
    try {
      await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort())
      await page.goto(base.href, { waitUntil: 'domcontentloaded' })
      for (const phase of [1, 2, 3]) {
        const row = await page.evaluate(async ({ id, phase, battleMotion }) => {
          const { probeBossContact } = await import('/scripts/es4-boss-rig-contact-probe.ts')
          return probeBossContact(id, phase, battleMotion)
        }, { id, phase, battleMotion })
        assert.equal(row.id, id + '/phase-' + phase)
        assert.ok(row.joints.length >= 4 && row.joints.every(({ samples, min }) => samples >= 300 && Number.isFinite(min)))
        rows.push(row)
        console.log(row.id + ': ' + row.joints.map(({ key, min, nearZero }) => key + '=' + min + '/' + nearZero).join(' '))
      }
    } finally { await page.close() }
  }
  await writeFile(join(output, 'evidence.json'), JSON.stringify({
    status: 'CONTACT_DIAGNOSTIC_NOT_VISUAL_APPROVAL',
    meaning: 'min is the smallest number of shared opaque samples within 7 CSS px of the intended joint. nearZero counts poses with no overlap within 28 px of that pivot; inspect alternative layers and compare actual Battle captures before making visual claims.',
    battleMotion, rows,
  }, null, 2) + '\n')
  assert.equal(rows.length, 12)
  const disconnected = rows.flatMap(({ id, joints }) => joints.filter(j => j.min < 10 || j.zero !== 0)
    .map(j => id + '/' + j.key))
  assert.deepEqual(disconnected, [],
    'Calibrated sockets must keep decoded alpha contact through all sampled poses')
} finally { await browser.close() }

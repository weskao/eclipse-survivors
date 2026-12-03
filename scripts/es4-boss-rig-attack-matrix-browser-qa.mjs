// Drive every defined phase attack through the real DEV Battle controller and renderer.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ids = (process.env.BOSS_RIG_QA_ID ?? 'abyss-monarch,frost-sovereign,infernal-titan,eclipse-seraph').split(',')
const phases = (process.env.BOSS_RIG_QA_PHASES ?? '1,2,3').split(',').map(Number)
const portrait = process.env.BOSS_RIG_QA_VIEWPORT === 'portrait'
const viewport = {
  width: Number(process.env.BOSS_RIG_QA_WIDTH ?? (portrait ? 390 : 1440)),
  height: Number(process.env.BOSS_RIG_QA_HEIGHT ?? (portrait ? 844 : 900)),
}
const captureTimeout = Number(process.env.BOSS_RIG_QA_CAPTURE_TIMEOUT_MS ?? 180000)
assert.ok(Number.isInteger(viewport.width) && viewport.width >= 320 && viewport.width <= 2560)
assert.ok(Number.isInteger(viewport.height) && viewport.height >= 400 && viewport.height <= 1440)
assert.ok(Number.isFinite(captureTimeout) && captureTimeout >= 10000 && captureTimeout <= 300000)
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-attacks'
const url = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
url.searchParams.set('es4HeroRigQa', '1')
if (portrait) url.searchParams.set('es4BossFramingQa', 'fit')
const browser = await chromium.launch({ headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) })
const receipts = []
try {
  await mkdir(output, { recursive: true })
  for (const id of ids) {
    const page = await browser.newPage({
      viewport,
      isMobile: portrait, hasTouch: portrait, deviceScaleFactor: portrait ? 2 : 1,
    })
    try {
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(() => localStorage.setItem('eclipse-survivors.accessibility.v1',
        JSON.stringify({ bossSkeletalAnimation: true, cameraShake: false })))
      await page.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort())
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.es2-start').click({ timeout: 30000 })
      await page.waitForFunction(() => window.__test?.mode === 'play')
      const definition = await page.evaluate(async id => {
        const { BOSS_DEFINITIONS } = await import('/src/game/content/bosses/definitions.ts')
        return BOSS_DEFINITIONS[id]
      }, id)
      for (const phase of phases) {
        const prototype = phase === 2 && id === 'infernal-titan'
        const expected = definition.phases[phase - 1]
        assert.ok(expected?.length)
        const result = await page.evaluate(({ id, phase, prototype, expected, captureTimeout }) => new Promise((resolve, reject) => {
          const api = window.__test
          const staged = prototype ? api.stageBossRigQa(id, phase) : api.stageBossRigCandidateQa(id, phase)
          if (!staged) return reject(new Error('Failed to stage ' + id + ' P' + phase))
          const poses = ['windup', 'attack', 'recover']
          const found = new Map()
          const margins = new Map()
          let next
          let last
          const timer = setTimeout(() => {
            cancelAnimationFrame(next)
            reject(new Error('Incomplete attack matrix: ' + JSON.stringify({ id, phase, last, found: [...found.keys()] })))
          }, captureTimeout)
          const collect = () => {
            const f = api.bossRigQa
            if (f?.id === id && f.phase === phase) {
              last = f
              if (f.renderer === 'pixi-rig' && expected.includes(f.attackId) && poses.includes(f.pose)) {
                const k = f.attackId + '/' + f.pose
                if (f.progress >= .42 && f.progress <= .7 && !found.has(k)) {
                  found.set(k, { frame: f, image: document.querySelector('#game').toDataURL('image/webp', .92) })
                }
                const b = f.framing?.rigEnvelope
                if (b) {
                  const { width, height } = f.framing.viewport
                  const measured = [b.left, width - b.right, b.top, height - b.bottom]
                  margins.set(k, measured.map((v, i) => Math.min(v, margins.get(k)?.[i] ?? Infinity)))
                }
              }
            }
            if (found.size === expected.length * poses.length) {
              clearTimeout(timer)
              resolve({ samples: [...found.entries()], minQuadMargins: Object.fromEntries(margins) })
              return
            }
            next = requestAnimationFrame(collect)
          }
          next = requestAnimationFrame(collect)
        }), { id, phase, prototype, expected, captureTimeout })
        const samples = []
        for (const [key, { frame, image }] of result.samples) {
          assert.equal(frame.renderer, 'pixi-rig')
          assert.equal(frame.eligible, true)
          assert.ok(image.startsWith('data:image/webp;base64,'))
          if (portrait) assert.ok(frame.framing?.rigEnvelope)
          const file = id + '-p' + phase + '-' + key.replace('/', '-') + '.webp'
          await writeFile(join(output, file), Buffer.from(image.split(',')[1], 'base64'))
          samples.push({ key, file, frame })
        }
        receipts.push({ id, phase, expected, samples, minQuadMargins: result.minQuadMargins })
        await writeFile(join(output, 'evidence.json'), JSON.stringify({ status: 'QA_PENDING', portrait, viewport, receipts }, null, 2) + '\n')
        console.log(`PASS: ${id} P${phase} ${expected.length} real attacks / ${samples.length} body paints`)
      }
      assert.deepEqual(errors, [])
    } finally { await page.close() }
  }
} finally { await browser.close() }

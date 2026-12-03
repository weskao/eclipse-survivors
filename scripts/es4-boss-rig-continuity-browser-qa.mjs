// DEV visual evidence: take an uninterrupted cast/recovery clip from the live
// Battle canvas. This records body ownership and never changes encounter time.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ids = (process.env.BOSS_RIG_QA_ID ?? 'abyss-monarch,frost-sovereign,infernal-titan,eclipse-seraph').split(',')
const phases = (process.env.BOSS_RIG_QA_PHASES ?? '1,2,3').split(',').map(Number)
const portrait = process.env.BOSS_RIG_QA_VIEWPORT === 'portrait'
const width = Number(process.env.BOSS_RIG_QA_WIDTH ?? (portrait ? 390 : 1440))
const height = Number(process.env.BOSS_RIG_QA_HEIGHT ?? (portrait ? 844 : 900))
const captureTimeout = Number(process.env.BOSS_RIG_QA_CAPTURE_TIMEOUT_MS ?? 135000)
assert.ok(Number.isInteger(width) && width >= 320 && width <= 2560)
assert.ok(Number.isInteger(height) && height >= 400 && height <= 1440)
assert.ok(Number.isFinite(captureTimeout) && captureTimeout >= 10000 && captureTimeout <= 300000)
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-continuity'
const url = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
url.searchParams.set('es4HeroRigQa', '1')
if (portrait) url.searchParams.set('es4BossFramingQa', 'fit')
assert.ok(phases.every(phase => [1, 2, 3].includes(phase)))
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
const receipts = []
try {
  await mkdir(output, { recursive: true })
  for (const id of ids) for (const phase of phases) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: portrait, hasTouch: portrait, deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    })
    try {
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(() => localStorage.setItem('eclipse-survivors.accessibility.v1',
        JSON.stringify({ cameraShake: false })))
      await page.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort())
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.es2-start').click({ timeout: 30000 })
      await page.waitForFunction(() => window.__test?.mode === 'play')
      const evidence = await page.evaluate(({ id, phase, captureTimeout }) => new Promise((resolve, reject) => {
        const api = window.__test
        if (!api.stageBossRigCandidateQa(id, phase)) return reject(new Error('Could not stage the exact boss phase'))
        const stream = document.querySelector('#game').captureStream(24)
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 1100000 })
        const chunks = []
        const frames = []
        let attack
        let next
        let recoverSeen = false
        let released = false
        let last
        let end
        const timer = setTimeout(() => {
          cancelAnimationFrame(next)
          if (recorder.state !== 'inactive') recorder.stop()
          for (const track of stream.getTracks()) track.stop()
          reject(new Error('Incomplete cast and recover: ' + JSON.stringify({ id, phase, attack, released, recoverSeen, last })))
        }, captureTimeout)
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
        recorder.onstop = async () => {
          for (const track of stream.getTracks()) track.stop()
          const reader = new FileReader()
          reader.onerror = () => reject(reader.error)
          reader.onload = () => resolve({ frames, end, attack, video: reader.result })
          reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }))
        }
        const collect = () => {
          const f = api.bossRigQa
          if (f?.id === id && f.phase === phase && f.frame !== last?.frame) {
            last = f
            if (!attack && f.renderer === 'pixi-rig' && f.pose === 'windup' && f.attackId && f.progress < .30) {
              attack = f.attackId
              recorder.start()
            }
            if (attack) {
              if (f.renderer !== 'pixi-rig') {
                clearTimeout(timer)
                recorder.onstop = () => { for (const track of stream.getTracks()) track.stop() }
                recorder.stop()
                return reject(new Error('Body ownership changed during an active cast: ' + JSON.stringify(f)))
              }
              if (f.pose === 'attack' && f.attackId === attack) released = true
              if (released && f.pose === 'recover' && f.attackId === attack) recoverSeen = true
              if (recoverSeen && f.pose !== 'recover') {
                end = f
                clearTimeout(timer)
                recorder.stop()
                return
              }
              const b = f.framing?.rigEnvelope
              const margins = b ? [b.left, f.framing.viewport.width - b.right, b.top, f.framing.viewport.height - b.bottom] : undefined
              frames.push({ pose: f.pose, progress: f.progress, attackId: f.attackId, frame: f.frame, margins })
            }
          }
          next = requestAnimationFrame(collect)
        }
        next = requestAnimationFrame(collect)
      }), { id, phase, captureTimeout })
      assert.deepEqual(errors, [])
      const { video, frames, attack, end } = evidence
      assert.ok(frames.length > 10 && frames.some(f => f.pose === 'attack') && frames.some(f => f.pose === 'recover'))
      assert.ok(end.renderer === 'pixi-rig')
      assert.ok(video.startsWith('data:video/webm;base64,') && video.length > 10000)
      const margins = frames.flatMap(f => f.margins ?? [])
      const minQuadMargin = margins.length ? Math.min(...margins) : null
      if (portrait) assert.ok(minQuadMargin >= 0, 'Inspection view clipped a conservative texture quad')
      const filename = id + '-p' + phase + '-' + attack + '.webm'
      await writeFile(join(output, filename), Buffer.from(video.split(',')[1], 'base64'))
      receipts.push({ id, phase, attack, filename, frameCount: frames.length, minQuadMargin, end, frames })
      await writeFile(join(output, 'evidence.json'), JSON.stringify({ status: 'QA_PENDING', width, height, portrait, receipts }, null, 2) + '\n')
      console.log(id + ' P' + phase + ' ' + attack + ': ' + frames.length + ' cast/settle frames')
    } finally { await page.close() }
  }
} finally { await browser.close() }

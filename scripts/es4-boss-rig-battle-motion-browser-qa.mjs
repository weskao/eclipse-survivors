// Run with the real DEV server; uses the existing staged encounter and hit QA
// entry points, not a mocked position, clock, hit, or renderer.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ids = (process.env.BOSS_RIG_QA_ID ?? 'abyss-monarch,frost-sovereign,infernal-titan,eclipse-seraph').split(',')
const phases = (process.env.BOSS_RIG_QA_PHASES ?? '1,2,3').split(',').map(Number)
const portrait = process.env.BOSS_RIG_QA_VIEWPORT === 'portrait'
const width = Number(process.env.BOSS_RIG_QA_WIDTH ?? (portrait ? 390 : 1440))
const height = Number(process.env.BOSS_RIG_QA_HEIGHT ?? (portrait ? 844 : 900))
const output = process.env.BOSS_RIG_QA_OUTPUT ?? 'artifacts/es4-boss-rig-battle-motion'
const url = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4174/')
url.searchParams.set('es4HeroRigQa', '1')
url.searchParams.set('es4BossHurtQa', '1')
url.searchParams.set('es4BossFramingQa', 'fit')
const browser = await chromium.launch({
  headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
const evidence = []
try {
  await mkdir(output, { recursive: true })
  for (const id of ids) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: portrait, hasTouch: portrait, deviceScaleFactor: 1 })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    try {
      await page.addInitScript(() => localStorage.setItem('eclipse-survivors.accessibility.v1', JSON.stringify({ cameraShake: false })))
      await page.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort())
      await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.locator('.es2-start').click()
      await page.waitForFunction(() => window.__test?.mode === 'play')
      for (const phase of phases) {
        await page.evaluate(({ id, phase }) => {
          const api = window.__test
          if (!api.stageBossRigCandidateQa(id, phase)) throw new Error('Could not stage the boss')
          window.battleMotionCastReady = false
          window.battleMotionCapture = new Promise((resolve, reject) => {
            const stream = document.querySelector('#game').captureStream(24)
            const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 1000000 })
            const chunks = [], frames = []
            let next, last, cast, released, recovery, shot, hurt, settled, moving = 0, clock = 0
            const cleanup = () => {
              cancelAnimationFrame(next)
              clearTimeout(timer)
            }
            recorder.ondataavailable = e => chunks.push(e.data)
            recorder.onstop = async () => {
              stream.getTracks().forEach(track => track.stop())
              const reader = new FileReader()
              reader.onerror = () => reject(reader.error)
              reader.onload = () => resolve({ frames, cast, shot, video: reader.result })
              reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }))
            }
            const timer = setTimeout(() => {
              cleanup()
              recorder.onstop = null
              if (recorder.state !== 'inactive') recorder.stop()
              stream.getTracks().forEach(track => track.stop())
              reject(new Error(JSON.stringify({ id, phase, cast, released, recovery, moving, shot, hurt, settled, count: frames.length, last })))
            }, 125000)
            const collect = (now) => {
              const f = api.bossRigQa
              if (cast && f?.id === id && f.phase === phase && (f.renderer !== 'pixi-rig' || !f.battleMotion)) {
                cleanup()
                recorder.onstop = null
                recorder.stop()
                stream.getTracks().forEach(track => track.stop())
                reject(new Error('Lost the staged live rig during the sequence: ' + JSON.stringify(f)))
                return
              }
              if (f?.id === id && f.phase === phase && f.battleMotion && f.frame !== last?.frame) {
                const p = f.battleMotion
                if (!cast && f.pose === 'windup' && f.attackId && f.progress < .45) {
                  cast = f.attackId
                  recorder.start()
                  window.battleMotionCastReady = true
                }
                if (cast) {
                  if (f.pose === 'attack' && f.attackId === cast) released = true
                  if (released && f.pose === 'recover' && f.attackId === cast) recovery = true
                  if (p.locomotion > .10) moving++
                  if (shot && f.pose === 'hurt' && p.recoil > .14) hurt = true
                  if (hurt && f.pose !== 'hurt' && p.recoil < .08) settled = true
                  if (!shot && recovery && moving >= 2 && (id === 'infernal-titan' && phase === 2 ? f.pose === 'attack' : f.pose === 'move' || f.pose === 'idle' || (f.pose === 'recover' && !f.attackId))) {
                    shot = api.captureBossRigHurtQa(id, phase)
                    if (shot) clock = now
                  }
                  frames.push({ frame: f.frame, pose: f.pose, attackId: f.attackId, progress: f.progress, renderer: f.renderer, p })
                  if (settled && now - clock > 420) {
                    cleanup()
                    recorder.stop()
                    return
                  }
                }
                last = f
              }
              next = requestAnimationFrame(collect)
            }
            next = requestAnimationFrame(collect)
          })
        }, { id, phase })
        // One ordinary movement input gives Titan room to pursue even at 390 px.
        if (id === 'infernal-titan') await page.waitForFunction(() => window.battleMotionCastReady, undefined, { timeout: 90000 })
        const startX = await page.evaluate(() => window.__test.position.x)
        await page.keyboard.down('ArrowLeft')
        try {
          await page.waitForFunction(({ startX, distance }) => startX - window.__test.position.x >= distance,
            { startX, distance: id === 'infernal-titan' ? 155 : 48 })
        } finally { await page.keyboard.up('ArrowLeft') }
        const result = await page.evaluate(() => window.battleMotionCapture)
        const { frames, cast, shot, video } = result
        assert.ok(shot.before > shot.after && shot.after > 0)
        assert.ok(frames.some(f => f.pose === 'attack' && f.attackId === cast))
        assert.ok(frames.some(f => f.pose === 'recover' && f.attackId === cast && f.p.locomotion > .10))
        assert.ok(frames.some(f => f.pose === 'hurt' && f.p.recoil > .14))
        assert.ok(frames.every(f => f.renderer === 'pixi-rig' && Object.values(f.p).every(Number.isFinite)))
        assert.ok(frames.every(f => Math.min(f.p.leftLift, f.p.rightLift) === 0))
        assert.ok(frames.some(f => f.p.cycle !== frames[0].p.cycle))
        const hurtIndex = frames.findLastIndex(f => f.pose === 'hurt')
        assert.ok(hurtIndex > 0 && frames.slice(hurtIndex + 1).some(f => f.p.recoil < .08))
        const filename = id + '-p' + phase + '.webm'
        await writeFile(join(output, filename), Buffer.from(video.split(',')[1], 'base64'))
        evidence.push({ id, phase, cast, shot, filename, frames })
        await writeFile(join(output, 'evidence.json'), JSON.stringify({ portrait, width, height, evidence }, null, 2))
        console.log('PASS', id, phase, frames.length, cast, 'peak recoil', Math.max(...frames.map(f => f.p.recoil)).toFixed(2))
      }
      assert.deepEqual(errors, [])
    } finally { await page.close() }
  }
} finally { await browser.close() }

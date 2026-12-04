// Test paint on the actual connected battle canvas, not a stand-alone sprite viewer.
// The coverage flag stages one actor of every kind; it does not enable the Bat skin.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
const engine = process.env.ES4_ENEMY_QA_ENGINE ?? 'chromium'
const url = new URL(process.env.PREVIEW_URL ?? 'http://localhost:5173/?es4HeroRigQa=1')
assert.equal(url.searchParams.get('es4HeroRigQa'), '1')
url.searchParams.set('es4RigCoverageQa', '1')
const out = process.env.ES4_ENEMY_QA_OUTPUT ?? 'artifacts/es4-bat-living'
await mkdir(out, { recursive: true })
const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage',
    ...(process.env.ES4_BAT_QA_LEAN === '1' ? ['--disable-accelerated-2d-canvas', '--disable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])],
})
try {
  const results = {}
  for (const mode of ['ready', 'missing', 'reduced']) {
    const page = await browser.newPage({ viewport: {width: 1000, height: 720}, reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference' })
    const errors = []; page.on('pageerror', e => errors.push(e.message))
    let requests = 0
    await page.route('**/*', route => {
      const req = route.request(), u = new URL(req.url())
      if (req.resourceType() === 'image' && decodeURIComponent(u.pathname).includes('bat-flight-native-v1')) {
        requests++; if (mode === 'missing') return route.fulfill({status:404,body:''})
      }
      // A small CI runner may skip *unrelated* image decodes. Actual game modules, AI,
      // combat and the three complete Bat sources still use the normal connected battle.
      if (process.env.ES4_BAT_QA_LEAN === '1' && req.resourceType() === 'image'
        && !/(?:^|\/)(?:bat(?:\.webp|[-/])|knight\.webp)/.test(decodeURIComponent(u.pathname))) return route.abort()
      return u.origin === url.origin ? route.continue() : route.abort()
    })
    await page.addInitScript(() => {
      const original = CanvasRenderingContext2D.prototype.drawImage
      window.batPaint = {}
      CanvasRenderingContext2D.prototype.drawImage = function(img,...args) {
        const result = original.call(this,img,...args)
        if (img instanceof HTMLImageElement && this.canvas.isConnected) {
          const src = decodeURIComponent(img.src)
          const key = src.includes('bat-flight-native-v1') ? 'native' : src.includes('/bat.webp') ? 'old' : src.includes('bat-death-preferred') ? 'death' : null
          if (key) window.batPaint[key] = [img.naturalWidth, img.naturalHeight]
        }
        return result
      }
    })
    await page.goto(url.href, {waitUntil:'domcontentloaded'})
    await page.locator('.es2-start').click()
    await page.waitForFunction(() => window.__test?.mode === 'play')
    await page.waitForFunction(() => window.__test.stageBattleRigCoverageQa())
    const key = mode === 'ready' ? 'native' : 'old'
    await page.waitForFunction(k => window.batPaint[k],key)
    if (mode === 'missing') {
      for(let tries=0;!requests && tries<100;tries++) await new Promise(r=>setTimeout(r,40))
      assert.equal(requests,1,'intercepted real image request')
    }
    assert.deepEqual(await page.evaluate(k => window.batPaint[k],key), mode === 'ready' ? [1382,1138] : [340,280])
    await page.screenshot({path:out+'/'+engine+'-'+mode+'.png'})
    if (mode !== 'reduced') {
      assert.equal(await page.evaluate(() => window.__test.captureEnemyRigDeathQa('bat')),true)
      await page.waitForFunction(() => window.batPaint.death)
      assert.deepEqual(await page.evaluate(() => window.batPaint.death),[872,872])
    }
    // Real renderer replay with fixed time/trajectory. Compare flight (bright near eye) rather than
    // applying a ground-foot test to an airborne creature. The art change must not displace its face.
    const replay = await page.evaluate(async reducedPage => {
      const [{drawCharacter},{createEnemyRigReview},{createState},{ART_URLS}] = await Promise.all(
        ['/src/game/render/characters.ts','/src/game/render/enemy-skeleton-review.ts','/src/game/state.ts','/src/game/art.ts'].map(p=>import(p)))
      const art={bat:new Image()}; art.bat.src=ART_URLS.bat; await art.bat.decode()
      const state=createState(); state.W=240; state.H=210; state.mode='play'
      const mob={type:'bat',x:120,y:168,hp:50,max:50,r:16,speed:1,dmg:1,phase:0,hit:0,slow:0,stagger:0,kx:1,ky:0,ai:{}}
      const canvas=document.createElement('canvas'); canvas.width=240; canvas.height=210
      const sheet=document.createElement('canvas'); sheet.width=7*134; sheet.height=134
      const sc=sheet.getContext('2d');sc.fillStyle='#172028';sc.fillRect(0,0,sheet.width,sheet.height)
      const ctx=canvas.getContext('2d',{willReadFrequently:true}), rig=createEnemyRigReview(), poses=[]
      for (const [label,ai,speed,hit,reduce] of [['hover','chase',0,0,false],['fly','chase',0.6,0,false],
        ['windup','windup',0,0,false],['attack','attack',0,0,false],['recover','recover',0,0,false],
        ['hurt','recover',0,.16,false],['reduced','chase',0,0,true]]) {
        if(reducedPage && !reduce) continue
        mob.ai.state=ai;mob.ai.dirX=1;mob.hit=hit
        for(let i=0;i<8;i++){
          state.worldClock+=1/60;mob.x+=speed;ctx.clearRect(0,0,240,210)
          drawCharacter(ctx,state,art,{},mob,0,0,reduce,undefined,undefined,undefined,undefined,undefined,false,true,undefined,undefined,undefined,rig)
        }
        const pixels=ctx.getImageData(0,0,240,210).data
        let best=-1,eyeX=-1,eyeY=-1
        // Search the near (left) magenta eye, not a white wing glint or the farther eye.
        for(let y=129;y<147;y++)for(let x=Math.floor(mob.x+10);x<Math.floor(mob.x+17);x++){
          const j=(y*240+x)*4, alpha=pixels[j+3]/255
          // Compare visible colours on the same review background. Straight RGB in
          // partially-transparent edge pixels can otherwise pick a dim outline.
          const r=pixels[j]*alpha+23*(1-alpha), g=pixels[j+1]*alpha+32*(1-alpha), b=pixels[j+2]*alpha+40*(1-alpha)
          const rb=Math.min(r,b), score=rb+.35*(rb-g)
          if(r-g>18 && b-g>20 && score>best){best=score;eyeX=x;eyeY=y}
        }
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),v=>v.toString(16).padStart(2,'0')).join('')
        sc.fillStyle='#efe8da';sc.font='13px sans-serif';sc.textAlign='center';sc.fillText(label,poses.length*134+67,126)
        sc.drawImage(canvas,53,64,134,117,poses.length*134,0,134,117)
        poses.push({label, eyeX, eyeY, hash})
      }
      return {poses, png:sheet.toDataURL('image/png').split(',')[1]}
    },mode === 'reduced')
    await writeFile(out+'/'+engine+'-'+mode+'-poses.png',Buffer.from(replay.png,'base64'))
    assert.equal(requests, mode === 'reduced' ? 0 : 1)
    const paints = await page.evaluate(() => window.batPaint)
    if(mode !== 'ready') assert.equal(paints.native, undefined)
    assert.deepEqual(errors,[])
    results[mode] = {requests, paints, poses:replay.poses}; await page.close()
  }
  await writeFile(out+'/'+engine+'.json',JSON.stringify(results,null,2))
  for(let i=0;i<results.ready.poses.length;i++) {
    const cur=results.ready.poses[i],old=results.missing.poses[i]
    if(cur.label==='reduced') assert.equal(cur.hash,old.hash,'Reduced Motion RGBA must not change')
    else {
      assert.notEqual(cur.hash,old.hash,cur.label)
      assert.ok(cur.eyeX>=0 && Math.hypot(cur.eyeX-old.eyeX,cur.eyeY-old.eyeY)<=2,cur.label+': '+JSON.stringify([cur,old]))
    }
  }
  console.log('PASS',engine,'connected Battle ready/missing/reduced + existing death; seven deterministic pose/eye-anchor replays')
} finally { await browser.close() }

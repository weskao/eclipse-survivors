// Test real Battle paint, then replay an identical trajectory with the real drawCharacter
// on a deterministic transparent canvas so pixels/foot contact can be compared.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
const browserName = process.env.ES4_ENEMY_QA_ENGINE ?? 'chromium'
const browser = await (browserName === 'webkit' ? webkit : chromium).launch(browserName === 'webkit' ? {} :
  { executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'] })
const base = new URL(process.env.PREVIEW_URL ?? 'http://localhost:5173/?es4HeroRigQa=1')
assert.equal(base.searchParams.get('es4HeroRigQa'),'1')
const dir = process.env.ES4_ENEMY_QA_OUTPUT ?? 'artifacts/es4-golem-living'
await mkdir(dir,{recursive:true})
const results = {}
try {
  for (const mode of ['ready','unavailable']) {
    const page = await browser.newPage({viewport:{width:1000,height:720},reducedMotion:'no-preference'})
    const errors = []; page.on('pageerror',err=>errors.push(err.message))
    let requests=0
    await page.route('**/*',r=>{
      const url = new URL(r.request().url())
      if (r.request().resourceType()==='image' && decodeURIComponent(url.pathname).includes('golem-idle-native-v1')) {
        requests++; if (mode==='unavailable') return r.fulfill({status:404,body:''})
      }
      return url.origin===base.origin ? r.continue() : r.abort()
    })
    await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.drawImage
      window.golemPaints={}
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        const out=draw.call(this,img,...args)
        if (!(img instanceof HTMLImageElement) || !this.canvas.isConnected || args.length!==8) return out
        const url=decodeURIComponent(img.src)
        const key=url.includes('golem-idle-native-v1')?'native':url.includes('/golem.webp')?'old':
          url.includes('/golem-death-preferred')?'death':null
        if(key) window.golemPaints[key]=[img.naturalWidth,img.naturalHeight]
        return out
      }
    })
    const url = new URL(base); url.searchParams.set('es4RigCoverageQa','1')
    await page.goto(url.href,{waitUntil:'domcontentloaded'}); await page.locator('.es2-start').click()
    await page.waitForFunction(()=>window.__test?.mode==='play' && window.__test.battleRigQa?.hero)
    await page.waitForFunction(()=>window.__test.stageBattleRigCoverageQa())
    const key=mode==='ready'?'native':'old'
    await page.waitForFunction(key=>window.__test.battleRigQa?.enemies?.golem && window.golemPaints[key],key)
    // The old draw can arrive while the request is in flight in either route.
    if(mode==='unavailable') {
      for(let tries=0;!requests && tries<100;tries++) await new Promise(resolve=>setTimeout(resolve,50))
      assert.equal(requests,1,'browser attempted to decode the intentionally failed image')
    }
    await page.screenshot({path:dir+'/'+browserName+'-'+mode+'-battle.png'})
    assert.equal(await page.locator('[data-es4-boss-rig-panel]').evaluate(el=>el.open),false)
    const { poses, strip }=await page.evaluate(async ()=>{
      const [{drawCharacter},{createEnemyRigReview},{createState},{loadArtwork}] = await Promise.all(
        ['/src/game/render/characters.ts','/src/game/render/enemy-skeleton-review.ts','/src/game/state.ts','/src/game/art.ts'].map(path=>import(path)))
      const art=loadArtwork(); await art.golem.decode()
      const s=createState(); s.W=320; s.H=240; s.mode='play'
      const mob={type:'golem',x:160,y:190,hp:100,max:100,r:20,speed:1,dmg:1,phase:0,hit:0,slow:0,stagger:0,kx:1,ky:0,ai:{}}
      const canvas=document.createElement('canvas'); canvas.width=s.W; canvas.height=s.H
      const sheet=document.createElement('canvas');sheet.width=7*158;sheet.height=172
      const sc=sheet.getContext('2d');sc.fillStyle='#172028';sc.fillRect(0,0,sheet.width,sheet.height)
      sc.font='14px sans-serif';sc.textAlign='center'
      const ctx=canvas.getContext('2d',{willReadFrequently:true}), rig=createEnemyRigReview(), outputs=[]
      for(const [label,state,travel,hit,reduced] of [['idle','chase',0,0,false],['walk','chase',.8,0,false],
        ['windup','windup',0,0,false],['attack','attack',0,0,false],['recover','recover',0,0,false],
        ['hurt','recover',0,.16,false],['reduced','chase',0,0,true]]){
        mob.ai.state=state; mob.ai.dirX=1; mob.hit=hit
        for(let frame=0;frame<8;frame++){
          s.worldClock+=1/60; mob.x+=travel
          ctx.clearRect(0,0,320,240)
          // Camera follows world travel exactly; gameplay coordinates are not mutated by rendering.
          drawCharacter(ctx,s,art,{},mob,160-mob.x,0,reduced,undefined,undefined,undefined,undefined,undefined,false,true,
            undefined,undefined,undefined,rig)
        }
        const data=ctx.getImageData(0,0,320,240).data
        let contact=-1
        for(let y=0;y<240;y++)for(let x=0;x<320;x++){
          const i=(y*320+x)*4,alpha=data[i+3]
          if(x>=127 && x<=144 && alpha>=128) contact=Math.max(contact,y)

        }
        sc.fillStyle='#e9e8dc';sc.fillText(label,outputs.length*158+79,163)
        sc.drawImage(canvas,80,48,158,146,outputs.length*158,0,158,146)
        const digest=await crypto.subtle.digest('SHA-256',data)
        const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
        outputs.push({label,contact,hash})
      }
      return {poses:outputs,strip:sheet.toDataURL('image/png').split(',')[1]}
    })
    await writeFile(dir+'/'+browserName+'-'+mode+'-poses.png',Buffer.from(strip,'base64'))
    assert.equal(await page.evaluate(()=>window.__test.captureEnemyRigDeathQa('golem')),true)
    await page.waitForFunction(()=>window.golemPaints.death)
    const paints=await page.evaluate(()=>window.golemPaints)
    assert.deepEqual(paints[key],mode==='ready'?[1278,1230]:[340,315])
    if(mode==='unavailable') assert.equal(paints.native,undefined)
    assert.deepEqual(paints.death,[872,872]); assert.deepEqual(errors,[])
    assert.equal(requests,1)
    results[mode]={requests,paints,poses}; await page.close()
  }
  await writeFile(dir+'/'+browserName+'.json',JSON.stringify(results,null,2))
  for (const [i,pose] of results.ready.poses.entries()) {
    const old=results.unavailable.poses[i]
    assert.ok(pose.contact>=184 && Math.abs(old.contact-pose.contact)<=2,pose.label+': '+old.contact+' vs '+pose.contact)
    if(pose.label==='reduced') assert.equal(pose.hash,old.hash,'Reduced Motion pixels are identical')
    else assert.notEqual(pose.hash,old.hash,'living art actually changed: '+pose.label)
  }
  console.log('PASS '+browserName+': living DEV body, actual death, decode fallback, 7-pose foot contact, byte-identical Reduced Motion')
} finally { await browser.close() }

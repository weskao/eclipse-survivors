import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const root=process.env.PREVIEW_URL??'http://127.0.0.1:4173/'
const dir='artifacts/es4-contact-browser'
await mkdir(dir,{recursive:true})
const sizes=[['desktop',960,540,false],['portrait',390,844,true],['landscape',844,390,true]]
for(const [name,driver] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await driver.launch({headless:true,...(name==='chromium'?{args:['--no-sandbox']}:{})})
  try{
    for(const [device,width,height,mobile] of sizes){
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile})
      const page=await context.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      try{
        await page.goto(new URL('tests/es2/performance/contact-harness.html',root).href)
        const result=await page.evaluate(async ({width,height})=>{
          const [{createState,resetRun},{resolveBodyContact},{BALANCE},{loadArtwork},{createRenderAssets,drawFrame},{loadProductionHeroes},{createHeroRosterAdapter,isSpecializationId},{sampleHeroImpact},{resolvePresentationPolicy},{DEFAULT_ACCESSIBILITY_PREFERENCES},{createStressScenario},{step},{distribution}]=await Promise.all([
            import('/src/game/state.ts'),import('/src/game/body-contact.ts'),import('/src/game/config.ts'),import('/src/game/art.ts'),import('/src/game/render/index.ts'),import('/src/game/render/es2/production-heroes.ts'),import('/src/game/content/heroes/index.ts'),import('/src/game/health-impact.ts'),import('/src/game/content/accessibility/presentation.ts'),import('/src/game/content/accessibility/preferences.ts'),import('/src/game/performance/es2/scenarios.ts'),import('/src/game/step.ts'),import('/src/game/performance/es2/metrics.ts')
          ])
          const hooks={sfx(){},message(){},end(){},offerUpgrades(){}}
          const art=loadArtwork()
          const production=loadProductionHeroes()
          await Promise.all([...Object.values(art),...Object.values(production)].map(image=>image.decode()))
          const assets=createRenderAssets(art)
          assets.productionHeroes=production
          assets.cameraShakeEnabled=()=>false
          assets.prefersReducedMotion=()=>false
          const canvas=document.querySelector('#bench')
          canvas.width=width;canvas.height=height
          const ctx=canvas.getContext('2d',{alpha:false})
          const normal=resolvePresentationPolicy({...DEFAULT_ACCESSIBILITY_PREFERENCES,reducedMotion:'off',reducedFlashing:false})
          const quiet=resolvePresentationPolicy({...DEFAULT_ACCESSIBILITY_PREFERENCES,reducedMotion:'on',reducedFlashing:true})
          let strokes=0
          const stroke=ctx.stroke.bind(ctx)
          ctx.stroke=function(...args){if(this.strokeStyle==='#ff777d')strokes++;return stroke(...args)}
          const ids=['knight','ranger','wizard','shadowblade','spirit-summoner','crimson-paladin']
          const heroes=[]
          for(const id of ids){
            const s=createState()
            s.heroId=id
            if(!isSpecializationId(id))s.choice=id
            resetRun(s)
            s.heroId=id;s.mode='play';s.W=width;s.H=height
            createHeroRosterAdapter(s,id,hooks)?.reset()
            const h=s.hero
            h.x=0;h.y=0
            s.mobs.push({x:20,y:0,type:'slime',hp:100,max:100,r:18,speed:0,dmg:BALANCE.enemies.baseDamage,phase:0,hit:0,slow:0,stagger:0,kx:0,ky:0})
            const hp=h.hp
            resolveBodyContact(s,hooks)
            if(hp-h.hp!==BALANCE.enemies.contactDamage.slime||h.inv!==1||h.x!==0||h.y!==0)throw Error(id+' incorrect contact damage/movement')
            if(sampleHeroImpact(h,s.worldClock)?.severity!=='normal')throw Error(id+' missing real landed-hit cue')
            resolveBodyContact(s,hooks)
            if(hp-h.hp!==BALANCE.enemies.contactDamage.slime)throw Error(id+' stacked contact')
            for(const policy of [normal,quiet]){
              assets.presentation=()=>policy
              const before=strokes
              drawFrame(ctx,s,1,assets)
              if(strokes-before!==1)throw Error(id+' missing or duplicate contrast marker')
            }
            heroes.push({id,maxHp:h.max,loss:hp-h.hp,lossFraction:(hp-h.hp)/h.max,normalAndReducedCue:true})
          }
          ctx.stroke=stroke
          const s=createStressScenario(width<600?'mobile-low':'desktop')
          s.W=width;s.H=height;s.hero.inv=0
          assets.presentation=()=>width<600?quiet:normal
          // Zero-damage fixture keeps all 130 actors active and exercises the non-immune
          // collision scan every tick; the preceding six-hero scenarios verify real HP loss.
          const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
          const sim=[],render=[],interval=[]
          for(let i=0;i<30;i++){step(s,1/60,{x:0,y:0},hooks);drawFrame(ctx,s,1,assets)}
          let prev=await raf()
          for(let i=0;i<120;i++){
            const ts=await raf();interval.push(ts-prev);prev=ts
            const start=performance.now()
            step(s,1/60,{x:0,y:0},hooks)
            sim.push(performance.now()-start)
            const paint=performance.now()
            drawFrame(ctx,s,1,assets)
            render.push(performance.now()-paint)
          }
          return {label:'HOST_BROWSER_NOT_PHYSICAL_DEVICE',heroes,initialMobs:130,liveMobs:s.mobs.length,frames:120,simulationMs:distribution(sim),renderMs:distribution(render),rafMs:distribution(interval),estimatedFps:1000/distribution(interval).median}
        },{width,height})
        assert.equal(result.heroes.length,6)
        assert.equal(result.initialMobs,130)
        assert.equal(result.frames,120)
        assert.ok(Number.isFinite(result.estimatedFps)&&result.estimatedFps>0)
        assert.deepEqual(errors,[])
        await page.screenshot({path:dir+'/'+name+'-'+device+'.png'})
        await writeFile(dir+'/'+name+'-'+device+'.json',JSON.stringify(result,null,2))
        console.log('PASS '+name+'/'+device+' '+JSON.stringify(result))
      }finally{await context.close()}
    }
  }finally{await browser.close()}
}

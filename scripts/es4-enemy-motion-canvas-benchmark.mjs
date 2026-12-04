// Diagnostic, not a CI gate. From the repository: node scripts/es4-enemy-motion-canvas-benchmark.mjs
// Playwright is installed separately (like the existing browser QA scripts).
// Set CHROMIUM_PATH to a local browser when not using Playwright's browser.
// ENEMY_RIG_BROWSER=webkit selects Playwright WebKit instead of Chromium.
// ENEMY_RIG_BASE_SHA can select another baseline ref. This exercises the mesh
// with already-decoded artwork; it does not measure simulation, GPU, or device FPS.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const fs = require('node:fs')
const cp = require('node:child_process')
const ts = require('typescript')
const { chromium, webkit } = require('playwright')
const project = fileURLToPath(new URL('../', import.meta.url))
const baseline = process.env.ENEMY_RIG_BASE_SHA || '8401e3676a220dca63f5e2a4294a3ecdd1932e06'
const modulePath = 'src/game/render/enemy-skeleton-review.ts'
const build = (source) => ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
const oldSrc=build(cp.execFileSync('git',['show',baseline+':'+modulePath],{cwd:project,encoding:'utf8'}))
const newSrc=build(fs.readFileSync(project+'/'+modulePath,'utf8'))
const sizes={slime:[87,75],bat:[114,92],goblin:[92,108],golem:[139,134],warlock:[105,127],'shadow-assassin':146,necromancer:168,'dark-archer':154,'plague-carrier':176,'shield-guardian':198,phantom:152,'fire-imp':142,'frost-wraith':166,berserker:172,'crystal-sentinel':198}
const masters={'shadow-assassin':'shadow-assassin-6-poses-3x2-master-1536x1024.webp','frost-wraith':'frost-wraith-6poses-3x2-master-1536x1024.png'}
const arts=Object.entries(sizes).map(([id,size])=>{
 let asset=Array.isArray(size)?`src/assets/${id==='warlock'?'wizard':id}.webp`:
  'src/assets/es2/production/enemies/'+(masters[id]?`masters/${masters[id]}`:`${id}-body@3x.webp`)
 const webp=asset.replace(/\.png$/i, '.webp')
 if (fs.existsSync(project+'/'+webp)) asset=webp
 return [id, {size:Array.isArray(size)?size:[size,size],asset:`data:image/${asset.split('.').at(-1)};base64,`+fs.readFileSync(project+'/'+asset).toString('base64'),
  layout:Array.isArray(size)?'single':masters[id]?'master':'strip'}]
})
;(async()=>{
 const useWebKit=process.env.ENEMY_RIG_BROWSER==='webkit'
 const browser=useWebKit ? await webkit.launch({headless:true}) : await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),
  headless:true,args:['--no-sandbox','--disable-dev-shm-usage'],
 })
 try {
  const page=await browser.newPage()
  const report=await page.evaluate(async({oldSrc,newSrc,arts})=>{
   function getModule(code){const x={};new Function('exports',code)(x);return x}
   const modules=[getModule(oldSrc),getModule(newSrc)]
   const textures=await Promise.all(arts.map(async ([id,info])=>{
     const im=new Image()
     im.src=info.asset;await im.decode()
     return {id,size:info.size,im,layout:info.layout}
   }))
   const percent=(items,p)=>items.slice().sort((a,b)=>a-b)[Math.floor((items.length-1)*p)]
   const report=[]
   for (const [label,w,h,zoom] of [['desktop',1080,720,1],['portrait',390,844,.55],['landscape',740,390,.65]]) {
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;document.body.append(canvas)
    const ctx=canvas.getContext('2d')
    const calls={drawImage:0,clip:0,transform:0,save:0,restore:0}
    for(const key of Object.keys(calls)){const f=ctx[key].bind(ctx);ctx[key]=(...args)=>{calls[key]++;return f(...args)}}
    const samples=[[],[]]
    const counts=[]
    for (let trial=0;trial<6;trial++) {
     const variant=(trial + (label==='portrait'?1:0))%2
     const api=modules[variant].createEnemyRigReview()
     const actors=Array.from({length:130},(_,i)=>({x:(i%13+.5)*w/13,y:(Math.floor(i/13)+.6)*h/10,hp:100}))
     for(const key of Object.keys(calls))calls[key]=0
     for(let frame=0;frame<15;frame++){
      await new Promise(requestAnimationFrame)
      const start=performance.now()
      ctx.clearRect(0,0,w,h)
      api.startFrame()
      for (let i=0;i<actors.length;i++) {
       const a=actors[i], entry=textures[i%textures.length], idx=(frame+i)%30
       a.x+=Math.sin(i)*1.45;a.y+=Math.cos(i)*.3
       const state=idx<4?'windup':idx<9?'attack':idx<14?'recover':'approach'
       const frameNo=entry.layout==='single'?0:state==='windup'?2:state==='attack'?3:state==='recover'?4:(frame%2)
       const sh=entry.layout==='master'?512:entry.im.naturalHeight
       const sw=entry.layout==='single'?entry.im.naturalWidth:sh
       const sx=entry.layout==='master'?(frameNo%3)*sw:frameNo*sw,sy=entry.layout==='master'?Math.floor(frameNo/3)*sh:0
       const ww=entry.size[0]*zoom,hh=entry.size[1]*zoom
       if(!api.draw(ctx,a,{kind:entry.id,clock:frame/60,state,hit:idx===1?.12:0,direction:i%2?1:-1,attackX:i%3===0?-1:1},
         entry.im,sx,sy,sw,sh,a.x-ww/2,a.y-hh,ww,hh)) throw Error('no paint')
      }
      if(frame>=3)samples[variant].push(performance.now()-start)
      if(Object.values(api.painted).reduce((a,b)=>a+b,0)!==130)throw Error('paint count')
     }
     const pixel=ctx.getImageData(Math.floor(w/2),Math.floor(h/2),1,1).data
     counts[variant]={drawPerFrame:calls.drawImage/15, clipPerFrame:calls.clip/15, transformPerFrame:calls.transform/15, savePerFrame:calls.save/15, restorePerFrame:calls.restore/15, centerPixel:[...pixel]}
    }
    for(const [variant,label2] of ['baseline','candidate'].entries()){
      const a=samples[variant];report.push({viewport:label,variant:label2,count:a.length,medianMs:percent(a,.5),p95Ms:percent(a,.95),...counts[variant]})
    }
    ctx.clearRect(0,0,w,h);canvas.remove()
   }
   return report
  },{oldSrc,newSrc,arts})
  console.log(JSON.stringify({engine:useWebKit?'webkit':'chromium',browserVersion:browser.version(),baseline,metric:'CPU Canvas submission; isolated decoded atlas mesh; not FPS or GPU',actors:130,report},null,2))
 } finally { await browser.close() }
})().catch(x=>{console.error(x);process.exitCode=1})

import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const url=process.env.DEV_URL||'http://127.0.0.1:5197/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']})
try{
 const page=await browser.newPage({viewport:{width:1200,height:1800}})
 await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort())
 await page.goto(url)
 const result=await page.evaluate(async()=>{
  const {loadWorldRuntimeImages}=await import('/src/game/render/es2/production-world.ts')
  const {createNamedBossCanvasRig,namedBossPortrait}=await import('/src/game/render/es2/named-boss-native.ts')
  const {BOSS_DEFINITIONS}=await import('/src/game/content/bosses/definitions.ts')
  const {createBossEncounterController}=await import('/src/game/content/bosses/controller.ts')
  const {createState,resetRun}=await import('/src/game/state.ts')
  const {createRenderAssets,drawFrame}=await import('/src/game/render/index.ts')
  const {loadArtwork}=await import('/src/game/art.ts')
  const {default:manifest}=await import('/src/assets/es5/boss-native/manifest.json')
  const world=loadWorldRuntimeImages();if(!world.namedBosses)throw Error('Formal ES5 loader did not select named art')
  const art=loadArtwork();await Promise.all(Object.values(art).map(im=>im.decode()))
  const canvas=document.createElement('canvas');canvas.id='named-native';canvas.width=1200;canvas.height=1800
  const ctx=canvas.getContext('2d');document.body.replaceChildren(canvas);document.body.style.margin='0'
  ctx.fillStyle='#101824';ctx.fillRect(0,0,1200,1800)
  const records=[];const ids=Object.keys(BOSS_DEFINITIONS)
  for(const [row,id] of ids.entries()){
   const sheet=document.createElement('canvas');sheet.id='poses-'+id;sheet.width=2800;sheet.height=1350;document.body.append(sheet)
   const poseCtx=sheet.getContext('2d');poseCtx.fillStyle='#101824';poseCtx.fillRect(0,0,2800,1350)
   await world.namedBosses.ready(id)
   for(const phase of [1,2,3]){
    const actor={};const snapshot={id,phase,bodyMotion:{pose:'idle',phase,progress:0,x:0,y:0},telegraphs:[],projectiles:[]}
    let draw=world.namedBosses.select(actor,snapshot,0,false);if(!draw)throw Error('Missing formal phase '+id+'/'+phase)
    const images={};for(const [part,pin] of Object.entries(manifest.assets[id+'/phase-'+phase])){const image=new Image();image.src='/'+pin.path;await image.decode();images[part]=image}
    const rig=createNamedBossCanvasRig(id+'/phase-'+phase,images);const limits=new Map;const poses=[]
    const scratch=document.createElement('canvas');scratch.width=scratch.height=1;const c=scratch.getContext('2d')
    for(let i=0;i<=40;i++)for(const pose of ['idle','move','windup','attack','recover','hurt','transform','death']){
     for(const attackId of (['windup','attack','recover'].includes(pose)?BOSS_DEFINITIONS[id].phases[phase-1]:[undefined])){
      const motion={pose,phase,progress:i/40,x:i/40*30,y:0,...(attackId?{attackId}:{})}
      rig.paint(c,motion,i/40,actor,pose==='move',255*[1,1.12,1.24][phase-1],false)
      for(const part of rig.density()){const old=limits.get(part.part);if(!old||part.density<old.density)limits.set(part.part,part)}
      poses.push(pose)
     }
    }
    for(const [col,pose] of ['move','windup','attack','recover','hurt','transform','death'].entries()){
     poseCtx.save();poseCtx.translate(200+col*400,420+(phase-1)*450)
     rig.paint(poseCtx,{pose,phase,progress:pose==='death'?.65:.5,x:0,y:0,attackId:BOSS_DEFINITIONS[id].phases[phase-1][0]},.5,actor,pose==='move',255*[1,1.12,1.24][phase-1],false)
     poseCtx.restore();poseCtx.fillStyle='#e7d4a0';poseCtx.font='16px system-ui';poseCtx.fillText(id+' P'+phase+' '+pose,20+col*400,28+(phase-1)*450)
    }
    const bad=[...limits.values()].filter(x=>x.density<3-1e-8);if(bad.length)throw Error('3x failure '+JSON.stringify(bad))
    ctx.save();ctx.translate(200+(phase-1)*400,420+row*450);draw(ctx,255*[1,1.12,1.24][phase-1],false);ctx.restore()
    ctx.fillStyle='#e7d4a0';ctx.font='16px system-ui';ctx.fillText(id+' / P'+phase,20+(phase-1)*400,28+row*450)
    records.push({id,phase,poses:[...new Set(poses)],samples:poses.length,parts:[...limits.values()]});rig.dispose()
   }
  }
  // Real controller dispatch -> real drawFrame -> native drawImage, without a QA rig flag.
  const encounters=[]
  for(const id of ids){
   await world.namedBosses.ready(id)
   const s=createState();resetRun(s);s.mode='play';s.W=960;s.H=640;s.hero.hp=s.hero.max=1e8
   const assets=createRenderAssets(art);assets.productionWorld=world;assets.prefersReducedMotion=()=>false
   const hooks={sfx(){},message(){},save(){},announce(){},stats(){},contentEvent(){},legacyBossAttackReleased(){}}
   const controller=createBossEncounterController();assets.bosses=controller
   const boss=controller.spawn(s,id,{x:s.hero.x+220,y:s.hero.y+80},hooks);if(!boss)throw Error('spawn')
   const battle=document.createElement('canvas');battle.width=960;battle.height=640;const c=battle.getContext('2d')
   const original=c.drawImage.bind(c);let nativeDraws=0;const seen=new Set
   c.drawImage=(image,...rest)=>{if(image instanceof HTMLImageElement&&image.src.includes('/candidates/rigs/'))nativeDraws++;return original(image,...rest)}
   for(let i=0;i<1000;i++){s.worldClock=s.time=i/60;controller.tick(s,1/60,hooks);seen.add(controller.snapshot(s).bodyMotion?.pose);if(i%6===0)drawFrame(c,s,1,assets)}
   if(!nativeDraws||!seen.has('windup')||!seen.has('attack')||!seen.has('recover'))throw Error('Natural controller not painted '+id+':'+JSON.stringify([...seen]))
   encounters.push({id,nativeDraws,poses:[...seen]})
   if(id===ids[0]){battle.id='named-battle';document.body.append(battle)}
  }
  const portraitProof=[]
  await Promise.all(ids.map(async id=>{const image=new Image();image.src=await namedBossPortrait(id);await image.decode();image.id='portrait-'+id;image.style.width='384px';document.body.append(image);portraitProof.push({id,width:image.naturalWidth,height:image.naturalHeight})}))
  world.namedBosses.dispose()
  return {status:'FORMAL_ES5_CANVAS_NATIVE_REACHABILITY_NOT_HANDSET_ACCEPTANCE',records,encounters,portraitProof}
 })
 assert.equal(result.records.length,12)
 console.log(JSON.stringify({rows:result.records.map(r=>({id:r.id,phase:r.phase,samples:r.samples,minDensity:Math.min(...r.parts.map(p=>p.density))})),encounters:result.encounters}))
 await writeFile(process.env.JSON_PATH||'/tmp/es5-named-native-proof.json',JSON.stringify(result,null,2))
 await page.locator('#named-native').screenshot({path:process.env.EVIDENCE_PATH||'/tmp/es5-named-native.png'})
 for(const id of ['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph']){await writeFile('/tmp/es5-named-poses-'+id+'.png',Buffer.from(await page.locator('#poses-'+id).evaluate(c=>c.toDataURL().split(',')[1]),'base64'));await page.locator('#portrait-'+id).screenshot({path:'/tmp/es5-named-portrait-'+id+'.png'})}
 await page.locator('#named-battle').screenshot({path:process.env.BATTLE_PATH||'/tmp/es5-named-battle.png'})
}finally{await browser.close()}

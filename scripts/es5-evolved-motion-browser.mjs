import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const version=JSON.parse(readFileSync('src/assets/es5/evolved-distinct/manifest.json','utf8')).assets
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']})
try{
const page=await browser.newPage({viewport:{width:1500,height:1550}})
await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(process.env.DEV_URL || 'http://127.0.0.1:5188/').origin?r.continue():r.abort());
await page.goto(process.env.DEV_URL || 'http://127.0.0.1:5188/');
const results=await page.evaluate(async entries=>{
  const {createState,resetRun}=await import('/src/game/state.ts')
  const {FACTION_VARIANT_RULES,createFactionRuntime,spawnFactionEnemy,damageFactionEnemy,tickFactionEnemies,factionPoseFrame}=await import('/src/game/content/enemies/runtime.ts')
  const {drawLiveFactionArt,loadProductionFactionArt,loadFactionVariantReviewArt}=await import('/src/game/render/es2/production-factions.ts')
  const {evolvedMonsterPortrait}=await import('/src/game/render/es2/evolved-monster-art.ts')
  const art=loadProductionFactionArt()
  await loadFactionVariantReviewArt(art)
  const makeImg=async src=>{const img=new Image;img.src=src;await img.decode();return img}
  const canvas=document.createElement('canvas');canvas.width=1500;canvas.height=150*entries.length+45;canvas.id='es5-proof'
  const ctx=canvas.getContext('2d');ctx.fillStyle='#152132';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle='#d8e3f0';ctx.font='16px system-ui';
  ['MOVE A','MOVE B','WINDUP','ATTACK','RECOVER','SPECIAL','HIT','DEFEAT'].forEach((s,i)=>ctx.fillText(s,12+i*187,22))
  document.body.replaceChildren(canvas);document.body.style.margin=0;document.body.style.overflow='auto'
  const log=[];
  for(const [ri,[id,version]] of entries.entries()){
    const base=FACTION_VARIANT_RULES[id].base
    const pair=art[base], n=pair.variantBody.naturalHeight;
    if(!pair.variantBody.src.includes('/evolved-distinct/')||!pair.variantActions.src.includes('/evolved-distinct/'))throw Error(id+' selected wrong atlases')
    const portrait=await makeImg(await evolvedMonsterPortrait(id));
    const px=document.createElement('canvas');px.width=px.height=n;const p=px.getContext('2d');
    p.drawImage(portrait,0,0);const a=p.getImageData(0,0,n,n).data;
    p.clearRect(0,0,n,n);p.drawImage(pair.variantBody,0,0,n,n,0,0,n,n);const b=p.getImageData(0,0,n,n).data;
    if(!a.every((v,i)=>v===b[i]))throw Error(id+' portrait not own actual move cell');
    // Capture legal gameplay snapshots, not a forced Phantom phase. All ten
    // actors must reach the sixth body cel through their real ability dispatch.
    const natural=createFactionRuntime(), actor=spawnFactionEnemy(natural,base,100,0,{variant:id});
    if(id==='ragebreaker')damageFactionEnemy(natural,actor,actor.max*.55,-100,0);
    const snapshots=new Map;let releases=0;
    const arena={runtime:natural,hero:{x:0,y:0},width:960,height:640,onHeroDamage:()=>true,onAttackRelease:()=>releases++};
    for(let i=0;i<600&&snapshots.size<4;i++){
      tickFactionEnemies(arena,1/60);
      if(actor.state==='phase')throw Error(id+' entered an invalid forced special phase');
      const cel=factionPoseFrame(actor,i/60);
      if(cel>=2&&!snapshots.has(cel))snapshots.set(cel,{...actor});
    }
    if(!releases||![2,3,4,5].every(cel=>snapshots.has(cel)))throw Error(id+' lacks naturally reachable attack/special/recovery');
    const calls=[];
    for(let k=0;k<8;k++){
      const s=createState();resetRun(s);s.W=1500;s.H=canvas.height;s.worldClock=k===0?.23:0;
      const rt=createFactionRuntime(), e=spawnFactionEnemy(rt,base,92+k*187,ri*150+170,{variant:id});
      e.facingX=1;
      if(k>=2&&k<=5){
        const snap=snapshots.get(k),dx=e.x-snap.x,dy=e.y-snap.y;
        Object.assign(e,snap,{x:e.x,y:e.y,aimX:snap.aimX+dx,aimY:snap.aimY+dy});
      }
      if(k===6)damageFactionEnemy(rt,e,1,e.x,e.y);
      if(k===7){damageFactionEnemy(rt,e,90000,e.x,e.y);e.deathVisual=e.deathVisualTotal*.32;}
      const original=ctx.drawImage.bind(ctx)
      ctx.drawImage=(source,...args)=>{if (source===pair.variantBody||source===pair.variantActions)calls.push([source===pair.variantActions?'actions':'body',args[0]/n]);return original(source,...args)}
      ctx.save();ctx.translate((92+k*187)*.20,(ri*150+170)*.20);ctx.scale(.80,.80)
      drawLiveFactionArt(ctx,s,rt,art,0,0)
      ctx.restore();ctx.drawImage=original
    }
    const expected=[['body',0],['body',1],['body',2],['body',3],['body',4],['body',5],['actions',0],['actions',1]];
    if(JSON.stringify(calls)!==JSON.stringify(expected))throw Error(id+': '+JSON.stringify(calls))
    ctx.fillStyle='#deb97c';ctx.font='14px system-ui';ctx.fillText(id,10,ri*150+183)
    log.push({id,draws:calls.length,portraitPixelsEqual:true,naturalAbilityDispatch:true,specialState:snapshots.get(5).state});
  }
  return log
},Object.entries(version))
assert.equal(results.length,Object.keys(version).length);
console.log(JSON.stringify(results));
await page.locator('#es5-proof').screenshot({path:process.env.EVIDENCE_PATH || '/tmp/es5-new-combat-render.png',timeout:15000})
}finally{await browser.close()}

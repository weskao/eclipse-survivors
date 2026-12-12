import { t } from '../../../i18n'
import type { Ctx2D } from '../../render/ctx'
import type { createChapterBossArt, ChapterBossMotion } from './battle-art'
import type { createChapterEncounterActor } from './actor'
import type { ChapterBossAttack } from './encounter'
import type { GameState } from '../../types'

type Snapshot = NonNullable<ReturnType<ReturnType<typeof createChapterEncounterActor>['snapshot']>>
type WarningSnapshot = { warning: Snapshot['warning']; actor: Pick<Snapshot['actor'],'hp'> }
export type ChapterBattlePresentation = {
 snapshot(state:GameState):Snapshot|null
 body:Awaited<ReturnType<typeof createChapterBossArt>>
}
// One lifecycle per renderer/encounter, never persistent gameplay state.
const movement = new WeakMap<ChapterBattlePresentation, { actor: Snapshot['actor']; x:number; y:number; at:number; gait:number; amount:number; attack?:ChapterBossAttack }>()
const unit=(n:number)=>Math.max(0,Math.min(1,n))
function visibleWarning(s:GameState,snapshot:WarningSnapshot,ox:number,oy:number) {
 const h=snapshot.warning
 if(!h||snapshot.actor.hp<=0||s.time>=h.clearsAt)return null
 const x=h.point.x+ox,y=h.point.y+oy
 if(s.W<=0||s.H<=0||x+h.radius<0||y+h.radius<0||x-h.radius>s.W||y-h.radius>s.H)return null
 return {h,x,y}
}
export function drawChapterBossWarning(ctx:Ctx2D,s:GameState,snapshot:WarningSnapshot,ox:number,oy:number,reduced:boolean):void{
 const view=visibleWarning(s,snapshot,ox,oy)
 if(!view)return
 const {h,x,y}=view
 const f=unit((s.time-h.issuedAt)/(h.releasesAt-h.issuedAt))
 const color=h.id==='light-verdict'||h.id==='broken-seal'?'#ffe2a1':h.id==='dark-verdict'?'#d0aeff':'#ff8fae'
 ctx.save()
 ctx.beginPath();ctx.arc(x,y,h.radius,0,2*Math.PI)
 if(h.inner){ctx.moveTo(x+h.inner,y);ctx.arc(x,y,h.inner,0,2*Math.PI,true)}
 ctx.fillStyle=color;ctx.globalAlpha=reduced?.16:f>=1?.28:.10+f*.12;ctx.fill('evenodd')
 ctx.globalAlpha=.9;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke()
 if(f<1&&!reduced){ctx.beginPath();ctx.arc(x,y,h.radius,-Math.PI/2,-Math.PI/2+2*Math.PI*f);ctx.lineWidth=5;ctx.stroke()}
 ctx.restore()
}
export function drawChapterBossWarningLabel(ctx:Ctx2D,s:GameState,snapshot:WarningSnapshot,ox:number,oy:number):void{
 const view=visibleWarning(s,snapshot,ox,oy)
 if(!view||s.time>=view.h.releasesAt)return
 const {h,x,y}=view
 const width=Math.min(234,s.W-24)
 if(width<=0)return
 const text=t(h.inner>0?'危險環帶：往內或往外避開':'危險區域：離開圓圈')
 const tx=Math.max(width/2+12,Math.min(s.W-width/2-12,x))
 const ty=Math.max(s.H*.29,Math.min(s.H*.70,y+h.radius+19))
 ctx.save()
 ctx.globalAlpha=1;ctx.font='700 13px system-ui';ctx.textAlign='center'
 ctx.strokeStyle='#100b18';ctx.lineJoin='round';ctx.lineWidth=4
 ctx.strokeText(text,tx,ty,width);ctx.fillStyle='#fff5e8';ctx.fillText(text,tx,ty,width)
 ctx.restore()
}
export function drawChapterBossBody(ctx:Ctx2D,s:GameState,view:ChapterBattlePresentation,snapshot:Snapshot,ox:number,oy:number,reduced:boolean):void{
 const mob=snapshot.actor,x=mob.x+ox,y=mob.y+oy
 if(x < -290 || x>s.W+290 || y< -100 || y>s.H+390)return
 const phase=mob.bossPhase??1
 const clock=s.time
 const {warning,transformAt,lastReleaseAt,lastClearAt}=snapshot
 const death=mob.hp<=0
 let motion=movement.get(view)
 if(!motion || motion.actor!==mob || clock<motion.at){
  motion={actor:mob,x:mob.x,y:mob.y,at:clock,gait:0,amount:0};movement.set(view,motion)
 }
 const dt=Math.max(0,Math.min(.1,clock-motion.at))
 const distance=Math.hypot(mob.x-motion.x,mob.y-motion.y)
 // Reject teleports; only actual forward displacement advances the planted stride.
 const traveling=mob.bossMoving && distance>1e-4 && distance<32 && dt>0
 if(traveling) motion.gait=(motion.gait+distance/86)%1
 const target=traveling?1:0
 motion.amount += (target-motion.amount)*(1-Math.exp(-dt/ .09))
 motion.x=mob.x;motion.y=mob.y;motion.at=clock
 if(warning)motion.attack=warning.id
 const pulse=motion.amount>.01?'move':'idle'
 let clip:ChapterBossMotion['clip']=pulse
 let progress = reduced?0:(pulse==='move'?motion.gait:(mob.phase*.12)%1)
 if(death){clip='death';progress=1-(mob.deathVisual??0)/(mob.deathVisualTotal??.7)}
 else if(clock-transformAt<1.35){clip='transform';progress=(clock-transformAt)/1.35}
 else if(warning && clock<warning.releasesAt){clip='windup';progress=(clock-warning.issuedAt)/(warning.releasesAt-warning.issuedAt)}
 else if(warning && clock<warning.clearsAt){clip='action';progress=(clock-warning.releasesAt)/(warning.clearsAt-warning.releasesAt)}
 else if(clock-lastClearAt<.50&&lastReleaseAt>transformAt){clip='recovery';progress=(clock-lastClearAt)/.50}
 ctx.save()
 if(!death){ctx.fillStyle='#0d0711a0';ctx.beginPath();ctx.ellipse(x,y+5,53,12,0,0,2*Math.PI);ctx.fill()}
 ctx.translate(x,y)
 const portraitScale=s.W<s.H?Math.min(1,Math.max(.72,s.W/485)):1
 ctx.scale(portraitScale,portraitScale)
 view.body.paint(ctx,0,0,{clip,progress:unit(progress),phase,left:snapshot.left,flash:false,attack:motion.attack,moveAmount:reduced?0:motion.amount,
  recoil:reduced||death?0:Math.sin(Math.PI*unit(1-mob.hit/.16))*(mob.hit>0?1:0)})
 ctx.restore()
}

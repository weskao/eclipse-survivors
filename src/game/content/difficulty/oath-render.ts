import { t } from '../../../i18n'
import type { Ctx2D } from '../../render/ctx'
import type { GameState } from '../../types'

/** Canvas owns the exact collision geometry; reduced motion preserves the static tell. */
export function drawOathWorld(ctx: Ctx2D, s: GameState, ox: number, oy: number, reduced: boolean): void {
  const w=s.oathWorld,h=w?.hazard
  if(!w||!h||s.mode==='menu'||s.mode==='result')return
  const x=h.x+ox,y=h.y+oy,r=h.radius
  if(x+r<0||y+r<0||x-r>s.W||y-r>s.H)return
  const progress=Math.max(0,Math.min(1,(s.time-h.start)/(h.releaseAt-h.start)))
  const color=w.kind==='soul-sanctum'?'#8ce6d8':'#dba5ff'
  ctx.save()
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
  if(h.innerRadius>0){ctx.moveTo(x+h.innerRadius,y);ctx.arc(x,y,h.innerRadius,0,Math.PI*2,true)}
  ctx.fillStyle=color;ctx.globalAlpha=h.released?.18:reduced?.13:.08+.12*progress;ctx.fill('evenodd')
  ctx.globalAlpha=.9;ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke()
  if(!h.released&&!reduced){ctx.beginPath();ctx.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*progress);ctx.lineWidth=4;ctx.stroke()}
  if(!h.released){ctx.globalAlpha=1;ctx.fillStyle='#fff4df';ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.fillText(t(h.innerRadius>0?'誓約危險環・中央安全':'誓約危險區・撤離'),x,Math.max(62,y-r-10))}
  ctx.restore()
}

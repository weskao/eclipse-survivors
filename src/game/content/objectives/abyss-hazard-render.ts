import { t } from '../../../i18n'
import type { Ctx2D } from '../../render/ctx'
import type { GameState } from '../../types'

/** Same annulus geometry as the simulation; reduced motion retains both boundaries. */
export function drawAbyssHazard(ctx:Ctx2D,s:GameState,ox:number,oy:number,reduced:boolean):void{
  const h=s.abyssHazard?.warning
  if(!h||s.mode==='menu'||s.mode==='result')return
  const x=h.x+ox,y=h.y+oy,r=h.radius
  if(x+r<0||y+r<0||x-r>s.W||y-r>s.H)return
  const progress=Math.max(0,Math.min(1,(s.time-h.start)/(h.releaseAt-h.start)))
  ctx.save()
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.moveTo(x+h.innerRadius,y);ctx.arc(x,y,h.innerRadius,0,Math.PI*2,true)
  ctx.fillStyle='#dc8fef';ctx.globalAlpha=h.released?.18:reduced?.13:.08+.12*progress;ctx.fill('evenodd')
  ctx.strokeStyle='#efb9ff';ctx.globalAlpha=.9;ctx.lineWidth=2.5;ctx.stroke()
  if(!h.released&&!reduced){ctx.beginPath();ctx.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*progress);ctx.lineWidth=4;ctx.stroke()}
  if(!h.released){ctx.globalAlpha=1;ctx.fillStyle='#fff4df';ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.fillText(t('深淵危險環・中央安全'),x,Math.max(62,y-r-10))}
  ctx.restore()
}

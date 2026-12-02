import { t } from '../../../i18n'
import { BALANCE } from '../../config'
import type { Ctx2D } from '../../render/ctx'
import type { GameState } from '../../types'
export function drawEclipseWorld(ctx:Ctx2D,state:GameState,ox:number,oy:number,reduced:boolean):void{
  const h=state.eclipseWorld?.hazard;if(!h)return
  const progress=Math.max(0,Math.min(1,(state.time-h.start)/Math.max(.001,h.releaseAt-h.start)))
  const draw=(wx:number,wy:number,r:number,inner:number,color:string,label:string)=>{
    const x=wx+ox,y=wy+oy
    if(x+r<0||y+r<0||x-r>state.W||y-r>state.H)return
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
    if(inner>0){ctx.moveTo(x+inner,y);ctx.arc(x,y,inner,0,Math.PI*2,true)}
    ctx.fillStyle=color;ctx.globalAlpha=h.released?.2:reduced?.13:.08+.13*progress;ctx.fill('evenodd')
    ctx.globalAlpha=.9;ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke()
    if(!h.released&&!reduced){ctx.beginPath();ctx.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*progress);ctx.lineWidth=4;ctx.stroke()}
    if(!h.released){ctx.globalAlpha=1;ctx.fillStyle='#fff4df';ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.fillText(t(label),x,Math.max(62,y-r-10))}
  }
  ctx.save()
  if(h.kind==='corruption')draw(h.x,h.y,h.radius,h.innerRadius,'#ff84b5','日蝕腐蝕・中央安全')
  else for(const p of h.points)draw(p.x,p.y,BALANCE.world.totalEclipseCandidate.markerRadius,0,'#ffbc72','軍團入侵')
  ctx.restore()
}

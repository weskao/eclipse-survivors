import { t } from '../../../i18n'
import type { Ctx2D } from '../../render/ctx'
import type { GameState } from '../../types'

const labels={light:'光域反轉・撤離外圈',dark:'暗域反轉・中央安全',rift:'天界裂隙・撤離'}
export function drawChapterWorld(ctx:Ctx2D,state:GameState,ox:number,oy:number,reduced:boolean):void {
  const h=state.chapterWorld?.hazard
  if(!h)return
  const x=h.x+ox,y=h.y+oy,r=h.radius
  if(x+r<0||y+r<0||x-r>state.W||y-r>state.H)return
  const progress=Math.max(0,Math.min(1,(state.time-h.start)/Math.max(.001,h.releaseAt-h.start)))
  const color=h.kind==='light'?'#ffe2a1':h.kind==='dark'?'#c9a1ff':'#7ee8ff'
  ctx.save()
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
  if(h.innerRadius>0) {ctx.moveTo(x+h.innerRadius,y);ctx.arc(x,y,h.innerRadius,0,Math.PI*2,true)}
  ctx.fillStyle=color;ctx.globalAlpha=h.released?.2:reduced?.13:.08+.13*progress;ctx.fill('evenodd')
  ctx.globalAlpha=.9;ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke()
  if(!h.released&&!reduced){ctx.beginPath();ctx.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*progress);ctx.lineWidth=5;ctx.stroke()}
  if(!h.released){ctx.globalAlpha=1;ctx.fillStyle='#fff4df';ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.fillText(t(labels[h.kind]),x,Math.max(62,y-r-10))}
  ctx.restore()
}

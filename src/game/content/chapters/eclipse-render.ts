import { t } from '../../../i18n'
import { BALANCE } from '../../config'
import type { Ctx2D } from '../../render/ctx'
import type { GameState } from '../../types'

const INVASION_COLOR = '#ffbc72'

// Preserve the warning when its real (simulation-owned) spawn location is
// outside a narrow viewport. Intersect the center-to-spawn ray with the
// inset screen rectangle; never move the spawn to accommodate rendering.
function drawInvasionDirection(ctx: Ctx2D, w: number, h: number, x: number, y: number): void {
  const cx = w / 2, cy = h / 2
  const dx = x - cx, dy = y - cy
  const insetX = Math.min(38, w / 4)
  const top = Math.min(104, h / 3), bottom = Math.min(118, h / 3)
  const scale = Math.min(
    (cx - insetX) / Math.abs(dx),
    (dy < 0 ? cy - top : cy - bottom) / Math.abs(dy),
  )
  const length = Math.hypot(dx, dy)
  if (!Number.isFinite(scale) || length === 0) return
  const tx = cx + dx * scale, ty = cy + dy * scale
  const ux = dx / length, uy = dy / length
  const bx = tx - ux * 15, by = ty - uy * 15
  ctx.beginPath()
  ctx.moveTo(tx, ty)
  ctx.lineTo(bx - uy * 7, by + ux * 7)
  ctx.lineTo(bx + uy * 7, by - ux * 7)
  ctx.closePath()
  ctx.globalAlpha = 1
  ctx.fillStyle = INVASION_COLOR
  ctx.fill()
}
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
  else {
    const radius = BALANCE.world.totalEclipseCandidate.markerRadius
    let directions = false
    for (const point of h.points) {
      const x = point.x + ox, y = point.y + oy
      if (x + radius < 0 || y + radius < 0 || x - radius > state.W || y - radius > state.H) {
        if (h.released || state.W <= 0 || state.H <= 0) continue
        drawInvasionDirection(ctx, state.W, state.H, x, y)
        directions = true
      } else draw(point.x, point.y, radius, 0, INVASION_COLOR, '軍團入侵')
    }
    if (directions) {
      // One localized label for the bounded group, not one per offscreen spawn.
      ctx.fillStyle = '#fff4df'
      ctx.font = '700 13px system-ui'
      ctx.textAlign = 'center'
      ctx.fillText(t('軍團入侵'), state.W / 2, Math.min(100, state.H / 3 - 4))
    }
  }
  ctx.restore()
}

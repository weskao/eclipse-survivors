import { octants } from './es4-hero-canvas-victory-approach.mjs'

/** Drive real movement away from the most recent visibly announced attack. */
export function chooseTelegraphDodge({cue,p,targets=[],hazards=[],range=195,boss=null}) {
  if(!cue?.origin||!p||!cue.kind) return null
  const zone=cue.kind==='darkness-field', beam=['shadow-fan','shadow-cross'].includes(cue.kind)
  if(!zone&&!beam||beam&&!cue.axis) return null
  const rel=[p.x-cue.origin.x,p.y-cue.origin.y]
  const length=Math.hypot(...rel)
  const lateral=(x,y)=>Math.abs(x*cue.axis[1]-y*cue.axis[0])
  if(zone&&length>154 || beam&&lateral(...rel)>104) return null
  const separation=(x,y)=>Math.min(280,...targets.map(t=>Math.hypot(t.x-x,t.y-y)-t.radius))
  const risk=(x,y)=>hazards.reduce((n,h)=>n+Math.max(0,h.radius+24-Math.hypot(h.x-x,h.y-y))*(h.weight??1),0)
  const routes=octants.map(vector=>{
    const norm=Math.hypot(...vector), [x,y]=vector.map(v=>v*92/norm)
    const out=zone?Math.hypot(rel[0]+x,rel[1]+y):lateral(rel[0]+x,rel[1]+y)
    const start=zone?length:lateral(...rel)
    const futureBoss=boss?Math.hypot(boss.x-x,boss.y-y)-boss.radius:range*.75
    const danger=Math.max(0,58-separation(x,y))*3+Math.max(0,35-separation(x*.45,y*.45))*2
    const floor=risk(x*.42,y*.42)*2+risk(x,y)*3+risk(x*1.7,y*1.7)*.4
    const useful=Math.max(0,Math.abs(futureBoss-range*.76)-15)*.23
    return {vector,score:Math.min(185,out)*2.15+Math.max(0,out-start)*.24-danger-floor-useful,
      dash:zone&&separation(x*2,y*2)>57&&risk(x*2,y*2)<3&&out>start+40}
  }).sort((a,b)=>b.score-a.score)
  return {vector:routes[0].vector,duration:.27,dash:routes[0].dash,reason:'read-visible-boss-warning'}
}

/** Suggest ordinary movement during a genuinely visible, safe boss opening. */
const directions=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
const separation=(t,x,y)=>Math.hypot(t.x-x,t.y-y)-t.radius

export function paladinBossOpening({frame,boss,targets=[],hazards=[]}) {
  if(!boss || boss.marker || frame.warning || frame.impacts>0 ||
    frame.hp<153 || frame.time<92 || frame.time>=145 || frame.bossHP<45 || !(frame.range>=85)) return null
  const current=separation(boss,0,0)
  const other=targets.filter(t=>Math.hypot(t.x-boss.x,t.y-boss.y)>8)
  const nearest=(x,y)=>Math.min(400,...other.map(t=>separation(t,x,y)))
  const risk=(x,y)=>hazards.reduce((sum,t)=>sum+Math.max(0,27-separation(t,x,y))*(t.weight??1),0)
  const desired=Math.max(40,Math.min(126,frame.range*.67))
  if(nearest(0,0)<42||risk(0,0)>4||current<28) return null
  if(current<=frame.range-12&&current>=desired-18&&nearest(0,0)>61) {
    return {vector:[0,0],duration:.24,dash:false,reason:'open-visible-boss-range'}
  }
  if(current>frame.range+160) return null
  const sign=current<desired?-1:1
  const options=directions.map(vector=>{
    const n=Math.hypot(...vector)
    const [x,y]=vector.map(v=>v*66/n)
    const half=separation(boss,x*.5,y*.5), end=separation(boss,x,y)
    const gain=(current-end)*sign
    const clear=Math.min(nearest(x*.5,y*.5),nearest(x,y))
    return {vector,half,end,gain,clear,risk:risk(x*.5,y*.5)+risk(x,y)}
  }).filter(p=>p.gain>22&&p.clear>48&&p.half>32&&p.end>32&&p.risk<4)
    .sort((a,b)=>(b.gain+Math.min(95,b.clear)*.3)-(a.gain+Math.min(95,a.clear)*.3))
  if(!options.length) return null
  return {vector:options[0].vector,duration:.24,dash:false,reason:'safe-visible-boss-approach'}
}

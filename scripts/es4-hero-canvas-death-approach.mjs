/** Plan only trusted approach/hold input from the live Battle geometry. */
const octants=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
const normalize=(x,y)=>{const n=Math.hypot(x,y)||1;return [x/n,y/n]}
export function chooseNearDeathPosition({position,targets},requested) {
  const [ax,ay]=normalize(...requested)
  if (targets.length===0) return [...requested,.3]
  const sample=(x,y)=>targets.map(({x:tx,y:ty,radius})=>{
    const dx=tx-x,dy=ty-y
    return {gap:Math.hypot(dx,dy)-radius, along:dx*ax+dy*ay, cross:Math.abs(dx*ay-dy*ax)}
  }).sort((a,b)=>a.gap-b.gap)
  const {x,y}=position
  const first=sample(x,y)[0]
  if(first.gap<47 && first.along>0 && first.cross < .29*first.along) return [0,0,.24]
  const candidates=[]
  for(const [dx,dy] of octants) {
    const [u,v]=normalize(dx,dy)
    for(const step of [12,26,48]){
      const nearest=sample(x+u*step,y+v*step)[0]
      const halfway=sample(x+u*step/2,y+v*step/2)[0]
      const alignment = nearest.along>0 && nearest.cross <= nearest.along*.30 ? 100 : 0
      const penalty = Math.max(0,9-halfway.gap)*5
      const score=alignment - Math.abs(nearest.gap-23)*.64 - nearest.cross*.72 - (nearest.along<0 ? 25 : 0) - penalty
      candidates.push({dx,dy,step,score})
    }
  }
  candidates.sort((a,b)=>b.score-a.score)
  const {dx,dy,step}=candidates[0]
  return [dx,dy,step/220]
}

/** Low-health input that does not hold while a nearer off-octant threat closes. */
export function chooseWeakTerminalStep(frame,requested,expectedFacing) {
  const [ax,ay]=normalize(...requested)
  const near=frame.targets.map(t=>{
    const x=t.x-frame.position.x,y=t.y-frame.position.y,along=x*ax+y*ay
    return {aligned:along>0&&Math.abs(x*ay-y*ax)<=along*.33,gap:Math.hypot(x,y)-t.radius}
  }).sort((a,b)=>a.gap-b.gap)[0]
  if (near?.aligned||!near) return frame.facing===expectedFacing ? [0,0,.13] : [...requested,.075]
  const [x,y,seconds]=chooseNearDeathPosition(frame,requested)
  return [x,y,Math.min(.21,seconds)]
}

/** The requested proof heading uses real movement only, regardless of class. */
export function usePreciseTerminalBearing(hero, precision, hp) {
  return (hero === 'crimson-paladin' || precision === true) && Number.isFinite(hp) && hp > 0 && hp < 44
}

/** QA may start steady real input sooner, but never before the low-HP window. */
export function useCommittedTerminalHeading(enabled,hp,maxHP=27) {
  if (!Number.isInteger(maxHP)||maxHP<20||maxHP>44)
    throw new RangeError('Choose a terminal turn threshold from 20 to 44 health')
  return enabled===true&&Number.isFinite(hp)&&hp>0&&hp<maxHP
}

/** Let a real native gesture remain pressed through a close low-health approach. */
export function committedTerminalHoldSeconds(raw) {
  const seconds = raw === undefined ? .215 : Number(raw)
  if (!Number.isFinite(seconds) || seconds < .215 || seconds > 1.2)
    throw new RangeError('Select a low-health terminal hold between 0.215 and 1.2 seconds')
  return seconds
}

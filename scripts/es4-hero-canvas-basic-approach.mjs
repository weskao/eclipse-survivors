/** Choose real Battle movement for an ordinary basic replay. Never aims the hero by writing state. */
const octants=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
export function basicApproach({position,spacing},heading,firingOrigins,options={}) {
  if(!position||!spacing?.targets?.length||!(spacing.range>10))return null
  const range=spacing.range, axis=heading.map(v=>v/Math.hypot(...heading))
  const at=(x,y)=>spacing.targets.map(({x:a,y:b,radius})=>{
    const dx=a-position.x-x,dy=b-position.y-y
    // The combat engine selects range/nearest from the feet, but a ranged
    // release takes its directional octant from the hand, not the feet.
    const grip=firingOrigins?.[dx>=0?'right':'left']
    const shotX=dx-(grip?.x??0), shotY=dy-(grip?.y??0)
    const p=shotX*axis[0]+shotY*axis[1], c=Math.abs(shotX*axis[1]-shotY*axis[0]),gap=Math.hypot(dx,dy)-radius
    return {gap,aligned:p>0&&c<=p*.34,penalty:c+Math.max(0,-p)}
  }).sort((a,b)=>a.gap-b.gap)[0]
  const here=at(0,0)
  const minGap=Math.max(14,range*(options.clearanceRatio??0))
  if(here.aligned&&here.gap>minGap&&here.gap<=range*.96)return {hold:true}
  const choices=octants.flatMap(direction=>[16,30,55,90].map(distance=>{
    const [dx,dy]=direction.map(v=>v/Math.hypot(...direction)*distance)
    const p=at(dx,dy),adjacent=at(dx*.5,dy*.5)
    return{hold:false,direction,distance,score:Number(p.aligned)*115-Math.abs(p.gap-range*.72)*.62
      -.22*p.penalty-.12*distance-Math.max(0,14-adjacent.gap)*5}
  })).sort((a,b)=>b.score-a.score)
  const {hold,direction,distance}=choices[0]
  return {hold,direction,distance}
}

/** Allow extra real opportunities after ordinary rewards interrupt combat. */
export function ordinaryBasicRounds(raw) {
  const count = raw === undefined ? 3 : Number(raw)
  if (!Number.isInteger(count) || count < 3 || count > 8)
    throw new RangeError('Select three to eight ordinary observation rounds')
  return count
}

/** Stay clear of body contact so ordinary Shadowblade recovery can complete. */
export function ordinaryMeleeBasicPilot(hero,enabled) {
  if (enabled && hero==='knight') return {clearanceRatio:.42}
  return enabled && hero==='shadowblade' ? {clearanceRatio:.55} : undefined
}

/** The real projectile grip is needed only for opt-in ranged positioning. */
export function ordinaryRangedGripJob(hero,enabled) {
  if (!enabled) return
  // The live engine resolves this specialization to the Wizard base job.
  if (hero==='spirit-summoner') return 'wizard'
  if (hero==='wizard'||hero==='ranger') return hero
}


/** Use only for an observed missing-pad case; preserve existing replay paths. */
export function ordinaryBasicUsesVerifiedPad(raw) {
  if (raw === undefined || raw === '0') return false
  if (raw === '1') return true
  throw new RangeError('Select 0 or 1 for the verified ordinary basic joystick')
}

/** The observed West route lost whole attacks to contact before or during recovery. */
export function ordinaryRangedClearancePilot(hero, heading, enabled) {
  if (!enabled) return
  if (hero==='wizard' && heading==='w') return {clearanceRatio:.64}
  if (hero==='spirit-summoner' && heading==='e') return {clearanceRatio:.60}
}

/** Read a stable spacing opportunity and release the controller before oversteering. */
export function ordinaryPlantedRangedOpening(sample,heading,grips,clearance) {
  const {mode,position,spacing}=sample??{}
  if (mode!=='play'||!position||!spacing?.targets?.length||!(spacing.range>10)||!grips) return false
  const length=Math.hypot(...heading)
  if(!(length>0)) return false
  const [ax,ay]=heading.map(v=>v/length)
  const targets=spacing.targets.map(({x,y,radius})=>{
    const dx=x-position.x,dy=y-position.y
    const {x:gx,y:gy}=dx>=0?grips.right:grips.left
    const vx=dx-gx,vy=dy-gy
    const forward=vx*ax+vy*ay,normal=Math.abs(vx*ay-vy*ax)
    return {gap:Math.hypot(dx,dy)-radius,aligned:forward>0&&normal<=forward*.28}
  }).sort((a,b)=>a.gap-b.gap)
  const [near,next]=targets
  return near.aligned && near.gap>=spacing.range*clearance && near.gap<=spacing.range*.94 &&
    (!next || next.aligned || next.gap-near.gap>8)
}

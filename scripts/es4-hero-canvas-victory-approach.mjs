/** Pure ordinary input suggestions; cannot affect game outcome or state. */
export const octants = Object.freeze([[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]])
const hypot = Math.hypot
const normalize = (x, y) => {
  const len = hypot(x,y) || 1
  return [x/len, y/len]
}
const project = (x,y) => octants[(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8]
export function chooseClearSteering({hp,time,range,targets,boss,bossHP,bossGone=false,confirmedWeakBossLeft=false,facing,previous,desired,hazards=[],deadline=150,melee=false,preBossRefugePilot=false,finishBearingPilot=false}) {
  const axis = normalize(...desired)
  const distances = targets.map(t=>({...t,d:hypot(t.x,t.y)-t.radius})).sort((a,b)=>a.d-b.d)
  const nearest=distances[0]
  const gap = (x,y) => Math.min(700,...distances.map(t=>hypot(t.x-x,t.y-y)-t.radius))
  const floorRisk = (x,y) => hazards.reduce((risk,h)=>
    risk+Math.max(0,h.radius+26-hypot(h.x-x,h.y-y))*(h.weight??1),0)
  const pathRisk = (x,y) => floorRisk(x*.55,y*.55)+floorRisk(x,y)*2
  // The real HUD may disappear less than one second before the timed
  // clear, before the slower debounce calls that encounter fully gone.
  // With a healthy body, choose a short live normal input in the requested
  // direction only when the observed boss was nearly defeated and is now absent.
  if (finishBearingPilot && confirmedWeakBossLeft && !boss && bossHP===null &&
      time >= deadline-.85 && time < deadline && hp>=69) {
    const [x,y]=axis.map(v=>v*39)
    if (pathRisk(x,y)<5) return {vector:desired,duration:.23,dash:false,reason:'visible-cleared-boss-finish-turn'}
  }
  // Near the actual deadline after the live encounter disappears, find a
  // safe way to turn early. Hold only when no ordinary attack or floor hazard
  // is likely to undo the observed facing. This sends ordinary movement only.
  if (bossGone && !boss && bossHP === null && time >= deadline-8 && time < deadline && hp > 0) {
    const [x,y]=axis.map(v=>v*62)
    const desiredFacing=octants.indexOf(project(...desired))
    const quietGap=Math.max(155,range+19)
    if (facing === desiredFacing && gap(0,0)>quietGap && floorRisk(0,0)<4)
      return {vector:[0,0],duration:.24,dash:false,reason:'hold-quiet-finish'}
    if (gap(x*.55,y*.55)>quietGap && gap(x,y)>quietGap && pathRisk(x,y)<4)
      return {vector:desired,duration:facing === desiredFacing?.32:.28,dash:false,reason:'turn-quiet-finish'}
  }
  const forward = boss && boss.x*axis[0]+boss.y*axis[1]
  const cross = boss && Math.abs(boss.x*axis[1]-boss.y*axis[0])
  // Hold an already genuine facing only while the real weakened boss is
  // locally observed in the same octant and the body has breathing room.
  if (finishBearingPilot && time >= deadline-3 && boss && !boss.marker && bossHP > 0 && bossHP <= 12 &&
      hp >= 58 && facing === octants.indexOf(project(...desired)) &&
      forward >= 60 && cross <= forward*.28 && hypot(boss.x,boss.y)-boss.radius <= range &&
      gap(0,0) >= 64 && floorRisk(0,0) < 4)
    return {vector:[0,0],duration:.18,dash:false,reason:'hold-aligned-boss-finish'}
  const aboutToFinish = time>=deadline-2.2 && (!boss && bossHP===null ||
    boss && bossHP!==null && bossHP<=3 && forward>16 && cross < forward*.38)
  const endingSafely = gap(...axis.map(v=>v*55))>44 && (!nearest || nearest.d>42) &&
    pathRisk(...axis.map(v=>v*55))<4
  if (aboutToFinish && endingSafely)
    return {vector:desired,duration:.32,dash:false,reason:'close-facing'}
  if (!nearest) {
    const heading=boss ? project(boss.x,boss.y) : [0,0]
    if (pathRisk(...normalize(...heading).map(v=>v*70))<4)
      return {vector:heading,duration:.40,dash:false,reason:'clear-field'}
    const vector=octants.map(dir=>({dir,risk:pathRisk(...normalize(...dir).map(v=>v*85))}))
      .sort((a,b)=>a.risk-b.risk)[0].dir
    return {vector,duration:.40,dash:false,reason:'avoid-floor'}
  }
  const meleeRange = Math.max(55,Math.min(180,range*.82))
  const rangedRange = Math.max(115,Math.min(375,range*.88))
  const ideal=melee ? meleeRange : rangedRange
  const close=distances.filter(t=>t.d<165).length
  const bossDistance=boss ? hypot(boss.x,boss.y)-boss.radius : null
  const preBossRefuge = preBossRefugePilot && !boss && !bossGone && bossHP === null && time >= 55 && close >= 2
  if ((boss || preBossRefuge) && hp < (preBossRefuge ? 96 : 85) && nearest.d < 150) {
    const refuges=octants.map(vector=>{
      const [x,y]=normalize(...vector).map(v=>v*80)
      const near=gap(x*.5,y*.5), end=gap(x,y), far=gap(x*1.85,y*1.85)
      const risk=pathRisk(x,y)+floorRisk(x*1.5,y*1.5)
      const longRisk=Math.max(...[.6,1,1.4,1.9].map(n=>floorRisk(x*n,y*n)))
      return {vector,near,end,far,risk,longRisk,
        score:Math.min(160,end)*1.4+Math.min(200,far)*.35+Math.min(140,near)*.5-risk*2.1}
    }).filter(r=>r.end >= nearest.d+12 && r.near > nearest.d && r.risk < (preBossRefuge ? 9 : 26))
      .sort((a,b)=>b.score-a.score)
    const route=refuges[0]
    if (route) return {vector:route.vector,duration:preBossRefuge?.30:.40,
      dash:nearest.d<58 && route.near>32 && route.end>72 && route.far>100 && route.longRisk<3,
      reason:preBossRefuge?'find-preboss-refuge':'find-refuge'}
  }
  // A real finishing strike can settle immediately once the clock is met.
  // Take up the chosen side before entering automatic attack range, based on
  // the observed local boss body, not an old or approximate minimap marker.
  if (boss && !boss.marker && time >= deadline-12 && bossHP > 3 && bossHP <= 35 &&
      hp >= 55 && close <= 7 && (forward < 32 || cross > forward*.37)) {
    const setback=boss.radius+Math.max(170,Math.min(390,ideal+60))
    const [gx,gy]=[boss.x-axis[0]*setback,boss.y-axis[1]*setback]
    const original=hypot(gx,gy)
    const routes=octants.map(vector=>{
      const [x,y]=normalize(...vector).map(v=>v*70)
      const progress=original-hypot(gx-x,gy-y)
      const clearance=Math.min(gap(x*.45,y*.45),gap(x,y))
      const bossGap=hypot(boss.x-x,boss.y-y)-boss.radius
      return {vector,progress,clearance,bossGap,risk:pathRisk(x,y)}
    }).filter(r=>r.progress>=18 && r.clearance>=38 && r.risk<8 &&
      r.bossGap>=Math.min(bossDistance,ideal+12)-4)
      .sort((a,b)=>(b.progress+.25*b.clearance-b.risk)-(a.progress+.25*a.clearance-a.risk))
    if (routes.length) return {vector:routes[0].vector,duration:.30,dash:false,reason:'set-clear-bearing'}
  }
  // Prefer gaining actual ground only while healthy, with a well separated
  // live objective and a continuous safe path. Do not turn ordinary retreat
  // into contact or dash into an unsafe sector.
  if (boss && bossDistance > ideal+70 && bossHP !== null && bossHP > 12 && hp >= 122 && close <= 6 && nearest.d >= 58) {
    const routes=octants.map(vector=>{
      const [x,y]=normalize(...vector).map(v=>v*75)
      const progress=bossDistance-(hypot(boss.x-x,boss.y-y)-boss.radius)
      const clearance=Math.min(gap(x*.42,y*.42),gap(x,y))
      return {vector,progress,clearance,risk:pathRisk(x,y)}
    }).filter(route=>route.progress>=32 && route.clearance>=58 && route.risk<6)
      .sort((a,b)=>(b.progress+.35*b.clearance-b.risk)-(a.progress+.35*a.clearance-a.risk))
    if (routes.length) return {vector:routes[0].vector,duration:.40,dash:false,reason:'safe-objective-approach'}
  }
  const flee = close>=9 || (close>=4 && hp<136) || (time>=67 && time<90 && nearest.d<220)
  const danger=(melee?90:118)+(flee?32:0)+(hp<67?22:0)
  const goal=boss??nearest
  const wantAlignment=boss && bossHP!==null && bossHP<=15 && time>=deadline-10
  if (!flee && !wantAlignment && !boss?.marker && close<=2 && floorRisk(0,0)<4 &&
      nearest.d>danger && (hypot(goal.x,goal.y)-goal.radius)<ideal+15) {
    return {vector:[0,0],duration:.30,dash:false,reason:'safe-attack-range'}
  }
  const options = octants.map(vector=>{
    const [x,y]=normalize(...vector).map(v=>v*90)
    const near=gap(x*.43,y*.43), far=gap(x,y)
    const crowd=distances.filter(t=>hypot(t.x-x,t.y-y)-t.radius<122).length
    const dangerCost=(Math.max(0,danger-near)*1.45+Math.max(0,danger-far)*2.5+crowd*19)*(flee?1.33:1)
    const goalDistance=hypot(goal.x-x,goal.y-y)-goal.radius
    const aimCost=wantAlignment ? Math.abs((goal.x-x)*axis[1]-(goal.y-y)*axis[0])*1.1
      + Math.max(0,22-(goal.x-x)*axis[0]-(goal.y-y)*axis[1])*.7 : 0
    const inertia=previous && (previous[0]*vector[0]+previous[1]*vector[1])>0 ? (flee?18:5) : 0
    const score=Math.min(260,far)*.56+(flee?.31*Math.min(280,gap(x*2,y*2)):0)
      -dangerCost-pathRisk(x,y)*1.8-Math.abs(goalDistance-ideal)*(flee?.06:boss?.marker?1.75:boss?1.12:.56)-aimCost+inertia
    return {vector,score}
  }).sort((a,b)=>b.score-a.score)
  return {vector:options[0].vector,duration:nearest.d<danger?.48:wantAlignment?.24:.38,
    dash:close>=3 && nearest.d<(flee?88:62),reason:flee?'escape-crowd':wantAlignment?'actual-boss-alignment':'take-attack-range'}
}

/** Permit a fresh match, never a replacement for a matching clear's evidence. */
export function mayRetryVictory(observed, direction, errors, attempt, stock = false) {
  const proof = observed?.evidence
  if (stock || attempt !== 1 || errors.length || observed?.mode !== 'result' ||
      !proof?.trustedInput || !Number.isInteger(proof.outcomeTick) ||
      !Number.isInteger(proof.revealTick) || proof.revealTick < proof.outcomeTick ||
      proof.decodes?.some(page => page.decoded === false) ||
      observed.hp !== proof.settledHp) return false
  if (proof.pose === 'death') return observed.hp === 0
  const actual = proof.settledFacing?.direction
  return proof.pose === 'victory' && observed.hp > 0 && Number.isInteger(actual) &&
    actual >= 0 && actual < 8 && actual !== direction
}

/** Rank only the upgrade cards actually offered by the ordinary game. */
export function rankVictoryUpgrade(id, { hp, hpPercent, time }) {
  const critical = hp < 82 || (Number.isFinite(hpPercent) && hpPercent < 38)
  const wounded = hp < 120 || (Number.isFinite(hpPercent) && hpPercent < 62)
  const early = time < 68
  const choices = {
    maxhp: critical ? 55 : wounded ? 47 : early ? 37 : 20,
    shield: critical ? 48 : wounded ? 40 : early ? 35 : 26,
    heal: critical ? 42 : wounded ? 37 : early ? 36 : 18,
    speed: early ? 34 : wounded ? 32 : 18,
    damage: wounded ? 27 : 32, haste: 26, multi: 28, frost: 31,
    chain: 27, bolt: 27, magnet: early ? 30 : 8,
  }
  if (Object.hasOwn(choices, id)) return choices[id]
  if (id.includes('scythe')) return wounded ? 39 : 33
  return /mine|wolf|orb|lance/.test(id) ? 23 : 7
}

/** Correlate real observations for diagnosis without assigning a damage cause. */
export function traceEncounterStep(previous, current, inputSent = null) {
  if (!previous || !current || !Number.isFinite(current.time) || !Number.isFinite(previous.time) ||
      current.time <= previous.time || !Number.isFinite(current.hp) || !Number.isFinite(previous.hp)) return null
  const live = [previous, current].some(x => Number.isFinite(x.bossHP) || x.warning || x.impacts > 0)
  if (!live) return null
  const hpDelta = current.hp - previous.hp
  const warning = current.warning ?? null, priorWarning = previous.warning ?? null
  const impacts = current.impacts ?? 0
  if (hpDelta >= 0 && warning === priorWarning && impacts === (previous.impacts ?? 0)) return null
  return {time:current.time,hp:current.hp,hpDelta,warning,priorWarning,impacts,inputSent}
}

/** A normal Q input near a sampled warning's impact, not a claim about the source of damage. */
export function shouldUseKnightDefensiveQ({ hero, frame, warningSince, lastQ, finishing }) {
  const elapsed = frame.time - warningSince
  return hero === 'knight' && !finishing && frame.warning === 'darkness-field' &&
    Number.isFinite(frame.bossHP) && frame.bossHP > 12 && frame.hp > 0 && frame.hp < 90 &&
    Number.isFinite(warningSince) && elapsed >= .68 && elapsed <= 1.24 && frame.time - lastQ >= 10.8
}

/** Report observed candidates only: an edge ranking does not prove what a swipe actually targeted. */
export function sampleFinishTargets(targets, range) {
  return targets.map(({x,y,radius})=>({x,y,radius,gap:hypot(x,y)-radius,octant:octants.indexOf(project(x,y))}))
    .filter(t=>Number.isFinite(t.gap)&&t.gap<=range)
    .sort((a,b)=>a.gap-b.gap).slice(0,4)
}

/** Suggest the real Paladin Q, never apply HP, effects, facing or outcomes. */
export function shouldUsePaladinDefensiveQ({hero,frame,lastQ,warningSince,closeCount,bossKnown}) {
  if(hero!=='crimson-paladin'||frame.mode!=='play'||!(frame.hpPercent>8)||frame.time-lastQ<13.8)
    return false
  const estimatedCost=Math.ceil(frame.hp*8/frame.hpPercent)
  if(frame.hp-estimatedCost<14) return false
  const activeWarning=warningSince!==null&&warningSince!==undefined&&
    frame.time-warningSince>=.18&&frame.time-warningSince<=1.3
  if(bossKnown&&frame.warning&&activeWarning) return true
  return closeCount >= (bossKnown ? 4 : 7) && frame.hp-estimatedCost >= (bossKnown ? 57 : 87)
}

/** Prefer legal offered sustain/damage; do not modify the ordinary loot rolls. */
export function rankPaladinBattleUpgrade(offer,frame) {
  const id=String(offer).toLowerCase().split(':').at(-1)
  const low=frame.hp<75||frame.hpPercent<35
  if(/ashen?-heart|blood-coin|fragile-crown|cursed-chalice/.test(id))return -25
  if(low&&id==='maxhp')return 72
  if(low&&/heal|shield|tempered-plate|dawn-feather/.test(id))return 65
  if(/blood-scythe|vampire-fang|regeneration|merciful-seed/.test(id))return low?54:60
  if(/magnetic-amulet|magnet/.test(id))return 5
  // A Paladin can keep live ranged pressure while leaving a visible hazard.
  // These are exact IDs from selectable ordinary reward cards.
  if(/^(solar-beam|holy-lance|spectral-bow)$/.test(id))return low?48:frame.time<90?59:55
  if(/^(bolt|meteor|bone-spears)$/.test(id))return low?45:frame.time<90?57:52
  if(!low&&/^(frost|chain|vortex)$/.test(id))return frame.time<85?52:47
  if(!low&&/^(damage|haste|multi|range)$/.test(id))return 43
  return rankVictoryUpgrade(id,frame)
}

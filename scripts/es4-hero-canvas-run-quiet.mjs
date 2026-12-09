import { boundedBrowserOperation } from './es4-hero-canvas-browser-deadline.mjs'

const headings=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
const normalize = ([x,y])=>{const l=Math.hypot(x,y);return [x/l,y/l]}

/** Candidate real movement only; this predicts no outcome and never changes a battle mechanic. */
export function chooseQuietRunHop(state, desired) {
  if (!state?.position || !Number.isFinite(state.range) || !state.targets?.length) return null
  const {position,range,targets}=state, [ax,ay]=normalize(desired)
  const gap=(x,y)=>Math.min(...targets.map(t=>Math.hypot(t.x-position.x-x,t.y-position.y-y)-t.radius))
  if (!state.aiming && [0,60,120].every(n=>gap(ax*n,ay*n)>range+26)) return null
  const current=gap(0,0)
  const candidates=headings.filter(([x,y])=>x!==desired[0]||y!==desired[1]).map(vector=>{
    const [x,y]=normalize(vector).map(v=>v*112)
    const near=gap(x*.45,y*.45), end=gap(x,y)
    const onward=Math.min(gap(x+ax*60,y+ay*60),gap(x+ax*120,y+ay*120))
    return {vector,near,end,onward}
  }).filter(r=>r.near>=Math.min(current,range)-4 && r.end>=current+14)
  return candidates.sort((a,b)=>(b.end+b.onward*.65)-(a.end+a.onward*.65))[0]?.vector??null
}

/** The observer classifies sampled states; it does not assign causation to a gap. */
export function describePaintGaps(trace,states,desired) {
  const summary={total:0,combatPose:0,aimPreview:0,alignedRunWithoutPaint:0,other:0,unknown:0}
  const [x,y]=normalize(desired), byTick=new Map(states.map(s=>[s.tick,s]))
  for(let i=1;i<trace.length;i++)for(let t=trace[i-1].tick+1;t<trace[i].tick;t++) {
    const s=byTick.get(t)
    summary.total++
    if (!s) {summary.unknown++;continue}
    if (['attack','cast','hurt','dash'].includes(s.pose)) {summary.combatPose++;continue}
    const v=s.velocity,dot=v?v.x*x+v.y*y:0
    const aligned=v&&dot>1&&Math.abs(v.x*y-v.y*x)<=dot*Math.tan(Math.PI/8)+1e-5
    if (s.pose==='run'&&aligned) summary[s.aiming?'aimPreview':'alignedRunWithoutPaint']++
    else summary.other++
  }
  return summary
}

// A retry writes a separate receipt rather than erasing a genuine result
// from the other profile. The progress ledger still requires both exact
// profiles, the same revision and the same native manifest digest.
export function runProfiles(profile) {
  if (profile === undefined) return ['desktop', 'portrait']
  if (profile !== 'desktop' && profile !== 'portrait') throw new TypeError('Choose desktop or portrait')
  return [profile]
}

export function runReceiptDirectory(base, profile) {
  runProfiles(profile)
  return profile === undefined ? base : base + '-' + profile
}

export function allRunProfilesPassed(profiles, results) {
  return profiles.length === results.length &&
    profiles.every(profile => results.some(result => result.name === profile && result.pass === true))
}

/** Persist verified/failed profiles before a crashed browser can stall shutdown.
 * This does not alter any receipt or mark an unrecorded profile as passing. */
export async function checkpointRunProfile(results, persist, close, timeoutMs = 3500) {
  let cleanupError
  try { await persist(results) }
  finally {
    try { await boundedBrowserOperation('run renderer context close', close, timeoutMs) }
    catch (error) { cleanupError = String(error) }
  }
  return cleanupError
}

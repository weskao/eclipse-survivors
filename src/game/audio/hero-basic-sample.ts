import type { HeroId, JobId } from '../types'

/** Original attack-release Foley. Contact, equipped weapons and Q keep their own sounds. */
export const HERO_BASIC_CUES = [
  'knight-basic', 'ranger-basic', 'wizard-basic', 'shadowblade-basic',
  'spirit-summoner-basic', 'crimson-paladin-basic',
] as const
export type HeroBasicCue = typeof HERO_BASIC_CUES[number]

const HERO_CUE = {
  knight: 'knight-basic', ranger: 'ranger-basic', wizard: 'wizard-basic',
  shadowblade: 'shadowblade-basic', 'spirit-summoner': 'spirit-summoner-basic',
  'crimson-paladin': 'crimson-paladin-basic',
} as const satisfies Record<HeroId, HeroBasicCue>

export function heroBasicCue(heroId: HeroId, job: JobId): HeroBasicCue {
  // The legacy job supplies the basic animation; a specialization owns its sound.
  return HERO_CUE[heroId === 'shadowblade' || heroId === 'spirit-summoner' || heroId === 'crimson-paladin' ? heroId : job]
}

export function isHeroBasicCue(cue: string): cue is HeroBasicCue {
  return HERO_BASIC_CUES.some(id => id === cue)
}

const PROFILE = {
  'knight-basic': {seconds:.42, seed:7979, level:.112},
  'ranger-basic': {seconds:.205, seed:7927, level:.100},
  'wizard-basic': {seconds:.385, seed:7919, level:.105},
  'shadowblade-basic': {seconds:.34, seed:7907, level:.106},
  'spirit-summoner-basic': {seconds:.395, seed:7883, level:.101},
  'crimson-paladin-basic': {seconds:.345, seed:7879, level:.115},
} as const

const TAU=Math.PI*2
const ring=(f:number,t:number)=>Math.sin(TAU*f*t)
const swell=(t:number,rise:number,fall:number)=>t<=0?0:(1-Math.exp(-t*rise))*Math.exp(-t*fall)
const chirp=(a:number,b:number,t:number,settle:number)=>Math.sin(TAU*(b*t+(a-b)*(1-Math.exp(-settle*t))/settle))
/** Rising-then-falling 0..1 arc of one blade pass over `len` seconds. */
const pass=(t:number,len:number)=>t<=0||t>=len?0:Math.sin(Math.PI*t/len)**2
/** Blade steel: inharmonic free-bar modes with a slow beat; higher modes die first. `d` < 1 rings longer. */
const steel=(f:number,t:number,d=1)=>t<=0?0:(1-Math.exp(-t*900))*(
  (ring(f,t)+.7*ring(f*1.0047,t))*Math.exp(-t*12*d)+.52*ring(f*2.756,t)*Math.exp(-t*31*d)+.23*ring(f*5.404,t)*Math.exp(-t*52*d))

/** Layered swept noise, resonators and room taps; baked once per Web Audio context. */
export function renderHeroBasicSample(cue:HeroBasicCue,rate:number):Float32Array {
  const p=PROFILE[cue]
  const out=new Float32Array(Math.ceil(rate*p.seconds))
  const a=1-Math.exp(-TAU*280/rate), b=1-Math.exp(-TAU*1450/rate), c=1-Math.exp(-TAU*4900/rate)
  const dcPole=1-Math.exp(-TAU*28/rate)
  const tap1=Math.round(rate*.013),tap2=Math.round(rate*.028),tap3=Math.round(rate*.043)
  let seed:number=p.seed, low=0,mid=0,top=0,dc=0,peak=0,energy=0
  let l1=0,b1=0,l2=0,b2=0 // swept band-pass state for blade passes
  for(let i=0;i<out.length;i++){
    const t=i/rate
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const white=seed/2147483648-1
    low+=(white-low)*a; mid+=(white-mid)*b; top+=(white-top)*c
    const body=mid-low, edge=top-mid, air=white-top
    let dry:number
    switch(cue){
      case 'knight-basic': {
        // Plate-gauntlet clank, then a broad, heavy longsword arc whose
        // dawnsteel edge rings on after the cut. Weight, not an impact.
        const w=t-.008, u=t-.078
        const f=2*Math.sin(Math.PI*(380+1500*pass(w,.17))/rate)
        const h=white-l1-.75*b1; b1+=f*h; l1+=f*b1
        dry=(ring(3110,t)+.8*ring(4730,t)+.6*ring(6180,t))*.33*swell(t,2400,95)
          +(ring(2870,t-.017)+.7*ring(5260,t-.017))*.18*swell(t-.017,2400,110)
          +edge*.75*swell(t,3000,140)
          +(b1*1.25+h*.12+low*.6)*pass(w,.17)
          +.4*chirp(120,52,t,9)*pass(w,.2)
          +.32*steel(820,u,.45)+.09*ring(3330,u)*swell(u,300,9)
        break
      }
      case 'ranger-basic': {
        // Dry bowstring snap, string flex, then the arrow's brief feather hiss.
        const u=Math.max(0,t-.016)
        const string=(chirp(431,287,t,63)+.29*chirp(970,757,t,77)+.12*ring(1490,t))
        dry=.75*string*swell(t,780,34)+(edge*.66+air*.27)*swell(t,950,105)
          +(edge*.52+air*.47)*swell(u,140,32)+.18*ring(177,u)*swell(u,300,55)
        break
      }
      case 'wizard-basic': {
        // A hollow void pulse bends downward through an airy, dissonant arc.
        const u=Math.max(0,t-.043)
        dry=(chirp(246,112,t,13)*.67+chirp(344,176,t,18)*.28)*swell(t,93,12)
          +(edge*.33+body*.76)*swell(t,51,12)
          +(.29*chirp(778,431,u,10)+.17*chirp(1127,665,u,11))*swell(u,39,11)
        break
      }
      case 'shadowblade-basic': {
        // Twin daggers: two swept air-cuts, each edge leaving a thin steel ring,
        // over a quiet falling shadow breath. Light and fast, no heavy thump.
        const v=t-.062
        const f1=2*Math.sin(Math.PI*(1300+5600*pass(t,.09))/rate)
        const h1=white-l1-.55*b1; b1+=f1*h1; l1+=f1*b1
        const f2=2*Math.sin(Math.PI*(1600+6200*pass(v,.08))/rate)
        const h2=white-l2-.55*b2; b2+=f2*h2; l2+=f2*b2
        dry=(b1*1.05+h1*.20)*pass(t,.09)+(b2*.95+h2*.24)*pass(v,.08)
          +air*.55*swell(t,3200,260)+air*.45*swell(v,3200,260)
          +.30*steel(1530,t-.024)+.27*steel(1790,v-.020)
          +(.5*chirp(170,58,t,14)+low*1.3)*swell(t,48,10)
        break
      }
      case 'spirit-summoner-basic': {
        // A light staff tick and a breath that rises in two spectral layers.
        const u=Math.max(0,t-.020), v=Math.max(0,t-.074)
        dry=(body*.54+edge*.42)*swell(t,420,43)+.28*ring(543,t)*swell(t,360,45)
          +(chirp(233,348,u,15)*.54+chirp(467,697,u,10)*.26)*swell(u,52,11)
          +(edge*.28+air*.38)*swell(u,41,14)+.16*chirp(735,1015,v,15)*swell(v,31,12)
        break
      }
      case 'crimson-paladin-basic': {
        // A broad armored swing and darker bronze resonance, not a shield impact.
        const u=Math.max(0,t-.023)
        dry=(body*.67+low*.83+edge*.38)*swell(t,60,12)
          +.53*chirp(144,65,t,28)*swell(t,110,17)
          +(ring(301,u)*.41+ring(506,u)*.37+ring(848,u)*.25+ring(1699,u)*.11)*swell(u,215,13)
          +edge*.38*swell(Math.max(0,t-.051),220,32)
        break
      }
    }
    const room=(out[i-tap1]??0)*.13-(out[i-tap2]??0)*.091+(out[i-tap3]??0)*.074
    const limited=Math.tanh((dry+room)*1.14)
    dc+=(limited-dc)*dcPole
    const ramp=Math.min(1,t/.002)
    const tail=Math.min(1,(out.length-1-i)/(rate*.027))
    const x=(limited-dc)*ramp*tail
    out[i]=x;peak=Math.max(peak,Math.abs(x))
    if(t<.12)energy+=x*x
  }
  const gain=Math.min(p.level/Math.sqrt(energy/Math.ceil(rate*.12)),.68/peak)
  if(Number.isFinite(gain))for(let i=1;i<out.length-1;i++)out[i]=out[i]!*gain
  out[0]=0;out[out.length-1]=0
  return out
}

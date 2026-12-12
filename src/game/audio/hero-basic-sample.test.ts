import { describe, expect, it } from 'vitest'
import { renderDashSample } from './dash-sample'
import { HERO_BASIC_CUES, renderHeroBasicSample } from './hero-basic-sample'

describe('original hero basic attack Foley', () => {
  it.each([32000,44100,48000])('renders six finite, quick, click-free and balanced hand-designed samples at %iHz', rate => {
    const samples=HERO_BASIC_CUES.map(cue=>renderHeroBasicSample(cue,rate))
    expect(samples).toHaveLength(6)
    for(const x of samples){
      expect(x.length/rate).toBeGreaterThanOrEqual(.15)
      expect(x.length/rate).toBeLessThanOrEqual(.48)
      expect(x.every(Number.isFinite)).toBe(true)
      expect(x[0]).toBe(0)
      expect(x.at(-1)).toBe(0)
      expect(x.reduce((p,b)=>Math.max(p,Math.abs(b)),0)).toBeLessThan(.75)
      expect(Math.abs(x.reduce((a,b)=>a+b,0)/x.length)).toBeLessThan(.015)
      const early=x.subarray(0,Math.round(rate*.12))
      const rms=Math.sqrt(early.reduce((a,b)=>a+b*b,0)/early.length)
      expect(rms).toBeGreaterThan(.055)
      expect(rms).toBeLessThan(.16)
    }
    for(let i=0;i<samples.length;i++)for(let j=i+1;j<samples.length;j++){
      const a=samples[i]!.subarray(0,rate*.14), b=samples[j]!.subarray(0,rate*.14)
      const dot=a.reduce((x,s,k)=>x+s*b[k]!,0)
      const n=Math.sqrt(a.reduce((x,s)=>x+s*s,0)*b.reduce((x,s)=>x+s*s,0))
      expect(Math.abs(dot/n)).toBeLessThan(.4)
    }
    expect(renderHeroBasicSample(HERO_BASIC_CUES[0]!,rate)).toEqual(samples[0])
  })
})

it.each([32000,48000])('voices the Shadowblade twin daggers as two strikes with a steel ring and a dark, light body at %iHz', rate => {
  const x=renderHeroBasicSample('shadowblade-basic',rate)
  const rms=(a:number,b:number)=>{
    const s=x.subarray(Math.round(a*rate),Math.round(b*rate))
    return Math.sqrt(s.reduce((p,v)=>p+v*v,0)/s.length)
  }
  const win=Array.from({length:40},(_,i)=>rms(i*.005,i*.005+.005))
  const first=Math.max(...win.slice(0,8)), second=Math.max(...win.slice(12,23))
  const i1=win.indexOf(first), i2=win.indexOf(second)
  // Two separate dagger edges: a clear second strike after a dip, not one smeared swing.
  expect(second).toBeGreaterThan(first*.6)
  expect(Math.min(...win.slice(i1,i2+1))).toBeLessThan(Math.min(first,second)*.8)
  // Thin steel keeps ringing after the cuts instead of stopping dry.
  expect(rms(.14,.26)/rms(0,.12)).toBeGreaterThan(.15)
  // A dark shadow under-layer, still far lighter than the knight or paladin weight.
  const k=1-Math.exp(-2*Math.PI*250/rate)
  let lp=0,low=0,all=0
  for(const v of x){lp+=(v-lp)*k;low+=lp*lp;all+=v*v}
  expect(Math.sqrt(low/all)).toBeGreaterThan(.2)
  expect(Math.sqrt(low/all)).toBeLessThan(.45)
})

it.each([32000,48000])('voices the Dawnsteel Knight longsword as an armored, weighted arc with a ringing blade at %iHz', rate => {
  const x=renderHeroBasicSample('knight-basic',rate)
  const rms=(a:number,b:number)=>{
    const s=x.subarray(Math.round(a*rate),Math.round(b*rate))
    return Math.sqrt(s.reduce((p,v)=>p+v*v,0)/s.length)
  }
  const win=Array.from({length:40},(_,i)=>rms(i*.005,i*.005+.005))
  const top=Math.max(...win)
  // The gauntlet/armor clank speaks at once; the heavy blade arc then builds to its peak.
  expect(rms(0,.012)).toBeGreaterThan(top*.3)
  expect(win.indexOf(top)*.005).toBeGreaterThanOrEqual(.05)
  expect(win.indexOf(top)*.005).toBeLessThanOrEqual(.11)
  // A long dawnsteel ring after the cut.
  expect(x.length/rate).toBeGreaterThanOrEqual(.38)
  expect(rms(.2,.34)/rms(0,.12)).toBeGreaterThan(.2)
  // Real swing weight, heavier than the light Shadowblade daggers.
  const k=1-Math.exp(-2*Math.PI*250/rate)
  let lp=0,low=0,all=0
  for(const v of x){lp+=(v-lp)*k;low+=lp*lp;all+=v*v}
  expect(Math.sqrt(low/all)).toBeGreaterThan(.35)
})

it('matches each shipped WAV byte for byte with the reproducible original PCM design', async () => {
  const { readFileSync }=await import('node:fs')
  const unique=new Set<string>()
  for(const cue of [...HERO_BASIC_CUES, 'dash' as const]){
    const wav=readFileSync('public/audio/heroes/'+cue+'.wav')
    expect(wav.toString('ascii',0,4)).toBe('RIFF')
    expect(wav.toString('ascii',36,40)).toBe('data')
    expect(wav.readUInt16LE(20)).toBe(1)
    expect(wav.readUInt16LE(22)).toBe(1)
    expect(wav.readUInt32LE(24)).toBe(32000)
    expect(wav.readUInt16LE(34)).toBe(16)
    const expected=cue==='dash'?renderDashSample(32000):renderHeroBasicSample(cue,32000)
    expect(wav.length-44).toBe(expected.length*2)
    expect(expected.every((v,i)=>wav.readInt16LE(44+i*2)===Math.round(v*32767))).toBe(true)
    unique.add(wav.toString('base64'))
  }
  expect(unique.size).toBe(7)
})

it('renders a short dash with a restrained transient, no click and a finite taper at 48 kHz', () => {
  const x=renderDashSample(48000)
  expect(x.length).toBe(11520)
  expect(x.every(Number.isFinite)).toBe(true)
  expect(x[0]).toBe(0)
  expect(x.at(-1)).toBe(0)
  expect(Math.max(...x.map(Math.abs))).toBeCloseTo(.64,4)
  const power=(a:number,b:number)=>x.subarray(a,b).reduce((p,v)=>p+v*v,0)/(b-a)
  expect(power(0,3600)).toBeGreaterThan(5*power(9000,11520))
})

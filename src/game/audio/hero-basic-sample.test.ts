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

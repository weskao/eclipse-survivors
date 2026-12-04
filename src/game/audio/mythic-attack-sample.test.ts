import { describe, it, expect } from 'vitest'
import { renderMythicAttack, type TrialBoss } from './mythic-attack-sample'
const bosses: TrialBoss[] = ['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph']
describe('original mythic attack PCM',()=>{
  it.each(bosses)('%s has finite, audible, faded warning and impact',boss=>{
    for(const stage of ['warning','release'] as const){
      const seconds=stage==='warning'?1.7:1.25
      const pcm=renderMythicAttack(boss,2,stage,32000,seconds)
      expect(pcm.length).toBe(Math.round(32000*seconds))
      expect(pcm[0]).toBe(0);expect(pcm.at(-1)).toBe(0)
      let peak=0;for(const v of pcm){if(!Number.isFinite(v))throw Error('nonfinite PCM');peak=Math.max(peak,Math.abs(v))}
      expect(peak).toBeGreaterThanOrEqual(.2);expect(peak).toBeLessThanOrEqual(.8)
      expect(pcm).toEqual(renderMythicAttack(boss,2,stage,32000,seconds))
    }
  })
  it('distinguishes all 24 boss/phase/stage combinations',()=>{
    const keys=new Set<string>()
    for(const boss of bosses)for(const phase of [1,2,3] as const)for(const stage of ['warning','release'] as const)
      keys.add(Buffer.from(renderMythicAttack(boss,phase,stage,32000,1.5).buffer).toString('base64'))
    expect(keys.size).toBe(24)
  })
})

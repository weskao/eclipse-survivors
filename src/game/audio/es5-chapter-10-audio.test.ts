import { describe, expect, it } from 'vitest'
import { SFX_CUES, SFX_COOLDOWN } from './sfx'
import { createEs2Score } from './es2/score'
import type { SfxCue } from '../types'
const cues = ["chapter-inversion","chapter-rift-warning","chapter-rift-release","chapter-altar","chapter-seal","archon-warning","archon-release"] as const satisfies readonly SfxCue[]
const scenes = ["shattered-heaven","chapter-celestial-archon-1","chapter-celestial-archon-2","chapter-celestial-archon-3"] as const
describe('Chapter 10 original preview audio',()=>{
  it('owns distinct bounded chapter cue phrases',()=>{
    expect(new Set(cues.map(c=>JSON.stringify(SFX_CUES[c]))).size).toBe(cues.length)
    for(const cue of cues){ expect(SFX_COOLDOWN[cue]).toBeGreaterThan(0);expect(SFX_CUES[cue].length).toBe(3)
      for(const [p,d,t,g] of SFX_CUES[cue]){expect([p,d,t,g].every(Number.isFinite)).toBe(true);expect(d+t).toBeLessThanOrEqual(.65);expect(g).toBeLessThanOrEqual(.07)}
    }
  })
  it.each(scenes)('schedules %s only on music bus and avoids catch-up after a long frame',scene=>{
    const score=createEs2Score(), notes:number[]=[]
    const tone: Parameters<typeof score.schedule>[1]=(p,_at,_dur,g,_wave,bus)=>{expect(bus).toBe('music');expect(g).toBeLessThanOrEqual(.14);notes.push(p)}
    score.change(scene,0);score.schedule(0,tone,1);const n=notes.length
    expect(n).toBeGreaterThan(0);score.schedule(.01,tone,1);expect(notes).toHaveLength(n)
    score.schedule(100,tone,1);expect(notes.length-n).toBeLessThanOrEqual(20)
    score.dispose();const end=notes.length;score.schedule(102,tone,1);expect(notes).toHaveLength(end)
  })
})

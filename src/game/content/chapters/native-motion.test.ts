import { describe, expect, it, vi } from 'vitest'
import { sampleB05 } from './b05-rig.mjs'
import { sampleB06 } from './b06-rig.mjs'
import { drawChapterBossBody, type ChapterBattlePresentation } from './battle-presentation'
import { createState } from '../../state'
import { createFakeCtx } from '../../render/fakes'

const clips = ['idle','move','windup','action','recovery','hurt','transform','death'] as const
const signatures = (sample: typeof sampleB05, ids: string[]) => ids.map(attack => JSON.stringify(sample('action', .5, 3, { attack } as never).parts))
describe('native chapter motion in the common live presentation', () => {
  it('gives the six actual attacks distinct gestures, not only phase variants', () => {
    expect(new Set(signatures(sampleB05, ['light-verdict','dark-verdict','broken-seal']))).toHaveLength(3)
    expect(new Set(signatures(sampleB06, ['corruption','devour','eclipse-ring']))).toHaveLength(3)
  })
  it.each([sampleB05,sampleB06])('settles body before the end of the death fade', sample => {
    const settled = sample('death', .74, 1), ending = sample('death', .99, 1)
    expect(settled.parts).toEqual(ending.parts)
    expect(settled.alpha).toBeGreaterThan(.9)
    expect(ending.alpha).toBeLessThan(.01)
  })
  it.each([sampleB05,sampleB06])('adds recoil to an ongoing attack without replacing it', sample => {
    const normal=sample('windup',.5,1), recoil=sample('windup',.5,1,{recoil:.8} as never)
    expect(recoil.parts.head!.rotation).not.toBe(normal.parts.head!.rotation)
    expect(recoil.alpha).toBe(1)
  })
  it.each([
    [sampleB05,['light-verdict','dark-verdict','broken-seal']],
    [sampleB06,['corruption','devour','eclipse-ring']],
  ] as const)('retains native density, exact attack boundaries and finite joints for every gesture', (sample, attacks) => {
    for(const phase of [1,2,3] as const)for(const attack of attacks){
      const detail={attack,moveAmount:.6,recoil:.4} as never
      expect(sample('windup',1,phase,detail)).toEqual(sample('action',0,phase,detail))
      expect(sample('action',1,phase,detail)).toEqual(sample('recovery',0,phase,detail))
      expect(sample('recovery',1,phase,detail)).toEqual(sample('windup',0,phase,detail))
      for(const clip of clips)for(const progress of [0,.25,.5,.75,1])for(const part of Object.values(sample(clip,progress,phase,detail).parts)){
        // Devourer also exposes its non-image root/pelvis transforms.
        if(!part.scale)continue
        expect([part.x,part.y,part.rotation,part.scale,...part.pivot].every(Number.isFinite)).toBe(true)
        expect(part.scale).toBeLessThanOrEqual(1/3)
      }
    }
  })
  it('uses actual traveled distance, eases movement, retains attack ID and overlays recoil', () => {
    const s=createState(); s.W=960;s.H=540;s.mode='play'
    const actor={x:0,y:0,hp:100,bossPhase:1,phase:0,bossMoving:true,hit:0}
    const snapshot={actor,warning:null,transformAt:-Infinity,lastReleaseAt:-Infinity,lastClearAt:-Infinity,left:false}
    const paint=vi.fn(); const view={body:{paint},snapshot:()=>snapshot} as unknown as ChapterBattlePresentation
    const {ctx}=createFakeCtx()
    const draw=()=>drawChapterBossBody(ctx,s,view,snapshot as never,480,270,false)
    draw();s.time=.05;actor.x=5;draw();const moved=paint.mock.lastCall![3]
    expect(moved.clip).toBe('move');expect(moved.moveAmount).toBeGreaterThan(0);expect(moved.moveAmount).toBeLessThan(1)
    s.time=.1;actor.phase=20;draw();expect(paint.mock.lastCall![3].progress).toBe(moved.progress)
    actor.bossMoving=false;s.time=.15;draw();expect(paint.mock.lastCall![3].moveAmount).toBeLessThan(moved.moveAmount)
    actor.hit=.08; snapshot.warning={id:'light-verdict',issuedAt:0,releasesAt:1,clearsAt:1.3} as never;s.time=.2;draw()
    expect(paint.mock.lastCall![3]).toMatchObject({clip:'windup',attack:'light-verdict'})
    expect(paint.mock.lastCall![3].recoil).toBeGreaterThan(0)
    drawChapterBossBody(ctx,s,view,snapshot as never,480,270,true)
    expect(paint.mock.lastCall![3].recoil).toBe(0)
  })
})

import { describe, expect, it, vi } from 'vitest'
import { createFakeCtx } from '../../render/fakes'
import { createState } from '../../state'
import { drawChapterBossWarning, drawChapterBossWarningLabel } from './battle-presentation'
import type { ChapterBossWarning } from './encounter'
import { getLocale, setLocale } from '../../../i18n'

function draw(width:number,height:number, inner:number, time:number, opts:{x?:number;y?:number;reduced?:boolean;hp?:number}={}) {
 const s=createState();s.W=width;s.H=height;s.time=time
 const {ctx,calls}=createFakeCtx()
 const span=vi.spyOn(ctx,'fillText')
 const warning:ChapterBossWarning={id:inner?'eclipse-ring':'light-verdict',
   phase:1,point:{x:opts.x??width/2,y:opts.y??height/2},radius:150,inner,issuedAt:3,releasesAt:4.2,clearsAt:4.5}
 const snapshot={warning,actor:{hp:opts.hp??200}}
 drawChapterBossWarning(ctx,s,snapshot,0,0,!!opts.reduced)
 const groundTextCount=span.mock.calls.length
 drawChapterBossWarningLabel(ctx,s,snapshot,0,0)
 return {span,calls,groundTextCount}
}
describe('readable chapter boss danger on narrow and reduced-motion displays',()=>{
 it('draws an in-bounds warning that describes a real safe route without relying on color',()=>{
  const before=getLocale()
  const storage={getItem:()=>null,setItem:()=>{}}
  try{
   setLocale('en',storage)
   const ring=draw(320,640,72,3.5,{x:288,y:540,reduced:true})
   expect(ring.groundTextCount).toBe(0)
   expect(ring.span).toHaveBeenCalledTimes(1)
   expect(ring.span).toHaveBeenCalledWith('Danger ring: move inside or outside',expect.any(Number),expect.any(Number),expect.any(Number))
   const call=ring.span.mock.calls[0]!
   const x=call[1], y=call[2], width=call[3]!
   expect(x-width/2).toBeGreaterThanOrEqual(0);expect(x+width/2).toBeLessThanOrEqual(320)
   expect(y).toBeGreaterThan(90);expect(y).toBeLessThan(640)
   expect(ring.calls.filter(x=>x==='arc')).toHaveLength(2)
   setLocale('zh-TW',storage)
   expect(draw(390,844,0,3.5).span).toHaveBeenCalledWith('危險區域：離開圓圈',expect.any(Number),expect.any(Number),expect.any(Number))
  }finally{setLocale(before,storage)}
 })
 it('does not add a warning after the release or for an expired/offscreen/defeated caster',()=>{
  for(const result of [draw(390,844,0,4.3),draw(390,844,0,4.5),
    draw(390,844,0,3.5,{x:650}),draw(390,844,0,3.5,{hp:0})]){
   expect(result.span).not.toHaveBeenCalled()
  }
 })
})

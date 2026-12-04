import { describe, expect, it } from 'vitest'
import { canStartChapter, describeChapter } from './availability'

describe('campaign chapter admission is independent of the sandbox launcher',()=>{
 it('uses the authored world IDs without mapping unidentified predecessors to biome indices',()=>{
   expect(describeChapter('shattered-heaven')).toMatchObject({number:3, boss:'celestial-archon'})
   expect(describeChapter('total-eclipse')).toMatchObject({number:4,boss:'eclipse-devourer'})
   expect(describeChapter('advanced')).toBeUndefined()
   expect(describeChapter('2')).toBeUndefined()
 })
 it('requires a stored unlock and a supported run configuration, and does not mutate the ledger',()=>{
   const unlocked=Object.freeze(['existing-campaign-id','shattered-heaven'])
   expect(canStartChapter('total-eclipse','standard','d1',unlocked)).toEqual({ok:false,reason:'locked'})
   expect(canStartChapter('shattered-heaven','standard','d2',unlocked)).toEqual({ok:true})
   expect(canStartChapter('shattered-heaven','apex','d2',unlocked)).toEqual({ok:false,reason:'incompatible-mode'})
   expect(canStartChapter('shattered-heaven','standard','d0',unlocked)).toEqual({ok:true})
   expect(canStartChapter('shattered-heaven','standard','d6',unlocked)).toEqual({ok:false,reason:'incompatible-difficulty'})
   expect(canStartChapter('advanced','standard','d2',unlocked)).toEqual({ok:false,reason:'unknown-chapter'})
   expect(unlocked).toEqual(['existing-campaign-id','shattered-heaven'])
 })
 it.each(['d0','d1','d2','d3','d4','d5'])('allows a previously unlocked destination to replay on compatible tier %s',tier=>{
   expect(canStartChapter('total-eclipse','standard',tier,['shattered-heaven','total-eclipse'])).toEqual({ok:true})
 })
})

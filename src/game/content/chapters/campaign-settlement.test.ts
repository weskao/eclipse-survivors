import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config'
import type { RunStats } from '../../../meta/types'
import { emptyProfile, SAVE_KEY } from '../../../meta/profile'
import { createMetaProgressionStore, META_V4_HEAD_KEY, META_V4_SLOT_KEYS, type MetaProgressionStore } from '../meta/store'

const policy = {
  predecessorId:'fixture-chapter-two',
  predecessorBoss:'abyss-monarch',
  legacyUnlocks:['fixture-chapter-one','fixture-chapter-two'],
} as const
function fixture(){
 const rows=new Map<string,string>()
 let denied:string|undefined
 const storage={
   getItem:(key:string)=>rows.get(key)??null,
   setItem:(key:string,value:string)=>{if(key===denied)throw Error('denied'); rows.set(key,value)},
 }
 const legacy=JSON.stringify({...emptyProfile(), embers:41,runs:3,wins:1,recentRunIds:['old']})
 storage.setItem(SAVE_KEY,legacy)
 const create=()=>createMetaProgressionStore(storage,4,policy)
 return {rows,storage,legacy,create,failOn:(key?:string)=>denied=key}
}
const run = (id:string, changes:Partial<RunStats>={}):RunStats=>({
 id,mode:'standard',hero:'knight',victory:true,seconds:BALANCE.modes.classic.standard.duration,kills:54,
 level:10,damageDealt:12345,damageTaken:80,remainingHp:60,bossDefeated:true,enemies:{slime:54},abilities:[],...changes,
})
const begin=(store:MetaProgressionStore,id:string,chapterId:string=policy.predecessorId)=>
 store.campaign!.begin({runId:id,chapterId,mode:'standard',difficulty:'d1',kind:'campaign'})
describe('campaign metadata is part of the verified local transaction',()=>{
 it('does not issue by default, to the cloud/legacy store or for isolated/trial runs',()=>{
  const f=fixture()
  expect(createMetaProgressionStore(f.storage,4).campaign).toBeUndefined()
  expect(createMetaProgressionStore(f.storage,3,policy).campaign).toBeUndefined()
  const store=f.create()
  for(const kind of ['sandbox','trial','apex','build-lab'] as const){
   expect(store.campaign!.begin({runId:'fake',chapterId:policy.predecessorId,mode:'standard',difficulty:'d1',kind})).toBeNull()
  }
  expect(begin(store,'fake','advanced')).toBeNull()
  expect(begin(store,'fake','shattered-heaven')).toBeNull()
  expect(store.get().state?.campaignUnlocked).toBeUndefined()
  expect(f.storage.getItem(META_V4_HEAD_KEY)).toBeNull()
 })
 it('pins encounter selection to the same admitted run rather than an unrelated boss rotation',()=>{
  const f=fixture()
  const ordinary=createMetaProgressionStore(f.storage,4)
  for(const boss of ['frost-sovereign','infernal-titan','eclipse-seraph']){
   expect(ordinary.settle({stats:run('prior-'+boss),bossIds:['bosses:'+boss]}).ok).toBe(true)
  }
  const configured={...policy,predecessorBoss:'frost-sovereign'} as const
  const s=createMetaProgressionStore(f.storage,4,configured)
  const campaign=s.campaign!
  const ticket=begin(s,'designated')!
  const encounter=campaign.encounterFor(ticket)
  expect(encounter).toEqual({chapterId:policy.predecessorId, mode:'standard', difficulty:'d1', boss:'frost-sovereign'})
  expect(Object.isFrozen(encounter)).toBe(true)
  expect(campaign.encounterFor({...ticket})).toBeNull()
  expect(createMetaProgressionStore(f.storage,4,configured).campaign!.encounterFor(ticket)).toBeNull()
  expect(campaign.settle(ticket,{stats:run('designated')},'abyss-monarch').reason).toBe('invalid')
  expect(campaign.encounterFor(ticket)).toBe(encounter)
  expect(campaign.settle(ticket,{stats:run('designated')},encounter!.boss).ok).toBe(true)
  expect(campaign.encounterFor(ticket)).toBeNull()
  expect(campaign.encounterFor(begin(s,'named-three','shattered-heaven')!)).toMatchObject({boss:'celestial-archon'})
 })
 it('preserves legacy wins and discoveries without inferring a campaign unlock across two runs',()=>{
  const f=fixture(), old=createMetaProgressionStore(f.storage,3)
  expect(old.settle({stats:run('quick-abyss',{mode:'quick',seconds:150,monsterKills:{'abyss-monarch':1}})}).ok).toBe(true)
  expect(old.settle({stats:run('standard-frost',{monsterKills:{'frost-sovereign':1}})}).ok).toBe(true)
  const migrated=f.create(), state=migrated.get().state!
  expect(state.modeRecords.standard?.wins).toBe(1)
  expect(state.monsterKills).toMatchObject({'abyss-monarch':1,'frost-sovereign':1})
  expect(state.discoveries.bosses).toEqual(['bosses:abyss-monarch','bosses:frost-sovereign'])
  expect(migrated.campaign!.unlocked()).toEqual(policy.legacyUnlocks)
  expect(begin(migrated,'forbidden-from-migration','shattered-heaven')).toBeNull()
 })
 it('requires a matching, store-issued start and actual named boss at clear',()=>{
  const f=fixture();const store=f.create()
  const ticket=begin(store,'true')!
  expect(ticket).toBeTruthy()
  expect(store.campaign!.settle({...ticket},{stats:run('true')},'abyss-monarch')).toMatchObject({ok:false,reason:'ineligible'})
  expect(f.create().campaign!.settle(ticket,{stats:run('true')},'abyss-monarch')).toMatchObject({ok:false,reason:'ineligible'})
  expect(store.campaign!.settle(ticket,{stats:run('different')},'abyss-monarch')).toMatchObject({ok:false,reason:'invalid'})
  expect(store.campaign!.settle(ticket,{stats:run('true')},'frost-sovereign')).toMatchObject({ok:false,reason:'invalid'})
  expect(store.campaign!.settle(ticket,{stats:run('true'),difficulty:'d2'},'abyss-monarch')).toMatchObject({ok:false,reason:'invalid'})
  expect(f.storage.getItem(META_V4_HEAD_KEY)).toBeNull()
 })
 it('atomically advances sequential chapters, preserves prior unlocks and appends each run only once',()=>{
  const f=fixture()
  const s=f.create(), a=begin(s,'legit-2')!
  const result=s.campaign!.settle(a,{stats:run('legit-2')},'abyss-monarch')
  expect(result.ok).toBe(true)
  expect(result.state?.campaignUnlocked).toEqual([...policy.legacyUnlocks,'shattered-heaven'])
  const reloaded=f.create()
  expect(reloaded.campaign!.unlocked()).toEqual(result.state?.campaignUnlocked)
  expect(begin(reloaded,'legit-2')).toBeNull()
  expect(begin(reloaded,'skip','total-eclipse')).toBeNull()
  const b=begin(reloaded,'legit-3','shattered-heaven')!
  const third=reloaded.campaign!.settle(b,{stats:run('legit-3'),bossIds:['bosses:legacy-boss']},'celestial-archon')
  expect(third.ok).toBe(true)
  expect(third.state?.discoveries.bosses).toEqual(['bosses:abyss-monarch','bosses:celestial-archon'])
  expect(f.create().campaign!.unlocked()).toEqual([...policy.legacyUnlocks,'shattered-heaven','total-eclipse'])
  expect(f.storage.getItem(SAVE_KEY)).toBe(f.legacy)
  expect(f.create().get().state?.runIds).toEqual(['old','legit-2','legit-3'])
 })
 it('does not grant from an early clear, an ordinary run receipt or a losing replay',()=>{
  const f=fixture(),s=f.create()
  expect(s.settle({stats:run('ordinary')}).ok).toBe(true)
  expect(s.get().state?.campaignUnlocked).toBeUndefined()
  const a=begin(s,'early')!
  expect(s.campaign!.settle(a,{stats:run('early',{seconds:100})},'abyss-monarch').reason).toBe('invalid')
  const b=begin(s,'lost')!
  expect(s.campaign!.settle(b,{stats:run('lost',{victory:false,bossDefeated:false})},null).ok).toBe(true)
  expect(f.create().campaign!.unlocked()).toEqual(policy.legacyUnlocks)
 })
 it('leaves both reward and entitlement uncommitted if the V4 commit pointer fails',()=>{
  const f=fixture(), s=f.create(), before=s.get(), ticket=begin(s,'retry')!
  f.failOn(META_V4_HEAD_KEY)
  expect(s.campaign!.settle(ticket,{stats:run('retry')},'abyss-monarch')).toMatchObject({ok:false,reason:'storage-failure',rewards:[]})
  expect(f.rows.has(META_V4_SLOT_KEYS.a)).toBe(true)
  expect(f.create().get()).toEqual(before)
  f.failOn()
  expect(s.campaign!.settle(ticket,{stats:run('retry')},'abyss-monarch').ok).toBe(true)
 })
 it('keeps campaign data intact on the feature-off V4 path, and fences out the older writer',()=>{
  const f=fixture(),s=f.create(),ticket=begin(s,'first')!
  expect(s.campaign!.settle(ticket,{stats:run('first')},'abyss-monarch').ok).toBe(true)
  const off=createMetaProgressionStore(f.storage,4)
  expect(off.campaign).toBeUndefined()
  expect(off.settle({stats:run('post-rollback')}).ok).toBe(true)
  expect(off.get().state?.campaignUnlocked).toEqual([...policy.legacyUnlocks,'shattered-heaven'])
  expect(createMetaProgressionStore(f.storage,3).get().status).toBe('blocked')
 })
 it('blocks a malformed envelope rather than silently losing or widening entitlements',()=>{
  const f=fixture(),s=f.create(),ticket=begin(s,'first')!
  expect(s.campaign!.settle(ticket,{stats:run('first')},'abyss-monarch').ok).toBe(true)
  const head=JSON.parse(f.storage.getItem(META_V4_HEAD_KEY)!) as {slot:'a'|'b'}
  const key=META_V4_SLOT_KEYS[head.slot]
  const raw=JSON.parse(f.storage.getItem(key)!)
  raw.state.campaignUnlocked=['total-eclipse']
  f.storage.setItem(key,JSON.stringify(raw))
  expect(f.create().get().status).toBe('blocked')
  expect(f.create().campaign!.unlocked()).toEqual([])
 })
 it('does not run a guessed predecessor or grant from a substituted campaign setup',()=>{
  const f=fixture()
  for(const substituted of [
    {...policy,legacyUnlocks:['fixture-chapter-one']},
    {...policy,legacyUnlocks:[...policy.legacyUnlocks,'total-eclipse']},
    {...policy,legacyUnlocks:[...policy.legacyUnlocks,'shattered-heaven']},
    {...policy,predecessorId:'2'},
  ]){
    expect(createMetaProgressionStore(f.storage,4,substituted).campaign).toBeUndefined()
  }
  const caller={...policy,legacyUnlocks:Array.from<string>(policy.legacyUnlocks)}
  const captured=createMetaProgressionStore(f.storage,4,caller)
  caller.legacyUnlocks.push('shattered-heaven')
  expect(begin(captured,'unapproved','shattered-heaven')).toBeNull()
 })

 it('replays only an already unlocked chapter on D0, without opening the next chapter',()=>{
  const f=fixture(),s=f.create()
  const start={runId:'accessible',chapterId:'shattered-heaven',mode:'standard',difficulty:'d0',kind:'campaign'} as const
  expect(s.campaign!.begin(start)).toBeNull()
  const previous=begin(s,'normal-clear')!
  expect(s.campaign!.settle(previous,{stats:run('normal-clear')},'abyss-monarch').ok).toBe(true)
  const d0=s.campaign!.begin(start)!
  expect(d0).not.toBeNull()
  expect(s.campaign!.settle(d0,{stats:run('accessible'),difficulty:'d0'},'celestial-archon').ok).toBe(true)
  expect(s.campaign!.unlocked()).toEqual([...policy.legacyUnlocks,'shattered-heaven'])
 })

})

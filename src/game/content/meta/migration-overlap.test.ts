import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config'
import type { RunStats } from '../../../meta/types'
import { createMetaProgressionStore, META_V3_HEAD_KEY, META_V3_SLOT_KEYS, META_V4_HEAD_KEY, META_V4_SLOT_KEYS,
  type MetaTransactionResult } from './store'

const policy = { predecessorId: 'fixture-chapter-two', predecessorBoss: 'abyss-monarch',
  legacyUnlocks: ['fixture-chapter-one', 'fixture-chapter-two'] } as const
const run = (id: string): RunStats => ({
  id, mode: 'standard', hero: 'knight', victory: true, seconds: BALANCE.modes.classic.standard.duration,
  kills: 2, level: 2, damageDealt: 1000, damageTaken: 20, remainingHp: 60,
  bossDefeated: true, enemies: { slime: 2 }, abilities: [],
})
function fixture() {
  const rows = new Map<string, string>()
  const disk = { getItem: (name: string) => rows.get(name) ?? null, setItem: (name: string, body: string) => { rows.set(name, body) } }
  const old = createMetaProgressionStore(disk, 3)
  expect(old.settle({ stats: run('legacy-committed') }).ok).toBe(true)
  const newer = createMetaProgressionStore(disk, 4, policy)
  const ticket = newer.campaign!.begin({ runId: 'v4-first-clear', chapterId: policy.predecessorId, mode: 'standard', difficulty: 'd1', kind: 'campaign' })!
  const advanceV4 = () => newer.campaign!.settle(ticket, {stats:run('v4-first-clear')}, policy.predecessorBoss)
  return {rows,disk,old,newer,advanceV4}
}

describe('V3 to V4 save handoff', () => {
  it('keeps both receipts on an ordinary non-overlapping migration', () => {
    const {disk,old,advanceV4} = fixture()
    expect(advanceV4().ok).toBe(true)
    const reload = createMetaProgressionStore(disk,4,policy)
    expect(reload.get()).toMatchObject({ status:'ready',revision:1,state:{runIds:['legacy-committed','v4-first-clear'],
      campaignUnlocked:[...policy.legacyUnlocks,'shattered-heaven']} })
    expect(old.settle({stats:run('legacy-too-late')})).toMatchObject({ok:false,reason:'blocked',rewards:[]})
  })
  it.each(['after-reading-active-slot','after-staging-inactive-slot'] as const)(
    'preserves an acknowledged V4 clear when V3 resumes %s', boundary => {
      const {disk,advanceV4} = fixture()
      const oldHead=disk.getItem(META_V3_HEAD_KEY)
      expect(oldHead).not.toBeNull()
      const {slot}=JSON.parse(oldHead!) as {slot:'a'|'b'}
      let newResult:MetaTransactionResult|undefined
      let legacySlotWrites=0
      const inject=()=>{ if(!newResult) newResult=advanceV4() }
      const migrating=createMetaProgressionStore({
        getItem(key){
          const value=disk.getItem(key)
          if(boundary==='after-reading-active-slot' && key===META_V3_SLOT_KEYS[slot]) inject()
          return value
        },
        setItem(key,value){
          if(key===META_V3_SLOT_KEYS[slot==='a'?'b':'a']) {
            legacySlotWrites++
            disk.setItem(key,value)
            if(boundary==='after-staging-inactive-slot') inject()
          } else disk.setItem(key,value)
        },
      },3)
      const staleResult=migrating.settle({stats:run('stale-v3-save')})
      expect(newResult?.ok).toBe(true)
      expect(disk.getItem(META_V3_HEAD_KEY)).toBe(oldHead)
      expect(legacySlotWrites).toBe(boundary==='after-reading-active-slot'?0:1)
      expect(staleResult).toMatchObject({ok:false,reason:'blocked',rewards:[]})
      const reload=createMetaProgressionStore(disk,4,policy)
      expect(reload.get()).toMatchObject({status:'ready',revision:1,state:{runIds:['legacy-committed','v4-first-clear'],
        campaignUnlocked:[...policy.legacyUnlocks,'shattered-heaven']}})
      expect(reload.settle({stats:run('v4-first-clear')})).toMatchObject({ok:false,reason:'duplicate',rewards:[]})
    },
  )
  it('does not silently reconcile the anchor if an uncoordinated old head write still arrives', () => {
    const {disk,rows,advanceV4} = fixture()
    expect(advanceV4().ok).toBe(true)
    const head=disk.getItem(META_V4_HEAD_KEY)
    expect(head).not.toBeNull()
    const {slot}=JSON.parse(head!) as {slot:'a'|'b'}
    const envelope=rows.get(META_V4_SLOT_KEYS[slot])
    const oldHead=JSON.parse(disk.getItem(META_V3_HEAD_KEY)!) as {revision:number; slot:'a'|'b'}
    // Model a client on an older bundle writing a legitimate new V3 envelope
    // and head after the V4 save has acknowledged. It does not take the lock.
    const oldSlot=oldHead.slot==='a'?'b':'a'
    const oldEnvelope=JSON.parse(disk.getItem(META_V3_SLOT_KEYS[oldHead.slot])!) as {revision:number}
    disk.setItem(META_V3_SLOT_KEYS[oldSlot],JSON.stringify({...oldEnvelope,revision:oldHead.revision+1}))
    disk.setItem(META_V3_HEAD_KEY,JSON.stringify({version:3,revision:oldHead.revision+1,slot:oldSlot}))
    const reload=createMetaProgressionStore(disk,4,policy)
    expect(reload.get()).toMatchObject({status:'blocked',state:null})
    expect(reload.settle({stats:run('must-not-reset-or-replay')})).toMatchObject({ok:false,reason:'blocked',rewards:[]})
    expect(rows.get(META_V4_HEAD_KEY)).toBe(head)
    expect(rows.get(META_V4_SLOT_KEYS[slot])).toBe(envelope)
    expect(JSON.parse(envelope!).state.campaignUnlocked).toContain('shattered-heaven')
    expect(JSON.parse(envelope!).state.runIds).toContain('v4-first-clear')
  })
})

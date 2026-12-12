import { describe, expect, it, vi } from 'vitest'
import { createDeferredNamedBossArt } from './deferred-named-boss'
import type { NamedBossArt } from './named-boss-native'
import type { BossSnapshot } from '../../content/bosses/controller'

const sample = { id:'abyss-monarch',phase:1 } as BossSnapshot
const backend = () => ({ ready:vi.fn(async () => {}), select:vi.fn(), dispose:vi.fn() })

describe('deferred named Boss assets', () => {
  it('does not import the native rig library or request images at mount or on Canvas reads', async () => {
    const rig=backend(), load=vi.fn(async()=>rig), art=createDeferredNamedBossArt(load)
    art.select({},sample,0,false)
    expect(load).not.toHaveBeenCalled()
    await art.ready('abyss-monarch')
    expect(load).toHaveBeenCalledTimes(1)
    expect(rig.ready).toHaveBeenCalledWith('abyss-monarch')
    art.select({},sample,.04,true)
    expect(rig.select).toHaveBeenCalledTimes(1)
  })

  it('coalesces startup and only prepares the latest boss before the module resolves', async () => {
    const rig=backend()
    let finish: (art:NamedBossArt)=>void = () => {}
    const load=vi.fn(()=>new Promise<NamedBossArt>(r=>{finish=r}))
    const art=createDeferredNamedBossArt(load)
    const a=art.ready('abyss-monarch'), b=art.ready('eclipse-seraph')
    expect(load).toHaveBeenCalledTimes(1)
    finish(rig)
    await Promise.all([a,b])
    expect(rig.ready.mock.calls).toEqual([['eclipse-seraph']])
  })

  it('disposes a deferred result from a closed scene without loading any images', async () => {
    const rig=backend(); let finish: (art:NamedBossArt)=>void = () => {}
    const art=createDeferredNamedBossArt(()=>new Promise<NamedBossArt>(r=>{finish=r}))
    const p=art.ready('infernal-titan')
    art.dispose()
    finish(rig); await p
    expect(rig.dispose).toHaveBeenCalledTimes(1)
    expect(rig.ready).not.toHaveBeenCalled()
    expect(art.select({},sample,0,false)).toBeUndefined()
  })
})

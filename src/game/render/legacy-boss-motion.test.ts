import { describe, expect, it, vi } from 'vitest'
import type { GameHooks, Mob } from '../types'
import { createHero, createState } from '../state'
import { tickSpawning } from '../spawn'
import { drawCharacter } from './characters'
import { createFakeCtx, fakeArtwork, fakeImage } from './fakes'
import { chooseLegacyBossPose, createLegacyBossStride, measureLegacyBossStride, nativeLegacyBossRect, type LegacyBossMotion } from './legacy-boss-motion'

function boss(extra: Partial<Mob> = {}): Mob {
  return { type:'boss', x:100,y:200,hp:120,max:120,r:48,speed:72,dmg:20,phase:0,hit:0,slow:0,stagger:0,kx:0,ky:0,...extra }
}
const brain = (state: NonNullable<Mob['ai']>['state'], attack: NonNullable<Mob['ai']>['attack']='slam', releaseFx=0) =>
  ({state,attack,releaseFx,timer:.3,aimX:0,aimY:0,dirX:1,dirY:0,cycle:0})
describe('legacy demon lord art follows the original fight',()=>{
  it.each([
    [boss({ai:brain('windup'),hit:.25}),'windup'],
    [boss({ai:brain('recover','slam',.26)}),'release'],
    [boss({ai:brain('recover','summon',.26)}),'cast'],
    [boss({ai:brain('recover','bolt',.26)}),'cast'],
    [boss({ai:brain('recover','slam',0)}),'recover'],
    [boss({ai:brain('approach'),hit:.16}),'hurt'],
    [boss({hp:0,deathVisual:.66,deathVisualTotal:.7}),'fall'],
    [boss({hp:0,deathVisual:.27,deathVisualTotal:.7}),'defeat'],
  ] as const)('routes real AI or hit/death state to %s', (mob,expected) => {
    const original=JSON.stringify(mob)
    expect(chooseLegacyBossPose(mob,'step-a',false)).toBe(expected)
    expect(JSON.stringify(mob)).toBe(original)
  })

  it('never substitutes the old fallback for an identified named/chapter boss',()=>{
    expect(chooseLegacyBossPose(boss({bossArtId:'abyss-monarch'}),'idle',false)).toBeUndefined()
    expect(chooseLegacyBossPose(boss({chapterBossId:'celestial-archon'}),'idle',false)).toBeUndefined()
  })

  it('keeps a still same-species body for reduced motion; true death still uses its settled pose',()=>{
    const casting=boss({ai:brain('windup')})
    expect(chooseLegacyBossPose(casting,'step-b',true)).toBe('idle')
    expect(chooseLegacyBossPose({...casting,hp:0},'step-b',true)).toBe('defeat')
  })

  it('cycles consecutive weighted steps using actual distance and does not cycle in place',()=>{
    const m=boss({ai:brain('approach')})
    const stride=createLegacyBossStride(m,0)
    expect(measureLegacyBossStride(stride,m,.02)).toBe('idle')
    const poses=new Set<LegacyBossMotion>()
    for(let i=1;i<=20;i++) {
      m.x+=3
      poses.add(measureLegacyBossStride(stride,m,i*.04+.02))
    }
    expect(poses).toEqual(new Set(['step-a','step-a-pass','step-b','step-b-pass']))
    expect(measureLegacyBossStride(stride,m,1.2)).toBe('idle')
    m.x+=500
    expect(measureLegacyBossStride(stride,m,1.3)).toBe('idle')
  })

  it('keeps a real movement sample stable for a second render read in the same tick', () => {
    const mob = boss({ ai: brain('approach') })
    const stride = createLegacyBossStride(mob, 0)
    mob.x += 3
    expect(measureLegacyBossStride(stride, mob, .04)).toBe('step-a')
    expect(measureLegacyBossStride(stride, mob, .04)).toBe('step-a')
  })

  it('draws full uncropped art no bigger than native / 3 with one grounded scale',()=>{
    const r=nativeLegacyBossRect(900,930,255,266,'idle')
    expect(r.width).toBe(255)
    expect(r.height/r.width).toBeCloseTo(930/900)
    expect(r.y+r.height).toBeCloseTo(4)
    const settled=nativeLegacyBossRect(860,810,255,266,'defeat')
    expect(settled.height).toBeLessThan(195)
    expect(settled.y+settled.height).toBeCloseTo(4)
    expect(nativeLegacyBossRect(340,355,255,266,'idle').width).toBeCloseTo(340/3)
  })
})

describe('boss runtime preserves renderer ownership', () => {
  it('notifies the artwork loader only when the existing legacy spawn really occurs', () => {
    const make = () => {
      const s = createState()
      s.hero = createHero('knight'); s.W = 1400; s.H = 850; s.time = 2000; s.spawnT = 30
      return s
    }
    const onLegacyBossSpawn = vi.fn(), sfx = vi.fn()
    const hooks: GameHooks = { onLegacyBossSpawn, sfx, message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn() }
    const legacy = make()
    tickSpawning(legacy, .016, hooks)
    tickSpawning(legacy, .016, hooks)
    expect(legacy.mobs.filter(mob => mob.type === 'boss' && !mob.bossArtId)).toHaveLength(1)
    expect(onLegacyBossSpawn).toHaveBeenCalledTimes(1)
    expect(sfx).toHaveBeenCalledWith('boss')
    const controller = vi.fn()
    tickSpawning(make(), .016, hooks, controller)
    expect(controller).toHaveBeenCalledTimes(1)
    expect(onLegacyBossSpawn).toHaveBeenCalledTimes(1)
  })

  it('lets a ready high-density named renderer own a defeat, without the old body squash', () => {
    const state = createState(); state.W = 900; state.H = 620
    const { ctx, drawn } = createFakeCtx(), art = fakeArtwork(true), high = fakeImage(true)
    const native = vi.fn(() => { ctx.drawImage(high, 0, 0); return true })
    const rig = vi.fn(() => true), reportRenderer = vi.fn(), scale = vi.spyOn(ctx, 'scale')
    drawCharacter(ctx, state, art, {}, boss({ bossArtId: 'abyss-monarch', hp: 0, deathVisual: .35, deathVisualTotal: .7 }),
      0, 0, false, undefined, undefined, undefined, { image: art.boss, phase: 2, nativeReady: true, native, rig, reportRenderer })
    expect(native).toHaveBeenCalledTimes(1)
    expect(rig).not.toHaveBeenCalled()
    expect(scale).not.toHaveBeenCalled()
    expect(drawn).toEqual([high])
    expect(reportRenderer).toHaveBeenCalledWith('native-rig', expect.any(Number))
  })
})

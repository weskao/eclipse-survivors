import { describe, expect, it } from 'vitest'
import { resolveBodyContact } from './body-contact'
import { damageHero } from './combat'
import { BALANCE } from './config'
import { BASE_MONSTER_IDS, ES5_CHAPTER_BOSS_IDS, isFactionMonster, isNamedBoss } from './monster-catalog'
import { createHero, createState } from './state'
import { createFactionRuntime, spawnFactionEnemy } from './content/enemies/runtime'
import { getMode, MODES } from '../meta/modes'
import { difficultyIds, resolveRunConfig } from './content/difficulty/run-config'
import { ENEMY_DEFINITIONS } from './content/enemies/definitions'
import type { GameHooks, Mob } from './types'

const hooks: GameHooks = { sfx() {}, message() {}, offerUpgrades() {}, end() {} }
const setup = () => { const s=createState(); s.hero=createHero('knight'); s.mode='play'; return {s,hero:s.hero} }
const mob = (over: Partial<Mob> = {}): Mob => ({
  x:0,y:0,type:'slime',hp:100,max:100,r:18,speed:0,dmg:11,phase:0,hit:0,slow:0,stagger:0,kx:0,ky:0,...over,
})
describe('body contact damage', () => {
  it('defines a positive base value for every catalog identity', () => {
    const ids = [...BASE_MONSTER_IDS, ...ES5_CHAPTER_BOSS_IDS]
    expect(Object.keys(BALANCE.enemies.contactDamage).sort()).toEqual(ids.sort())
    for (const id of ids) expect(BALANCE.enemies.contactDamage[id]).toBeGreaterThan(0)
  })
  it('chooses one strongest overlapping body and shares the damage cooldown', () => {
    const {s,hero}=setup()
    s.mobs.push(mob(),mob({type:'golem',r:30}))
    resolveBodyContact(s,hooks)
    const loss=BALANCE.enemies.contactDamage.golem
    expect(hero.hp).toBe(hero.max-loss)
    s.mobs[0]!.x=0;s.mobs[0]!.y=0
    resolveBodyContact(s,hooks)
    expect(hero.hp).toBe(hero.max-loss)
    hero.inv=0
    resolveBodyContact(s,hooks)
    expect(hero.hp).toBeLessThan(hero.max-loss)
  })
  it('does not damage on mere attack range, corpse, dash or paused state', () => {
    const {s,hero}=setup()
    s.mobs.push(mob({x:100}),mob({hp:0}))
    resolveBodyContact(s,hooks)
    expect(hero.hp).toBe(hero.max)
    s.mobs.push(mob());hero.dash=.2
    resolveBodyContact(s,hooks)
    hero.dash=0;s.mode='level'
    resolveBodyContact(s,hooks)
    expect(hero.hp).toBe(hero.max)
  })
  it.each(['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph'] as const)('uses %s damage and excludes transition and weakness', id => {
    const {s,hero}=setup()
    const boss=mob({type:'boss',bossArtId:id,r:48,dmg:22,bodyContactSafeUntil:1})
    s.mobs.push(boss)
    resolveBodyContact(s,hooks)
    expect(hero.hp).toBe(hero.max)
    s.time=2;boss.weaknessRemaining=1
    resolveBodyContact(s,hooks)
    expect(hero.hp).toBe(hero.max)
    boss.weaknessRemaining=0
    resolveBodyContact(s,hooks)
    expect(hero.hp).toBe(hero.max-Math.round(BALANCE.enemies.contactDamage[id]*getMode(s.runMode).modifiers.enemyDamage))
  })
  it('supports faction bodies and ignores a phased phantom', () => {
    const {s,hero}=setup()
    const runtime=createFactionRuntime()
    const enemy=spawnFactionEnemy(runtime,'phantom',0,0)!
    enemy.state='phase'
    resolveBodyContact(s,hooks,runtime.enemies)
    expect(hero.hp).toBe(hero.max)
    enemy.state='approach'
    resolveBodyContact(s,hooks,runtime.enemies)
    expect(hero.hp).toBe(hero.max-Math.round(BALANCE.enemies.contactDamage.phantom*getMode(s.runMode).modifiers.enemyDamage))
  })
  it('does not grant immunity or feedback when damage is absorbed', () => {
    const {s,hero}=setup()
    s.mobs.push(mob())
    resolveBodyContact(s,{...hooks,mitigateIncomingDamage:()=>0})
    expect(hero.hp).toBe(hero.max)
    expect(hero.inv).toBe(0)
    expect(s.numberFx).toHaveLength(0)
  })
})

it('scales elite contact from the live attack and the configured contact bonus', () => {
  const {s,hero}=setup()
  const enemy=mob({elite:true,dmg:Math.round(BALANCE.enemies.baseDamage*BALANCE.enemies.eliteDamageMultiplier)})
  s.mobs.push(enemy)
  resolveBodyContact(s,hooks)
  const expected=Math.round(BALANCE.enemies.contactDamage.slime*enemy.dmg/BALANCE.enemies.baseDamage*BALANCE.enemies.contactEliteMultiplier)
  expect(hero.hp).toBe(hero.max-expected)
})

it('passes the real faction attacker to the common post-damage reflection hook', () => {
  const {s,hero}=setup()
  const runtime=createFactionRuntime()
  const enemy=spawnFactionEnemy(runtime,'shield-guardian',0,0)!
  let reflectedSource:unknown
  resolveBodyContact(s,{...hooks,afterDamage:(_amount,_legacy,faction)=>{reflectedSource=faction}},runtime.enemies)
  expect(hero.hp).toBeLessThan(hero.max)
  expect(reflectedSource).toBe(enemy)
})

it.each(BASE_MONSTER_IDS)('lands the configured base contact damage for %s', id => {
  const {s,hero}=setup()
  const runtime=createFactionRuntime()
  if(isFactionMonster(id)) {
    expect(spawnFactionEnemy(runtime,id,0,0)).not.toBeNull()
  } else if(isNamedBoss(id)) {
    s.mobs.push(mob({type:'boss',bossArtId:id,r:48}))
  } else {
    s.mobs.push(mob({type:id,dmg:id==='boss'?BALANCE.enemies.bossDamage:BALANCE.enemies.baseDamage}))
  }
  resolveBodyContact(s,hooks,runtime.enemies)
  expect(hero.hp).toBe(hero.max-BALANCE.enemies.contactDamage[id])
})

it.each(Object.values(MODES))('honors the $id expedition damage modifier for faction and named boss contact', mode => {
  for(const kind of ['shield-guardian','infernal-titan'] as const){
    const {s,hero}=setup()
    s.runMode=mode.id
    const runtime=createFactionRuntime()
    if(kind==='shield-guardian') spawnFactionEnemy(runtime,kind,0,0)
    else s.mobs.push(mob({type:'boss',bossArtId:kind,r:48}))
    resolveBodyContact(s,hooks,runtime.enemies)
    expect(hero.hp).toBe(hero.max-Math.round(BALANCE.enemies.contactDamage[kind]*mode.modifiers.enemyDamage))
  }
})

it('applies the existing shield reduction to contact HP loss', () => {
  const {s,hero}=setup()
  hero.skills.shield=2
  s.mobs.push(mob({type:'golem'}))
  resolveBodyContact(s,hooks)
  const passive=BALANCE.skills.passive
  const expected=BALANCE.enemies.contactDamage.golem*(1-Math.min(passive.shieldReductionCap,2*passive.shieldReductionPerRank))
  expect(hero.max-hero.hp).toBeCloseTo(expected)
})

it('attributes effective body HP loss, not active hits, blocked hits or overkill', () => {
  const {s,hero}=setup()
  s.mobs.push(mob())
  const before=hero.hp
  resolveBodyContact(s,hooks)
  expect(s.combatTelemetry.bodyContactDamage).toBeCloseTo(before-hero.hp)
  expect(s.combatTelemetry.bodyContactHits).toBe(1)
  resolveBodyContact(s,hooks)
  expect(s.combatTelemetry.bodyContactHits).toBe(1)
  hero.inv=0
  damageHero(s,3,hooks)
  expect(s.combatTelemetry.bodyContactDamage).toBeCloseTo(before-hero.hp-3)
  hero.inv=0
  hero.hp=1
  s.mobs[0]!.x=hero.x;s.mobs[0]!.y=hero.y
  const previous=s.combatTelemetry.bodyContactDamage
  resolveBodyContact(s,hooks)
  expect(s.combatTelemetry.bodyContactDamage).toBeCloseTo(previous+1)
  expect(s.combatTelemetry.bodyContactHits).toBe(2)
})

// Named bosses use the combined coefficient; faction spawn already includes the tier.
it.each(['d0','d1','d2'] as const)('applies %s body damage exactly once across compatible modes', difficulty => {
  for (const mode of Object.values(MODES)) {
    if (difficulty === 'd0' && !['quick','standard','endless','relic-hunt'].includes(mode.id)) continue
    const config = resolveRunConfig(mode.id, difficulty, true, difficultyIds)
    const {s,hero}=setup()
    s.runMode=mode.id;s.difficulty=config
    s.mobs.push(mob({type:'boss',bossArtId:'infernal-titan',r:48}))
    resolveBodyContact(s,hooks)
    expect(hero.max-hero.hp).toBe(Math.round(BALANCE.enemies.contactDamage['infernal-titan']*config.modifiers.enemyDamage))
    for (const options of [{}, {affix:'armored' as const}]) {
      hero.hp=hero.max;hero.inv=0;s.mobs=[]
      const runtime=createFactionRuntime(config.unscaledModifiers)
      const actor=spawnFactionEnemy(runtime,'shield-guardian',0,0,options)!
      const liveScale=actor.damage/ENEMY_DEFINITIONS[actor.kind].damage/config.unscaledModifiers.enemyDamage
      resolveBodyContact(s,hooks,runtime.enemies)
      expect(hero.max-hero.hp).toBe(Math.round(BALANCE.enemies.contactDamage[actor.kind]*liveScale*config.modifiers.enemyDamage*(actor.affix?BALANCE.enemies.contactEliteMultiplier:1)))
    }
  }
})

it.each(['d0','d1','d2'] as const)('softens only positive legacy contact growth at %s', difficulty => {
  const tuning=BALANCE.enemies
  expect(tuning.contactGrowthFactor).toBeGreaterThanOrEqual(0)
  expect(tuning.contactGrowthFactor).toBeLessThan(1)
  for(const mode of Object.values(MODES)) {
    if(difficulty==='d0'&&!['quick','standard','endless','relic-hunt'].includes(mode.id)) continue
    const config=resolveRunConfig(mode.id,difficulty,true,difficultyIds)
    for(const elite of [false,true]) for(const level of [0,4,21,40]) {
      const {s,hero}=setup()
      s.runMode=mode.id;s.difficulty=config
      const multiplier=config.modifiers.enemyDamage*(elite?tuning.eliteDamageMultiplier:1)
      const initial=Math.round(tuning.baseDamage*multiplier)
      const attack=Math.round((tuning.baseDamage+level*tuning.damagePerLevel)*multiplier)
      const actor=mob({type:'golem',elite,dmg:attack})
      s.mobs.push(actor)
      resolveBodyContact(s,hooks)
      const expected=Math.round(tuning.contactDamage.golem*(initial+(attack-initial)*tuning.contactGrowthFactor)/tuning.baseDamage*(elite?tuning.contactEliteMultiplier:1))
      expect(hero.max-hero.hp).toBe(expected)
      expect(actor.dmg).toBe(attack)
    }
  }
})
it('preserves lower live contact attack and legacy boss attack scaling', () => {
  const {s,hero}=setup()
  s.mobs.push(mob({type:'golem',dmg:5}))
  resolveBodyContact(s,hooks)
  expect(hero.max-hero.hp).toBe(Math.round(BALANCE.enemies.contactDamage.golem*5/BALANCE.enemies.baseDamage))
  hero.hp=hero.max;hero.inv=0;s.mobs=[mob({type:'boss',dmg:48})]
  resolveBodyContact(s,hooks)
  expect(hero.max-hero.hp).toBe(Math.round(BALANCE.enemies.contactDamage.boss*48/BALANCE.enemies.bossDamage))
})

it('keeps the additional elite contact premium at ten percent, independently of active ATK', () => {
  const tuning=BALANCE.enemies
  expect(tuning.contactEliteMultiplier).toBe(1.1)
  const {s,hero}=setup()
  const attack=Math.round(tuning.baseDamage*tuning.eliteDamageMultiplier)
  const actor=mob({type:'golem',elite:true,dmg:attack})
  s.mobs.push(actor)
  resolveBodyContact(s,hooks)
  expect(hero.max-hero.hp).toBe(Math.round(tuning.contactDamage.golem*attack/tuning.baseDamage*1.1))
  expect(actor.dmg).toBe(attack)
})


it('uses independent E05 base contact damage without inheriting the active attack increase', () => {
  const {s,hero}=setup()
  const runtime=createFactionRuntime()
  expect(spawnFactionEnemy(runtime,'shield-guardian',0,0,{variant:'spellguard'})).not.toBeNull()
  resolveBodyContact(s,hooks,runtime.enemies)
  expect(hero.hp).toBe(hero.max-BALANCE.enemies.spellguardCandidate.contactDamage)
})


it.each([['dark-archer','night-sniper',4],['plague-carrier','corruption-apostle',5]] as const)('preserves independent %s contact tuning', (kind, variant, damage) => {
  const {s,hero}=setup()
  const runtime=createFactionRuntime()
  expect(spawnFactionEnemy(runtime,kind,0,0,{variant})).not.toBeNull()
  resolveBodyContact(s,hooks,runtime.enemies)
  expect(hero.hp).toBe(hero.max-damage)
})

it('uses independent E07 base contact damage without dividing by the legacy Fire Imp attack', () => {
  const {s,hero}=setup()
  const runtime=createFactionRuntime()
  expect(spawnFactionEnemy(runtime,'fire-imp',0,0,{variant:'molten-bomber'})).not.toBeNull()
  resolveBodyContact(s,hooks,runtime.enemies)
  expect(hero.hp).toBe(hero.max-BALANCE.enemies.moltenBomberCandidate.contactDamage)
})


it.each([['berserker','ragebreaker',10],['crystal-sentinel','astral-artillery',12]] as const)('uses independent %s contact damage', (kind,variant,damage) => {
  const {s,hero}=setup()
  const runtime=createFactionRuntime()
  expect(spawnFactionEnemy(runtime,kind,0,0,{variant})).not.toBeNull()
  resolveBodyContact(s,hooks,runtime.enemies)
  expect(hero.hp).toBe(hero.max-damage)
})

it.each(['legacy', 'faction'] as const)('records only effective %s body overlap, not active hits or blocked hits', source => {
  const {s,hero}=setup()
  const runtime=createFactionRuntime()
  const enemy=source==='legacy' ? mob({type:'golem'}) : spawnFactionEnemy(runtime,'shield-guardian',0,0)!
  if ('type' in enemy) s.mobs.push(enemy)
  hero.hp=Math.min(BALANCE.enemies.contactDamage['shield-guardian'],BALANCE.enemies.contactDamage.golem)/2
  const remaining=hero.hp
  resolveBodyContact(s,{...hooks,mitigateIncomingDamage:()=>0},runtime.enemies)
  expect(s.combatTelemetry.bodyContactDamage).toBe(0)
  expect(s.combatTelemetry.bodyContactHits).toBe(0)
  damageHero(s,remaining/2,hooks,'type' in enemy ? enemy : undefined,{contact:true})
  expect(s.damageTaken).toBe(remaining/2)
  expect(s.combatTelemetry.bodyContactDamage).toBe(0)
  expect(s.combatTelemetry.bodyContactHits).toBe(0)
  hero.inv=0
  enemy.x=hero.x;enemy.y=hero.y
  resolveBodyContact(s,hooks,runtime.enemies)
  expect(hero.hp).toBe(0)
  expect(s.damageTaken).toBe(remaining)
  expect(s.combatTelemetry.bodyContactDamage).toBe(remaining/2)
  expect(s.combatTelemetry.bodyContactHits).toBe(1)
  resolveBodyContact(s,hooks,runtime.enemies)
  expect(s.combatTelemetry.bodyContactHits).toBe(1)
})

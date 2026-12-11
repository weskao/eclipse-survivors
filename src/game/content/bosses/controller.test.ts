import { describe, expect, it, vi } from 'vitest'
import { hit, victoryConditionMet } from '../../combat'
import { BALANCE } from '../../config'
import { resolveMasteryRunConfig, resolveRunConfig } from '../difficulty/run-config'
import { tickEnemies } from '../../enemies/ai'
import { MODES, getMode } from '../../../meta/modes'
import type { RunModeId } from '../../../meta/types'
import { MAX_MOBS } from '../../constants'
import { createContentRegistry } from '../registry'
import { createHero, createState } from '../../state'
import type { ContentEvent, GameHooks, GameState } from '../../types'
import { BOSS_PACK } from '../packs/bosses'
import { BOSS_ATTACKS, BOSS_DEFINITIONS, type BossId } from './definitions'
import { createBossEncounterController, intersectsTelegraph, MAX_BOSS_PROJECTILES } from './controller'

function setup(mode: BossId | boolean = false, masteryHealthCandidate = false, mythicPatterns = false) {
  const notices: string[] = []
  const audio: string[] = []
  const controller = createBossEncounterController({
    emit: event => notices.push(event.type),
    cue: id => audio.push(id),
  }, { mythicBoss: typeof mode === 'string' ? mode : undefined, sequentialPhases: mode === true, masteryHealthCandidate, mythicPatterns })
  const state = createState()
  state.mode = 'play'
  state.hero = createHero('knight')
  const hooks: GameHooks = {
    end: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), sfx: vi.fn(),
    content: (s: GameState, event: ContentEvent) => controller.onContentEvent(s, event, hooks),
  }
  return { state, hooks, controller, notices, audio }
}

describe('independent premium boss content', () => {
  it.each(Object.keys(MODES) as RunModeId[])('%s applies existing enemy damage scaling exactly once to boss melee, projectile and zone damage', mode => {
    const multiplier = getMode(mode).modifiers.enemyDamage
    const titan = setup()
    titan.state.runMode = mode
    const boss = titan.controller.spawn(titan.state, 'infernal-titan', { x: 140, y: 0 }, titan.hooks)!
    expect(boss.dmg).toBeCloseTo(BALANCE.bosses.contactDamage * multiplier)
    titan.controller.tick(titan.state, .01, titan.hooks)
    const slam = BOSS_ATTACKS['titan-slam']
    expect(titan.controller.snapshot(titan.state).telegraphs[0]!.damage).toBeCloseTo(slam.damage * multiplier)
    titan.controller.tick(titan.state, slam.windup + .01, titan.hooks)
    expect(titan.state.damageTaken).toBeCloseTo(slam.damage * multiplier)

    const abyss = setup()
    abyss.state.runMode = mode
    abyss.controller.spawn(abyss.state, 'abyss-monarch', { x: 160, y: 0 }, abyss.hooks)
    abyss.state.hero!.inv = 100
    abyss.controller.tick(abyss.state, .01, abyss.hooks)
    const fan = BOSS_ATTACKS['shadow-fan']
    expect(abyss.controller.snapshot(abyss.state).telegraphs.every(t => Math.abs(t.damage - fan.damage * multiplier) < 1e-6)).toBe(true)
    abyss.controller.tick(abyss.state, fan.windup + .01, abyss.hooks)
    const projectiles = abyss.controller.snapshot(abyss.state).projectiles
    expect(projectiles.length).toBeGreaterThan(0)
    for (const projectile of projectiles) expect(projectile.damage).toBeCloseTo(fan.damage * multiplier)
    abyss.controller.tick(abyss.state, fan.recover + .01, abyss.hooks)
    const field = BOSS_ATTACKS['darkness-field']
    const warning = abyss.controller.snapshot(abyss.state).telegraphs.find(t => t.attackId === 'darkness-field')
    expect(warning?.damage).toBeCloseTo(field.damage * multiplier)
    abyss.controller.tick(abyss.state, field.windup + .01, abyss.hooks)
    const active = abyss.controller.snapshot(abyss.state).telegraphs.find(t => t.attackId === 'darkness-field' && t.stage === 'active')
    expect(active?.damage).toBeCloseTo(field.damage * multiplier)
  })
  it('registers all four bosses with unique namespaced effects without changing the default pack manifest', () => {
    const names = Object.keys(BOSS_DEFINITIONS) as BossId[]
    expect(names).toHaveLength(4)
    const registry = createContentRegistry([BOSS_PACK])
    expect(registry.packs[0]?.enemies?.map(e => e.id)).toEqual(names.map(id => `bosses:${id}`))
    expect(new Set(registry.packs[0]?.effects?.map(e => e.id)).size).toBeGreaterThanOrEqual(5)
    expect(names.every(id => BOSS_DEFINITIONS[id].phases.length >= 3)).toBe(true)
  })

  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s: spawns only one required boss, exposes health UI and starts with a warning', id => {
    const { state, hooks, controller, notices } = setup()
    const mob = controller.spawn(state, id, { x: 190, y: 0 }, hooks)
    expect(mob).not.toBeNull()
    expect(mob?.type).toBe('boss')
    expect(state.bossSpawned).toBe(true)
    expect(state.bossDefeated).toBe(false)
    expect(controller.spawn(state, id, { x: 300, y: 0 }, hooks)).toBeNull()
    expect(state.mobs.filter(m => m.type === 'boss')).toHaveLength(1)
    expect(controller.hud(state)).toMatchObject({ id, phase: 1, hpPercent: 100 })
    controller.tick(state, 2, hooks)
    expect(controller.snapshot(state).telegraphs.length).toBeGreaterThan(0)
    expect(notices).toContain('intro')
    expect(notices).toContain('warning')
  })

  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s: crosses two real thresholds once and cancels stale attacks', id => {
    const { state, hooks, controller, notices } = setup()
    const boss = controller.spawn(state, id, { x: 170, y: 0 }, hooks)!
    controller.tick(state, 0.1, hooks)
    expect(controller.snapshot(state).telegraphs.length).toBeGreaterThan(0)
    boss.hp = boss.max * 0.65
    controller.tick(state, 0.05, hooks)
    expect(controller.hud(state)?.phase).toBe(2)
    expect(controller.snapshot(state).telegraphs).toHaveLength(0)
    boss.hp = boss.max * 0.32
    controller.tick(state, 0.05, hooks)
    expect(controller.hud(state)?.phase).toBe(3)
    controller.tick(state, 0.05, hooks)
    expect(notices.filter(x => x === 'phase')).toHaveLength(2)
  })

  it('matches circle, ring, beam and rotating safe-sector geometry at exact hitbox boundaries', () => {
    const base = { attackId: 'test', x: 0, y: 0, damage: 10, color: '#fff', harmless: false }
    const circle = { ...base, shape: 'circle' as const, radius: 100, innerRadius: 0, width: 0, angle: 0, length: 0, safeAngle: 0 }
    const ring = { ...circle, shape: 'ring' as const, radius: 120, innerRadius: 70 }
    const beam = { ...circle, shape: 'beam' as const, radius: 0, width: 20, length: 200 }
    const arena = { ...circle, shape: 'arena' as const, radius: 150, safeAngle: 0 }
    expect(intersectsTelegraph(circle, 100, 0)).toBe(true)
    expect(intersectsTelegraph(circle, 100.1, 0)).toBe(false)
    expect(intersectsTelegraph(ring, 69, 0)).toBe(false)
    expect(intersectsTelegraph(ring, 90, 0)).toBe(true)
    expect(intersectsTelegraph(beam, 150, 10)).toBe(true)
    expect(intersectsTelegraph(beam, -50, 0)).toBe(false)
    expect(intersectsTelegraph(arena, 100, 0)).toBe(false)
    expect(intersectsTelegraph(arena, -100, 0)).toBe(true)
  })

  it('locks telegraphed area attacks before impact so moving out is real counterplay', () => {
    const { state, hooks, controller } = setup()
    controller.spawn(state, 'infernal-titan', { x: 140, y: 0 }, hooks)
    controller.tick(state, 0.01, hooks)
    const telegraph = controller.snapshot(state).telegraphs[0]!
    expect(telegraph).toBeDefined()
    state.hero!.x = 1100
    state.hero!.y = 1100
    controller.tick(state, 1.4, hooks)
    expect(state.hero!.hp).toBe(state.hero!.max)
  })

  it('resolves a locked melee telegraph against the actual live hero hitbox', () => {
    const { state, hooks, controller } = setup()
    controller.spawn(state, 'infernal-titan', { x: 140, y: 0 }, hooks)
    controller.tick(state, 0.01, hooks)
    const warning = controller.snapshot(state).telegraphs[0]!
    expect(intersectsTelegraph(warning, state.hero!.x, state.hero!.y, 15)).toBe(true)
    controller.tick(state, 1.71, hooks)
    expect(state.hero!.hp).toBeLessThan(state.hero!.max)
    expect(state.damageTaken).toBeGreaterThan(0)
  })

  it.each([{ remaining: .2, hit: false }, { remaining: .9, hit: true }])('resolves zone pulses only before expiry ($remaining seconds remaining)', ({ remaining, hit }) => {
    const { state, hooks, controller } = setup()
    controller.spawn(state, 'abyss-monarch', { x: 160, y: 0 }, hooks)
    const hero = state.hero!
    hero.inv = 100
    const fan = BOSS_ATTACKS['shadow-fan']
    const field = BOSS_ATTACKS['darkness-field']
    controller.tick(state, .01, hooks)
    controller.tick(state, fan.windup + .01, hooks)
    controller.tick(state, fan.recover + .01, hooks)
    controller.tick(state, field.windup + .01, hooks)
    controller.tick(state, field.duration! - remaining, hooks)
    const zone = controller.snapshot(state).telegraphs.find(t => t.attackId === 'darkness-field' && t.stage === 'active')!
    expect(zone).toBeDefined()
    hero.x = zone.x; hero.y = zone.y; hero.inv = 0
    const before = state.damageTaken
    controller.tick(state, .8, hooks)
    if (hit) expect(state.damageTaken).toBeGreaterThan(before)
    else expect(state.damageTaken).toBe(before)
  })

  it('bounds active projectiles even over repeated attacks and applies swept hits only once', () => {
    const { state, hooks, controller } = setup()
    controller.spawn(state, 'abyss-monarch', { x: 160, y: 0 }, hooks)
    for (let i = 0; i < 100; i++) {
      controller.tick(state, 0.1, hooks)
      expect(controller.snapshot(state).projectiles.length).toBeLessThanOrEqual(MAX_BOSS_PROJECTILES)
    }
    expect(state.hero!.hp).toBeLessThanOrEqual(state.hero!.max)
  })

  it('limits summoned minions at both the boss cap and total mob budget', () => {
    const { state, hooks, controller } = setup()
    state.runMode = 'challenge'
    const boss = controller.spawn(state, 'abyss-monarch', { x: 180, y: 0 }, hooks)!
    boss.hp = boss.max * 0.6
    state.hero!.inv = 1_000 // deterministic survival during this isolated AI test
    for (let i = 0; i < 450; i++) controller.tick(state, 0.1, hooks)
    const minions = state.mobs.filter(m => m.summonedByBoss && m.hp > 0)
    expect(minions.length).toBeGreaterThan(0)
    for (const minion of minions) expect(minion.dmg).toBeCloseTo(BALANCE.bosses.summonDamage * getMode(state.runMode).modifiers.enemyDamage)
    expect(minions.length).toBeLessThanOrEqual(6)
    expect(state.mobs.length).toBeLessThanOrEqual(MAX_MOBS + 1)
    // The cap is on LIVING minions: a cleared wave must allow new summons.
    for (const minion of minions) minion.hp = 0
    state.mobs = state.mobs.filter(m => m.hp > 0)
    for (let i = 0; i < 200; i++) controller.tick(state, 0.1, hooks)
    expect(state.mobs.some(m => m.summonedByBoss && m.hp > 0)).toBe(true)
    controller.onContentEvent(state, { type: 'scene-change', index: 1 }, hooks)
    expect(state.mobs).toContain(boss)
    expect(state.mobs.some(m => m.summonedByBoss)).toBe(false)
  })

  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s: passes the same exact attack to warning, release and recovery poses', id => {
    const { state, hooks, controller } = setup()
    state.hero!.inv = 100
    controller.spawn(state, id, { x: 520, y: 0 }, hooks)
    controller.tick(state, 0.01, hooks)
    const warning = controller.snapshot(state).telegraphs[0]!
    const attackId = BOSS_DEFINITIONS[id].phases[0][0]!
    expect(warning.attackId).toBe(attackId)
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'windup', attackId })
    controller.tick(state, BOSS_ATTACKS[attackId].windup + .01, hooks)
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'attack', attackId })
    controller.tick(state, .29, hooks)
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'recover', attackId })
  })

  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s: continuously tracks the hero during attack recovery', id => {
    const { state, hooks, controller } = setup()
    const boss = controller.spawn(state, id, { x: 520, y: 0 }, hooks)!
    controller.tick(state, 0.01, hooks)
    const warning = controller.snapshot(state).telegraphs[0]!
    const originalX = boss.x
    controller.tick(state, 0.3, hooks)
    expect(boss.x).toBe(originalX) // Warning hitboxes stay locked while the boss telegraphs.
    controller.tick(state, BOSS_ATTACKS[warning.attackId as keyof typeof BOSS_ATTACKS].windup, hooks)
    controller.tick(state, 0.3, hooks)
    expect(boss.x).toBeLessThan(originalX - 8)
    expect(boss.bossMoving).toBe(true)
  })

  it.each([
    ['abyss-monarch', 520, 0], ['abyss-monarch', -520, 0], ['abyss-monarch', 0, 150], ['abyss-monarch', 0, -150],
    ['eclipse-seraph', 520, 0], ['eclipse-seraph', -520, 0],
  ] as const)('%s from (%i,%i): move facing follows actual horizontal travel, never the hero side', (id, x, y) => {
    const { state, hooks, controller } = setup()
    const boss = controller.spawn(state, id, { x, y }, hooks)!
    state.hero!.inv = 100
    let horizontal = 0
    for (let i = 0; i < 300; i++) {
      const px = boss.x, py = boss.y
      controller.tick(state, 0.05, hooks)
      const motion = controller.snapshot(state).bodyMotion
      const mx = boss.x - px, my = boss.y - py
      if (motion?.pose !== 'move' || Math.abs(mx) <= Math.abs(my) * 0.5) continue
      horizontal++
      expect(motion.facingX).toBe(Math.sign(mx))
    }
    expect(horizontal).toBeGreaterThan(0)
  })

  it('keeps move facing unset on purely vertical pursuit, so direction-locked art falls back', () => {
    const { state, hooks, controller } = setup()
    const boss = controller.spawn(state, 'abyss-monarch', { x: 0, y: 420 }, hooks)!
    state.hero!.inv = 100
    let moves = 0
    for (let i = 0; i < 300; i++) {
      controller.tick(state, 0.05, hooks)
      const motion = controller.snapshot(state).bodyMotion
      if (motion?.pose !== 'move') continue
      moves++
      // Above the 158 px standoff the boss only descends; orbiting below it legitimately sets a facing.
      if (boss.y > 160) expect(motion.facingX).toBeUndefined()
    }
    expect(moves).toBeGreaterThan(0)
  })

  it('respects a safe stop distance and freezes pursuit while paused', () => {
    const { state, hooks, controller } = setup()
    const boss = controller.spawn(state, 'infernal-titan', { x: 220, y: 0 }, hooks)!
    controller.tick(state, 0.01, hooks)
    controller.tick(state, 1.71, hooks)
    controller.tick(state, 1.1, hooks)
    expect(boss.x).toBeGreaterThanOrEqual(118)
    const x = boss.x, y = boss.y
    state.mode = 'level'
    controller.tick(state, 2, hooks)
    expect({ x: boss.x, y: boss.y }).toEqual({ x, y })
  })

  it('increases pursuit speed as the boss reaches its third phase', () => {
    const { state, hooks, controller } = setup()
    const boss = controller.spawn(state, 'eclipse-seraph', { x: 900, y: 0 }, hooks)!
    controller.tick(state, 0.01, hooks)
    controller.tick(state, 1.5, hooks)
    let before = boss.x
    controller.tick(state, 0.25, hooks)
    const phaseOneMove = before - boss.x
    boss.hp = boss.max * 0.25
    controller.tick(state, 0.01, hooks)
    expect(controller.hud(state)?.phase).toBe(3)
    before = boss.x
    controller.tick(state, 0.25, hooks)
    expect(before - boss.x).toBeGreaterThan(phaseOneMove)
  })

  it('awards no duplicate XP or boss death event, and keeps original boss-gated victory', () => {
    const { state, hooks, controller, notices } = setup()
    const boss = controller.spawn(state, 'eclipse-seraph', { x: 110, y: 0 }, hooks)!
    state.time = 200
    expect(victoryConditionMet(state, 'boss')).toBe(false)
    hit(state, boss, boss.hp, hooks)
    hit(state, boss, 100, hooks)
    controller.onContentEvent(state, { type: 'kill', mob: boss, damage: 100 }, hooks)
    expect(notices.filter(x => x === 'death')).toHaveLength(1)
    expect(notices.filter(x => x === 'reward')).toHaveLength(1)
    expect(notices.filter(x => x === 'finale')).toHaveLength(1)
    expect(state.stars).toHaveLength(1)
    expect(state.kill).toBe(1)
    expect(victoryConditionMet(state, 'boss')).toBe(true)
  })

  it('retains defeated boss presentation until the next legitimate encounter replaces it', () => {
    const { state, hooks, controller, notices } = setup()
    const first = controller.spawn(state, 'abyss-monarch', { x: 110, y: 0 }, hooks)!
    expect(controller.spawn(state, 'frost-sovereign', { x: 190, y: 0 }, hooks)).toBeNull()
    hit(state, first, first.hp, hooks)
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'death' })
    state.worldClock += 0.4
    expect(controller.snapshot(state).bodyMotion?.progress).toBeGreaterThan(0)
    const next = controller.spawn(state, 'frost-sovereign', { x: 190, y: 0 }, hooks)
    expect(next?.bossArtId).toBe('frost-sovereign')
    expect(controller.hud(state)?.id).toBe('frost-sovereign')
    expect(controller.snapshot(state).bodyMotion?.pose).toBe('idle')
    expect(state.mobs.filter(m => m.type === 'boss' && m.hp > 0)).toEqual([next])
    expect(state.kill).toBe(1)
    expect(state.stars).toHaveLength(1)
    expect(notices.filter(x => x === 'reward')).toHaveLength(1)
  })

  it('clears encounter-owned effects and minions on scene transitions but never removes living required bosses', () => {
    const { state, hooks, controller } = setup()
    const boss = controller.spawn(state, 'frost-sovereign', { x: 190, y: 0 }, hooks)!
    controller.tick(state, 1.5, hooks)
    state.content.effects.push(
      { id: 'bosses:frost-glow', x: 0, y: 0, life: 1, max: 1 },
      { id: 'other:preserve', x: 0, y: 0, life: 1, max: 1 },
    )
    controller.onContentEvent(state, { type: 'scene-change', index: 1 }, hooks)
    expect(state.content.effects.map(fx => fx.id)).toEqual(['other:preserve'])
    expect(controller.snapshot(state).telegraphs).toEqual([])
    expect(controller.snapshot(state).projectiles).toEqual([])
    expect(state.mobs).toContain(boss)
    controller.onContentEvent(state, { type: 'reset' }, hooks)
    expect(controller.hud(state)).toBeNull()
    expect(state.mobs).toContain(boss)
  })

  it('replays identical encounter sequences deterministically', () => {
    function run() {
      const { state, hooks, controller, notices, audio } = setup()
      const boss = controller.spawn(state, 'eclipse-seraph', { x: 190, y: 10 }, hooks)!
      const frames: unknown[] = []
      for (let i = 0; i < 40; i++) {
        if (i === 10) boss.hp = boss.max * 0.6
        if (i === 25) boss.hp = boss.max * 0.3
        controller.tick(state, 0.15, hooks)
        frames.push(controller.snapshot(state))
      }
      return { frames, notices, audio }
    }
    expect(run()).toEqual(run())
  })
  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s: exposes actual body-pose timing without changing attack or reward logic', id => {
    const { state, hooks, controller } = setup()
    const boss = controller.spawn(state, id, { x: 520, y: 0 }, hooks)!
    state.hero!.inv = 100
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'idle', phase: 1 })
    controller.tick(state, 0.01, hooks)
    const warning = controller.snapshot(state).telegraphs[0]!
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'windup', progress: 0, phase: 1 })
    const windup = BOSS_ATTACKS[warning.attackId as keyof typeof BOSS_ATTACKS].windup
    controller.tick(state, windup / 2, hooks)
    expect(controller.snapshot(state).bodyMotion?.progress).toBeCloseTo(0.5)
    controller.tick(state, windup, hooks)
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'attack', phase: 1 })
    controller.tick(state, 0.3, hooks)
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'recover', phase: 1 })
    boss.hp = boss.max * 0.6
    controller.tick(state, 0.01, hooks)
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'transform', progress: 0, phase: 2 })
    controller.tick(state, 0.2, hooks)
    expect(controller.snapshot(state).bodyMotion?.progress).toBeCloseTo(0.2 / 0.85)
    state.mode = 'level'
    const paused = controller.snapshot(state).bodyMotion
    controller.tick(state, 0.1, hooks)
    expect(controller.snapshot(state).bodyMotion).toEqual(paused)
    state.mode = 'play'
    hit(state, boss, boss.hp, hooks)
    expect(controller.snapshot(state).bodyMotion).toMatchObject({ pose: 'death', phase: 2, progress: 0 })
    expect(controller.snapshot(state).bodyMotion?.x).toBe(boss.x)
    expect(state.kill).toBe(1)
    expect(state.stars).toHaveLength(1)
    controller.reset(state)
    expect(controller.snapshot(state).bodyMotion).toBeUndefined()
  })

})

describe('ES3 boss stagger and battlefield cleanse', () => {
  it('opens a bounded vulnerability during recovery, never interrupts a warning, and boosts subsequent real damage', () => {
    const {state, hooks, controller}=setup()
    const boss=controller.spawn(state,'infernal-titan',{x:140,y:0},hooks)!
    state.hero!.inv=99
    controller.tick(state,.01,hooks)
    const warning=controller.snapshot(state).telegraphs[0]!
    hit(state,boss,boss.max*.12,hooks)
    expect(controller.snapshot(state).telegraphs).toHaveLength(1)
    expect(boss.weaknessRemaining ?? 0).toBe(0)
    controller.tick(state,BOSS_ATTACKS[warning.attackId as keyof typeof BOSS_ATTACKS].windup+.01,hooks)
    hit(state,boss,boss.max*.12,hooks)
    expect(boss.weaknessRemaining).toBeGreaterThan(0)
    const hp=boss.hp
    hit(state,boss,100,hooks)
    expect(hp-boss.hp).toBeGreaterThan(100)
    expect(hooks.sfx).toHaveBeenCalledWith('bossStagger')
    controller.tick(state,2,hooks)
    expect(boss.weaknessRemaining).toBe(0)
  })
  it('clears hostile legacy projectiles at a true boss kill, preserves player shots and awards no extra kill or XP', () => {
    const {state,hooks,controller}=setup()
    const boss=controller.spawn(state,'abyss-monarch',{x:140,y:0},hooks)!
    state.enemyShots.push({x:0,y:0,vx:1,vy:0,radius:5,damage:10,life:3})
    state.shots.push({x:0,y:0,vx:1,vy:0,r:5,d:10,life:3,kind:'arrow'})
    hit(state,boss,boss.hp,hooks)
    expect(state.enemyShots).toHaveLength(0)
    expect(state.shots).toHaveLength(1)
    expect(state.kill).toBe(1)
    expect(state.stars).toHaveLength(1)
  })
})

describe('BAL-02 single phase authority', () => {
  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s skips phase 2 legitimately and announces phase 3 only once across both tick paths', id => {
    const { state, hooks, controller, notices } = setup()
    const boss = controller.spawn(state, id, { x: 190, y: 0 }, hooks)!
    controller.tick(state, .01, hooks)
    expect(controller.snapshot(state).telegraphs.length).toBeGreaterThan(0)
    vi.mocked(hooks.message).mockClear()
    boss.hp = boss.max * .25
    tickEnemies(state, .01, hooks)
    expect(boss.bossPhase).toBe(1)
    expect(hooks.message).not.toHaveBeenCalled()
    controller.tick(state, .01, hooks)
    expect(boss.bossPhase).toBe(3)
    expect(controller.snapshot(state).telegraphs).toHaveLength(0)
    expect(notices.filter(event => event === 'phase')).toHaveLength(1)
    expect(hooks.message).toHaveBeenCalledTimes(1)
    tickEnemies(state, .01, hooks)
    controller.tick(state, .01, hooks)
    expect(notices.filter(event => event === 'phase')).toHaveLength(1)
    expect(hooks.message).toHaveBeenCalledTimes(1)
    hit(state, boss, boss.hp, hooks)
    expect(state.kill).toBe(1)
    expect(state.stars).toHaveLength(1)
    expect(notices.filter(event => event === 'reward')).toHaveLength(1)
  })
})

describe('Boss timing integration', () => {
  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s records actual phase skip and authoritative death with gameplay time', id => {
    const { state, hooks, controller } = setup()
    state.time = 10
    const boss = controller.spawn(state, id, { x: 190, y: 0 }, hooks)!
    state.time = 13
    boss.hp = boss.max * .25
    controller.tick(state, .01, hooks)
    expect(boss.bossPhase).toBe(3)
    state.time = 17
    hit(state, boss, boss.hp, hooks)
    hit(state, boss, boss.max, hooks)
    expect(state.combatTelemetry.bossTimings[id]).toEqual({
      spawned: 1, killed: 1, unfinished: 0, killSeconds: 7, phaseSeconds: [3, 0, 4],
    })
    expect(state.combatTelemetry.activeBossTiming).toBeNull()
  })
})


describe('AT03 mythic duel encounter', () => {
  it.each([['abyss-monarch',3100,'darkness-field','circle',2],['frost-sovereign',3300,'rotating-shelter','arena',1],['infernal-titan',4000,'titan-slam','circle',1],['eclipse-seraph',3600,'seraph-finale','ring',1]] as const)('%s uses authored trial HP and distinct first warning', (id,hp,attack,shape,count) => {
    const {state,hooks,controller} = setup(id)
    state.runMode = 'standard'
    const other = Object.keys(BOSS_DEFINITIONS).find(b => b !== id) as BossId
    expect(controller.spawn(state,other,{x:180,y:0},hooks)).toBeNull()
    const boss=controller.spawn(state,id,{x:180,y:0},hooks)!
    expect(boss.max).toBe(hp)
    expect(boss.sequentialPhaseGate).toBe(true)
    controller.tick(state,.01,hooks)
    const warning=controller.snapshot(state).telegraphs
    expect(warning).toHaveLength(count)
    expect(warning.every(t=>t.attackId===attack&&t.shape===shape&&t.stage==='warning')).toBe(true)
    state.hero!.inv=100
    controller.tick(state,1,hooks)
    expect(controller.snapshot(state).telegraphs.every(t=>t.stage==='warning')).toBe(true)
    controller.tick(state,1,hooks)
    expect(controller.snapshot(state).telegraphs.some(t=>t.stage==='warning')).toBe(false)
  })
  it('retains both ordered transitions and the exact lethal remainder, once only',()=>{
    const {state,hooks,controller,notices}=setup('infernal-titan')
    state.runMode='standard'
    const boss=controller.spawn(state,'infernal-titan',{x:180,y:0},hooks)!
    hit(state,boss,boss.max*2,hooks)
    expect(boss.hp).toBe(1)
    expect(state.kill).toBe(0)
    controller.tick(state,.01,hooks)
    expect(controller.snapshot(state).phase).toBe(2)
    state.mode='paused';controller.tick(state,10,hooks)
    expect(state.kill).toBe(0)
    state.mode='play';controller.tick(state,.9,hooks)
    expect(controller.snapshot(state).phase).toBe(3)
    controller.tick(state,.9,hooks)
    expect(boss.hp).toBe(0)
    expect(state.kill).toBe(1)
    expect(state.stars).toHaveLength(1)
    expect(notices.filter(n=>n==='reward')).toHaveLength(1)
    expect(state.damageDealt).toBeCloseTo(4000)
  })
  it('alternates Titan body and target warnings with a fresh tell before the second hit',()=>{
    const {state,hooks,controller}=setup('infernal-titan')
    state.runMode='standard'
    const boss=controller.spawn(state,'infernal-titan',{x:180,y:0},hooks)!
    const hero=state.hero!;hero.x=0;hero.y=0;hero.inv=100
    controller.tick(state,.01,hooks)
    expect(controller.snapshot(state).telegraphs[0]?.x).toBe(boss.x)
    controller.tick(state,1.8,hooks)
    controller.tick(state,1.4,hooks)
    const second=controller.snapshot(state).telegraphs[0]!
    expect(second.stage).toBe('warning')
    expect(second.x).toBe(hero.x)
    expect(second.y).toBe(hero.y)
  })
})

describe('Stage 04 isolated ordered phase transitions', () => {
  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s preserves nonlethal burst damage and observes P2 then P3 with bounded recovery', id => {
    const {state,hooks,controller,notices}=setup(true)
    const boss=controller.spawn(state,id,{x:170,y:0},hooks)!
    controller.tick(state,.01,hooks)
    hit(state,boss,boss.max*.8,hooks)
    expect(boss.hp).toBeCloseTo(boss.max*.2)
    controller.tick(state,.01,hooks)
    expect(controller.hud(state)?.phase).toBe(2)
    expect(controller.snapshot(state).telegraphs).toHaveLength(0)
    state.mode='paused'
    controller.tick(state,10,hooks)
    expect(controller.hud(state)?.phase).toBe(2)
    state.mode='play'
    controller.tick(state,.1,hooks)
    expect(controller.hud(state)?.phase).toBe(2)
    controller.tick(state,.8,hooks)
    expect(controller.hud(state)?.phase).toBe(3)
    expect(controller.snapshot(state).telegraphs).toHaveLength(0)
    expect(boss.hp).toBeCloseTo(boss.max*.2)
    expect(notices.filter(x=>x==='phase')).toHaveLength(2)
    controller.tick(state,.9,hooks)
    expect(controller.snapshot(state).telegraphs.length).toBeGreaterThan(0)
  })
  it('does not change ordinary boss burst skipping', () => {
    const {state,hooks,controller}=setup()
    const boss=controller.spawn(state,'abyss-monarch',{x:170,y:0},hooks)!
    hit(state,boss,boss.max*.8,hooks)
    controller.tick(state,.01,hooks)
    expect(controller.hud(state)?.phase).toBe(3)
  })
})

describe('Stage 04 lethal overflow conservation',()=>{
  it.each(Object.keys(BOSS_DEFINITIONS) as BossId[])('%s defers only lethal remainder until both phase transitions and settles exactly once',id=>{
    const {state,hooks,controller,notices}=setup(true)
    const boss=controller.spawn(state,id,{x:170,y:0},hooks)!
    const max=boss.max
    const modified=vi.fn((amount:number)=>amount*2)
    const hitHooks={...hooks,modifyOutgoingDamage:modified,hallSource:'basic' as const}
    hit(state,boss,max*.75,hitHooks)
    expect(boss.hp).toBe(1)
    expect(state.kill).toBe(0)
    expect(state.damageDealt).toBeCloseTo(max-1)
    expect(state.stars).toHaveLength(0)
    hit(state,boss,max,hitHooks)
    expect(modified).toHaveBeenCalledTimes(1)
    controller.tick(state,.01,hooks)
    expect(controller.hud(state)?.phase).toBe(2)
    state.mode='paused';controller.tick(state,10,hooks)
    expect(state.kill).toBe(0)
    state.mode='play';controller.tick(state,.9,hooks)
    expect(controller.hud(state)?.phase).toBe(3)
    expect(state.kill).toBe(0)
    controller.tick(state,.9,hooks)
    expect(boss.hp).toBe(0)
    expect(state.kill).toBe(1)
    expect(state.stars).toHaveLength(1)
    expect(state.damageDealt).toBeCloseTo(max)
    expect(state.combatTelemetry.overkill).toBeCloseTo(max*.5)
    expect(state.combatTelemetry.damageBySource.basic.effective).toBeCloseTo(max)
    expect(notices.filter(n=>n==='phase')).toHaveLength(2)
    expect(notices.filter(n=>n==='reward')).toHaveLength(1)
    controller.tick(state,10,hooks)
    hit(state,boss,max,hooks)
    expect(state.kill).toBe(1)
  })
  it('does not defer ordinary bosses or reward a discarded pending encounter',()=>{
    const normal=setup()
    const boss=normal.controller.spawn(normal.state,'abyss-monarch',{x:170,y:0},normal.hooks)!
    hit(normal.state,boss,boss.max,normal.hooks)
    expect(normal.state.kill).toBe(1)
    const candidate=setup(true)
    const pending=candidate.controller.spawn(candidate.state,'abyss-monarch',{x:170,y:0},candidate.hooks)!
    hit(candidate.state,pending,pending.max,candidate.hooks)
    candidate.controller.reset(candidate.state)
    candidate.controller.tick(candidate.state,10,candidate.hooks)
    expect(candidate.state.kill).toBe(0)
    expect(candidate.state.stars).toHaveLength(0)
    expect(pending.deferredBossHit).toBeUndefined()
  })
})

describe('Explicit mastery boss base-health screening candidate', () => {
  it('does not change ordinary boss HP even with a mastery difficulty snapshot',()=>{
    const {state,hooks,controller}=setup();state.runMode='standard';state.difficulty=resolveMasteryRunConfig('standard','d3',['d3'],[])
    expect(controller.spawn(state,'abyss-monarch',{x:100,y:0},hooks)?.max).toBe(3380)
  })
  it.each([['abyss-monarch','standard','d3',4030],['frost-sovereign','cursed-expedition','d3',5676],['infernal-titan','standard','d4',6000],['eclipse-seraph','cursed-expedition','d5',7812],['abyss-monarch','standard','d4',4650]] as const)('replaces %s base once at %s/%s', (id,mode,tier,hp)=>{
    const {state,hooks,controller}=setup(true,true);state.runMode=mode;state.difficulty=resolveMasteryRunConfig(mode,tier,[tier],[])
    const boss=controller.spawn(state,id,{x:100,y:0},hooks)!
    expect(boss.hp).toBe(hp);expect(boss.max).toBe(hp);expect(boss.bossArtId).toBe(id)
  })
  it('rejects missing, lower-tier and mismatched snapshots without spawning or recording a boss',()=>{
    const {state,hooks,controller}=setup(true,true);state.runMode='standard'
    expect(controller.spawn(state,'abyss-monarch',{x:100,y:0},hooks)).toBeNull()
    state.difficulty=resolveRunConfig('standard','d2',true,['d2'])
    expect(controller.spawn(state,'abyss-monarch',{x:100,y:0},hooks)).toBeNull()
    state.difficulty=resolveMasteryRunConfig('challenge','d3',['d3'],[])
    expect(controller.spawn(state,'abyss-monarch',{x:100,y:0},hooks)).toBeNull()
    state.difficulty=resolveMasteryRunConfig('standard','d3',['d3'],[])
    expect(controller.spawn(state,'infernal-titan',{x:100,y:0},hooks)).toBeNull()
    expect(controller.spawn(state,'eclipse-seraph',{x:100,y:0},hooks)).toBeNull()
    expect(state.mobs).toHaveLength(0);expect(state.bossSpawned).toBe(false)
  })
})

describe('Stage 07 explicit mastery pattern candidate',()=>{
  it.each([['abyss-monarch','d3','darkness-field',2],['frost-sovereign','d3','rotating-shelter',1],['infernal-titan','d4','titan-slam',1],['eclipse-seraph','d5','seraph-finale',1]] as const)('%s uses distinct geometry only in the explicit mastery host',(id,tier,attack,count)=>{
    const {state,hooks,controller}=setup(true,true,true)
    state.runMode='standard';state.difficulty=resolveMasteryRunConfig('standard',tier,[tier],[])
    const boss=controller.spawn(state,id,{x:180,y:0},hooks)!
    expect(boss.max).toBe(Math.round(BALANCE.bosses.masteryHealthCandidate[id]*state.difficulty.modifiers.enemyHp))
    controller.tick(state,.01,hooks)
    const warning=controller.snapshot(state).telegraphs
    expect(warning).toHaveLength(count)
    expect(warning.every(t=>t.attackId===attack&&t.stage==='warning')).toBe(true)
    controller.tick(state,1,hooks)
    expect(controller.snapshot(state).telegraphs.every(t=>t.stage==='warning')).toBe(true)
    const ordinary=setup()
    ordinary.controller.spawn(ordinary.state,id,{x:180,y:0},ordinary.hooks)
    ordinary.controller.tick(ordinary.state,.01,ordinary.hooks)
    expect(ordinary.controller.snapshot(ordinary.state).telegraphs[0]?.attackId).toBe(BOSS_DEFINITIONS[id].phases[0][0])
  })
})

describe('guarded B02 Absolute Zero with the original ring art', () => {
  function phaseThree(candidate = true) {
    const r = setup(true,candidate,candidate)
    r.state.runMode='standard'
    if(candidate)r.state.difficulty=resolveMasteryRunConfig('standard','d3',['d3'],[])
    const b=r.controller.spawn(r.state,'frost-sovereign',{x:180,y:0},r.hooks)!
    b.hp=b.max*.25
    r.controller.tick(r.state,.01,r.hooks)
    r.controller.tick(r.state,.9,r.hooks)
    r.controller.tick(r.state,.9,r.hooks)
    return {...r,b}
  }
  it.each([['safe core',0,false],['ring',170,true],['outer escape',280,false]] as const)('locks a real burst and respects %s', (_zone,distance,damages) => {
    const r=phaseThree()
    const t=r.controller.snapshot(r.state).telegraphs
    expect(t).toHaveLength(1)
    const w=t[0]!
    expect(w).toMatchObject({ attackId:'glacial-ring',candidateMove:'absolute-zero',shape:'ring',
      x:r.b.x,y:r.b.y,radius:BOSS_ATTACKS['rotating-shelter'].radius,innerRadius:BOSS_ATTACKS['glacial-ring'].innerRadius,stage:'warning' })
    r.state.hero!.x=w.x+distance;r.state.hero!.y=w.y;r.state.hero!.inv=0
    const hp=r.state.hero!.hp
    const time=Math.max(BOSS_ATTACKS['glacial-ring'].windup,BALANCE.bosses.mythicTrial.minimumWindup)
    r.state.mode='paused';r.controller.tick(r.state,time+2,r.hooks)
    expect(r.controller.snapshot(r.state).telegraphs[0]).toEqual(w)
    expect(r.state.hero!.hp).toBe(hp)
    r.state.mode='play';r.controller.tick(r.state,time+.01,r.hooks)
    const a=r.controller.snapshot(r.state)
    expect(a.telegraphs).toHaveLength(0)
    expect(a.impacts?.[0]).toMatchObject({x:w.x,y:w.y,radius:w.radius,innerRadius:w.innerRadius,candidateMove:'absolute-zero'})
    expect(r.state.hero!.hp<hp).toBe(damages)
    const settled=r.state.hero!.hp
    r.controller.tick(r.state,.4,r.hooks)
    expect(r.state.hero!.hp).toBe(settled)
  })
  it.each([['1', 'absolute-zero'], ['', undefined]] as const)(
    'limits the existing D3 pattern to explicit production edition %s',
    (edition, candidateMove) => {
      vi.stubEnv('DEV', false)
      vi.stubEnv('VITE_ES5_EDITION', edition)
      try {
        const r=phaseThree()
        expect(r.controller.snapshot(r.state).telegraphs[0]?.candidateMove).toBe(candidateMove)
      } finally { vi.unstubAllEnvs() }
    },
  )
  it('keeps the ordinary Frost bank and clears an abandoned protected warning', () => {
    const normal=phaseThree(false)
    expect(normal.controller.snapshot(normal.state).telegraphs.every(t=>t.candidateMove===undefined)).toBe(true)
    const r=phaseThree()
    expect(r.controller.snapshot(r.state).telegraphs[0]?.candidateMove).toBe('absolute-zero')
    r.controller.onContentEvent(r.state,{type:'run-complete',win:false},r.hooks)
    expect(r.controller.snapshot(r.state).telegraphs).toHaveLength(0)
    expect(r.controller.snapshot(r.state).impacts).toHaveLength(0)
  })
})

describe('guarded B02 Permafrost Field from the original safe sector', () => {
  it('locks each safe angle, clears the active field, then advances the next warning by one turn', () => {
    const r=setup(true,true,true)
    r.state.runMode='standard'
    r.state.difficulty=resolveMasteryRunConfig('standard','d3',['d3'],[])
    r.state.hero!.x=155;r.state.hero!.inv=100
    const b=r.controller.spawn(r.state,'frost-sovereign',{x:0,y:0},r.hooks)!
    b.hp=b.max/2
    const read=()=>r.controller.snapshot(r.state)
    const tick=(dt:number)=>r.controller.tick(r.state,dt,r.hooks)
    const old=BOSS_ATTACKS['rotating-shelter']
    tick(.01);tick(.9)
    const one=read().telegraphs[0]!
    expect(read().telegraphs).toHaveLength(1)
    expect(one).toMatchObject({candidateMove:'permafrost-field',attackId:'rotating-shelter',shape:'arena',
      radius:old.radius,safeAngle:0,stage:'warning'})
    expect(intersectsTelegraph(one,155,0,15)).toBe(false)
    expect(intersectsTelegraph(one,-155,0,15)).toBe(true)
    r.state.hero!.x=-155
    tick(.7)
    expect(read().telegraphs[0]).toMatchObject({x:one.x,y:one.y,safeAngle:one.safeAngle})
    tick(1.01)
    const active=read().telegraphs[0]!
    expect(active).toMatchObject({candidateMove:'permafrost-field',x:one.x,y:one.y,safeAngle:one.safeAngle,stage:'active'})
    tick(1.31)
    expect(read().telegraphs.filter(t=>t.stage==='warning')).toHaveLength(0)
    expect(read().telegraphs[0]?.stage).toBe('active')
    tick(.52)
    const two=read().telegraphs[0]!
    expect(read().telegraphs).toHaveLength(1)
    expect(two).toMatchObject({candidateMove:'permafrost-field',safeAngle:Math.PI/4,stage:'warning'})
    r.controller.onContentEvent(r.state,{type:'run-complete',win:false},r.hooks)
    expect(read().telegraphs).toHaveLength(0)
  })

  it('does not replace the ordinary Frost phase-two warning', () => {
    const r=setup()
    const b=r.controller.spawn(r.state,'frost-sovereign',{x:180,y:0},r.hooks)!
    b.hp=b.max/2
    r.controller.tick(r.state,.01,r.hooks)
    r.controller.tick(r.state,.9,r.hooks)
    expect(r.controller.snapshot(r.state).telegraphs[0]).toMatchObject({attackId:BOSS_DEFINITIONS['frost-sovereign'].phases[1][0]})
    expect(r.controller.snapshot(r.state).telegraphs.every(t=>t.candidateMove===undefined)).toBe(true)
  })
})

describe('isolated A09 and A12 boss mechanics',()=>{
  it.each([['abyss-monarch','d3'],['frost-sovereign','d3'],['infernal-titan','d4'],['eclipse-seraph','d5']] as const)('%s alternates additional independently warned attacks',(id,tier)=>{
    const {state,hooks,controller}=setup(true,true,true)
    state.runMode='standard'
    state.difficulty=resolveMasteryRunConfig('standard',tier,[tier],['awakened-kings'])
    state.hero!.inv=100
    const boss=controller.spawn(state,id,{x:180,y:0},hooks)!
    expect(boss.max).toBe(Math.round(BALANCE.bosses.masteryHealthCandidate[id]*state.difficulty.modifiers.enemyHp))
    controller.tick(state,.01,hooks)
    const first=controller.snapshot(state).telegraphs.find(t=>t.stage==='warning')!
    expect(first.attackId).toBe(BALANCE.bosses.mythicTrial.bosses[id].phases[0]!.attack)
    controller.tick(state,3,hooks)
    controller.tick(state,3,hooks)
    const second=controller.snapshot(state).telegraphs.filter(t=>t.stage==='warning')
    expect(second.length).toBeGreaterThan(0)
    expect(second.every(t=>t.attackId===BALANCE.bosses.bossOathCandidates[id].phases[0]!.attack)).toBe(true)
    expect(second[0]!.attackId).not.toBe(first.attackId)
  })
  it('issues the terminal safe-pocket attack once at phase three before resuming the normal sequence',()=>{
    const {state,hooks,controller}=setup(true,true,true)
    state.runMode='standard'
    state.difficulty=resolveMasteryRunConfig('standard','d4',['d4'],['awakened-kings','final-trial'])
    state.hero!.inv=100
    const boss=controller.spawn(state,'infernal-titan',{x:180,y:0},hooks)!
    boss.hp=boss.max*.2
    controller.tick(state,.01,hooks)
    controller.tick(state,.9,hooks)
    controller.tick(state,.9,hooks)
    const terminal=controller.snapshot(state).telegraphs.find(t=>t.stage==='warning')!
    expect(terminal.attackId).toBe('titan-rage')
    expect(terminal.shape).toBe('ring')
    expect(intersectsTelegraph(terminal,state.hero!.x,state.hero!.y,15)).toBe(false)
    controller.tick(state,3,hooks)
    controller.tick(state,3,hooks)
    expect(controller.snapshot(state).telegraphs.find(t=>t.stage==='warning')?.shape).toBe('circle')
    controller.tick(state,3,hooks)
    controller.tick(state,3,hooks)
    expect(controller.snapshot(state).telegraphs.find(t=>t.stage==='warning')?.attackId).toBe('ember-line')
    controller.reset(state)
    expect(controller.snapshot(state).telegraphs).toHaveLength(0)
  })
})

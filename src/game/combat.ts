import { heroBasicCue } from './audio/hero-basic-sample'
// Hits, auto-attack, hero damage and dash (original hit / attack / damageHero / dash).
import { BALANCE } from './config'
import { finishBossTiming, recordIncomingDamage, recordOutgoingDamage, recordHeroRoleContact, recordKnightGuardBlock } from './combat-telemetry'
import { hallFeedback, hallBurstProc, hallRangerShot, hallWeaponCast, hallAbsorb, hallAttackRange, hallDamageTaken, hallExtraHit, hallIncoming, hallKill, hallOutgoing, hallSlow, withHallSource } from './content/meta/hall-runtime'
import { classifyHealthImpact, classifyHeroDamage, markHealthCritical, recordHeroImpact, type IncomingHit } from './health-impact'
import { BOSS_DEFINITIONS } from './content/bosses/definitions'
import { chapterBossPresentation } from './content/chapters/encounter'
import { BOSS_PHASE_PALETTE } from './audio/boss-phase-sample'
import { recordKill } from './kill-streak'
import { burst, impact, emitHitImpact, pushDamageNumber, pushEcho, requestCameraKick, zigzag } from './fx'
import { getFiringOrigin } from './weapon-geometry'
import { noteBasicRigRelease } from './hero-rig-release'
import { dist, rand } from './math'
import { DASH_COOLDOWN, DURATION } from './constants'
import type { ContactKind, GameHooks, GameState, Hero, Mob, Point, Shot } from './types'
import type { FactionBridge } from './content/enemies/integration'
import type { FactionEnemy } from './content/enemies/runtime'

/** Living mobs sorted nearest-first (shared by attack, bolt and meteor). */
export function nearestAlive(mobs: Mob[], hero: Hero): Mob[] {
  const alive: Mob[] = []
  const distances = new Map<Mob, number>()
  for (const e of mobs) {
    if (e.hp <= 0) continue
    alive.push(e)
    distances.set(e, dist(e.x - hero.x, e.y - hero.y) - e.r)
  }
  return alive.sort((a, b) => distances.get(a)! - distances.get(b)!)
}

export type CombatTarget = Mob | FactionEnemy

/** Preserve both actor identities and their authoritative damage/reward paths. */
export function combatTargets(s: GameState, factions?: FactionBridge): CombatTarget[] {
  if (!factions?.runtime.enemies.length) return s.mobs
  return [...s.mobs, ...factions.runtime.enemies.filter(e => e.hp > 0 && e.state !== 'phase')]
}

export function targetRadius(e: CombatTarget): number {
  return 'radius' in e ? e.radius : e.r
}

export function nearestCombatTargets(targets: CombatTarget[], hero: Hero): CombatTarget[] {
  const alive = targets.filter(e => e.hp > 0 && (!('state' in e) || e.state !== 'phase'))
  const distances = new Map<CombatTarget, number>()
  for (const e of alive) distances.set(e, dist(e.x - hero.x, e.y - hero.y) - targetRadius(e))
  return alive.sort((a,b) => distances.get(a)! - distances.get(b)!)
}

export function hitTarget(s: GameState, e: CombatTarget, damage: number, hooks: GameHooks, factions?: FactionBridge, source: {x: number; y: number} | null = s.hero, kind = hooks.contactKind): boolean {
  if (!source || e.hp <= 0) return false
  const before = e.hp
  if ('radius' in e) factions?.hitFaction(s, e, damage, source.x, source.y, hooks, kind)
  else hit(s, e, damage, hooks, source, kind)
  return e.hp < before
}

export function slowTarget(e: CombatTarget, seconds: number): void {
  if (e.hp > 0) e.slow = Math.max(e.slow ?? 0, seconds)
}

/** One contact presentation path for both actor pools; never owns damage or rewards. */
export function emitCombatContact(s: GameState, hooks: GameHooks, x: number, y: number, radius: number, angle: number, critical: boolean, heavy: boolean, kind?: ContactKind, boss = false): void {
  if (critical || heavy) requestCameraKick(s, boss ? 1.6 : critical ? 1.25 : .85, angle)
  emitHitImpact(s, x, y - Math.min(30, radius), radius, angle, critical, heavy, kind)
  hooks.contactSfx?.(critical ? 'hitCritical' : kind === 'elemental' ? 'hitElemental'
    : kind === 'evolved' ? 'hitEvolved' : kind === 'hero' ? 'hitHero' : heavy ? 'hitHeavy' : 'hitNormal')
}

/** Bounded, nonrecursive area proc shared by both actor pools. */
export function resolveHallBurst(s: GameState, target: CombatTarget, amount: number, hooks: GameHooks): void {
  const proc=hallBurstProc(s,amount,hooks.hallSource,!!hooks.hallArea)
  if (!proc || !s.hero || s.mode!=='play') return
  const factions=hooks.factions?.()
  const procHooks={...hooks,hallSource:'proc' as const,hallArea:false,modifyOutgoingDamage:undefined,consumeCriticalHit:undefined}
  const candidates= combatTargets(s,factions).filter(e=>e.hp>0 && (e.x-target.x)**2+(e.y-target.y)**2<=proc.radius**2)
  candidates.sort((a,b)=>(a.x-target.x)**2+(a.y-target.y)**2-(b.x-target.x)**2-(b.y-target.y)**2)
  for(const e of candidates.slice(0,proc.limit)) hitTarget(s,e,proc.damage,procHooks,factions,target,'hero')
  impact(s,target.x,target.y,proc.radius,hooks.hallSource==='basic'?'#edc585':'#d9b5ff',.65)
  hallFeedback(s,hooks.hallSource==='basic'?'elite':'arcana',target)
}
export function hit(s: GameState, e: Mob, d: number, hooks: GameHooks, source: {x:number; y:number} | null = s.hero, kind: ContactKind | undefined = hooks.contactKind): void {
  const hero = s.hero
  if (!hero || e.deferredBossHit || e.hp <= 0 || !Number.isFinite(d) || d <= 0) return
  const talentDamage = hallOutgoing(s, d, e, hooks.hallSource)
  const modified = hooks.modifyOutgoingDamage?.(talentDamage, e, hooks.hallSource) ?? talentDamage
  const applied = modified * (e.type === 'boss' && (e.weaknessRemaining ?? 0) > 0 ? BALANCE.bosses.weaknessDamageMultiplier : 1)
  if (!Number.isFinite(applied) || applied <= 0) return
  const critical = hooks.consumeCriticalHit?.() ?? false
  let immediate = applied
  if (e.sequentialPhaseGate && applied >= e.hp) {
    // Hold at most one effective HP only until the bounded final phase transition.
    immediate = Math.max(0, e.hp - Math.min(1, e.hp))
    e.deferredBossHit = { amount: applied - immediate, raw: d, critical: immediate === 0 && critical, source: source ? {x:source.x,y:source.y} : null, kind, hallSource: hooks.hallSource }
  }
  if (immediate <= 0) return
  applyResolvedHit(s,e,d,immediate,critical,hooks,source,kind)
  resolveHallBurst(s,e,d,hooks)
  const extra = hallExtraHit(s, d, hooks.hallSource)
  if (extra > 0 && e.hp > 0) hit(s, e, extra, { ...hooks, hallSource: 'proc', modifyOutgoingDamage: undefined, consumeCriticalHit: undefined }, source, kind)
}

/** The already-modified remainder uses the same authoritative hit/kill path; never reroll or proc twice. */
export function flushDeferredBossHit(s: GameState, e: Mob, hooks: GameHooks): void {
  const pending = e.deferredBossHit
  e.deferredBossHit = undefined
  e.sequentialPhaseGate = false
  if (!pending || !s.hero || s.hero.hp <= 0 || s.mode !== 'play' || e.hp <= 0) return
  applyResolvedHit(s,e,pending.raw,pending.amount,pending.critical,{...hooks,hallSource:pending.hallSource},pending.source,pending.kind)
}

function applyResolvedHit(s: GameState, e: Mob, d: number, applied: number, critical: boolean, hooks: GameHooks, source: Point | null, kind: ContactKind | undefined): void {
  const hero=s.hero!
  const boss = e.type === 'boss'
  const dealt = Math.min(e.hp, applied)
  const heavy = boss || e.type === 'golem' || !!e.elite || classifyHealthImpact(dealt / e.max) === 'heavy'
  if ((critical || heavy) && s.time - (e.lastVisualHoldAt ?? -Infinity) >= BALANCE.combat.hitStopCooldownSeconds) {
    e.visualPhase ??= e.phase
    e.visualHold = critical ? BALANCE.combat.hitStopCriticalSeconds : BALANCE.combat.hitStopHeavySeconds
    e.lastVisualHoldAt = s.time
  }
  if (critical && dealt > 0) markHealthCritical(e)
  recordOutgoingDamage(s, applied, dealt, hooks.hallSource ?? hooks.telemetryDamageSource)
  if (s.heroId === 'ranger' && (boss || e.elite) && hooks.hallSource !== 'proc') recordHeroRoleContact(s, 'ranger', e, dealt)
  e.hp = Math.max(0, e.hp - applied)
  e.hit = 0.16
  e.stagger = Math.min(0.22, e.stagger + (boss ? 0.04 : 0.12))
  const origin = source ?? hero
  const knock = dist(e.x - origin.x, e.y - origin.y) || 1
  e.kx = (e.x - origin.x) / knock
  e.ky = (e.y - origin.y) / knock
  const impactAngle = Math.atan2(e.ky, e.kx)
  emitCombatContact(s, hooks, e.x, e.y, e.r, impactAngle, critical, heavy, kind, boss)
  pushDamageNumber(s, { x: e.x + rand(-13, 13), y: e.y - 38, life: critical ? 0.82 : 0.62, value: Math.round(applied), boss, critical, kind: kind ?? (heavy ? 'heavy' : undefined), multiplier: applied / d })
  if (critical) hooks.content?.(s, { type: 'critical-hit', x: e.x, y: e.y - 20, angle: impactAngle, contactOwned: true })
  hooks.content?.(s, { type: 'hit', mob: e, damage: dealt })
  if (e.hp === 0) {
    recordKill(s)
    hallKill(s, !!e.elite && !boss)
    if (s.fallenMobs.length >= 24) {
      // A mob clear must not evict the boss defeat pose before it can be drawn.
      const ordinary = s.fallenMobs.findIndex(mob => mob.type !== 'boss')
      if (ordinary >= 0) s.fallenMobs.splice(ordinary, 1)
      else if (boss) s.fallenMobs.shift()
    }
    e.deathVisual = e.deathVisualTotal = boss ? .7 : e.elite ? .46 : e.type === 'golem' ? .36 : .28
    if (s.fallenMobs.length < 24) s.fallenMobs.push(e)
    s.defeatedTypes[e.type] = (s.defeatedTypes[e.type] ?? 0) + 1
    const defeatedBoss = boss ? (e.chapterBossId ?? e.bossArtId) : undefined
    if (defeatedBoss) {
      const counts = s.defeatedBosses ??= {}
      counts[defeatedBoss] = (counts[defeatedBoss] ?? 0) + 1
    }
    const value = boss ? BALANCE.combat.killXp.boss : e.type === 'golem' ? BALANCE.combat.killXp.golem : e.type === 'goblin' ? BALANCE.combat.killXp.goblin : BALANCE.combat.killXp.default
    if (!s.mythicRush && !s.buildLab) s.stars.push({ x: e.x, y: e.y, value: Math.round(value * (e.rewardXpMultiplier ?? 1)), t: rand(0, 6) })
    const identity = !boss ? undefined : e.chapterBossId ? chapterBossPresentation[e.chapterBossId]
      : e.bossArtId ? BOSS_DEFINITIONS[e.bossArtId] : undefined
    burst(s, e.x, e.y, boss ? (identity?.color ?? '#ffae83') : e.elite ? '#dab0ff' : e.type === 'golem' ? '#e3bc92' : e.type === 'bat' ? '#a99ce0' : '#8cebbf', boss ? 35 : e.elite ? 18 : 11)
    if (boss && e.bossArtId) hooks.sfx('bossDefeat', BOSS_PHASE_PALETTE.indexOf(e.bossArtId))
    else hooks.sfx(boss ? 'bossDefeat' : 'kill')
    if (!boss && e.elite) hooks.contactSfx?.('eliteKill')
    if (boss) {
      finishBossTiming(s, e.chapterBossId ?? e.bossArtId ?? 'legacy', true)
      s.bossDefeated = true
      s.enemyShots.length = 0
      hooks.message(identity ? `🏆 ${identity.title} Defeated!` : '🏆 擊敗森林魔王！')
      impact(s, e.x, e.y, 210, identity?.color ?? '#ffdca4', 3)
    }
    // Observers see a fully finalized kill, including the boss flag and spawned XP.
    hooks.content?.(s, { type: 'kill', mob: e, damage: dealt })
  }
}

export function dash(s: GameState, hooks: GameHooks): void {
  const hero = s.hero
  if (s.mode !== 'play' || !hero || hero.dashCd > 0) return
  hero.dash = BALANCE.combat.dashDuration
  hero.dashCd = DASH_COOLDOWN * (s.hall?.dashCooldown ?? 1)
  hero.inv = Math.max(hero.inv, BALANCE.combat.dashInvulnerability)
  // Takeoff dust stays at its world origin, underneath any passing body.
  burst(s, hero.x, hero.y, '#d8f8ff', 15, true)
  impact(s, hero.x, hero.y, 55, '#c6f7ff', 0.4, true)
  pushEcho(s, hero.x, hero.y, s.choice, 0)
  hooks.sfx('dash')
}

/** Target selection shared by the real release and its read-only visual anticipation. */
function selectBasicTarget(hero: Hero, range: number, legacy: Mob | undefined,
  factions?: Pick<FactionBridge, 'nearestFaction'>): CombatTarget | undefined {
  const faction = factions?.nearestFaction(hero.x, hero.y, range + 64)
  const useFaction = !!faction && (!legacy ||
    dist(faction.x - hero.x, faction.y - hero.y) - faction.radius <
    dist(legacy.x - hero.x, legacy.y - hero.y) - legacy.r)
  const target = useFaction ? faction : legacy
  return target && dist(target.x - hero.x, target.y - hero.y) <= range + targetRadius(target)
    ? target : undefined
}

/** No gameplay writes, sorting, or per-frame array allocation. Only sampled during visible prep. */
export function previewBasicAttackAim(s: GameState, hero: Hero,
  factions?: Pick<FactionBridge, 'nearestFaction'>): number | undefined {
  let legacy: Mob | undefined, best = Infinity
  for (const e of s.mobs) {
    if (e.hp <= 0) continue
    const distance = dist(e.x - hero.x, e.y - hero.y) - e.r
    if (distance < best) { best = distance; legacy = e }
  }
  const target = selectBasicTarget(hero, hero.range * hallAttackRange(s), legacy, factions)
  if (!target) return
  const actorAngle = Math.atan2(target.y - hero.y, target.x - hero.x)
  if (s.choice === 'knight') return actorAngle
  const grip = getFiringOrigin(s.choice, Math.cos(actorAngle) >= 0 ? 1 : -1)
  return Math.atan2(target.y - hero.y - grip.y, target.x - hero.x - grip.x)
}

export function attack(s: GameState, hooks: GameHooks, factions?: FactionBridge): void {
  const hero = s.hero
  if (!hero || (!s.mobs.length && !factions?.runtime.enemies.length)) return
  const choice = s.choice
  const basicHooks = withHallSource(s, hooks, 'basic')
  const range = hero.range * hallAttackRange(s)
  const close = nearestAlive(s.mobs, hero)
  const target = selectBasicTarget(hero, range, close[0], factions)
  if (!target) return
  const multi = Math.min(1 + (hero.skills.multi ?? 0), 4)
  const angle = Math.atan2(target.y - hero.y, target.x - hero.x)
  hero.face = Math.cos(angle) >= 0 ? 1 : -1
  hero.aimAngle = angle
  hero.strike = 0.29
  // The weapon ribbon owns melee release; ranged casts retain one local muzzle accent.
  if (choice === 'ranger') impact(s, hero.x, hero.y, 21, '#f8dba8', 0.35)
  if (choice === 'knight') {
    for (let j = 0; j < multi; j++) {
      const a = angle + (j - (multi - 1) / 2) * 0.43
      s.swipes.push({ x: hero.x, y: hero.y, a, life: 0.29, max: 0.29, r: rand(70, 84) })
      for (const e of close) {
        const r = dist(e.x - hero.x, e.y - hero.y)
        const d = Math.atan2(e.y - hero.y, e.x - hero.x)
        if (r < range + e.r && Math.cos(d - a) > 0.71) hit(s, e, hero.damage, basicHooks)
      }
      // The authored faction pool is separate from the legacy Mob array.
      // Reuse its authoritative damage/reward bridge, never a fake Mob copy.
      for (const e of factions?.factionsInRadius(hero.x, hero.y, range + 35) ?? []) {
        const r = dist(e.x - hero.x, e.y - hero.y)
        const d = Math.atan2(e.y - hero.y, e.x - hero.x)
        if (r < range + e.radius && Math.cos(d - a) > 0.71) {
          factions!.hitFaction(s, e, hero.damage, hero.x, hero.y, basicHooks)
        }
      }
    }
  } else {
    const ranger = choice === 'ranger'
    // The projectile and the rigged hand share a single world-space origin.
    const grip = getFiringOrigin(choice, hero.face)
    const originX = hero.x + grip.x
    const originY = hero.y + grip.y
    const shotAngle = Math.atan2(target.y - originY, target.x - originX)
    hero.aimAngle = shotAngle
    const hallShot = ranger && s.hall ? hallRangerShot(s) : null
    for (let j = 0; j < multi; j++) {
      const a = shotAngle + (j - (multi - 1) / 2) * 0.18
      const speed = ranger ? 540 : 340
      const shot: Shot = {
        x: originX, y: originY, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: ranger ? 1.2 : 1.7, d: hero.damage, kind: ranger ? 'arrow' : 'magic', r: ranger ? 5 : 9,
        ...(j===0 && hallShot?.pierce ? {hallPierce:hallShot.pierce,hallVisited:new Set<object>()} : {}),
      }
      s.shots.push(shot)
      if (import.meta.env.DEV) noteBasicRigRelease(shot, hero, s.worldClock)
    }
    if (hallShot?.extra) s.shots.push({x:originX,y:originY,vx:Math.cos(shotAngle+.07)*540,vy:Math.sin(shotAngle+.07)*540,life:1.2,d:hero.damage*hallShot.extra,kind:'arrow',r:5,hallProc:true})
    if (choice === 'wizard') impact(s, originX, originY, 42, s.heroId === 'spirit-summoner' ? '#a5e8d7' : '#aa91ff', 0.45)
  }
  hooks.sfx(heroBasicCue(s.heroId, choice))
  const chain = hero.skills.chain
  if (chain && hero.chainCd <= 0) {
    const weaponHooks = withHallSource(s, hooks, 'weapon')
    hallWeaponCast(s)
    hero.chainCd = Math.max(BALANCE.combat.chainMinCooldown, BALANCE.skills.passive.chainCooldownBase - chain * BALANCE.skills.passive.chainCooldownPerRank) * (s.hall?.weaponCooldown ?? 1)
    const limit = BALANCE.combat.chainTargetsByRank[Math.min(chain, BALANCE.combat.chainTargetsByRank.length) - 1]!
    const damage = hero.damage * (BALANCE.skills.passive.chainDamageBase + BALANCE.skills.passive.chainDamagePerRank * chain)
    const shock = chain >= BALANCE.combat.chainShockRank
    const chainTargets = factions ? nearestCombatTargets(combatTargets(s, factions), hero) : close
    let from: {x: number; y: number} = hero
    let killed: CombatTarget | undefined
    let count = 0, next = 0
    for (; next < chainTargets.length && count < limit; next++) {
      const to = chainTargets[next]!
      if (!hitTarget(s, to, damage, weaponHooks, factions, from, 'elemental')) continue
      zigzag(s, from.x, from.y - 25, to.x, to.y)
      if (shock) slowTarget(to, hallSlow(s, to, BALANCE.combat.chainShockSeconds))
      if (to.hp === 0) killed ??= to
      from = to
      count++
    }
    // One non-recursive discharge per cast. Only unvisited targets qualify.
    if (killed && chain >= BALANCE.combat.chainDischargeRank) {
      let extra: CombatTarget | undefined
      let nearest = BALANCE.combat.chainDischargeRadius ** 2
      for (; next < chainTargets.length; next++) {
        const to = chainTargets[next]!
        if (to.hp <= 0) continue
        const d2 = (to.x - killed.x) ** 2 + (to.y - killed.y) ** 2
        if (d2 < nearest) { nearest = d2; extra = to }
      }
      if (extra) {
        zigzag(s, killed.x, killed.y - 25, extra.x, extra.y)
        if (hitTarget(s, extra, damage * BALANCE.combat.chainDischargeDamageMultiplier, weaponHooks, factions, killed, 'elemental')) slowTarget(extra, hallSlow(s, extra, BALANCE.combat.chainShockSeconds))
      }
    }
    hooks.sfx('chain')
  }
}

/** Independent victory predicates for timed, boss-rush, and combined modes. */
export function victoryConditionMet(
  s: GameState,
  rule: 'survival' | 'boss' | 'survival-boss' = 'survival-boss',
): boolean {
  if (!s.hero || s.hero.hp <= 0) return false
  const survived = s.time >= DURATION
  // Never mistake a despawned boss, an unspawned boss, or a second live boss for a kill.
  const bossDefeated = s.bossDefeated && !s.mobs.some((e) => e.type === 'boss' && e.hp > 0)
  if (rule === 'survival') return survived
  if (rule === 'boss') return bossDefeated
  return survived && bossDefeated
}

export function damageHero(s: GameState, n: number, hooks: GameHooks, source?: Mob, incoming?: IncomingHit): void {
  const hero = s.hero
  if (!hero || s.mode !== 'play' || hero.hp <= 0 || hero.dash > 0 || !Number.isFinite(n) || n <= 0) return
  if (hero.inv > 0) {
    if (s.heroId === 'knight' && ((source && source.hp > 0) || incoming?.rank)) recordKnightGuardBlock(s, n)
    return
  }
  const rank = incoming?.rank ?? (source ? source.type === 'boss' ? 'boss' : source.elite ? 'elite' : 'ordinary' : undefined)
  const critical = !!rank && (hooks.rollIncomingCritical?.(rank) ?? false)
  const raw = critical && rank ? n * BALANCE.combat.incomingCritical[rank].multiplier : n
  const contact = !!source || incoming?.contact===true
  const attackAngle = source ? Math.atan2(source.y-hero.y,source.x-hero.x) : incoming?.angle===undefined ? undefined : incoming.angle+Math.PI
  const reduced = hallIncoming(s, raw, contact, contact && attackAngle!==undefined && Math.cos(attackAngle-hero.aimAngle)>=0)
  const mitigated = hallAbsorb(s, hooks.mitigateIncomingDamage?.(reduced) ?? reduced)
  // A completely absorbed hit neither removes HP nor grants phantom invulnerability.
  if (!Number.isFinite(mitigated) || mitigated <= 0) return
  const shield = hero.skills.shield ?? 0
  const reduce = 1 - Math.min(BALANCE.skills.passive.shieldReductionCap, shield * BALANCE.skills.passive.shieldReductionPerRank)
  const taken = mitigated * reduce
  const actuallyTaken = Math.min(Math.max(0, hero.hp), taken)
  recordIncomingDamage(s, actuallyTaken, incoming?.bodyContact === true)
  const previousHp = hero.hp
  hero.hp = Math.max(0, hero.hp - taken)
  hallDamageTaken(s, actuallyTaken, previousHp)
  const severity = classifyHeroDamage(actuallyTaken / hero.max, critical)
  if (actuallyTaken > 0) {
    if (critical) markHealthCritical(hero)
    pushDamageNumber(s, { x: hero.x, y: hero.y - 56, life: severity ? 0.82 : 0.7,
      value: Math.round(actuallyTaken), boss: false, received: true, critical, severity })
  }
  hero.inv = 1
  if (actuallyTaken > 0) {
    const direction = incoming?.angle ?? (source ? Math.atan2(hero.y - source.y, hero.x - source.x) : hero.aimAngle + Math.PI)
    recordHeroImpact(hero, s.worldClock, direction, severity ?? 'normal')
    if (severity) emitHitImpact(s, hero.x, hero.y - 22, severity === 'extreme' ? 34 : 24, direction, critical, true)
    else impact(s, hero.x, hero.y, 48, '#ff5b69', 1)
  }
  if (shield) {
    impact(s, hero.x, hero.y, 58, '#9ad3ff', 0.4)
    burst(s, hero.x, hero.y, '#bbdcff', 10)
  }
  burst(s, hero.x, hero.y, '#ff9d9e', 14)
  // Create breathing room after a contact hit, including when mobs overlap exactly.
  for (const [i, e] of s.mobs.entries()) {
    if (e.hp <= 0) continue
    const dx = e.x - hero.x
    const dy = e.y - hero.y
    const distance = dist(dx, dy)
    const boss = e.type === 'boss'
    const clearance = e.r + 15 + (boss ? 10 : 30)
    if (distance >= clearance) continue
    const a = i * 2.4
    const kx = distance > 0.001 ? dx / distance : Math.cos(a)
    const ky = distance > 0.001 ? dy / distance : Math.sin(a)
    const push = (clearance - distance) * (boss ? 0.45 : 1)
    e.x += kx * push
    e.y += ky * push
    e.kx = kx
    e.ky = ky
    e.stagger = Math.max(e.stagger, boss ? 0.04 : 0.14)
  }
  hooks.sfx(severity === 'extreme' ? 'hurt-extreme' : critical ? 'hurt-critical' : severity === 'heavy' ? 'hurt-heavy' : 'hurt')
  hooks.content?.(s, { type: 'damage', amount: actuallyTaken })
  if (incoming?.factionSource) hooks.afterDamage?.(actuallyTaken, source, incoming.factionSource)
  else hooks.afterDamage?.(actuallyTaken, source)
  if (hero.hp === 0) hooks.end(false)
}

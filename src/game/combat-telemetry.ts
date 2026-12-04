import type { GameHooks, GameState, HeroId } from './types'

export interface CombatSample { seconds: number; xp: number; kills: number; dps: number; enemies: number; killsPerMinute: number; hp: number | null; maxHp: number | null; damageTaken: number; overkill: number }
type DamageSource = import('./content/meta/hall-runtime').HallDamageSource | 'unclassified'
interface DamageTotals { effective: number; overkill: number }
type BossIdentity = import('./content/bosses/definitions').BossId |
  import('./content/chapters/encounter').ChapterBossId | 'legacy'
type BossPhase = 1 | 2 | 3
interface BossTiming { spawned: number; killed: number; unfinished: number; killSeconds: number; phaseSeconds: [number, number, number] }
interface ActiveBossTiming { id: BossIdentity; phase: BossPhase; startedAt: number; phaseAt: number }
export interface CombatTelemetry { xpEarned: number; firstUpgradeAt: number | null; nextSampleAt: number; samples: CombatSample[]; overkill: number; healing: number; shieldAbsorbed: number; specialCasts: number; roleEvents: number; bodyContactDamage: number; bodyContactHits: number; damageBySource: Record<DamageSource, DamageTotals>; bossTimings: Partial<Record<BossIdentity, BossTiming>>; activeBossTiming: ActiveBossTiming | null }
const INTERVAL = 10
const MAX_SAMPLES = 120
export function emptyCombatTelemetry(): CombatTelemetry {
  const zero = (): DamageTotals => ({ effective: 0, overkill: 0 })
  return { xpEarned: 0, firstUpgradeAt: null, nextSampleAt: INTERVAL, samples: [], overkill: 0, healing: 0, shieldAbsorbed: 0, specialCasts: 0, roleEvents: 0, bodyContactDamage: 0, bodyContactHits: 0, bossTimings: {}, activeBossTiming: null,
    damageBySource: { basic: zero(), weapon: zero(), persistent: zero(), summon: zero(), hero: zero(), proc: zero(), unclassified: zero() } }
}

/** Keep diagnostic attribution separate from Hall talents, crits and proc gates. */
export function withDamageTelemetry(hooks: GameHooks, source: Exclude<DamageSource, 'unclassified'>): GameHooks {
  return hooks.diagnosticDamageSources ? { ...hooks, telemetryDamageSource: source } : hooks
}

/** potential is post-mitigation damage; effective is the actual HP removed. */
export function recordOutgoingDamage(s: GameState, potential: number, effective: number, source: DamageSource = 'unclassified'): void {
  if (!Number.isFinite(potential) || !Number.isFinite(effective) || effective <= 0 || potential < effective) return
  const overkill = potential - effective
  const t = s.combatTelemetry
  const totals = t.damageBySource[source]
  s.damageDealt += effective
  t.overkill += overkill
  totals.effective += effective
  totals.overkill += overkill
}

/** Count effective HP lost; distinguish independent body overlap from active attacks. */
export function recordIncomingDamage(s: GameState, effective: number, bodyContact = false): void {
  if (!Number.isFinite(effective) || effective <= 0) return
  s.damageTaken += effective
  if (bodyContact) {
    s.combatTelemetry.bodyContactDamage += effective
    s.combatTelemetry.bodyContactHits++
  }
}

// Weak keys keep deduplication per run without retaining defeated actors or adding
// non-serializable fields to the public telemetry snapshot.
const roleContacts = new WeakMap<CombatTelemetry, WeakSet<object>>()
const knightGuards = new WeakMap<CombatTelemetry, { until: number; token: object }>()

/** The real combat owner supplies a unique target or guard/ward identity and accepted effect. */
export function recordHeroRoleContact(s: GameState, hero: HeroId, target: object, effective: number): boolean {
  if (s.buildLab || s.mode !== 'play' || s.heroId !== hero || !s.hero || s.hero.hp <= 0
    || !Number.isFinite(effective) || effective <= 0) return false
  const telemetry = s.combatTelemetry
  let seen = roleContacts.get(telemetry)
  if (!seen) { seen = new WeakSet(); roleContacts.set(telemetry, seen) }
  if (seen.has(target)) return false
  seen.add(target)
  telemetry.roleEvents++
  return true
}

export function beginKnightGuard(s: GameState, duration: number): void {
  if (s.buildLab || s.heroId !== 'knight' || s.mode !== 'play' || !s.hero || s.hero.hp <= 0
    || s.hero.inv > 0 || s.hero.dash > 0 || !Number.isFinite(duration) || duration <= 0) return
  knightGuards.set(s.combatTelemetry, { until: s.time + duration, token: {} })
}

export function recordKnightGuardBlock(s: GameState, amount: number): void {
  const guard = knightGuards.get(s.combatTelemetry)
  if (!guard || !s.hero || s.hero.inv <= 0 || s.hero.dash > 0 || s.time >= guard.until) return
  if (recordHeroRoleContact(s, 'knight', guard.token, amount)) knightGuards.delete(s.combatTelemetry)
}

/** Restore only missing HP; never count overheal or revive a defeated hero. */
export function healHero(s: GameState, amount: number, cap = Infinity): number {
  const hero = s.hero
  if (!hero || hero.hp <= 0 || hero.hp >= hero.max || !Number.isFinite(amount) || amount <= 0) return 0
  const before = hero.hp
  const oathMultiplier = s.difficulty && 'healingMultiplier' in s.difficulty ? s.difficulty.healingMultiplier : 1
  hero.hp = Math.min(hero.max, before + Math.min(cap, amount * (hero.relicHealingMultiplier ?? 1)) * oathMultiplier)
  const restored = hero.hp - before
  s.combatTelemetry.healing += restored
  return restored
}

export function recordShieldAbsorption(s: GameState, amount: number): void {
  if (Number.isFinite(amount) && amount > 0) s.combatTelemetry.shieldAbsorbed += amount
}

/** Boss lifecycle events only: no per-tick sampling or actor references. */
export function startBossTiming(s: GameState, id: BossIdentity): void {
  const t = s.combatTelemetry
  if (t.activeBossTiming) finishBossTiming(s, t.activeBossTiming.id, false)
  const total = t.bossTimings[id] ??= { spawned: 0, killed: 0, unfinished: 0, killSeconds: 0, phaseSeconds: [0, 0, 0] }
  total.spawned++
  t.activeBossTiming = { id, phase: 1, startedAt: s.time, phaseAt: s.time }
}

function accrueBossPhase(s: GameState, active: ActiveBossTiming, total: BossTiming): void {
  const index = active.phase - 1
  total.phaseSeconds[index] = (total.phaseSeconds[index] ?? 0) + Math.max(0, s.time - active.phaseAt)
}

export function recordBossPhase(s: GameState, id: BossIdentity, phase: BossPhase): void {
  const t = s.combatTelemetry
  const active = t.activeBossTiming, total = t.bossTimings[id]
  if (!active || active.id !== id || active.phase === phase || !total) return
  accrueBossPhase(s, active, total)
  active.phase = phase
  active.phaseAt = s.time
}

export function finishBossTiming(s: GameState, id: BossIdentity, killed: boolean): void {
  const t = s.combatTelemetry
  const active = t.activeBossTiming, total = t.bossTimings[id]
  if (!active || active.id !== id || !total) return
  accrueBossPhase(s, active, total)
  if (killed) { total.killed++; total.killSeconds += Math.max(0, s.time - active.startedAt) }
  else total.unfinished++
  t.activeBossTiming = null
}

/** Both actor pools share the same living-pressure definition. */
export function countLivingEnemies(mobs: readonly { hp: number }[], factionEnemies?: readonly { hp: number }[]): number {
  let count = 0
  for (const mob of mobs) if (mob.hp > 0) count++
  if (factionEnemies) for (const enemy of factionEnemies) if (enemy.hp > 0) count++
  return count
}

/** Sample actual simulation data once per ten gameplay seconds, independent of rendering quality. */
export function sampleCombat(s: GameState, factionEnemies?: readonly { hp: number }[]): void {
  const t = s.combatTelemetry
  if (s.time < t.nextSampleAt) return
  const seconds = s.time
  const enemies = countLivingEnemies(s.mobs, factionEnemies)
  if (t.samples.length >= MAX_SAMPLES) t.samples.shift()
  t.samples.push({ seconds, xp: t.xpEarned, kills: s.kill, dps: s.damageDealt / seconds, enemies, killsPerMinute: s.kill * 60 / seconds,
    hp: s.hero?.hp ?? null, maxHp: s.hero?.max ?? null, damageTaken: s.damageTaken, overkill: t.overkill })
  t.nextSampleAt = (Math.floor(seconds / INTERVAL) + 1) * INTERVAL
}

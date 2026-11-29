import type { GameState } from './types'

export interface CombatSample { seconds: number; xp: number; kills: number; dps: number; enemies: number; killsPerMinute: number; hp: number | null; maxHp: number | null; damageTaken: number; overkill: number }
type DamageSource = import('./content/meta/hall-runtime').HallDamageSource | 'unclassified'
interface DamageTotals { effective: number; overkill: number }
export interface CombatTelemetry { xpEarned: number; firstUpgradeAt: number | null; nextSampleAt: number; samples: CombatSample[]; overkill: number; healing: number; shieldAbsorbed: number; specialCasts: number; damageBySource: Record<DamageSource, DamageTotals> }
const INTERVAL = 10
const MAX_SAMPLES = 120
export function emptyCombatTelemetry(): CombatTelemetry {
  const zero = (): DamageTotals => ({ effective: 0, overkill: 0 })
  return { xpEarned: 0, firstUpgradeAt: null, nextSampleAt: INTERVAL, samples: [], overkill: 0, healing: 0, shieldAbsorbed: 0, specialCasts: 0,
    damageBySource: { basic: zero(), weapon: zero(), persistent: zero(), summon: zero(), hero: zero(), proc: zero(), unclassified: zero() } }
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

/** Restore only missing HP; never count overheal or revive a defeated hero. */
export function healHero(s: GameState, amount: number): number {
  const hero = s.hero
  if (!hero || hero.hp <= 0 || hero.hp >= hero.max || !Number.isFinite(amount) || amount <= 0) return 0
  const before = hero.hp
  hero.hp = Math.min(hero.max, before + amount)
  const restored = hero.hp - before
  s.combatTelemetry.healing += restored
  return restored
}

export function recordShieldAbsorption(s: GameState, amount: number): void {
  if (Number.isFinite(amount) && amount > 0) s.combatTelemetry.shieldAbsorbed += amount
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

import type { FactionEnemy, FactionRuntime } from './runtime'

export interface SoulLink {
  source: FactionEnemy
  target: FactionEnemy
  hp: number
  remaining: number
}

type Rule = { fraction: number; maxShield: number; durationSeconds: number }

export function activeSoulLink(runtime: FactionRuntime): SoulLink | undefined {
  const link = runtime.soulLink
  return link && link.source.hp > 0 && link.target.hp > 0 && link.hp > 0 && link.remaining > 0 ? link : undefined
}

/** One arena-wide temporary shield, only on the caster's own ordinary summon. */
export function grantSoulLink(runtime: FactionRuntime, source: FactionEnemy, target: FactionEnemy, rule: Rule): boolean {
  if (activeSoulLink(runtime) || source.kind !== 'necromancer' || source.affix !== 'soul-link' || source.hp <= 0 ||
      target.kind !== 'shadow-assassin' || target.summonedBy !== source.id || target.affix || target.hp <= 0) return false
  const hp = Math.min(target.max * rule.fraction, rule.maxShield)
  if (!Number.isFinite(hp) || hp <= 0 || !Number.isFinite(rule.durationSeconds) || rule.durationSeconds <= 0) return false
  runtime.soulLink = { source, target, hp, remaining: rule.durationSeconds }
  return true
}

/** Returns post-shield potential HP damage; shield absorption is not overkill. */
export function absorbSoulLink(runtime: FactionRuntime, target: FactionEnemy, damage: number): number {
  const link = activeSoulLink(runtime)
  if (!link || link.target !== target || !Number.isFinite(damage) || damage <= 0) return damage
  const absorbed = Math.min(link.hp, damage)
  link.hp -= absorbed
  if (link.hp <= 0) delete runtime.soulLink
  return damage - absorbed
}

export function tickSoulLink(runtime: FactionRuntime, dt: number): void {
  const link = activeSoulLink(runtime)
  if (!link) { if (runtime.soulLink) delete runtime.soulLink; return }
  if (!Number.isFinite(dt) || dt <= 0) return
  if (link.remaining <= dt + 1e-8) delete runtime.soulLink
  else link.remaining -= dt
}

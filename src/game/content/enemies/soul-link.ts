import type { FactionEnemy, FactionRuntime } from './runtime'

export interface SoulLink {
  source: FactionEnemy
  target: FactionEnemy
  hp: number
  remaining: number
}

type Rule = { fraction: number; maxShield: number; durationSeconds: number }
type PriestRule = { fraction: number; durationSeconds: number; radius: number; maxRecipients: number }

export function isLiveSoulLink(link: SoulLink): boolean {
  return link.source.hp > 0 && link.target.hp > 0 && link.hp > 0 && link.remaining > 0
}

function activePriestLink(runtime: FactionRuntime, target: FactionEnemy): SoulLink | undefined {
  return runtime.priestLinks?.find(link => link.target === target && isLiveSoulLink(link))
}

/** A bounded arena-wide candidate shield pool, never stacked on a recipient. */
export function grantPriestLinks(runtime: FactionRuntime, source: FactionEnemy, rule: PriestRule): void {
  if (source.variant !== 'abyss-priest' || source.hp <= 0) return
  const links = runtime.priestLinks ??= []
  let write = 0
  for (const link of links) if (isLiveSoulLink(link)) links[write++] = link
  links.length = write
  for (const target of runtime.enemies) {
    if (links.length >= rule.maxRecipients) break
    if (target === source || target.hp <= 0 || activeSoulLink(runtime)?.target === target || activePriestLink(runtime, target)) continue
    const dx = target.x - source.x, dy = target.y - source.y
    if (dx * dx + dy * dy > rule.radius ** 2) continue
    links.push({ source, target, hp: target.max * rule.fraction, remaining: rule.durationSeconds })
  }
}

export function activeSoulLink(runtime: FactionRuntime): SoulLink | undefined {
  const link = runtime.soulLink
  return link && link.source.hp > 0 && link.target.hp > 0 && link.hp > 0 && link.remaining > 0 ? link : undefined
}

/** One arena-wide temporary shield, only on the caster's own ordinary summon. */
export function grantSoulLink(runtime: FactionRuntime, source: FactionEnemy, target: FactionEnemy, rule: Rule): boolean {
  if (activeSoulLink(runtime) || activePriestLink(runtime, target) || source.kind !== 'necromancer' || source.affix !== 'soul-link' || source.hp <= 0 ||
      target.kind !== 'shadow-assassin' || target.summonedBy !== source.id || target.affix || target.hp <= 0) return false
  const hp = Math.min(target.max * rule.fraction, rule.maxShield)
  if (!Number.isFinite(hp) || hp <= 0 || !Number.isFinite(rule.durationSeconds) || rule.durationSeconds <= 0) return false
  runtime.soulLink = { source, target, hp, remaining: rule.durationSeconds }
  return true
}

/** Returns post-shield potential HP damage; shield absorption is not overkill. */
export function absorbSoulLink(runtime: FactionRuntime, target: FactionEnemy, damage: number): number {
  const legacy = activeSoulLink(runtime)
  const link = legacy?.target === target ? legacy : activePriestLink(runtime, target)
  if (!link || link.target !== target || !Number.isFinite(damage) || damage <= 0) return damage
  const absorbed = Math.min(link.hp, damage)
  link.hp -= absorbed
  if (link.hp <= 0 && link === legacy) delete runtime.soulLink
  return damage - absorbed
}

export function tickSoulLink(runtime: FactionRuntime, dt: number): void {
  const link = activeSoulLink(runtime)
  if (!Number.isFinite(dt) || dt <= 0) return
  if (!link || link.remaining <= dt + 1e-8) delete runtime.soulLink
  else link.remaining -= dt
  const links = runtime.priestLinks
  if (links) {
    let write = 0
    for (const item of links) {
      item.remaining -= dt
      if (isLiveSoulLink(item)) links[write++] = item
    }
    links.length = write
  }
}

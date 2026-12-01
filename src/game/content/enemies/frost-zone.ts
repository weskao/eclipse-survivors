import type { FactionEnemy, FactionRuntime, FactionZone } from './runtime'

type FrostRule = { radius: number; warningSeconds: number }

/** EL04 replaces the ordinary projectile with one bounded, locked frost warning. */
export function armFrostZone(runtime: FactionRuntime, enemy: FactionEnemy, rule: FrostRule, cap: number): boolean {
  if (enemy.kind !== 'frost-wraith' || enemy.affix !== 'frost' || enemy.hp <= 0 ||
      runtime.zones.length >= cap || runtime.zones.some(zone => zone.frostBurst && zone.life > 0)) return false
  runtime.zones.push({ x: enemy.aimX, y: enemy.aimY, radius: rule.radius, damage: enemy.damage,
    life: rule.warningSeconds, delay: rule.warningSeconds, interval: 0, tick: 0,
    status: 'freeze', sourceId: enemy.id, kind: enemy.kind, frostBurst: true })
  return true
}

/** True only when crossing the warning boundary; a miss or immune hero still consumes it. */
export function advanceFrostZone(zone: FactionZone, dt: number): boolean {
  if (!zone.frostBurst || zone.life <= 0 || !Number.isFinite(dt) || dt <= 0) return false
  zone.delay = zone.delay <= dt + 1e-8 ? 0 : zone.delay - dt
  zone.life = zone.delay
  return zone.delay === 0
}
